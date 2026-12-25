/**
 * Requests to Moodle from the extension, with the user's Moodle session: the
 * extension has host permission for the site, so the browser sends its cookies.
 */
import { SourceError } from './types';

/** True if Moodle redirected to its login page. */
export function isMoodleLoginUrl(rawUrl: string): boolean {
  try {
    return new URL(rawUrl).pathname.endsWith('/login/index.php');
  } catch {
    return false;
  }
}

/**
 * Fetches a Moodle URL following its redirects.
 * @returns The response, whose `url` is where the redirects ended.
 * Rejects with a {@link SourceError} when Moodle cannot be reached, asks the user to
 * log in, or answers with an HTTP error.
 */
export async function fetchFromMoodle(url: string, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, credentials: 'include', redirect: 'follow' });
  } catch {
    throw new SourceError('network');
  }
  if (isMoodleLoginUrl(response.url)) throw new SourceError('login-required');
  if (response.status === 403 || response.status === 404) throw new SourceError('not-found');
  if (!response.ok) throw new SourceError('unexpected-response');
  return response;
}
