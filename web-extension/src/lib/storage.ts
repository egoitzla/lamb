/**
 * Persistent extension state, kept in `browser.storage.local`.
 */
import { storage } from '#imports';
import { DEFAULT_SERVER_URL } from './config';
import type { Locale } from './i18n/index.svelte';
import type { Theme } from './theme.svelte';
import type { LambSession } from './types';

/** Current session, or null when logged out. */
export const sessionItem = storage.defineItem<LambSession | null>('local:session', {
  fallback: null,
});

/** Last server URL used, kept after logout so the form is prefilled. */
export const serverUrlItem = storage.defineItem<string>('local:serverUrl', {
  fallback: DEFAULT_SERVER_URL,
});

/**
 * Role picked on the role screen, asked only once: with a role, a logged-out user
 * goes straight to the login screen. Only teachers can go on for now.
 */
export const roleItem = storage.defineItem<'teacher' | null>('local:role', {
  fallback: null,
});

/** Language picked in the header; null follows the browser language. */
export const localeItem = storage.defineItem<Locale | null>('local:locale', {
  fallback: null,
});

/** Theme picked with the toggle; null follows the system setting. */
export const themeItem = storage.defineItem<Theme | null>('local:theme', {
  fallback: null,
});

/** Id of the assistant last picked in the chat. */
export const chatAssistantItem = storage.defineItem<number | null>('local:chatAssistant', {
  fallback: null,
});
