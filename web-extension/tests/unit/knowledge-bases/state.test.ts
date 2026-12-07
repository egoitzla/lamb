import { describe, expect, it } from 'vitest';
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

  it('puts the filters back to the defaults', () => {
    const list = new KnowledgeBasesState();
    list.filters = { owner: 'shared', usedOnly: true, query: 'x' };
    list.resetFilters();
    expect(list.filters).toEqual(DEFAULT_FILTERS);
  });
});
