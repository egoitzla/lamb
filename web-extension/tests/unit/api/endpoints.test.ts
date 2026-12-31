import { describe, expect, it } from 'vitest';
import { assistantDisplayName, assistantTitle, fetchAssistants } from '@/lib/api/assistants';
import { fetchMe, login } from '@/lib/api/auth';
import { t } from '@/lib/i18n/index.svelte';
import { mockFetch } from '../../helpers/fetch';
import { USER } from '../../helpers/fixtures';

const SERVER = 'http://lamb.test';

describe('login', () => {
  it('posts the credentials as a form and splits the token from the user', async () => {
    const fetch = mockFetch(200, { success: true, data: { ...USER, token: 'tok' } });

    await expect(login(SERVER, 'ada@example.org', 'secret')).resolves.toEqual({
      serverUrl: SERVER,
      token: 'tok',
      user: USER,
    });

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${SERVER}/creator/login`);
    expect(init.method).toBe('POST');
    const form = init.body as FormData;
    expect(form.get('email')).toBe('ada@example.org');
    expect(form.get('password')).toBe('secret');
  });

  it('fails with the generic message when the server gives no reason', async () => {
    mockFetch(200, { success: false });
    await expect(login(SERVER, 'a', 'b')).rejects.toThrow(t('login.failed'));
  });
});

describe('fetchMe', () => {
  it('calls /creator/me with the token', async () => {
    const fetch = mockFetch(200, { success: true, data: USER });
    await expect(fetchMe(SERVER, 'tok')).resolves.toEqual(USER);
    expect(fetch).toHaveBeenCalledWith(
      `${SERVER}/creator/me`,
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } }),
    );
  });
});

describe('fetchAssistants', () => {
  it('asks for the first page of 20 by default', async () => {
    const fetch = mockFetch(200, { assistants: [], total_count: 0 });
    await fetchAssistants(SERVER, 'tok');
    expect(fetch.mock.calls[0]?.[0]).toBe(
      `${SERVER}/creator/assistant/get_assistants?limit=20&offset=0`,
    );
  });

  it('passes offset and limit', async () => {
    const fetch = mockFetch(200, { assistants: [], total_count: 0 });
    await fetchAssistants(SERVER, 'tok', 40, 100);
    expect(fetch.mock.calls[0]?.[0]).toContain('limit=100&offset=40');
  });
});

describe('assistantDisplayName', () => {
  it.each([
    ['1_Math tutor', 'Math tutor'],
    ['42_essay_helper', 'essay_helper'],
    ['Math tutor', 'Math tutor'],
    ['v2_bot', 'v2_bot'],
    ['_x', '_x'],
  ])('shows %j as %j', (name, expected) => {
    expect(assistantDisplayName(name)).toBe(expected);
  });
});

describe('assistantTitle', () => {
  it('shows the spaces LAMB stores as underscores', () => {
    expect(assistantTitle('7_Tutor_de_Programación_I')).toBe('Tutor de Programación I');
  });
});
