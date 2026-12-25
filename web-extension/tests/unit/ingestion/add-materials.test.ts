import { describe, expect, it } from 'vitest';
import { auth } from '@/lib/auth.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { AddMaterials, canAdd } from '@/lib/ingestion/add-materials.svelte';
import { SESSION } from '../../helpers/fixtures';
import { courseSectionHtml, fakeExecuteScript, loadPage, stubActiveTab } from '../../helpers/moodle';
import {
  linkPageHtml,
  LOGIN_URL,
  mockMoodleFetch,
  PDF_FILE_URL,
  PDF_HEADERS,
  type MoodleAnswer,
} from '../../helpers/moodle-fetch';

const COURSE_URL = 'https://moodle.example.org/course/view.php?id=5';
const KB = 'kb-1';

const PLUGINS = [
  { name: 'markitdown_ingest', description: '', kind: 'file-ingest', supported_file_types: ['pdf'] },
  { name: 'simple_ingest', description: '', kind: 'file-ingest', supported_file_types: ['txt'] },
];

const json = (body: unknown, status = 200): MoodleAnswer => ({
  status,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

function loadCourse() {
  loadPage({
    content: courseSectionHtml([
      { cmid: 76, modname: 'resource', name: 'Python sarrera', fileIcon: 'pdf' },
      { cmid: 81, modname: 'forum', name: 'Albisteak' },
    ]),
  });
  stubActiveTab(COURSE_URL);
  fakeExecuteScript();
}

interface Server {
  /** What LAMB answers to the upload. */
  ingest?: MoodleAnswer;
  /** What Moodle answers to the download. */
  download?: MoodleAnswer;
  plugins?: unknown[];
  files?: { id: number; filename: string }[];
}

/** One `fetch` for both sides: LAMB at `SESSION.serverUrl`, Moodle anywhere else. */
function serve({
  ingest = json({ status: 'processing', file_registry_id: 7 }),
  download = { headers: { 'content-type': 'application/pdf' }, body: '%PDF' },
  plugins = PLUGINS,
  files = [],
}: Server = {}) {
  return mockMoodleFetch((url, init) => {
    if (url.startsWith(SESSION.serverUrl)) {
      const { pathname } = new URL(url);
      if (pathname.endsWith('/ingestion-plugins')) return json({ plugins });
      if (pathname.endsWith('/plugin-ingest-file')) return ingest;
      if (pathname.endsWith(`/kb/${KB}`)) return json({ id: KB, name: 'x', files });
      return json({ detail: 'Not Found' }, 404);
    }
    return init?.method === 'HEAD' ? { url: PDF_FILE_URL, headers: PDF_HEADERS } : download;
  });
}

async function loaded(server?: Server) {
  loadCourse();
  const fetch = serve(server);
  const materials = new AddMaterials(SESSION, KB);
  await materials.load();
  return { materials, fetch };
}

const ingestCalls = (fetch: ReturnType<typeof serve>) =>
  fetch.mock.calls.filter(([url]) => String(url).endsWith('/plugin-ingest-file'));

describe('AddMaterials', () => {
  it('lists the course activities, with the plugin LAMB would use for each', async () => {
    const { materials } = await loaded();
    expect(materials.status).toBe('ready');
    const [pdf, forum] = materials.items;
    expect(canAdd(pdf!)).toBe(true);
    expect(pdf!.plugin).toMatchObject({ status: 'resolved', plugin: { name: 'markitdown_ingest' } });
    expect(canAdd(forum!)).toBe(false);
  });

  it('cannot add a file no plugin of the server takes', async () => {
    const { materials } = await loaded({ plugins: [PLUGINS[1]] });
    expect(materials.items[0]!.plugin).toMatchObject({ status: 'unavailable' });
    expect(canAdd(materials.items[0]!)).toBe(false);
  });

  it('flags files the knowledge base already has', async () => {
    const { materials } = await loaded({ files: [{ id: 1, filename: 'Python sarrera.pdf' }] });
    expect(materials.items[0]!.alreadyIn).toBe(true);
  });

  it('selects only what can be added', async () => {
    const { materials } = await loaded();
    materials.selectAll(true);
    expect(materials.selected.map((item) => item.module.cmid)).toEqual([76]);
    materials.toggle(materials.items[1]!);
    expect(materials.items[1]!.selected).toBe(false);
    materials.selectAll(false);
    expect(materials.selected).toEqual([]);
  });

  it('sends the picked file to the knowledge base with its source', async () => {
    const { materials, fetch } = await loaded();
    materials.toggle(materials.items[0]!);
    await materials.add();

    expect(materials.phase).toBe('done');
    expect(materials.items[0]!.upload).toEqual({ status: 'added' });
    const [[url, init]] = ingestCalls(fetch) as [[string, RequestInit]];
    expect(url).toBe(`${SESSION.serverUrl}/creator/knowledgebases/kb/${KB}/plugin-ingest-file`);
    const body = init.body as FormData;
    expect(body.get('plugin_name')).toBe('markitdown_ingest');
    expect((body.get('file') as File).name).toBe('Python sarrera.pdf');
    expect(body.get('citation')).toBe('https://moodle.example.org/mod/resource/view.php?id=76');
    expect(JSON.parse(body.get('moodle_provenance') as string)).toMatchObject({
      key: 'https://moodle.example.org|5|cm:76',
      revision: '3',
    });
  });

  describe('with a Google document', () => {
    const DOC = 'https://docs.google.com/document/d/1abcdefghijklmnopqrstuvwxyz';

    async function loadedWithDoc(exported: MoodleAnswer, files: unknown[] = []) {
      loadPage({
        content: courseSectionHtml([{ cmid: 80, modname: 'url', name: 'Apunteak' }]),
      });
      stubActiveTab(COURSE_URL);
      fakeExecuteScript();
      const plugins = [{ ...PLUGINS[0], supported_file_types: ['docx'] }];
      const fetch = mockMoodleFetch((url) => {
        if (url.startsWith(DOC)) return exported;
        if (!url.startsWith(SESSION.serverUrl)) return { body: linkPageHtml(`${DOC}/edit`) };
        if (url.endsWith('/ingestion-plugins')) return json({ plugins });
        if (url.endsWith('/plugin-ingest-file')) {
          return json({ status: 'processing', file_registry_id: 7 });
        }
        return json({ id: KB, name: 'x', files });
      });
      const materials = new AddMaterials(SESSION, KB);
      await materials.load();
      return { materials, fetch };
    }

    const TITLE = { 'content-disposition': `attachment; filename*=UTF-8''1.%20gaia.docx` };

    it('sends it as an Office file with its name in Google', async () => {
      const { materials, fetch } = await loadedWithDoc({ headers: TITLE, body: 'PK' });
      expect(canAdd(materials.items[0]!)).toBe(true);
      materials.selectAll(true);
      await materials.add();

      expect(materials.items[0]!.upload).toEqual({ status: 'added' });
      const body = ingestCalls(fetch)[0]![1]!.body as FormData;
      expect((body.get('file') as File).name).toBe('1. gaia.docx');
      expect(JSON.parse(body.get('moodle_provenance') as string)).toMatchObject({
        key: 'https://moodle.example.org|5|cm:80',
        kind: 'google-docs',
        external_url: `${DOC}/edit`,
      });
    });

    it('flags it when the knowledge base already has it', async () => {
      const { materials } = await loadedWithDoc({ headers: TITLE }, [
        { id: 1, filename: '1. gaia.docx' },
      ]);
      expect(materials.items[0]!.alreadyIn).toBe(true);
    });

    it('cannot be picked when it is not public', async () => {
      const { materials } = await loadedWithDoc({ status: 401 });
      expect(materials.items[0]!.detection).toEqual({
        status: 'failed',
        reason: 'not-available',
        kind: 'google-docs',
      });
      expect(canAdd(materials.items[0]!)).toBe(false);
    });
  });

  it('keeps LAMB’s reason when it refuses a file, and sends it again on retry', async () => {
    const { materials, fetch } = await loaded({
      ingest: json({ detail: 'Only KB owner can ingest files.' }, 403),
    });
    materials.toggle(materials.items[0]!);
    await materials.add();
    expect(materials.items[0]!.upload).toEqual({
      status: 'failed',
      reason: null,
      message: 'Only KB owner can ingest files.',
    });

    serve();
    await materials.retry(materials.items[0]!);
    expect(materials.items[0]!.upload).toEqual({ status: 'added' });
    expect(ingestCalls(fetch)).toHaveLength(1);
  });

  it('says when the Moodle session is over, without sending anything to LAMB', async () => {
    const { materials, fetch } = await loaded({ download: { url: LOGIN_URL, body: '<html>' } });
    materials.toggle(materials.items[0]!);
    await materials.add();
    expect(materials.items[0]!.upload).toMatchObject({ status: 'failed', reason: 'login-required' });
    expect(ingestCalls(fetch)).toHaveLength(0);
  });

  it('logs out when the LAMB session expired', async () => {
    auth.session = SESSION;
    auth.status = 'logged-in';
    const { materials } = await loaded({ ingest: json({ detail: 'Invalid token' }, 401) });
    materials.toggle(materials.items[0]!);
    await materials.add();
    expect(auth.status).toBe('logged-out');
    expect(auth.notice).toBe(t('errors.sessionExpired'));
  });

  it('keeps the list while the materials are being added', async () => {
    const { materials } = await loaded();
    materials.toggle(materials.items[0]!);
    const adding = materials.add();
    expect(materials.phase).toBe('adding');
    stubActiveTab('https://example.org/');
    await materials.load();
    expect(materials.items).toHaveLength(2);
    await adding;
  });

  it('tells when the active tab is not a course', async () => {
    stubActiveTab('https://example.org/');
    const materials = new AddMaterials(SESSION, KB);
    await materials.load();
    expect(materials.status).toBe('not-a-course');
  });

  it('tells when the server’s plugins cannot be read', async () => {
    loadCourse();
    mockMoodleFetch((url) => (url.startsWith(SESSION.serverUrl) ? json({}, 500) : {}));
    const materials = new AddMaterials(SESSION, KB);
    await materials.load();
    expect(materials.status).toBe('error');
    expect(materials.error).toBe(t('kb.pluginsLoadFailed'));
  });
});
