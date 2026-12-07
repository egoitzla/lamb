/** Shared types. This file has no runtime code. */

export interface LambUser {
  name: string;
  email: string;
  user_id: number;
  role: string;
  user_type: 'creator' | 'end_user';
  organization_role: string | null;
  launch_url: string;
}

export interface LambSession {
  /** Normalized LAMB base URL, e.g. `http://localhost:9099` */
  serverUrl: string;
  /** Bearer token returned by `/creator/login` */
  token: string;
  user: LambUser;
}

/** An assistant as listed by `/creator/assistant/get_assistants` (only the fields the extension uses). */
export interface LambAssistant {
  id: number;
  /** Stored with a `<user id>_` prefix; see `assistantDisplayName`. */
  name: string;
  description: string | null;
  /** Published assistants can be added to Moodle as LTI activities. */
  published: boolean;
  published_at: number | null;
  /** Unix timestamps in seconds */
  created_at?: number | null;
  updated_at?: number | null;
  /** Comma-separated ids of the knowledge bases the assistant answers from. */
  RAG_collections?: string | null;
}

export interface LambAssistantPage {
  assistants: LambAssistant[];
  total_count: number;
}

/**
 * A knowledge base as listed by `/creator/knowledgebases/user` and `/shared`
 * (only the fields the extension uses).
 */
export interface LambKnowledgeBase {
  /** Id in LAMB's registry, the one assistants keep in `RAG_collections`. */
  id: string;
  /** Machine name as LAMB stores it, e.g. `apuntes_python`. */
  name: string;
  description?: string | null;
  /** True for the user's own knowledge bases, false for those shared with them. */
  is_owner: boolean;
  /** For an own knowledge base: whether the rest of the organization can use it. */
  is_shared: boolean;
  /** Name of the owner of a knowledge base shared with the user; null for own ones. */
  shared_by?: string | null;
}

/** A document of a knowledge base, as `/creator/knowledgebases/kb/{id}` lists it. */
export interface LambKnowledgeBaseFile {
  id: string | number;
  filename: string;
  /** Unix timestamp in seconds */
  created_at?: number | null;
}

/** A knowledge base with its documents, from `/creator/knowledgebases/kb/{id}`. */
export interface LambKnowledgeBaseDetails {
  id: string;
  name: string;
  description?: string | null;
  files?: LambKnowledgeBaseFile[] | null;
}

/** Ingestion jobs of a knowledge base by status, from `…/kb/{id}/ingestion-status`. */
export interface LambIngestionStatus {
  total_jobs?: number;
  /** Count per status: `pending`, `processing`, `completed`, `failed`… */
  by_status?: Record<string, number>;
}
