import { describe, expect, it } from 'vitest';
import { fetchAllAssistants, ragCollectionIds } from '@/lib/api/assistants';
import { KbServerOfflineError, LambHttpError, SessionExpiredError } from '@/lib/api/errors';
import {
  addDocuments,
  fetchIngestionPlugins,
  fetchIngestionStatus,
  fetchKnowledgeBase,
  ingestFile,
  fetchOwnedKnowledgeBases,
  fetchSharedKnowledgeBases,
  knowledgeBasesWebUrl,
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
  it('encodes the id in the detail and ingestion status URLs', async () => {
    const fetch = mockFetch(200, { id: 'a b', name: 'x', files: [] });
    await fetchKnowledgeBase(SERVER, 'tok', 'a b');
    await fetchIngestionStatus(SERVER, 'tok', 'a b');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `${SERVER}/creator/knowledgebases/kb/a%20b`,
      `${SERVER}/creator/knowledgebases/kb/a%20b/ingestion-status`,
    ]);
  });

  it('links to its page and to the list in LAMB', () => {
    expect(knowledgeBaseWebUrl(SERVER, 'kb 1')).toBe(
      `${SERVER}/knowledgebases?view=detail&id=kb+1`,
    );
    expect(knowledgeBasesWebUrl(SERVER)).toBe(`${SERVER}/knowledgebases`);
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

  it('keeps the server’s reason, e.g. for a base made before LAMB 1.0', async () => {
    mockFetch(409, { detail: 'This Knowledge Base cannot change.' });
    await expect(addDocuments(SERVER, 'tok', 'kb', 'lib', ['i'])).rejects.toMatchObject({
      status: 409,
      message: 'This Knowledge Base cannot change.',
    });
  });
});

describe('ingestion', () => {
  const SOURCE = {
    citation: 'https://moodle.example.org/mod/resource/view.php?id=76',
    provenance: {
      key: 'https://moodle.example.org|5|cm:76',
      kind: 'moodle-file' as const,
      site: 'https://moodle.example.org',
      course_id: 5,
      module_id: 76,
      title: 'Sarrera',
      source_url: 'https://moodle.example.org/mod/resource/view.php?id=76',
      filename: 'a.pdf',
      external_url: null,
      revision: '3',
      imported_at: '2026-12-20T10:00:00.000Z',
    },
  };
  const REQUEST = {
    file: new Blob(['%PDF'], { type: 'application/pdf' }),
    filename: 'a.pdf',
    plugin: 'markitdown_ingest',
    source: SOURCE,
  };

  it('lists the ingestion plugins', async () => {
    const plugins = [{ name: 'simple_ingest', description: '', kind: 'file-ingest' }];
    const fetch = mockFetch(200, { plugins });
    await expect(fetchIngestionPlugins(SERVER, 'tok')).resolves.toEqual(plugins);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${SERVER}/creator/knowledgebases/ingestion-plugins`);
  });

  it('uploads the file with its plugin, parameters, citation and provenance', async () => {
    const fetch = mockFetch(200, { status: 'processing', file_registry_id: 12 });
    await expect(
      ingestFile(SERVER, 'tok', 'kb 1', { ...REQUEST, params: { chunk_size: 1000 } }),
    ).resolves.toMatchObject({ file_registry_id: 12 });

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${SERVER}/creator/knowledgebases/kb/kb%201/plugin-ingest-file`);
    expect(init).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer tok' } });
    const body = init?.body as FormData;
    expect((body.get('file') as File).name).toBe('a.pdf');
    expect(body.get('plugin_name')).toBe('markitdown_ingest');
    expect(body.get('chunk_size')).toBe('1000');
    expect(body.get('citation')).toBe(SOURCE.citation);
    expect(JSON.parse(body.get('moodle_provenance') as string)).toEqual(SOURCE.provenance);
  });

  it.each([
    ['refused by the KB server', { status: 'error', message: 'Unsupported file' }, 'Unsupported file'],
    ['without a file id', { status: 'success' }, t('kb.ingestFailed', { filename: 'a.pdf' })],
  ])('fails when the file is %s', async (_case, body, message) => {
    mockFetch(200, body);
    await expect(ingestFile(SERVER, 'tok', 'kb', REQUEST)).rejects.toThrow(message);
  });

  it('keeps the server’s reason for an HTTP error', async () => {
    mockFetch(403, { detail: 'Only KB owner can ingest files.' });
    const error = await ingestFile(SERVER, 'tok', 'kb', REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LambHttpError);
    expect(error).toMatchObject({ status: 403, message: 'Only KB owner can ingest files.' });
  });

  it('reports the KB server as offline', async () => {
    mockFetch(503, { detail: 'KB server is not available' });
    await expect(ingestFile(SERVER, 'tok', 'kb', REQUEST)).rejects.toBeInstanceOf(
      KbServerOfflineError,
    );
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
