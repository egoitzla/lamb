/**
 * Adding materials of the Moodle course in the active tab to one knowledge base:
 * which activities can be added, which ones the user picks, and how sending each
 * one goes. Each file is downloaded from its source (Moodle, Google…) and uploaded to
 * LAMB, which ingests it in the background.
 */
import { SessionExpiredError } from '../api/errors';
import { fetchKnowledgeBase, ingestFile } from '../api/knowledge-bases';
import { forEachLimited } from '../async';
import { auth } from '../auth.svelte';
import { readCourseModulesInTab, type CourseModule } from '../moodle/course-modules';
import { acquire, detectModule, type Detection } from '../sources/detect';
import { detectorOfKind } from '../sources/registry';
import { SourceError, type ExpectedFile, type FailureReason } from '../sources/types';
import { readActivePageContext } from '../teacher/context';
import type { LambIngestionPlugin, LambSession } from '../types';
import { loadIngestionPlugins, resolvePlugin, type PluginResolution } from './plugins';
import { activitySource } from './provenance';

/** How many activities are resolved at once, not to flood Moodle with requests. */
const DETECT_CONCURRENCY = 3;

export type UploadState =
  | { status: 'idle' }
  /** Picked, waiting for its turn. */
  | { status: 'waiting' }
  /** Being downloaded from its source and sent to LAMB. */
  | { status: 'uploading' }
  /** LAMB has it and is ingesting it. */
  | { status: 'added' }
  /** `reason` for failures of the source; else `message`, LAMB's reason, already translated. */
  | { status: 'failed'; reason: FailureReason | null; message: string | null };

export interface MaterialItem {
  module: CourseModule;
  /** Null while it is being detected. */
  detection: Detection | null;
  /** The file it will be sent as; null until it is detected, and for remote sources. */
  file: ExpectedFile | null;
  /** The plugin LAMB would ingest it with; null until it is detected. */
  plugin: PluginResolution | null;
  /** A file with the same name is already in the knowledge base. */
  alreadyIn: boolean;
  selected: boolean;
  upload: UploadState;
}

export type PageStatus = 'loading' | 'ready' | 'not-a-course' | 'page-unreadable' | 'error';

/** `choosing` the materials, `adding` them, or `done` (some may have failed). */
export type Phase = 'choosing' | 'adding' | 'done';

/** Whether an item can be added: it is a source LAMB knows and has a plugin for. */
export function canAdd(item: MaterialItem): boolean {
  return item.detection?.status === 'detected' && item.plugin?.status === 'resolved';
}

export class AddMaterials {
  status = $state<PageStatus>('loading');
  /** Message of the failure when `status` is `error`. */
  error = $state<string | null>(null);
  items = $state<MaterialItem[]>([]);
  phase = $state<Phase>('choosing');

  readonly #session: LambSession;
  readonly #kbId: string;
  /** Course of the page the items come from: their provenance. */
  #course: { siteUrl: string; courseId: number } | null = null;
  #lastLoad = 0;

  constructor(session: LambSession, kbId: string) {
    this.#session = session;
    this.#kbId = kbId;
  }

  get selected(): MaterialItem[] {
    return this.items.filter((item) => item.selected);
  }

  /** Items picked for this round, whatever happened to them. */
  get sent(): MaterialItem[] {
    return this.items.filter((item) => item.upload.status !== 'idle');
  }

