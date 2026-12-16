/**
 * The activities of the Moodle course in the active tab, what each one is, and
 * test downloads of their content. Nothing is sent to LAMB yet.
 */
import { readCourseModulesInTab, type CourseModule } from '../moodle/course-modules';
import { readActivePageContext } from '../teacher/context';
import { acquire, detectModule, type Detection } from './detect';
import { SourceError, type FailureReason } from './types';

/** How many activities are resolved at once, not to flood Moodle with requests. */
const CONCURRENCY = 3;

export type DownloadState =
  | { status: 'idle' }
  | { status: 'loading' }
  /** `href` is an object URL of the file, or the link itself for a link. */
  | { status: 'done'; href: string; filename: string | null; size: number | null }
  | { status: 'failed'; reason: FailureReason };

export interface ResourceItem {
  module: CourseModule;
  /** Null while it is being detected. */
  detection: Detection | null;
  download: DownloadState;
}

export type PageStatus = 'loading' | 'ready' | 'not-a-course' | 'page-unreadable';

/** Runs `task` on every item, at most `limit` at a time. */
async function forEachLimited<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await task(items[next++]!);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

export class CourseResources {
  status = $state<PageStatus>('loading');
  items = $state<ResourceItem[]>([]);

  #lastLoad = 0;
  /** Object URLs of the downloads, freed when the list changes or is dropped. */
  #objectUrls = new Set<string>();

  /** Reads the course of the active tab and detects its activities. */
  async load(): Promise<void> {
    const id = ++this.#lastLoad;
    const current = () => id === this.#lastLoad;

    const page = await readActivePageContext();
    if (!current()) return;
    if (!page.ok) return this.#show(page.reason);

    let modules: CourseModule[];
    try {
      modules = await readCourseModulesInTab(page.context.tabId);
    } catch {
      if (current()) this.#show('page-unreadable');
      return;
    }
    if (!current()) return;

    this.#show('ready', modules);
    // Through `this.items`: its entries are the reactive ones.
    await forEachLimited(this.items, CONCURRENCY, async (item) => {
      const detection = await detectModule(item.module);
      if (current()) item.detection = detection;
    });
  }

  /** Downloads the content of a detected activity. */
  async download(item: ResourceItem): Promise<void> {
    const { detection } = item;
    if (detection?.status !== 'detected' || item.download.status === 'loading') return;

    item.download = { status: 'loading' };
    try {
      const acquired = await acquire(detection);
      if (acquired.type === 'url') {
        item.download = { status: 'done', href: acquired.url, filename: null, size: null };
        return;
      }
      const href = URL.createObjectURL(acquired.blob);
      this.#objectUrls.add(href);
      item.download = {
        status: 'done',
        href,
        filename: acquired.filename,
        size: acquired.blob.size,
      };
    } catch (error) {
      item.download = {
        status: 'failed',
        reason: error instanceof SourceError ? error.reason : 'unexpected-response',
      };
    }
  }

  /** Frees the downloaded files. Call when the list is no longer shown. */
  dispose(): void {
    this.#lastLoad++;
    this.#freeDownloads();
  }

  #show(status: PageStatus, modules: CourseModule[] = []): void {
    this.#freeDownloads();
    this.status = status;
    this.items = modules.map((module) => ({
      module,
      detection: null,
      download: { status: 'idle' },
    }));
  }

  #freeDownloads(): void {
    for (const href of this.#objectUrls) URL.revokeObjectURL(href);
    this.#objectUrls.clear();
  }
}
