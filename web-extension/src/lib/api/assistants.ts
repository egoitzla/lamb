/**
 * LAMB Creator Interface assistant endpoints.
 * Mirrors frontend/svelte-app/src/lib/services/assistantService.js.
 */
import { lambJson } from './http';
import { t } from '../i18n/index.svelte';
import type { LambAssistant, LambAssistantPage } from '../types';

/** Page size used by the side panel; the endpoint accepts up to 100. */
export const ASSISTANTS_PAGE_SIZE = 20;

/** Fetches one page of the assistants owned by the token's owner. */
export function fetchAssistants(
  serverUrl: string,
  token: string,
  offset = 0,
  limit = ASSISTANTS_PAGE_SIZE,
): Promise<LambAssistantPage> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return lambJson<LambAssistantPage>(`${serverUrl}/creator/assistant/get_assistants?${params}`, {
    token,
    errorMessage: t('assistants.loadFailed'),
  });
}

/** Strips the `<user id>_` prefix LAMB stores in assistant names. */
export function assistantDisplayName(name: string): string {
  return name.replace(/^\d+_/, '');
}

/** The name as a title: LAMB stores the spaces of assistant names as underscores. */
export function assistantTitle(name: string): string {
  return assistantDisplayName(name).replace(/_+/g, ' ').trim();
}

/** Every assistant of the token's owner, asked for in pages of the largest size allowed. */
export async function fetchAllAssistants(
  serverUrl: string,
  token: string,
): Promise<LambAssistant[]> {
  const assistants: LambAssistant[] = [];
  for (;;) {
    const page = await fetchAssistants(serverUrl, token, assistants.length, 100);
    assistants.push(...page.assistants);
    if (page.assistants.length === 0 || assistants.length >= page.total_count) return assistants;
  }
}

/** Ids of the knowledge bases an assistant answers from. */
export function ragCollectionIds(assistant: LambAssistant): string[] {
  return (assistant.RAG_collections ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

/**
 * The assistants the token's owner can offer in the chat: theirs that are published and
 * not switched off. Those shared with them are left out, as LAMB does not tell which of
 * them are published.
 */
export async function fetchPublishedAssistants(
  serverUrl: string,
  token: string,
): Promise<LambAssistant[]> {
  const assistants = await fetchAllAssistants(serverUrl, token);
  return assistants.filter(({ published, enabled }) => published && enabled !== false);
}
