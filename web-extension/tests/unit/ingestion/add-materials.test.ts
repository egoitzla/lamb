import { afterEach, describe, expect, it, vi } from 'vitest';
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

const LIBRARY = {
  id: 'lib-1',
  name: 'Python',
  description: 'https://moodle.example.org/course/view.php?id=5',
  is_owner: true,
};

const importers = (...types: string[]) => ({
  plugins: [{ name: 'x', supported_source_types: ['file'], supported_file_types: types }],
});

/** A document of the knowledge base, which is the item `id` of the library. */
const document = (id: string) => ({
  item_id: id,
  library_id: 'lib-1',
  title: id,
  status: 'ready',
  problem: null,
  added_at: '2026-12-29T10:00:00',
});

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
  /** What LAMB answers to the upload to the library; a function to change its mind. */
  upload?: MoodleAnswer | (() => MoodleAnswer);
  /** What LAMB answers when the document is added to the base. */
  add?: MoodleAnswer;
  /** What Moodle answers to the download. */
  download?: MoodleAnswer;
  /** File types LAMB imports. */
  types?: string[];
  libraries?: unknown[];
  /** Page each document of the knowledge base comes from, by its item id. */
  sources?: Record<string, string>;
}

/** What LAMB answers to a request, or null if it is not for LAMB. */
function lambAnswer(url: string, init: RequestInit | undefined, server: Server) {
  if (!url.startsWith(SESSION.serverUrl)) return null;
  const {
    upload = json({ item_id: 'item-1', already_present: false }),
    add = json({ id: KB, name: 'x', documents: [document('item-1')] }, 202),
    types = ['pdf', 'docx'],
    libraries = [LIBRARY],
    sources = {},
  } = server;
  const { pathname } = new URL(url);
  const item = /\/items\/(.+)$/.exec(pathname)?.[1];
  if (item) return json({ id: item, source_url: sources[item], original_filename: 'a.pdf' });
  if (pathname.endsWith('/libraries/plugins')) return json(importers(...types));
  if (pathname.endsWith('/upload')) return typeof upload === 'function' ? upload() : upload;
  if (pathname.endsWith('/documents')) return add;
  if (pathname.endsWith('/libraries')) {
    return json(init?.method === 'POST' ? { ...LIBRARY, id: 'lib-new' } : { libraries });
  }
  if (pathname.endsWith(`/kb/${KB}`)) {
    return json({ id: KB, name: 'x', legacy: false, documents: Object.keys(sources).map(document) });
  }
  return json({ detail: 'Not Found' }, 404);
}

/** One `fetch` for both sides: LAMB at `SESSION.serverUrl`, Moodle anywhere else. */
function serve(server: Server = {}) {
  const { download = { headers: { 'content-type': 'application/pdf' }, body: '%PDF' } } = server;
  return mockMoodleFetch(
    (url, init) =>
      lambAnswer(url, init, server) ??
      (init?.method === 'HEAD' ? { url: PDF_FILE_URL, headers: PDF_HEADERS } : download),
  );
}

async function loaded(server?: Server) {
  loadCourse();
  const fetch = serve(server);
  const materials = new AddMaterials(SESSION, KB);
  await materials.load();
  return { materials, fetch };
}

/** The requests that change something in LAMB, in order: `[path, body]`. */
const sentToLamb = (fetch: ReturnType<typeof serve>) =>
  fetch.mock.calls
    .filter(([url, init]) => String(url).startsWith(SESSION.serverUrl) && init?.method === 'POST')
    .map(([url, init]) => [new URL(String(url)).pathname, init!.body] as const);

