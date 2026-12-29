import '@testing-library/jest-dom/vitest';
import { beforeEach, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

// WXT's storage takes the `browser` global when it first loads. Vitest undoes global stubs
// (WXT's included) before each test, so load the app modules now, with the global set,
// instead of in a test where it may be gone.
vi.stubGlobal('browser', fakeBrowser);
vi.stubGlobal('chrome', fakeBrowser);
const [
  { auth },
  { DEFAULT_SERVER_URL },
  { i18n },
  { theme },
  { clearIngestionPluginCache },
  { clearDocumentOrigins },
] = await Promise.all([
  import('@/lib/auth.svelte'),
  import('@/lib/config'),
  import('@/lib/i18n/index.svelte'),
  import('@/lib/theme.svelte'),
  import('@/lib/ingestion/plugins'),
  import('@/lib/ingestion/activity-documents'),
]);

const consoleLog = console.log.bind(console);

beforeEach(() => {
  // Empty storage, no tabs and no listeners.
  fakeBrowser.reset();
  // TeacherCheck logs every verdict for debugging; keep that out of the test output.
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].startsWith('[LAMB]')) return;
    consoleLog(...args);
  });
  // fakeBrowser has no manifest; the footer shows its version.
  vi.spyOn(fakeBrowser.runtime, 'getManifest').mockReturnValue({
    manifest_version: 3,
    name: 'LAMB',
    version: '1.2.3',
  });

  // The app state lives in module singletons: put them back as a fresh side panel has them.
  auth.status = 'loading';
  auth.session = null;
  auth.serverUrl = DEFAULT_SERVER_URL;
  auth.notice = null;
  i18n.locale = 'en';
  theme.current = 'light';
  clearIngestionPluginCache();
  clearDocumentOrigins();
  // Each test starts at no route, as a freshly opened side panel.
  // The router keeps the address in a store shared by all tests: tell it.
  window.history.replaceState(null, '', window.location.pathname);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
});
