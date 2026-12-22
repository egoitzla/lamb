import { vi } from 'vitest';

/** What Moodle answers to one request in {@link mockMoodleFetch}. */
export interface MoodleAnswer {
  /** Where the redirects end, as `Response.url` reports it. Defaults to the requested URL. */
  url?: string;
  status?: number;
  headers?: Record<string, string>;
  body?: BodyInit | null;
}

/**
 * Replaces `fetch` with Moodle's answers, chosen by `answer(url, init)`; a thrown
 * error is a network failure. A constructed `Response` has an empty `url`, so it is
 * set here to where the redirects would have ended.
 */
export function mockMoodleFetch(answer: (url: string, init?: RequestInit) => MoodleAnswer) {
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const { url: finalUrl = url, status = 200, headers = {}, body = null } = answer(url, init);
    const response = new Response(init?.method === 'HEAD' ? null : body, { status, headers });
    Object.defineProperty(response, 'url', { value: finalUrl });
    return response;
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

export const PDF_FILE_URL =
  'https://moodle.example.org/pluginfile.php/120/mod_resource/content/3/Python%20sarrera.pdf';

export const PDF_HEADERS = { 'content-type': 'application/pdf', 'content-length': '245760' };

export const LOGIN_URL = 'https://moodle.example.org/login/index.php';

/** The page of a `url` activity with its link, as Moodle's `url_print_workaround()` writes it. */
export function linkPageHtml(href: string): string {
  return `<!DOCTYPE html><html><body><a href="/my/">Dashboard</a><div role="main">
    <div class="urlworkaround">Click on <a href="${href.replaceAll('&', '&amp;')}">A</a> to open the resource.</div>
  </div></body></html>`;
}
