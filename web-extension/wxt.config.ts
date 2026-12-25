import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
import { SHAREPOINT_HOSTS } from './src/lib/sources/sharepoint';

/** Default Brave install path per OS. Override with the BRAVE_PATH env var. */
const BRAVE_PATHS: Partial<Record<NodeJS.Platform, string>> = {
  darwin: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  linux: '/usr/bin/brave-browser',
  win32: 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
};

const bravePath: string | undefined =
  process.env.BRAVE_PATH ?? BRAVE_PATHS[process.platform];

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-svelte'],
  manifest: {
    name: 'LAMB',
    description: 'LAMB browser extension',
    permissions: ['storage', 'scripting'],
    // TODO: the Moodle sites are hardcoded for now; make them configurable (e.g.
    // optional host permissions requested for the user's own Moodle server).
    host_permissions: [
      'https://moodle.ikasten.io/*',
      'https://egela.ehu.eus/*',
      // Public Google documents linked from Moodle. The files themselves come from
      // `*.googleusercontent.com`, which any origin can read.
      'https://docs.google.com/*',
      // The same for Dropbox, which serves the files from `*.dl.dropboxusercontent.com`.
      'https://www.dropbox.com/*',
      // OneDrive: files of personal accounts, and those of the organisations listed.
      'https://my.microsoftpersonalcontent.com/*',
      ...SHAREPOINT_HOSTS.map((host) => `https://${host}/*`),
    ],
    // Toolbar icon; the background script makes clicking it open the side panel.
    action: { default_title: 'Open LAMB' },
  },
  webExt: {
    binaries: bravePath ? { brave: bravePath } : {},
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
