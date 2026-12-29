import { describe, expect, it, vi } from 'vitest';
import { lambJson, lambRequest } from '@/lib/api/http';
import { NetworkError, RateLimitError, SessionExpiredError } from '@/lib/api/errors';
import { mockFetch } from '../../helpers/fetch';

const URL = 'http://lamb.test/creator/x';

describe('lambRequest (envelope endpoints)', () => {
  it('returns the data field of a successful envelope', async () => {
    mockFetch(200, { success: true, data: { name: 'Ada' } });
    await expect(lambRequest(URL, { errorMessage: 'fallback' })).resolves.toEqual({ name: 'Ada' });
  });

  it('sends the method, body and bearer token', async () => {
    const fetch = mockFetch(200, { success: true, data: null });
    const body = new FormData();
    await lambRequest(URL, { method: 'POST', body, token: 'tok', errorMessage: 'x' });
    expect(fetch).toHaveBeenCalledWith(URL, {
      method: 'POST',
      body,
      headers: { Authorization: 'Bearer tok' },
    });
  });

  it('sends no Authorization header without a token', async () => {
    const fetch = mockFetch(200, { success: true, data: null });
    await lambRequest(URL, { errorMessage: 'x' });
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: 'GET', headers: undefined });
  });

  it('uses the server error of a `success: false` answer, even with HTTP 200', async () => {
    mockFetch(200, { success: false, error: 'Invalid credentials' });
    await expect(lambRequest(URL, { errorMessage: 'fallback' })).rejects.toThrow(
      'Invalid credentials',
    );
  });

  it('uses `detail` from an HTTP error', async () => {
    mockFetch(400, { detail: 'Bad request' });
    await expect(lambRequest(URL, { errorMessage: 'fallback' })).rejects.toThrow('Bad request');
  });

  it('falls back to the given message when the server gives none', async () => {
    mockFetch(500, 'Internal Server Error');
    await expect(lambRequest(URL, { errorMessage: 'fallback' })).rejects.toThrow('fallback');
  });

  it('tolerates an empty body', async () => {
    mockFetch(204, '');
    await expect(lambRequest(URL, { errorMessage: 'fallback' })).rejects.toThrow('fallback');
  });

  it('maps a transport failure to NetworkError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(lambRequest(URL, { errorMessage: 'x' })).rejects.toBeInstanceOf(NetworkError);
  });

  it('maps a 401 with a token to SessionExpiredError', async () => {
    mockFetch(401, { detail: 'Invalid token' });
    await expect(lambRequest(URL, { token: 'old', errorMessage: 'x' })).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
  });

  it('keeps the server message for a 401 without a token (e.g. login)', async () => {
    mockFetch(401, { detail: 'Wrong password' });
    const error = await lambRequest(URL, { errorMessage: 'x' }).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(SessionExpiredError);
    expect(error).toHaveProperty('message', 'Wrong password');
  });
});

describe('lambJson (plain JSON endpoints)', () => {
  it('returns the whole body', async () => {
    mockFetch(200, { assistants: [], total_count: 0 });
    await expect(lambJson(URL, { errorMessage: 'x' })).resolves.toEqual({
      assistants: [],
      total_count: 0,
    });
  });

  it('uses a string `detail` from an HTTP error', async () => {
    mockFetch(403, { detail: 'Forbidden' });
    await expect(lambJson(URL, { errorMessage: 'fallback' })).rejects.toThrow('Forbidden');
  });

  it('ignores a non-string `detail` (FastAPI validation errors)', async () => {
    mockFetch(422, { detail: [{ loc: ['query', 'limit'], msg: 'too big' }] });
    await expect(lambJson(URL, { errorMessage: 'fallback' })).rejects.toThrow('fallback');
  });

  it('maps a 401 with a token to SessionExpiredError', async () => {
    mockFetch(401, {});
    await expect(lambJson(URL, { token: 'old', errorMessage: 'x' })).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
  });
});

describe('too many requests', () => {
  const failure = () => lambJson(URL, { errorMessage: 'x' }).catch((e: unknown) => e);

  it.each([
    ['its message', {}, 'Library import limit reached. Retry in 1 seconds.', 1],
    ['the header, if readable', { 'Retry-After': '30' }, 'Retry in 42 seconds.', 30],
    ['neither', {}, 'Slow down', null],
    ['a header with a date', { 'Retry-After': 'Wed, 30 Dec 2026 10:00:00 GMT' }, '', null],
  ])('takes the wait from %s', async (_case, headers, detail, retryAfter) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ detail }), { status: 429, headers })),
    );
    const error = await failure();
    expect(error).toBeInstanceOf(RateLimitError);
    expect(error).toMatchObject({ status: 429, retryAfter });
  });
});
