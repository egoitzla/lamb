/** Requests to the sites outside Moodle that content is downloaded from. */

/**
 * Whether the site answers at all, for a request that failed without an answer. For
 * something that is not public, sites redirect to a login page in another host, which
 * the extension cannot read, and that looks the same as having no connection. Without
 * following the redirect, the site itself answers.
 */
export async function siteAnswers(url: string, credentials: RequestCredentials): Promise<boolean> {
  try {
    await fetch(url, { credentials, redirect: 'manual' });
    return true;
  } catch {
    return false;
  }
}
