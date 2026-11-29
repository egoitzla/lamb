import { describe, expect, it } from 'vitest';
import { t } from '@/lib/i18n/index.svelte';
import { normalizeServerUrl } from '@/lib/url';

describe('normalizeServerUrl', () => {
  it.each([
    ['http://localhost:9099', 'http://localhost:9099'],
    ['http://localhost:9099/', 'http://localhost:9099'],
    ['  https://lamb.example.org//  ', 'https://lamb.example.org'],
    ['https://example.org/lamb/', 'https://example.org/lamb'],
    ['https://example.org/lamb?x=1#top', 'https://example.org/lamb'],
    ['HTTPS://LAMB.Example.org', 'https://lamb.example.org'],
  ])('normalizes %j to %j', (raw, expected) => {
    expect(normalizeServerUrl(raw)).toBe(expected);
  });

  it.each(['', 'lamb.example.org', 'not a url', 'http//missing-colon'])(
    'rejects %j as an invalid URL',
    (raw) => {
      expect(() => normalizeServerUrl(raw)).toThrow(t('errors.invalidUrl'));
    },
  );

  it.each(['ftp://example.org', 'javascript:alert(1)', 'file:///etc/passwd'])(
    'rejects the non-http(s) URL %j',
    (raw) => {
      expect(() => normalizeServerUrl(raw)).toThrow(t('errors.urlProtocol'));
    },
  );
});
