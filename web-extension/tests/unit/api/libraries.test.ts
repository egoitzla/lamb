import { describe, expect, it } from 'vitest';
import { LambHttpError, RateLimitError, SessionExpiredError } from '@/lib/api/errors';
import {
  createLibrary,
  fetchImportableExtensions,
  fetchLibraries,
  fetchLibraryItem,
  importFile,
} from '@/lib/api/libraries';
import { t } from '@/lib/i18n/index.svelte';
import { mockFetch } from '../../helpers/fetch';

const SERVER = 'http://lamb.test';
const LIBRARY = { id: 'lib', name: 'Python', description: '', is_owner: true, is_shared: false };
const ACTIVITY = 'https://moodle.example.org/mod/resource/view.php?id=76';

describe('libraries', () => {
  it('lists them', async () => {
    const fetch = mockFetch(200, { libraries: [LIBRARY] });
    await expect(fetchLibraries(SERVER, 'tok')).resolves.toEqual([LIBRARY]);
    expect(fetch).toHaveBeenCalledWith(
      `${SERVER}/creator/libraries`,
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } }),
    );
  });

  it('creates one, which is the user’s', async () => {
    const { is_owner: _, ...created } = LIBRARY;
    const fetch = mockFetch(200, created);
    await expect(createLibrary(SERVER, 'tok', { name: 'Python' })).resolves.toEqual(LIBRARY);

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${SERVER}/creator/libraries`);
    expect(init).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
    });
    expect(JSON.parse(init?.body as string)).toEqual({ name: 'Python', description: '' });
  });

  it('tells a name that is taken by its status', async () => {
    mockFetch(409, { detail: 'Library name already taken in this organization.' });
    const error = await createLibrary(SERVER, 'tok', { name: 'Python' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LambHttpError);
    expect(error).toHaveProperty('status', 409);
  });

  it('reads where a document comes from', async () => {
    const item = { id: 'a/b', title: 'a.pdf', status: 'ready', source_url: ACTIVITY };
    const fetch = mockFetch(200, item);
    await expect(fetchLibraryItem(SERVER, 'tok', 'lib 1', 'a/b')).resolves.toEqual(item);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${SERVER}/creator/libraries/lib%201/items/a%2Fb`);
  });
});

describe('fetchImportableExtensions', () => {
  it('joins the types of the plugins that take files', async () => {
    mockFetch(200, {
      plugins: [
        { name: 'simple', supported_source_types: ['file'], supported_file_types: ['md', 'txt'] },
        { name: 'rich', supported_source_types: ['file'], supported_file_types: ['.PDF', '*.md'] },
        { name: 'url', supported_source_types: ['url'], supported_file_types: ['web'] },
        { name: 'other', supported_source_types: ['file'], supported_file_types: null },
      ],
    });
    await expect(fetchImportableExtensions(SERVER, 'tok')).resolves.toEqual(
      new Set(['md', 'txt', 'pdf']),
    );
  });
});

describe('importFile', () => {
  const REQUEST = {
    file: new Blob(['%PDF'], { type: 'application/pdf' }),
    filename: 'a.pdf',
    sourceUrl: ACTIVITY,
  };

  it('uploads the file with its name and where it comes from', async () => {
    const fetch = mockFetch(200, { item_id: 'item', already_present: false, status: 'processing' });
    await expect(importFile(SERVER, 'tok', 'lib 1', REQUEST)).resolves.toEqual({
      item_id: 'item',
      already_present: false,
    });

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${SERVER}/creator/libraries/lib%201/upload`);
    // The browser sets the type of a form, with its boundary.
    expect(init).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer tok' } });
    expect(init?.headers).not.toHaveProperty('Content-Type');
    const body = init?.body as FormData;
    expect((body.get('file') as File).name).toBe('a.pdf');
    expect((body.get('file') as File).type).toBe('application/pdf');
    expect(body.get('source_url')).toBe(ACTIVITY);
    // LAMB chooses the plugin.
    expect(body.has('plugin_name')).toBe(false);
  });

  it('says when the library already had the file', async () => {
    mockFetch(200, { item_id: 'item', already_present: true });
    await expect(importFile(SERVER, 'tok', 'lib', REQUEST)).resolves.toHaveProperty(
      'already_present',
      true,
    );
  });

  it('fails without an item id', async () => {
    mockFetch(200, {});
    await expect(importFile(SERVER, 'tok', 'lib', REQUEST)).rejects.toThrow(
      t('library.importFailed', { filename: 'a.pdf' }),
    );
  });

  it('keeps the server’s reason', async () => {
    mockFetch(413, { detail: 'File exceeds maximum upload size of 500 MB.' });
    await expect(importFile(SERVER, 'tok', 'lib', REQUEST)).rejects.toMatchObject({
      status: 413,
      message: 'File exceeds maximum upload size of 500 MB.',
    });
  });

  it('tells how long to wait after too many imports', async () => {
    mockFetch(429, { detail: 'Library import limit reached. Retry in 42 seconds.' });
    const error = await importFile(SERVER, 'tok', 'lib', REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RateLimitError);
    expect(error).toMatchObject({ retryAfter: 42, message: t('errors.rateLimited') });
  });

  it('reports an expired session', async () => {
    mockFetch(401, { detail: 'Invalid token' });
    await expect(importFile(SERVER, 'old', 'lib', REQUEST)).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
  });
});
