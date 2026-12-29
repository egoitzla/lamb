/**
 * Adding materials of the Moodle course in the active tab to one knowledge base:
 * which activities can be added, which ones the user picks, and how sending each
 * one goes. Each file is downloaded from its source (Moodle, Google…), imported into the
 * library of the course and added from there to the knowledge base. LAMB does the rest in
 * the background.
 */
import { LambHttpError, RateLimitError, SessionExpiredError } from '../api/errors';
import { addDocuments, fetchKnowledgeBase } from '../api/knowledge-bases';
import { fetchImportableExtensions, importFile, type ImportFileRequest } from '../api/libraries';
import { forEachLimited } from '../async';
import { auth } from '../auth.svelte';
import { t } from '../i18n/index.svelte';
import { readCourseModulesInTab, type CourseModule } from '../moodle/course-modules';
import { readCourseNameInTab } from '../moodle/course-name';
import { acquire, detectModule, type Detection } from '../sources/detect';
import { SourceError, type FailureReason } from '../sources/types';
import { readActivePageContext } from '../teacher/context';
import type { LambSession } from '../types';
import { findAddedActivities, type IsAdded } from './activity-documents';
import { ensureCourseLibrary, type Course } from './course-library';

/** How many activities are resolved at once, not to flood Moodle with requests. */
const DETECT_CONCURRENCY = 3;

/** How long to wait when LAMB asks to slow down but does not say for how long. */
const DEFAULT_WAIT_SECONDS = 30;

/** LAMB's limit per minute never asks for more than this; the one per hour may. */
const SHORT_WAIT_SECONDS = 60;

export type UploadState =
  | { status: 'idle' }
  /** Picked, waiting for its turn. */
  | { status: 'waiting' }
  /** Being downloaded from its source and sent to LAMB. */
  | { status: 'uploading' }
  /** LAMB has it and is preparing it. */
  | { status: 'added' }
  /** `reason` for failures of the source; else `message`, LAMB's reason, already translated. */
  | { status: 'failed'; reason: FailureReason | null; message: string | null };

export interface MaterialItem {
  module: CourseModule;
  /** Null while it is being detected. */
  detection: Detection | null;
  /** Whether this LAMB can import its file type; null until it is detected. */
  importable: boolean | null;
  /** The knowledge base already has the content of this activity. */
  alreadyIn: boolean;
  selected: boolean;
  upload: UploadState;
}

export type PageStatus = 'loading' | 'ready' | 'not-a-course' | 'page-unreadable' | 'error';

/** `choosing` the materials, `adding` them, or `done` (some may have failed). */
export type Phase = 'choosing' | 'adding' | 'done';

/** A pause because LAMB takes no more imports for now. */
export interface ImportPause {
  /** When it ends (ms). */
  until: number;
  secondsLeft: number;
  /** It may take a good part of an hour: the user may prefer to leave it for later. */
  long: boolean;
}

/** Whether an item can be added: it is a source the extension knows, of a type LAMB imports. */
export function canAdd(item: MaterialItem): boolean {
  return item.detection?.status === 'detected' && item.importable === true;
}

export class AddMaterials {
  status = $state<PageStatus>('loading');
  /** Message of the failure when `status` is `error`. */
  error = $state<string | null>(null);
  items = $state<MaterialItem[]>([]);
  phase = $state<Phase>('choosing');
  /** Set while `adding` is paused by LAMB's limit of imports. It resumes by itself. */
  pause = $state.raw<ImportPause | null>(null);

  readonly #session: LambSession;
  readonly #kbId: string;
  /** Course of the page the items come from. */
  #course: Course | null = null;
  /** Library of that course, once something has been added. */
  #libraryId: string | null = null;
  #lastLoad = 0;
  /** Changes when the sending under way must not go on. */
  #run = 0;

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

