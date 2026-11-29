import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

// See https://wxt.dev/guide/essentials/unit-testing
export default defineConfig({
  // WxtVitest: auto-imports, `@/` paths and `browser` backed by fakeBrowser.
  // svelte: compiles components and the runes in `*.svelte.ts` modules.
  // svelteTesting: unmounts the components rendered by each test after it.
  plugins: [WxtVitest(), svelte(), svelteTesting()],
  resolve: {
    // Use Svelte's client runtime, not its server one.
    conditions: ['browser'],
  },
  test: {
    environment: 'happy-dom',
    environmentOptions: {
      happyDOM: {
        // The captured Moodle pages link to its CSS and JS: never fetch or run them.
        settings: {
          disableCSSFileLoading: true,
          disableJavaScriptFileLoading: true,
          disableJavaScriptEvaluation: true,
          handleDisabledFileLoadingAsSuccess: true,
        },
      },
    },
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      // Components and entrypoints too; leave out the texts and type-only files.
      include: ['src/**/*.{ts,svelte}'],
      exclude: ['src/lib/i18n/{en,es,eu,ca}.ts', 'src/**/types.ts'],
    },
  },
});
