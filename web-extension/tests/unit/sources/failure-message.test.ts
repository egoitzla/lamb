import { afterEach, describe, expect, it } from 'vitest';
import { i18n, LOCALES, t, type Locale } from '@/lib/i18n/index.svelte';
import { failureMessage } from '@/lib/sources/failure-message';
import { DETECTORS } from '@/lib/sources/registry';
import type { FailureReason } from '@/lib/sources/types';

/** Every reason: the type makes this fail to compile when one is missing. */
const REASONS = Object.keys({
  'login-required': 0,
  'not-found': 0,
  'not-available': 0,
  network: 0,
  'unexpected-response': 0,
  'link-unreadable': 0,
} satisfies Record<FailureReason, 0>) as FailureReason[];

afterEach(() => i18n.setLocale('en'));

describe('failureMessage', () => {
  it('names the source in the common message', () => {
    expect(failureMessage('network', 'dropbox')).toBe('Could not connect to Dropbox.');
    expect(failureMessage('network', 'onedrive')).toBe('Could not connect to OneDrive.');
  });

  it('blames Moodle when the source is not known yet', () => {
    expect(failureMessage('network', null)).toBe('Could not connect to Moodle.');
  });

  it('prefers the message the source declares', () => {
    expect(failureMessage('not-available', 'google-docs')).toBe(
      t('source.google-docs.not-available'),
    );
  });

  it.each(Object.keys(LOCALES) as Locale[])('has a complete text for all of them in %s', async (locale) => {
    await i18n.setLocale(locale);
    for (const kind of [null, ...DETECTORS.map((detector) => detector.kind)]) {
      for (const reason of REASONS) {
        expect(failureMessage(reason, kind)).toMatch(/^[^{}]+$/);
      }
    }
  });
});
