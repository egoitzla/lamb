import { vi } from 'vitest';

/**
 * Replaces `fetch` with a mock that answers every request with `status` and `body`
 * (an object is sent as JSON, a string as is). Undone after each test by `unstubGlobals`.
 */
export function mockFetch(status: number, body: unknown) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const fetch = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(status === 204 ? null : text, { status }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

/** Like {@link mockFetch}, with one answer per URL path (`/creator/me`…); 404 for others. */
export function mockFetchRoutes(routes: Record<string, { status: number; body: unknown }>) {
  const fetch = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const { pathname } = new URL(String(input));
    const route = routes[pathname];
    if (!route) return new Response('{"detail":"Not Found"}', { status: 404 });
    return new Response(JSON.stringify(route.body), { status: route.status });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
