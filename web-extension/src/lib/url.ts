import { t } from './i18n/index.svelte';

/**
 * Validates a user-typed server URL and strips trailing slashes.
 * @returns e.g. `https://lamb.example.org` or `https://example.org/lamb`
 */
export function normalizeServerUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error(t('errors.invalidUrl'));
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(t('errors.urlProtocol'));
  }
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}
