/**
 * LAMB Creator Interface knowledge base endpoints.
 * Mirrors frontend/svelte-app/src/lib/services/knowledgeBaseService.js.
 */
import { KbServerOfflineError, LambHttpError } from './errors';
import { lambJson, type LambRequestOptions } from './http';
import { t } from '../i18n/index.svelte';
import type { LambKnowledgeBase, LambKnowledgeBaseDetails } from '../types';

/**
 * What these endpoints answer, with status 200 or 503, when LAMB is up but its
 * knowledge bases are not. In a list it may come with `knowledge_bases`: then only the
 * old KB server is down, which the "legacy" ones need, and the rest are still listed.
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
  request: Pick<LambRequestOptions, 'method' | 'json'> = {},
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
 * Creates an empty knowledge base, which only the user sees until they share it in LAMB.
 * Rejects when the organization has no provider of embeddings: LAMB creates none without it.
 */
export async function createKnowledgeBase(
  serverUrl: string,
  token: string,
  { name, description }: { name: string; description: string },
): Promise<LambKnowledgeBase> {
  let created: { kb_id?: string };
  try {
    created = await kbJson(`${serverUrl}/creator/knowledgebases`, token, t('kb.createFailed'), {
      method: 'POST',
      json: { name, description },
    });
  } catch (error) {
    // The only conflict there is when creating. LAMB explains it in English.
    if (error instanceof LambHttpError && error.status === 409) {
      throw new Error(t('kb.problem.not_configured'));
    }
    throw error;
  }
  // Without its id nothing can be added to it.
  if (!created.kb_id) throw new Error(t('kb.createFailed'));
  return {
    id: created.kb_id,
    name,
    description,
    is_owner: true,
    is_shared: false,
    shared_by: null,
    legacy: false,
  };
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

/** Page of the knowledge base in LAMB's web interface. */
export function knowledgeBaseWebUrl(serverUrl: string, id: string): string {
  const params = new URLSearchParams({ view: 'detail', id });
  return `${serverUrl}/knowledgebases?${params}`;
}
