import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/auth.svelte';
import { DEFAULT_SERVER_URL } from '@/lib/config';
import { t } from '@/lib/i18n/index.svelte';
import { serverUrlItem, sessionItem } from '@/lib/storage';
import { mockFetch, mockFetchRoutes } from '../helpers/fetch';
import { SESSION, USER } from '../helpers/fixtures';

beforeEach(() => {
  // `auth` is a singleton shared by every test.
  auth.status = 'loading';
  auth.session = null;
  auth.serverUrl = DEFAULT_SERVER_URL;
  auth.notice = null;
});

describe('auth.init', () => {
  it('is logged out with nothing stored, and prefills the default server', async () => {
    const fetch = mockFetch(500, {});
    await auth.init();
    expect(auth.status).toBe('logged-out');
    expect(auth.session).toBeNull();
    expect(auth.serverUrl).toBe(DEFAULT_SERVER_URL);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('prefills the last server used', async () => {
    await serverUrlItem.setValue('https://lamb.example.org');
    await auth.init();
    expect(auth.serverUrl).toBe('https://lamb.example.org');
  });

  it('shows the stored session at once, before the server answers', async () => {
    await sessionItem.setValue(SESSION);
    let answer!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );

    const done = auth.init();
    await vi.waitFor(() => expect(answer).toBeDefined());
    expect(auth.status).toBe('logged-in');
    expect(auth.session).toEqual(SESSION);

    answer(new Response(JSON.stringify({ success: true, data: USER })));
    await done;
  });

  it('refreshes the stored user profile', async () => {
    await sessionItem.setValue(SESSION);
    const renamed = { ...USER, name: 'Ada King' };
    mockFetchRoutes({ '/creator/me': { status: 200, body: { success: true, data: renamed } } });

    await auth.init();

    expect(auth.session).toEqual({ ...SESSION, user: renamed });
    await expect(sessionItem.getValue()).resolves.toEqual({ ...SESSION, user: renamed });
  });

  it('logs out with a notice when the token has expired', async () => {
    await sessionItem.setValue(SESSION);
    mockFetch(401, { detail: 'Invalid token' });

    await auth.init();

    expect(auth.status).toBe('logged-out');
    expect(auth.session).toBeNull();
    expect(auth.notice).toBe(t('errors.sessionExpired'));
    await expect(sessionItem.getValue()).resolves.toBeNull();
  });

  it.each([
    [
      'the server is unreachable',
      () => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError())),
    ],
    ['the server fails', () => mockFetch(500, 'oops')],
  ])('keeps the stored session when %s', async (_, stub) => {
    await sessionItem.setValue(SESSION);
    stub();

    await auth.init();

    expect(auth.status).toBe('logged-in');
    expect(auth.session).toEqual(SESSION);
    await expect(sessionItem.getValue()).resolves.toEqual(SESSION);
  });
});

describe('auth.login', () => {
  it('normalizes the URL, trims the email and stores the session and server', async () => {
    const fetch = mockFetchRoutes({
      '/lamb/creator/login': {
        status: 200,
        body: { success: true, data: { ...USER, token: 'new' } },
      },
    });
    auth.notice = 'old notice';

    await auth.login(' https://example.org/lamb/ ', '  ada@example.org ', 'secret');

    const form = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as FormData;
    expect(form.get('email')).toBe('ada@example.org');
    expect(form.get('password')).toBe('secret');

    const session = { serverUrl: 'https://example.org/lamb', token: 'new', user: USER };
    expect(auth.status).toBe('logged-in');
    expect(auth.session).toEqual(session);
    expect(auth.serverUrl).toBe('https://example.org/lamb');
    expect(auth.notice).toBeNull();
    await expect(sessionItem.getValue()).resolves.toEqual(session);
    await expect(serverUrlItem.getValue()).resolves.toBe('https://example.org/lamb');
  });

  it('rejects an invalid URL without calling the server', async () => {
    const fetch = mockFetch(200, {});
    await expect(auth.login('not a url', 'a', 'b')).rejects.toThrow(t('errors.invalidUrl'));
    expect(fetch).not.toHaveBeenCalled();
    expect(auth.status).toBe('loading');
  });

  it('rejects with the server message on wrong credentials and stores nothing', async () => {
    mockFetch(200, { success: false, error: 'Invalid email or password' });
    await expect(auth.login('http://lamb.test', 'a', 'b')).rejects.toThrow(
      'Invalid email or password',
    );
    expect(auth.session).toBeNull();
    await expect(sessionItem.getValue()).resolves.toBeNull();
    await expect(serverUrlItem.getValue()).resolves.toBe(DEFAULT_SERVER_URL);
  });
});

describe('auth.logout', () => {
  it('forgets the session but keeps the server URL', async () => {
    await Promise.all([
      sessionItem.setValue(SESSION),
      serverUrlItem.setValue('https://lamb.example.org'),
    ]);
    auth.session = SESSION;
    auth.status = 'logged-in';

    await auth.logout();

    expect(auth.status).toBe('logged-out');
    expect(auth.session).toBeNull();
    expect(auth.notice).toBeNull();
    await expect(sessionItem.getValue()).resolves.toBeNull();
    await expect(serverUrlItem.getValue()).resolves.toBe('https://lamb.example.org');
  });
});
