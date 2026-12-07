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

/**
 * The knowledge base list and its filters. Kept by the app while the user is logged
 * in, so going to a knowledge base and back finds the list as it was left.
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

  /** Loads the list the first time it is shown; later visits keep what was loaded. */
  ensureLoaded(session: LambSession): void {
    if (this.status === 'idle') this.load(session);
  }

  async load({ serverUrl, token }: LambSession): Promise<void> {
    const id = ++this.#lastLoad;
    this.status = 'loading';
    this.error = null;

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
      this.error = error instanceof Error ? error.message : String(error);
      this.status = 'error';
    }
  }

  resetFilters(): void {
    this.filters = { ...DEFAULT_FILTERS };
  }
}
