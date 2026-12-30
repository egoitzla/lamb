import { describe, expect, it } from 'vitest';
import { fetchAllAssistants, ragCollectionIds } from '@/lib/api/assistants';
import { KbServerOfflineError, LambHttpError, SessionExpiredError } from '@/lib/api/errors';
import {
  addDocuments,
  createKnowledgeBase,
  fetchKnowledgeBase,
  fetchOwnedKnowledgeBases,
  fetchSharedKnowledgeBases,
  knowledgeBaseWebUrl,
} from '@/lib/api/knowledge-bases';
import { t } from '@/lib/i18n/index.svelte';
import { mockFetch } from '../../helpers/fetch';
import { ASSISTANT } from '../../helpers/fixtures';

const SERVER = 'http://lamb.test';
const OFFLINE = {
  status: 'error',
  message: 'Knowledge Base server offline',
  kb_server_available: false,
};

describe('knowledge base lists', () => {
  it('marks the user’s own knowledge bases as theirs', async () => {
    const fetch = mockFetch(200, { knowledge_bases: [{ id: 'a', name: 'x', is_shared: false }] });
    await expect(fetchOwnedKnowledgeBases(SERVER, 'tok')).resolves.toEqual([
      { id: 'a', name: 'x', is_shared: false, is_owner: true },
    ]);
    expect(fetch).toHaveBeenCalledWith(
      `${SERVER}/creator/knowledgebases/user`,
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } }),
    );
  });

  it('marks those shared with the user as someone else’s', async () => {
    const fetch = mockFetch(200, {
      knowledge_bases: [{ id: 'b', name: 'y', is_shared: true, is_owner: true }],
    });
    const [kb] = await fetchSharedKnowledgeBases(SERVER, 'tok');
    expect(kb?.is_owner).toBe(false);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${SERVER}/creator/knowledgebases/shared`);
  });

  it.each([200, 503])(
    'reports the KB server as offline when LAMB says so with %i',
    async (status) => {
      mockFetch(status, OFFLINE);
      await expect(fetchOwnedKnowledgeBases(SERVER, 'tok')).rejects.toBeInstanceOf(
        KbServerOfflineError,
      );
    },
  );

  it('keeps the bases LAMB lists while the server of the old ones is offline', async () => {
    mockFetch(200, { knowledge_bases: [{ id: 'a', name: 'x' }], kb_server_available: false });
    await expect(fetchOwnedKnowledgeBases(SERVER, 'tok')).resolves.toHaveLength(1);
  });

  it('keeps other HTTP errors, with the fallback message', async () => {
    mockFetch(500, {});
    const error = await fetchSharedKnowledgeBases(SERVER, 'tok').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LambHttpError);
    expect(error).toMatchObject({ status: 500, message: t('kb.loadFailed') });
  });

  it('reports an expired session', async () => {
    mockFetch(401, { detail: 'Invalid token' });
    await expect(fetchOwnedKnowledgeBases(SERVER, 'tok')).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
  });
});

describe('one knowledge base', () => {
  it('encodes the id in its URL', async () => {
    const fetch = mockFetch(200, { id: 'a b', name: 'x', files: [] });
    await fetchKnowledgeBase(SERVER, 'tok', 'a b');
    expect(fetch.mock.calls[0]?.[0]).toBe(`${SERVER}/creator/knowledgebases/kb/a%20b`);
  });

  it('links to its page in LAMB', () => {
    expect(knowledgeBaseWebUrl(SERVER, 'kb 1')).toBe(
      `${SERVER}/knowledgebases?view=detail&id=kb+1`,
    );
  });
});

describe('createKnowledgeBase', () => {
  const NEW = { name: 'Tema 1', description: 'Listas' };

  it('sends the name and description, and returns it as the user’s, private and empty', async () => {
    const fetch = mockFetch(200, { kb_id: 'new', name: 'Tema 1', status: 'success' });
    await expect(createKnowledgeBase(SERVER, 'tok', NEW)).resolves.toMatchObject({
      ...NEW,
      id: 'new',
      is_owner: true,
      is_shared: false,
      legacy: false,
    });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${SERVER}/creator/knowledgebases`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual(NEW);
  });

  it('explains that the organization has no provider of embeddings', async () => {
    mockFetch(409, { detail: 'Your organization has no provider for embeddings.' });
    await expect(createKnowledgeBase(SERVER, 'tok', NEW)).rejects.toThrow(
      t('kb.problem.not_configured'),
    );
  });

  it('fails if LAMB does not say its id', async () => {
    mockFetch(200, { status: 'success' });
    await expect(createKnowledgeBase(SERVER, 'tok', NEW)).rejects.toThrow(t('kb.createFailed'));
  });
});

describe('addDocuments', () => {
  it('sends the items with their library and returns the base', async () => {
    const kb = { id: 'kb 1', name: 'x', documents: [{ item_id: 'i', status: 'importing' }] };
    const fetch = mockFetch(202, kb);
    await expect(addDocuments(SERVER, 'tok', 'kb 1', 'lib', ['i'])).resolves.toEqual(kb);

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${SERVER}/creator/knowledgebases/kb/kb%201/documents`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ library_id: 'lib', item_ids: ['i'] });
  });

  it('keeps the server’s reason, e.g. for a base on the old KB server', async () => {
    mockFetch(409, { detail: 'This Knowledge Base cannot change.' });
    await expect(addDocuments(SERVER, 'tok', 'kb', 'lib', ['i'])).rejects.toMatchObject({
      status: 409,
      message: 'This Knowledge Base cannot change.',
    });
  });
});

describe('fetchAllAssistants', () => {
  it('asks for pages of 100 until it has them all', async () => {
    const page = Array.from({ length: 100 }, (_, i) => ({ ...ASSISTANT, id: i }));
    const fetch = mockFetch(200, { assistants: page, total_count: 150 });
    // The mock answers 100 every time: the second page brings the total past 150.
    await expect(fetchAllAssistants(SERVER, 'tok')).resolves.toHaveLength(200);
    expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([
      `${SERVER}/creator/assistant/get_assistants?limit=100&offset=0`,
      `${SERVER}/creator/assistant/get_assistants?limit=100&offset=100`,
    ]);
  });

  it('stops on an empty page', async () => {
    const fetch = mockFetch(200, { assistants: [], total_count: 3 });
    await expect(fetchAllAssistants(SERVER, 'tok')).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledOnce();
  });
});

describe('ragCollectionIds', () => {
  it.each([
    ['kb-1, kb-3', ['kb-1', 'kb-3']],
    [' , kb-1,,', ['kb-1']],
    ['', []],
    [null, []],
  ])('%j → %j', (raw, expected) => {
    expect(ragCollectionIds({ ...ASSISTANT, RAG_collections: raw })).toEqual(expected);
  });
});
