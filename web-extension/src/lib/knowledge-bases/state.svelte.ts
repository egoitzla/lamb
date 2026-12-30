import { fetchAllAssistants } from '../api/assistants';
import { SessionExpiredError } from '../api/errors';
import { fetchOwnedKnowledgeBases, fetchSharedKnowledgeBases } from '../api/knowledge-bases';
import { auth } from '../auth.svelte';
import type { LambKnowledgeBase, LambSession } from '../types';
import {
  DEFAULT_FILTERS,
  usageByKnowledgeBase,
  type KnowledgeBaseFilters,
  type KnowledgeBaseUsage,
} from './filter';

type Status = 'idle' | 'loading' | 'ready' | 'error';

/** A list younger than this is not asked again when the panel gets the focus back. */
const REFRESH_INTERVAL_MS = 10_000;

/**
 * The knowledge base list and its filters. Kept by the app while the user is logged
 * in, so going to a knowledge base and back finds the list and filters as they were
 * left. The list itself is asked again on every visit and when the panel gets the
 * focus back, so knowledge bases created or deleted in LAMB's web show up.
 */
export class KnowledgeBasesState {
  status = $state<Status>('idle');

  /** Own knowledge bases first, then those shared with the user. */
  items = $state.raw<LambKnowledgeBase[]>([]);

  /** Which of the user's assistants use each knowledge base; null if they could not be read. */
  usage = $state.raw<KnowledgeBaseUsage | null>(null);

  /** Message of the last failed load. */
  error = $state<string | null>(null);

  filters = $state<KnowledgeBaseFilters>({ ...DEFAULT_FILTERS });

  #lastLoad = 0;
  /** When the shown list was last asked for (ms), to space out the refreshes on focus. */
  #loadedAt = 0;

  /** Loads the list the first time it is shown; later visits keep what was loaded. */
  ensureLoaded(session: LambSession): void {
    if (this.status === 'idle') this.load(session);
  }

  /**
   * Brings the list up to date. The first time it loads it as {@link load} does;
   * once shown, it asks again in the background and keeps showing the current list
   * until the answer comes, so nothing flickers. A failed load is left for the user
   * to retry, and one in progress is not repeated.
   * @param minAge Skip it if the list was asked for less than this many ms ago.
   */
  refresh(session: LambSession, minAge = 0): void {
    if (this.status === 'idle') return this.ensureLoaded(session);
    if (this.status !== 'ready' || Date.now() - this.#loadedAt < minAge) return;
    this.load(session, { background: true });
  }

  /** {@link refresh}, unless the list was asked for in the last few seconds. */
  refreshIfStale(session: LambSession): void {
    this.refresh(session, REFRESH_INTERVAL_MS);
  }

  /**
   * @param options.background Keep showing the current list while loading, and keep
   *   it if the load fails: a failed refresh is not worth replacing a list that works.
   */
  async load(
    { serverUrl, token }: LambSession,
    { background = false }: { background?: boolean } = {},
  ): Promise<void> {
    const id = ++this.#lastLoad;
    this.#loadedAt = Date.now();
    if (!background) {
      this.status = 'loading';
      this.error = null;
    }

    // Without the assistants the list still works, only without the usage badges.
    const usage = fetchAllAssistants(serverUrl, token).then(usageByKnowledgeBase, () => null);
    try {
      const [owned, shared] = await Promise.all([
        fetchOwnedKnowledgeBases(serverUrl, token),
        fetchSharedKnowledgeBases(serverUrl, token),
      ]);
      const usageById = await usage;
      if (id !== this.#lastLoad) return;
      this.items = [...owned, ...shared];
      this.usage = usageById;
      this.status = 'ready';
    } catch (error) {
      if (id !== this.#lastLoad) return;
      if (error instanceof SessionExpiredError) {
        await auth.logout(error.message);
        return;
      }
      if (background) return;
      this.error = error instanceof Error ? error.message : String(error);
      this.status = 'error';
    }
  }

  /**
   * Shows a knowledge base the user has just created, without waiting for the list to be
   * asked again. A load under way may not have it, so a new one replaces it.
   */
  addCreated(session: LambSession, kb: LambKnowledgeBase): void {
    this.items = [kb, ...this.items];
    this.load(session, { background: this.status === 'ready' });
  }

  resetFilters(): void {
    this.filters = { ...DEFAULT_FILTERS };
  }
}