    // Asked for meanwhile: the types the server imports, and what the base already holds.
    const types = fetchImportableExtensions(serverUrl, token);
    // Awaited later: it must not count as unhandled if the page fails first.
    types.catch(() => {});
    const added = fetchKnowledgeBase(serverUrl, token, this.#kbId)
      .then((kb) => findAddedActivities(this.#session, kb))
      // Only used to flag duplicates: the list works without it.
      .catch((): IsAdded => () => false);

    const { tabId, url, siteUrl, courseId } = page.context;
    let modules: CourseModule[];
    let name: string | null;
    try {
      [modules, name] = await Promise.all([
        readCourseModulesInTab(tabId),
        readCourseNameInTab(tabId, url, courseId),
      ]);
    } catch {
      if (current()) this.#show('page-unreadable');
      return;
    }

    let importable: Set<string>;
    try {
      importable = await types;
    } catch (error) {
      if (!current()) return;
      if (error instanceof SessionExpiredError) return auth.logout(error.message);
      this.error = error instanceof Error ? error.message : String(error);
      this.status = 'error';
      return;
    }
    if (!current()) return;

    this.#course = { siteUrl, courseId, name };
    this.#libraryId = null;
    this.#show('ready', modules);

    const flagged: Promise<void>[] = [];
    // Through `this.items`: its entries are the reactive ones.
    await forEachLimited(this.items, DETECT_CONCURRENCY, async (item) => {
      const detection = await detectModule(item.module);
      if (!current()) return;
      item.detection = detection;
      if (detection.status !== 'detected') return;
      const { file } = detection;
      item.importable = file !== null && importable.has(file.extension);
      // Not awaited here, so a base with many documents does not hold up the list.
      flagged.push(
        added.then((isAdded) => {
          if (current()) item.alreadyIn = isAdded(item.module.viewUrl, file?.filename ?? null);
        }),
      );
    });
    await Promise.all(flagged);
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

    await this.#sendAll(picked);
  }

  /** Sends a failed item again. */
  async retry(item: MaterialItem): Promise<void> {
    if (this.phase === 'done' && item.upload.status === 'failed') await this.#sendAll([item]);
  }

  /** Sends every failed item again. */
  async retryFailed(): Promise<void> {
    const failed = this.items.filter((item) => item.upload.status === 'failed');
    if (this.phase === 'done' && failed.length > 0) await this.#sendAll(failed);
  }

  /** Gives up waiting during a {@link pause}. What was not sent can be retried later. */
  stopWaiting(): void {
    if (!this.pause) return;
    this.#stop();
    for (const item of this.items) {
      if (item.upload.status === 'waiting') {
        item.upload = { status: 'failed', reason: null, message: t('add.notSent') };
      }
    }
  }

  /** Stops what is in progress. Call when the screen is left. */
  dispose(): void {
    this.#lastLoad++;
    this.#stop();
  }

  #stop(): void {
    this.#run++;
    this.pause = null;
    this.phase = 'done';
  }

  async #sendAll(items: MaterialItem[]): Promise<void> {
    const run = ++this.#run;
    this.phase = 'adding';
    for (const item of items) item.upload = { status: 'waiting' };
    // One at a time: each is a download plus an upload to LAMB.
    for (const item of items) {
      await this.#send(item, run);
      if (run !== this.#run) return;
    }
    this.phase = 'done';
  }

  /**
   * Imports a file, waiting as many times as LAMB asks to: its limits are per user and
   * minute, and per organization and hour, so colleagues may use up the turn.
   * @returns Null if it was stopped while waiting.
   */
  async #import(item: MaterialItem, run: number, libraryId: string, file: ImportFileRequest) {
    const { serverUrl, token } = this.#session;
    for (;;) {
      try {
        return await importFile(serverUrl, token, libraryId, file);
      } catch (error) {
        if (!(error instanceof RateLimitError)) throw error;
        if (run !== this.#run) return null;
        item.upload = { status: 'waiting' };
        await this.#wait(error.retryAfter ?? DEFAULT_WAIT_SECONDS, run);
        if (run !== this.#run) return null;
        item.upload = { status: 'uploading' };
      }
    }
  }

  /** Waits in steps of a second at most, by the clock: timers stop while the computer sleeps. */
  async #wait(seconds: number, run: number): Promise<void> {
    const until = Date.now() + Math.max(seconds, 1) * 1000;
    for (let left = until - Date.now(); left > 0; left = until - Date.now()) {
      this.pause = {
        until,
        secondsLeft: Math.ceil(left / 1000),
        long: seconds > SHORT_WAIT_SECONDS,
      };
      await new Promise((resolve) => setTimeout(resolve, Math.min(left, 1000)));
      if (run !== this.#run) return;
    }
    this.pause = null;
  }

  async #send(item: MaterialItem, run: number): Promise<void> {
    const { detection } = item;
    const course = this.#course;
    if (detection?.status !== 'detected' || !canAdd(item) || !course) return;

    item.upload = { status: 'uploading' };
    try {
      const acquired = await acquire(detection);
      if (acquired.type !== 'file') {
        // Remote sources are not sent from here yet.
        throw new SourceError('unexpected-response');
      }
      const { serverUrl, token } = this.#session;
      // Not before the first file is at hand, not to leave an empty library.
      this.#libraryId ??= await ensureCourseLibrary(this.#session, course);
      const imported = await this.#import(item, run, this.#libraryId, {
        file: acquired.blob,
        filename: acquired.filename,
        // The activity, also when the content is outside Moodle: it is where students find it.
        sourceUrl: item.module.viewUrl,
      });
      if (!imported) return;
      await addDocuments(serverUrl, token, this.#kbId, this.#libraryId, [imported.item_id]);
      item.upload = { status: 'added' };
      item.alreadyIn = true;
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        this.#stop();
        await auth.logout(error.message);
        return;
      }
      // The library may have been deleted meanwhile: look for it again next time.
      if (error instanceof LambHttpError && error.status === 404) this.#libraryId = null;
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
      importable: null,
      alreadyIn: false,
      selected: false,
      upload: { status: 'idle' },
    }));
  }
}
