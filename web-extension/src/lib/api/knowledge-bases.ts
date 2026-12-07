/**
 * LAMB Creator Interface knowledge base endpoints.
 * Mirrors frontend/svelte-app/src/lib/services/knowledgeBaseService.js.
 */
import { KbServerOfflineError, LambHttpError } from './errors';
import { lambJson } from './http';
import { t } from '../i18n/index.svelte';
import type { LambIngestionStatus, LambKnowledgeBase, LambKnowledgeBaseDetails } from '../types';

/**
 * What these endpoints answer, with status 200 or 503, when LAMB is up but its
 * knowledge base server is not.
 */
interface KbServerOffline {
  kb_server_available: false;
}

function isOffline(payload: unknown): payload is KbServerOffline {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    (payload as Partial<KbServerOffline>).kb_server_available === false
  );
}

/** Like {@link lambJson}, turning the "KB server offline" answers into {@link KbServerOfflineError}. */
async function kbJson<T>(url: string, token: string, errorMessage: string): Promise<T> {
  let payload: T | KbServerOffline;
  try {
    payload = await lambJson<T | KbServerOffline>(url, { token, errorMessage });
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

/** Page of the knowledge base in LAMB's web interface. */
export function knowledgeBaseWebUrl(serverUrl: string, id: string): string {
  const params = new URLSearchParams({ view: 'detail', id });
  return `${serverUrl}/knowledgebases?${params}`;
}

/** LAMB's knowledge base list, where new ones are created. */
export function knowledgeBasesWebUrl(serverUrl: string): string {
  return `${serverUrl}/knowledgebases`;
}
