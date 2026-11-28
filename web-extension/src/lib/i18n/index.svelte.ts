/**
 * Interface language. Starts in the browser's language when supported (else
 * English); the language picked in the header is stored and wins from then on.
 */
import { localeItem } from '../storage';
import { ca } from './ca';
import { en, type MessageKey, type Messages } from './en';
import { es } from './es';
import { eu } from './eu';

/** Supported languages, with their name in their own language for the picker. */
export const LOCALES = {
  en: { name: 'English', messages: en },
  es: { name: 'Español', messages: es },
  eu: { name: 'Euskara', messages: eu },
  ca: { name: 'Català', messages: ca },
} satisfies Record<string, { name: string; messages: Messages }>;

export type Locale = keyof typeof LOCALES;

function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(LOCALES, value);
}

/** First browser language we support, matched by its primary subtag (`es-ES` → `es`). */
function browserLocale(): Locale {
  for (const tag of navigator.languages) {
    const code = tag.split('-')[0]?.toLowerCase();
    if (isLocale(code)) return code;
  }
  return 'en';
}

class I18n {
  /** Language in use. Reading it through `t()` makes templates update when it changes. */
  locale = $state<Locale>('en');

  /** Applies the browser language at once, then the stored choice. Call before mounting. */
  async init(): Promise<void> {
    this.#apply(browserLocale());
    const stored = await localeItem.getValue();
    if (isLocale(stored)) this.#apply(stored);
  }

  async setLocale(locale: Locale): Promise<void> {
    this.#apply(locale);
    await localeItem.setValue(locale);
  }

  /** Text for `key` in the current language, with `{name}` placeholders filled from `params`. */
  t(key: MessageKey, params?: Record<string, string | number>): string {
    const text = LOCALES[this.locale].messages[key];
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      name in params ? String(params[name]) : placeholder,
    );
  }

  #apply(locale: Locale): void {
    this.locale = locale;
    document.documentElement.lang = locale;
  }
}

export const i18n = new I18n();

/** Shorthand for `i18n.t`, usable in templates and in plain modules. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  return i18n.t(key, params);
}
