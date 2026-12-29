/**
 * LAMB Creator Interface knowledge base endpoints.
 * Mirrors frontend/svelte-app/src/lib/services/knowledgeBaseService.js.
 */
import { KbServerOfflineError, LambHttpError } from './errors';
import { lambJson, type LambRequestOptions } from './http';
import { t } from '../i18n/index.svelte';
import type { MoodleProvenance } from '../ingestion/provenance';
import type {
  LambIngestionPlugin,
  LambIngestionStatus,
  LambIngestResult,
  LambKnowledgeBase,
  LambKnowledgeBaseDetails,
} from '../types';

/**
 * What these endpoints answer, with status 200 or 503, when LAMB is up but the server
 * of its knowledge bases is not. In a list it may come with `knowledge_bases`: since
 * LAMB 1.0 only the old ones need that server, so the rest are still listed.
 */
interface KbServerOffline {
  kb_server_available: false;
}

function isOffline(payload: unknown): payload is KbServerOffline {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    (payload as Partial<KbServerOffline>).kb_server_available === false &&
    !('knowledge_bases' in payload)
  );
}

/** Like {@link lambJson}, turning the "KB server offline" answers into {@link KbServerOfflineError}. */
async function kbJson<T>(
  url: string,
  token: string,
  errorMessage: string,
  request: Pick<LambRequestOptions, 'method' | 'body' | 'json'> = {},
): Promise<T> {
  let payload: T | KbServerOffline;
  try {
    payload = await lambJson<T | KbServerOffline>(url, { ...request, token, errorMessage });
  } catch (error) {
    if (error instanceof LambHttpError && error.status === 503) throw new KbServerOfflineError();
    throw error;
  }
  if (isOffline(payload)) throw new KbServerOfflineError();
  return payload;
}

/** The user's own knowledge bases. */
export async function fetchOwnedKnowledgeBases(
  serverUrl: string,
  token: string,
): Promise<LambKnowledgeBase[]> {
  const { knowledge_bases } = await kbJson<{ knowledge_bases: LambKnowledgeBase[] }>(
    `${serverUrl}/creator/knowledgebases/user`,
    token,
    t('kb.loadFailed'),
  );
  return knowledge_bases.map((kb) => ({ ...kb, is_owner: true }));
}

/** Knowledge bases other users of the organization share with the user. */
export async function fetchSharedKnowledgeBases(
  serverUrl: string,
  token: string,
): Promise<LambKnowledgeBase[]> {
  const { knowledge_bases } = await kbJson<{ knowledge_bases: LambKnowledgeBase[] }>(
    `${serverUrl}/creator/knowledgebases/shared`,
    token,
    t('kb.loadFailed'),
  );
  return knowledge_bases.map((kb) => ({ ...kb, is_owner: false }));
}

/** One knowledge base with its documents. */
export function fetchKnowledgeBase(
  serverUrl: string,
  token: string,
  id: string,
): Promise<LambKnowledgeBaseDetails> {
  return kbJson<LambKnowledgeBaseDetails>(
    `${serverUrl}/creator/knowledgebases/kb/${encodeURIComponent(id)}`,
    token,
    t('kb.detailLoadFailed'),
  );
}

/**
 * Adds documents of a library to one of the user's knowledge bases, which indexes them in
 * the background. There is no need to wait for their import: until it ends they are
 * `importing`. A document already there stays as it is, and a failed one is tried again.
 * @param itemIds Items of that library, 200 at most.
 * @returns The knowledge base with all its documents.
 */
export function addDocuments(
  serverUrl: string,
  token: string,
  kbId: string,
  libraryId: string,
  itemIds: readonly string[],
): Promise<LambKnowledgeBaseDetails> {
  return kbJson<LambKnowledgeBaseDetails>(
    `${serverUrl}/creator/knowledgebases/kb/${encodeURIComponent(kbId)}/documents`,
    token,
    t('kb.addDocumentsFailed'),
    { method: 'POST', json: { library_id: libraryId, item_ids: itemIds } },
  );
}

/** How many ingestion jobs of the knowledge base are pending, processing, done or failed. */
export function fetchIngestionStatus(
  serverUrl: string,
  token: string,
  id: string,
): Promise<LambIngestionStatus> {
  return kbJson<LambIngestionStatus>(
    `${serverUrl}/creator/knowledgebases/kb/${encodeURIComponent(id)}/ingestion-status`,
    token,
    t('kb.detailLoadFailed'),
  );
}

/** The ingestion plugins of the KB server, with the file types each one takes. */
export async function fetchIngestionPlugins(
  serverUrl: string,
  token: string,
): Promise<LambIngestionPlugin[]> {
  const { plugins } = await kbJson<{ plugins: LambIngestionPlugin[] }>(
    `${serverUrl}/creator/knowledgebases/ingestion-plugins`,
    token,
    t('kb.pluginsLoadFailed'),
  );
  return plugins;
}

/** A file to add to a knowledge base, and where it comes from. */
export interface IngestFileRequest {
  file: Blob;
  filename: string;
  /** Name of a `file-ingest` plugin, e.g. `markitdown_ingest`. */
  plugin: string;
  /** Plugin parameters (`chunk_size`…); the plugin's defaults apply to those left out. */
  params?: Record<string, string | number | boolean>;
  /**
   * Where the content comes from. Required: the KB server keeps it with every chunk,
   * so answers can link to the Moodle activity and a later update can find the file.
   */
  source: { citation: string; provenance: MoodleProvenance };
}

/**
 * Uploads a file to one of the user's knowledge bases. The KB server takes it and
 * ingests it in the background: follow it with {@link fetchIngestionStatus}.
 * Only the owner of a knowledge base can add files to it.
 */
export async function ingestFile(
  serverUrl: string,
  token: string,
  kbId: string,
  request: IngestFileRequest,
): Promise<LambIngestResult> {
  const body = new FormData();
  // As a File, so its name travels with it everywhere (not every FormData applies the
  // third argument of `append`); the KB server takes the file type from that name.
  body.append('file', new File([request.file], request.filename, { type: request.file.type }));
  body.append('plugin_name', request.plugin);
  for (const [key, value] of Object.entries(request.params ?? {})) body.append(key, String(value));
  body.append('citation', request.source.citation);
  // The plugins read it as JSON text.
  body.append('moodle_provenance', JSON.stringify(request.source.provenance));

  const errorMessage = t('kb.ingestFailed', { filename: request.filename });
  const result = await kbJson<Partial<LambIngestResult>>(
    `${serverUrl}/creator/knowledgebases/kb/${encodeURIComponent(kbId)}/plugin-ingest-file`,
    token,
    errorMessage,
    { method: 'POST', body },
  );
  // LAMB answers 200 with `status: "error"` when the KB server refuses the file, and
  // without a file id the file cannot be followed: report both as failures.
  if (result.status === 'error' || typeof result.file_registry_id !== 'number') {
    throw new Error(result.message || errorMessage);
  }
  return result as LambIngestResult;
}

/** Page of the knowledge base in LAMB's web interface. */
export function knowledgeBaseWebUrl(serverUrl: string, id: string): string {
  const params = new URLSearchParams({ view: 'detail', id });
  return `${serverUrl}/knowledgebases?${params}`;
}

/** LAMB's knowledge base list, where new ones are created. */
export function knowledgeBasesWebUrl(serverUrl: string): string {
  return `${serverUrl}/knowledgebases`;
}
