import { createContext } from 'svelte';
import type { ChatState } from '../chat/state.svelte';
import type { KnowledgeBasesState } from '../knowledge-bases/state.svelte';
import type { LambSession } from '../types';

/**
 * What belongs to one login, shared by the screens of the session area. It is
 * created when the area mounts and dropped when it unmounts (logout or a new
 * token), so nothing of one user reaches the next.
 */
export interface SessionContext {
  /** Kept current when the profile is refreshed with the same token. */
  readonly session: LambSession;
  /** The knowledge base list, so its filters survive going to one and back. */
  readonly knowledgeBases: KnowledgeBasesState;
  /** The open conversation, so it survives going to another screen and back. */
  readonly chat: ChatState;
}

export const [getSessionContext, setSessionContext] = createContext<SessionContext>();
