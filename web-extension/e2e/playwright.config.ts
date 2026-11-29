/**
 * End-to-end tests: the built extension in a real Chromium, against a real LAMB
 * (Docker) and a simulated Moodle served from tests/fixtures/moodle.
 * See e2e/README.md. Run with `npm run test:e2e`, which builds the extension first.
 */
import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

loadEnv({ path: fileURLToPath(new URL('.env', import.meta.url)), quiet: true });

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  globalSetup: './global-setup.ts',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // One browser with the extension at a time; tests share the LAMB account.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  outputDir: '../test-results/e2e',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