describe('AddMaterials', () => {
  it('lists the course activities, and which ones can be added', async () => {
    const { materials } = await loaded();
    expect(materials.status).toBe('ready');
    const [pdf, forum] = materials.items;
    expect(canAdd(pdf!)).toBe(true);
    expect(canAdd(forum!)).toBe(false);
  });

  it('cannot add a file of a type the server does not import', async () => {
    const { materials } = await loaded({ types: ['txt'] });
    expect(materials.items[0]!.importable).toBe(false);
    expect(canAdd(materials.items[0]!)).toBe(false);
  });

  it('flags the activities the knowledge base already has', async () => {
    const { materials } = await loaded({
      sources: { a: 'https://moodle.example.org/mod/resource/view.php?id=76' },
    });
    expect(materials.items[0]!.alreadyIn).toBe(true);
    // It can still be added, e.g. because the teacher has replaced the file.
    expect(canAdd(materials.items[0]!)).toBe(true);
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

  it('imports the picked file into the library of the course and adds it to the base', async () => {
    const { materials, fetch } = await loaded();
    materials.toggle(materials.items[0]!);
    await materials.add();

    expect(materials.phase).toBe('done');
    expect(materials.items[0]!.upload).toEqual({ status: 'added' });
    const [upload, add, ...rest] = sentToLamb(fetch);
    expect(rest).toEqual([]);
    expect(upload![0]).toBe('/creator/libraries/lib-1/upload');
    const form = upload![1] as FormData;
    expect((form.get('file') as File).name).toBe('Python sarrera.pdf');
    expect(form.get('source_url')).toBe('https://moodle.example.org/mod/resource/view.php?id=76');
    expect(add![0]).toBe(`/creator/knowledgebases/kb/${KB}/documents`);
    expect(JSON.parse(add![1] as string)).toEqual({ library_id: 'lib-1', item_ids: ['item-1'] });
  });

  it('creates the library of the course the first time', async () => {
    const { materials, fetch } = await loaded({ libraries: [] });
    materials.toggle(materials.items[0]!);
    await materials.add();
    expect(sentToLamb(fetch).map(([path]) => path)).toEqual([
      '/creator/libraries',
      '/creator/libraries/lib-new/upload',
      `/creator/knowledgebases/kb/${KB}/documents`,
    ]);
  });

  describe('with a Google document', () => {
    const DOC = 'https://docs.google.com/document/d/1abcdefghijklmnopqrstuvwxyz';

    async function loadedWithDoc(exported: MoodleAnswer) {
      loadPage({
        content: courseSectionHtml([{ cmid: 80, modname: 'url', name: 'Apunteak' }]),
      });
      stubActiveTab(COURSE_URL);
      fakeExecuteScript();
      const fetch = mockMoodleFetch((url, init) =>
        url.startsWith(DOC)
          ? exported
          : (lambAnswer(url, init, {}) ?? { body: linkPageHtml(`${DOC}/edit`) }),
      );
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
      const form = sentToLamb(fetch)[0]![1] as FormData;
      expect((form.get('file') as File).name).toBe('1. gaia.docx');
      // The activity, not the document: it is where students find it.
      expect(form.get('source_url')).toBe('https://moodle.example.org/mod/url/view.php?id=80');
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

  it.each([
    ['the import', { upload: json({ detail: 'Not now.' }, 403) }],
    ['the base', { add: json({ detail: 'Not now.' }, 403) }],
  ])('keeps LAMB’s reason when %s refuses a file, and sends it again on retry', async (_, server) => {
    const { materials } = await loaded(server);
    materials.toggle(materials.items[0]!);
    await materials.add();
    expect(materials.items[0]!.upload).toEqual({
      status: 'failed',
      reason: null,
      message: 'Not now.',
    });

    const fetch = serve();
    await materials.retry(materials.items[0]!);
    expect(materials.items[0]!.upload).toEqual({ status: 'added' });
    expect(sentToLamb(fetch)).toHaveLength(2);
  });

  it('looks for the library again on retry if it was deleted meanwhile', async () => {
    const { materials } = await loaded({ upload: json({ detail: 'Library not found' }, 404) });
    materials.toggle(materials.items[0]!);
    await materials.add();
    const fetch = serve({ libraries: [] });
    await materials.retry(materials.items[0]!);
    expect(sentToLamb(fetch)[0]![0]).toBe('/creator/libraries');
    expect(materials.items[0]!.upload).toEqual({ status: 'added' });
  });

  describe('at LAMB’s limit of imports', () => {
    const IMPORTED = json({ item_id: 'item-1', already_present: false });
    const limited = (seconds: number) =>
      json({ detail: `Library import limit reached. Retry in ${seconds} seconds.` }, 429);

    afterEach(() => {
      vi.useRealTimers();
    });

    /** Two PDFs being added, with LAMB's answers to the uploads in order (then it accepts). */
    async function adding(...answers: MoodleAnswer[]) {
      loadPage({
        content: courseSectionHtml([
          { cmid: 76, modname: 'resource', name: 'A', fileIcon: 'pdf' },
          { cmid: 77, modname: 'resource', name: 'B', fileIcon: 'pdf' },
        ]),
      });
      stubActiveTab(COURSE_URL);
      fakeExecuteScript();
      const fetch = serve({ upload: () => answers.shift() ?? IMPORTED });
      const materials = new AddMaterials(SESSION, KB);
      await materials.load();
      materials.selectAll(true);
      vi.useFakeTimers();
      const done = materials.add();
      await vi.advanceTimersByTimeAsync(0);
      return { materials, fetch, done };
    }

    const uploads = (fetch: ReturnType<typeof serve>) =>
      sentToLamb(fetch).filter(([path]) => path.endsWith('/upload')).length;
    const statuses = (materials: AddMaterials) => materials.items.map((item) => item.upload.status);

    it('waits as long as LAMB says, counting down, and goes on by itself', async () => {
      const { materials, fetch, done } = await adding(IMPORTED, limited(40));
      expect(statuses(materials)).toEqual(['added', 'waiting']);
      expect(materials.pause).toMatchObject({ secondsLeft: 40, long: false });

      await vi.advanceTimersByTimeAsync(39_000);
      expect(materials.pause?.secondsLeft).toBe(1);
      expect(uploads(fetch)).toBe(2);

      await vi.advanceTimersByTimeAsync(1_000);
      await done;
      expect(materials.pause).toBeNull();
      expect(materials.phase).toBe('done');
      expect(statuses(materials)).toEqual(['added', 'added']);
      expect(uploads(fetch)).toBe(3);
      // One download each: the one that waited is not downloaded again.
      const downloads = fetch.mock.calls.filter(
        ([url, init]) => String(url) === PDF_FILE_URL && init?.method !== 'HEAD',
      );
      expect(downloads).toHaveLength(2);
    });

    it('waits again if colleagues used up the turn, also without knowing how long', async () => {
      const { materials, done } = await adding(limited(5), json({ detail: 'Slow down' }, 429));
      await vi.advanceTimersByTimeAsync(5_000);
      expect(materials.pause?.secondsLeft).toBe(30);
      await vi.advanceTimersByTimeAsync(30_000);
      await done;
      expect(statuses(materials)).toEqual(['added', 'added']);
    });

    it('goes on at once if the computer slept through the wait', async () => {
      const { materials, done } = await adding(limited(600));
      vi.setSystemTime(Date.now() + 3_600_000);
      await vi.advanceTimersByTimeAsync(1_000);
      await done;
      expect(statuses(materials)).toEqual(['added', 'added']);
    });

    it('can be left for later, and then sends the rest', async () => {
      const { materials, fetch, done } = await adding(IMPORTED, limited(1800));
      expect(materials.pause?.long).toBe(true);
      materials.stopWaiting();
      expect(materials.phase).toBe('done');
      expect(materials.items[1]!.upload).toEqual({
        status: 'failed',
        reason: null,
        message: t('add.notSent'),
      });

      // At once, before the old wait notices: it must not send anything on its own.
      const again = materials.retryFailed();
      await vi.advanceTimersByTimeAsync(5_000);
      await Promise.all([done, again]);
      expect(statuses(materials)).toEqual(['added', 'added']);
      expect(uploads(fetch)).toBe(3);
    });

    it('sends nothing more once the screen is left', async () => {
      const { materials, fetch, done } = await adding(limited(5));
      materials.dispose();
      await vi.advanceTimersByTimeAsync(60_000);
      await done;
      expect(uploads(fetch)).toBe(1);
      expect(materials.pause).toBeNull();
    });
  });

  it('says when the Moodle session is over, without sending anything to LAMB', async () => {
    const { materials, fetch } = await loaded({ download: { url: LOGIN_URL, body: '<html>' } });
    materials.toggle(materials.items[0]!);
    await materials.add();
    expect(materials.items[0]!.upload).toMatchObject({ status: 'failed', reason: 'login-required' });
    expect(sentToLamb(fetch)).toEqual([]);
  });

  it('logs out when the LAMB session expired', async () => {
    auth.session = SESSION;
    auth.status = 'logged-in';
    const { materials } = await loaded({ upload: json({ detail: 'Invalid token' }, 401) });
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

  it('tells when the types the server imports cannot be read', async () => {
    loadCourse();
    mockMoodleFetch((url) => (url.startsWith(SESSION.serverUrl) ? json({}, 500) : {}));
    const materials = new AddMaterials(SESSION, KB);
    await materials.load();
    expect(materials.status).toBe('error');
    expect(materials.error).toBe(t('library.typesLoadFailed'));
  });
});
