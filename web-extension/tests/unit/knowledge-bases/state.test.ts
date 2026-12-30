import { describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/auth.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { DEFAULT_FILTERS } from '@/lib/knowledge-bases/filter';
import { KnowledgeBasesState } from '@/lib/knowledge-bases/state.svelte';
import { mockFetch, mockFetchRoutes } from '../../helpers/fetch';
import { ASSISTANT, OWN_PRIVATE_KB, SESSION, SHARED_KB } from '../../helpers/fixtures';

const ok = (body: unknown) => ({ status: 200, body });

function mockLamb(
  assistants: { status: number; body: unknown } = ok({ assistants: [ASSISTANT], total_count: 1 }),
) {
  return mockFetchRoutes({
    '/creator/knowledgebases/user': ok({ knowledge_bases: [OWN_PRIVATE_KB] }),
    '/creator/knowledgebases/shared': ok({ knowledge_bases: [SHARED_KB] }),
    '/creator/assistant/get_assistants': assistants,
  });
}

describe('KnowledgeBasesState', () => {
  it('loads own and shared knowledge bases and which assistants use them', async () => {
    mockLamb();
    const list = new KnowledgeBasesState();
    await list.load(SESSION);

    expect(list.status).toBe('ready');
    expect(list.items.map((kb) => kb.id)).toEqual(['kb-1', 'kb-3']);
    expect(list.usage?.get('kb-3')).toEqual([ASSISTANT]);
  });

  it('still lists them when the assistants cannot be read', async () => {
    mockLamb({ status: 500, body: {} });
    const list = new KnowledgeBasesState();
    await list.load(SESSION);
    expect(list.status).toBe('ready');
    expect(list.usage).toBeNull();
  });

  it('keeps the message of a failed load', async () => {
    mockFetch(200, { kb_server_available: false });
    const list = new KnowledgeBasesState();
    await list.load(SESSION);
    expect(list.status).toBe('error');
    expect(list.error).toBe(t('errors.kbServerOffline'));
  });

  it('logs out when the session expired', async () => {
    auth.session = SESSION;
    auth.status = 'logged-in';
    mockFetch(401, {});
    await new KnowledgeBasesState().load(SESSION);
    expect(auth.status).toBe('logged-out');
    expect(auth.notice).toBe(t('errors.sessionExpired'));
  });

  it('loads only once through ensureLoaded', async () => {
    const fetch = mockLamb();
    const list = new KnowledgeBasesState();
    list.ensureLoaded(SESSION);
    list.ensureLoaded(SESSION);
    expect(list.status).toBe('loading');
    // One call to each of the three endpoints.
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('asks again in the background on refresh, keeping the list shown meanwhile', async () => {
    mockLamb();
    const list = new KnowledgeBasesState();
    await list.load(SESSION);

    // The shared knowledge base was deleted in LAMB's web.
    mockFetchRoutes({
      '/creator/knowledgebases/user': ok({ knowledge_bases: [OWN_PRIVATE_KB] }),
      '/creator/knowledgebases/shared': ok({ knowledge_bases: [] }),
      '/creator/assistant/get_assistants': ok({ assistants: [], total_count: 0 }),
    });
    list.refresh(SESSION);
    expect(list.status).toBe('ready');
    expect(list.items).toHaveLength(2);
    await vi.waitFor(() => expect(list.items.map((kb) => kb.id)).toEqual(['kb-1']));
  });

  it('keeps the list when a background refresh fails', async () => {
    mockLamb();
    const list = new KnowledgeBasesState();
    await list.load(SESSION);
    mockFetch(500, {});
    await list.load(SESSION, { background: true });
    expect(list.status).toBe('ready');
    expect(list.error).toBeNull();
    expect(list.items).toHaveLength(2);
  });

  it('does not refresh a list asked for moments ago when the panel gets the focus', async () => {
    const fetch = mockLamb();
    const list = new KnowledgeBasesState();
    await list.load(SESSION);
    list.refreshIfStale(SESSION);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('leaves a failed load for the user to retry', () => {
    const fetch = mockLamb();
    const list = new KnowledgeBasesState();
    list.status = 'error';
    list.refresh(SESSION);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows a created one at once, and is not undone by a load already under way', async () => {
    const created = { ...OWN_PRIVATE_KB, id: 'kb-9' };
    mockLamb();
    const list = new KnowledgeBasesState();
    await list.load(SESSION);
    // Asked before creating it: its answer does not have it.
    const before = list.load(SESSION, { background: true });
    mockFetchRoutes({
      '/creator/knowledgebases/user': ok({ knowledge_bases: [created, OWN_PRIVATE_KB] }),
      '/creator/knowledgebases/shared': ok({ knowledge_bases: [] }),
      '/creator/assistant/get_assistants': ok({ assistants: [], total_count: 0 }),
    });
    list.addCreated(SESSION, created);
    expect(list.status).toBe('ready');
    expect(list.items[0]).toEqual(created);
    await before;
    expect(list.items.some((kb) => kb.id === 'kb-9')).toBe(true);
    await vi.waitFor(() => expect(list.items).toHaveLength(2));
  });

  it('puts the filters back to the defaults', () => {
    const list = new KnowledgeBasesState();
    list.filters = { owner: 'shared', usedOnly: true, query: 'x' };
    list.resetFilters();
    expect(list.filters).toEqual(DEFAULT_FILTERS);
  });
});
