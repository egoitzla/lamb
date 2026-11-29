/**
 * Playwright fixtures for the extension:
 * - `context`: a Chromium with the built extension loaded (a fresh profile per test).
 * - `extensionId` / `openSidePanel()`: the side panel page, opened as a tab. Playwright
 *   cannot open the browser's side panel itself; the page and its code are the same.
 * - `moodle`: a simulated Moodle. Requests to MOODLE_URL are answered with the pages
 *   captured in tests/fixtures/moodle, so for the extension it is the real host.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test as base, chromium, expect, type BrowserContext, type Page } from '@playwright/test';
import { HEADED, SLOW_MO, LAMB_EMAIL, LAMB_PASSWORD, LAMB_URL, MOODLE_URL } from './env';

export const EXTENSION_DIR = fileURLToPath(new URL('../.output/chrome-mv3', import.meta.url));
const FIXTURES_DIR = fileURLToPath(new URL('../tests/fixtures/moodle/', import.meta.url));

/** The captured pages, by the Moodle path they stand for. Tests can change the mapping. */
export type MoodlePages = Record<string, string>;

const DEFAULT_PAGES: MoodlePages = {
  '/course/view.php?id=10': 'teacher-edit-on.html',
  '/course/section.php?id=43': 'teacher-section.html',
  '/?redirect=0': 'frontpage.html',
};

export interface Moodle {
  /** Serve `fixture` at `path` from now on (e.g. after the teacher turns edit mode off). */
  serve(path: string, fixture: string): void;
  /** Opens `path` of the simulated Moodle in a new tab, in front, as a user would. */
  open(path: string): Promise<Page>;
}

export interface LambSession {
  serverUrl: string;
  token: string;
  user: Record<string, unknown>;
}

interface Fixtures {
  extensionId: string;
  moodle: Moodle;
  openSidePanel: () => Promise<Page>;
  /** Logs in to LAMB through its API and stores the session as the extension does. */
  logIn: () => Promise<LambSession>;
}

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      // The `chromium` channel runs the new headless mode, which supports extensions.
      channel: 'chromium',
      headless: !HEADED,
      slowMo: SLOW_MO,
      args: [`--disable-extensions-except=${EXTENSION_DIR}`, `--load-extension=${EXTENSION_DIR}`],
    });
    await use(context);
    await context.close();
  },

  extensionId: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    await use(new URL(worker.url()).host);
  },

  openSidePanel: async ({ context, extensionId }, use) => {
    await use(async () => {
      const page = await context.newPage();
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      return page;
    });
  },

  moodle: async ({ context }, use) => {
    const pages: MoodlePages = { ...DEFAULT_PAGES };
    await context.route(`${MOODLE_URL}/**`, async (route) => {
      const url = new URL(route.request().url());
      const fixture = pages[url.pathname + url.search];
      if (route.request().resourceType() === 'document' && fixture) {
        await route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: readFileSync(`${FIXTURES_DIR}${fixture}`, 'utf8'),
        });
      } else {
        // Moodle's CSS, JS and images, and any page not captured: never reach the real site.
        await route.fulfill({ status: 404, body: '' });
      }
    });

    await use({
      serve(path, fixture) {
        pages[path] = fixture;
      },
      async open(path) {
        const page = await context.newPage();
        await page.goto(`${MOODLE_URL}${path}`);
        await page.bringToFront();
        return page;
      },
    });
  },

  logIn: async ({ context, extensionId }, use) => {
    await use(async () => {
      const body = new FormData();
      body.append('email', LAMB_EMAIL);
      body.append('password', LAMB_PASSWORD);
      const response = await fetch(`${LAMB_URL}/creator/login`, { method: 'POST', body });
      const { data } = (await response.json()) as { data: { token: string } };
      const { token, ...user } = data;
      const session: LambSession = { serverUrl: LAMB_URL, token, user };
      await setStorage(context, extensionId, { session, role: 'teacher' });
      return session;
    });
  },
});

/** The part of the extension pages' `chrome` global used below (it runs in those pages). */
declare const chrome: {
  storage: {
    local: {
      set(items: Record<string, unknown>): Promise<void>;
      get(key: string): Promise<Record<string, unknown>>;
    };
  };
};

/** Writes to the extension's `browser.storage.local`, from one of its own pages. */
export async function setStorage(
  context: BrowserContext,
  extensionId: string,
  items: Record<string, unknown>,
) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate((values) => chrome.storage.local.set(values), items);
  await page.close();
}

/** Reads the extension's `browser.storage.local`. */
export async function getStorage(context: BrowserContext, extensionId: string, key: string) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const value = await page.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key);
  await page.close();
  return value;
}

export { expect };