  /**
   * Reads the course of the active tab and what each activity is. Does nothing once
   * materials are being added: the list must stay the one they were picked from.
   */
  async load(): Promise<void> {
    if (this.phase !== 'choosing') return;
    const id = ++this.#lastLoad;
    const current = () => id === this.#lastLoad && this.phase === 'choosing';
    const { serverUrl, token } = this.#session;

    this.status = 'loading';
    this.error = null;

    const page = await readActivePageContext();
    if (!current()) return;
    if (!page.ok) return this.#show(page.reason);

    // Asked for meanwhile: the plugins the server has, and what the base already holds.
    const plugins = loadIngestionPlugins(this.#session);
    const existing = fetchKnowledgeBase(serverUrl, token, this.#kbId).then(
      (kb) => new Set((kb.files ?? []).map((file) => file.filename)),
      // Only used to flag duplicates: the list works without it.
      () => new Set<string>(),
    );

    let modules: CourseModule[];
    try {
      modules = await readCourseModulesInTab(page.context.tabId);
    } catch {
      if (current()) this.#show('page-unreadable');
      return;
    }

    let available: LambIngestionPlugin[];
    try {
      available = await plugins;
    } catch (error) {
      if (!current()) return;
      if (error instanceof SessionExpiredError) return auth.logout(error.message);
      this.error = error instanceof Error ? error.message : String(error);
      this.status = 'error';
      return;
    }
    const filenames = await existing;
    if (!current()) return;

    this.#course = { siteUrl: page.context.siteUrl, courseId: page.context.courseId };
    this.#show('ready', modules);

    // Through `this.items`: its entries are the reactive ones.
    await forEachLimited(this.items, DETECT_CONCURRENCY, async (item) => {
      const detection = await detectModule(item.module);
      if (!current()) return;
      item.detection = detection;
      if (detection.status !== 'detected') return;
      const detector = detectorOfKind(detection.kind);
      item.file = detector.expectedFile(detection.target);
      item.plugin = resolvePlugin(detector, item.file?.extension ?? null, available);
      item.alreadyIn = item.file !== null && filenames.has(item.file.filename);
    });
  }

  toggle(item: MaterialItem): void {
    if (this.phase === 'choosing' && canAdd(item)) item.selected = !item.selected;
  }

  /** Picks every item that can be added, or none. */
  selectAll(selected: boolean): void {
    if (this.phase !== 'choosing') return;
    for (const item of this.items) item.selected = selected && canAdd(item);
  }

  /** Sends the picked items to the knowledge base, one after another. */
  async add(): Promise<void> {
    const picked = this.selected.filter(canAdd);
    if (this.phase !== 'choosing' || picked.length === 0) return;

    this.phase = 'adding';
    for (const item of picked) item.upload = { status: 'waiting' };
    // One at a time: each is a download plus an upload to LAMB.
    for (const item of picked) {
      if (this.phase !== 'adding') return;
      await this.#send(item);
    }
    if (this.phase === 'adding') this.phase = 'done';
  }

  /** Sends a failed item again. */
  async retry(item: MaterialItem): Promise<void> {
    if (this.phase !== 'done' || item.upload.status !== 'failed') return;
    this.phase = 'adding';
    await this.#send(item);
    if (this.phase === 'adding') this.phase = 'done';
  }

  /** Stops what is in progress. Call when the screen is left. */
  dispose(): void {
    this.#lastLoad++;
    this.phase = 'done';
  }

  async #send(item: MaterialItem): Promise<void> {
    const { detection, plugin } = item;
    const course = this.#course;
    if (detection?.status !== 'detected' || plugin?.status !== 'resolved' || !course) return;

    item.upload = { status: 'uploading' };
    try {
      const acquired = await acquire(detection);
      if (acquired.type !== 'file') {
        // Remote sources are not sent from here yet.
        throw new SourceError('unexpected-response');
      }
      const { serverUrl, token } = this.#session;
      await ingestFile(serverUrl, token, this.#kbId, {
        file: acquired.blob,
        filename: acquired.filename,
        plugin: plugin.plugin.name,
        source: activitySource(course, item.module, {
          kind: detection.kind,
          target: detection.target,
          filename: acquired.filename,
        }),
      });
      item.upload = { status: 'added' };
      item.alreadyIn = true;
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        this.phase = 'done';
        await auth.logout(error.message);
        return;
      }
      item.upload =
        error instanceof SourceError
          ? { status: 'failed', reason: error.reason, message: null }
          : {
              status: 'failed',
              reason: null,
              message: error instanceof Error ? error.message : String(error),
            };
    }
  }

  #show(status: PageStatus, modules: CourseModule[] = []): void {
    this.status = status;
    this.items = modules.map((module) => ({
      module,
      detection: null,
      file: null,
      plugin: null,
      alreadyIn: false,
      selected: false,
      upload: { status: 'idle' },
    }));
  }
}
