import { beforeEach, describe, expect, it, vi } from 'vitest';
import { en, type MessageKey } from '@/lib/i18n/en';
import { i18n, LOCALES, t } from '@/lib/i18n/index.svelte';
import { localeItem } from '@/lib/storage';

function stubLanguages(languages: string[]) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
}

beforeEach(async () => {
  // The i18n state is a singleton shared by every test: start each one in English.
  // (Storage was already emptied by the global setup.)
  stubLanguages(['en']);
  await i18n.init();
});

describe('i18n.init', () => {
  it.each([
    [['es-ES', 'en'], 'es'],
    [['EU'], 'eu'],
    [['fr-FR', 'ca-ES'], 'ca'],
    [['fr-FR', 'de'], 'en'],
    [[], 'en'],
  ])('with browser languages %j uses %j', async (languages, expected) => {
    stubLanguages(languages);
    await i18n.init();
    expect(i18n.locale).toBe(expected);
    expect(document.documentElement.lang).toBe(expected);
  });

  it('prefers the stored language over the browser one', async () => {
    stubLanguages(['es-ES']);
    await localeItem.setValue('eu');
    await i18n.init();
    expect(i18n.locale).toBe('eu');
  });

  it('ignores a stored value that is not a supported language', async () => {
    stubLanguages(['ca']);
    // @ts-expect-error -- simulating corrupted storage
    await localeItem.setValue('xx');
    await i18n.init();
    expect(i18n.locale).toBe('ca');
  });
});

describe('i18n.setLocale', () => {
  it('switches the language and stores it', async () => {
    await i18n.setLocale('es');
    expect(i18n.locale).toBe('es');
    expect(t('app.loading')).toBe(LOCALES.es.messages['app.loading']);
    await expect(localeItem.getValue()).resolves.toBe('es');
  });
});

describe('t', () => {
  const key = 'login.title' as MessageKey;

  it('returns the text of the current language', () => {
    expect(t(key)).toBe(en[key]);
  });

  it('fills placeholders and keeps unknown ones', () => {
    // A fake text tests the interpolation independently of the real ones.
    const original = en[key];
    (en as Record<string, string>)[key] = 'Hi {name}, {count} new, {missing}';
    try {
      expect(t(key, { name: 'Ada', count: 3 })).toBe('Hi Ada, 3 new, {missing}');
    } finally {
      (en as Record<string, string>)[key] = original;
    }
  });
});

describe('translations', () => {
  const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

  for (const [locale, { messages }] of Object.entries(LOCALES)) {
    it(`${locale} has every key, with text and the same placeholders as English`, () => {
      expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());
      for (const [key, text] of Object.entries(messages)) {
        expect(text.trim(), `${locale}: ${key}`).not.toBe('');
        expect(placeholders(text), `${locale}: ${key}`).toEqual(
          placeholders(en[key as MessageKey]),
        );
      }
    });
  }
});
