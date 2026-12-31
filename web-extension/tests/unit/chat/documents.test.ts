import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { SessionExpiredError } from '@/lib/api/errors';
import { CitedDocuments, firstPage } from '@/lib/chat/documents';
import { t } from '@/lib/i18n/index.svelte';
import { ASSISTANT, SESSION } from '../../helpers/fixtures';

const PDF = { id: 'i1', title: 'Apuntes', original_filename: '1_Python 2526#.pdf' };
const PAGE = { id: 'i2', title: 'evil.html', original_filename: 'evil.html' };
const WEB = { id: 'i3', title: 'Python docs', original_filename: null };

/** A LAMB with those documents in kb-1; the assistant's other base, kb-3, cannot be read. */
function mockLamb(overrides: Record<string, () => Response> = {}) {
  const permalink = (id: string, name: string) => `/docs/1/lib/${id}/original/${name}`;
  const routes: Record<string, () => Response> = {
    '/creator/knowledgebases/kb/kb-1': () =>
      Response.json({
        documents: [PDF, PAGE, WEB].map(({ id, title }) => ({ item_id: id, library_id: 'lib', title })),
      }),
    '/creator/libraries/lib/items': () => Response.json({ items: [PDF, PAGE, WEB], total: 3 }),
    '/creator/libraries/lib/items/i1': () =>
      Response.json({
        ...PDF,
        metadata: { permalinks: { original: permalink('i1', PDF.original_filename) } },
      }),
    '/creator/libraries/lib/items/i2': () =>
      Response.json({ ...PAGE, metadata: { permalinks: { original: permalink('i2', 'evil.html') } } }),
    '/creator/libraries/lib/items/i3': () =>
      Response.json({ ...WEB, source_url: 'https://docs.python.org/3/', metadata: {} }),
    '/docs/1/lib/i1/original/1_Python%202526%23.pdf': () => new Response('%PDF'),
    '/docs/1/lib/i2/original/evil.html': () => new Response('<script>1</script>'),
    ...overrides,
  };
  const fetch = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const route = routes[new URL(String(input)).pathname];
    return route ? route() : Response.json({ detail: 'Not Found' }, { status: 404 });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

let blobs: Blob[];
const tabs = () => vi.mocked(fakeBrowser.tabs.create).mock.calls.map(([tab]) => tab.url);

beforeEach(() => {
  blobs = [];
  vi.spyOn(fakeBrowser.tabs, 'create').mockResolvedValue({} as never);
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => `blob:x/${blobs.push(blob as Blob)}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('CitedDocuments', () => {
  const open = (
    title: string,
    detail: string | null = null,
    documents = new CitedDocuments(),
    url: string | null = null,
  ) => documents.open(SESSION, ASSISTANT, { title, detail, url });

  /** The PDF, taken from `source_url`. */
  const from = (source_url: string) => ({
    '/creator/libraries/lib/items/i1': () => Response.json({ ...PDF, source_url, metadata: {} }),
  });
  const MOODLE = 'https://moodle.example.org/mod/resource/view.php?id=7';

  it('opens the activity of Moodle when it is known, at the page of the PDF', async () => {
    const fetch = mockLamb(from(MOODLE));
    await open('Apuntes', 'pp. 4–7');
    await open('Apuntes');
    expect(tabs()).toEqual([`${MOODLE}&redirect=1#page=4`, MOODLE]);
    expect(fetch.mock.calls.some(([url]) => String(url).includes('/original/'))).toBe(false);
  });

  it('leaves the address of other activities as it is but for the page', async () => {
    mockLamb(from('https://moodle.example.org/mod/folder/view.php?id=8'));
    await open('Apuntes', 'p. 2');
    expect(tabs()).toEqual(['https://moodle.example.org/mod/folder/view.php?id=8#page=2']);
  });

  it('uses the link of the reply only if the document is not found', async () => {
    mockLamb(from(MOODLE));
    await open('Apuntes', null, undefined, 'https://made-up.example.org');
    await open('Tema 9', 'p. 3', undefined, 'https://moodle.example.org/9');
    expect(tabs()).toEqual([MOODLE, 'https://moodle.example.org/9']);
  });

  it('without it, opens the copy of LAMB at its page, found by the name of its file', async () => {
    const fetch = mockLamb();
    await open('1_python_2526#.pdf', 'pp. 4–7');
    expect(tabs()).toEqual(['blob:x/1#page=4']);
    expect(blobs[0]!.type).toBe('application/pdf');
    expect(fetch.mock.calls.at(-1)?.[1]?.headers).toEqual({ Authorization: 'Bearer stored-token' });
  });

  it('finds it by its title too, and downloads each file once', async () => {
    const fetch = mockLamb();
    const documents = new CitedDocuments();
    await open('Apuntes', null, documents);
    await open('Apuntes', '9. or.', documents);
    expect(tabs()).toEqual(['blob:x/1', 'blob:x/1#page=9']);
    expect(fetch.mock.calls.filter(([url]) => String(url).includes('/original/'))).toHaveLength(1);
    documents.dispose();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x/1');
  });

  it('never opens a page as part of the extension: it is downloaded', async () => {
    mockLamb();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await open('evil.html');
    expect(tabs()).toEqual([]);
    expect(click).toHaveBeenCalledOnce();
    expect(blobs[0]!.type).toBe('application/octet-stream');
  });

  it('opens a web page where it was taken from', async () => {
    mockLamb();
    await open('Python docs', 'p. 2');
    expect(tabs()).toEqual(['https://docs.python.org/3/']);
  });

  it('finds it with a word too many or without the first ones', async () => {
    mockLamb();
    await open('ver 1_Python 2526#.pdf');
    await open('2526#.pdf');
    expect(tabs()).toHaveLength(2);
  });

  it('explains a name that is not among the documents', async () => {
    mockLamb();
    await expect(open('other.pdf')).rejects.toThrow(t('chat.sourceNotFound', { name: 'other.pdf' }));
  });

  it('tells when the session has ended', async () => {
    mockLamb({ '/creator/knowledgebases/kb/kb-1': () => new Response('{}', { status: 401 }) });
    await expect(open('Apuntes')).rejects.toBeInstanceOf(SessionExpiredError);
  });
});

describe('firstPage', () => {
  it.each([
    ['pp. 4–7', 4],
    ['12. or.', 12],
    ['30–32 orrialdeak', 30],
    ['págs. 5 y 6', 5],
    ['3', 3],
    ['Tema 2', null],
    ['2026', 2026],
    ['p. 0', null],
    [null, null],
  ])('%j is %j', (detail, page) => {
    expect(firstPage(detail)).toBe(page);
  });
});
