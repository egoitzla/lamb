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
  /** False when it is switched off: LAMB then refuses to chat with it. */
  enabled?: boolean;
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
  /** On the old KB server: it still answers, but takes no more documents. */
  legacy?: boolean;
}

/**
 * How far a document of a knowledge base is: its library is still converting it
 * (`importing`), waiting or being indexed (`pending`, `processing`), usable (`ready`),
 * `failed`, or `withdrawn` because the owner of the base cannot open its library any more.
 */
export type LambDocumentStatus =
  | 'importing'
  | 'pending'
  | 'processing'
  | 'ready'
  | 'failed'
  | 'withdrawn';

/** A document of a knowledge base: an item of a library. */
export interface LambKnowledgeBaseDocument {
  item_id: string;
  library_id: string;
  title: string;
  status: LambDocumentStatus;
  /** Code of what went wrong (`import_failed`, `no_access`…); null if nothing did. */
  problem: string | null;
  /** ISO 8601 in UTC, without the time zone: `2026-12-29T20:21:32.740677`. */
  added_at: string;
}

/** A file of a knowledge base on the old KB server. */
export interface LambKnowledgeBaseFile {
  id: string | number;
  filename: string;
  /** Unix timestamp in seconds */
  created_at?: number | null;
}

/**
 * A knowledge base with its content, from `/creator/knowledgebases/kb/{id}`: `documents`,
 * or `files` if it is a `legacy` one.
 */
export interface LambKnowledgeBaseDetails {
  id: string;
  name: string;
  description?: string | null;
  legacy?: boolean;
  documents?: LambKnowledgeBaseDocument[] | null;
  files?: LambKnowledgeBaseFile[] | null;
}

/** A library, as `/creator/libraries` lists it (only the fields the extension uses). */
export interface LambLibrary {
  id: string;
  /** Unique in the organization. */
  name: string;
  description: string;
  is_owner: boolean;
  is_shared: boolean;
}

/** One of the ways LAMB imports content, from `/creator/libraries/plugins`. */
export interface LambImportPlugin {
  name: string;
  /** `file`, `url`, `youtube`. */
  supported_source_types: string[];
  /** Extensions; empty for those that do not take files. */
  supported_file_types?: string[] | null;
}

/** Answer of `/creator/libraries/{id}/upload`. */
export interface LambImportResult {
  item_id: string;
  /** The library had this very file: `item_id` is the one it already had. */
  already_present: boolean;
}

/** A document of a library, from `/creator/libraries/{id}/items/{item}`. */
export interface LambLibraryItem {
  id: string;
  title: string;
  original_filename: string | null;
  status: 'pending' | 'processing' | 'ready' | 'failed';
  /** Page it was taken from; null if whoever imported it did not say. */
  source_url: string | null;
  /** Null until it is imported. */
  metadata?: {
    /** Paths in the LAMB server, not encoded. Web pages and videos have no `original`. */
    permalinks?: { original?: string | null };
  } | null;
}
