import { defineConfig } from '@playwright/test';

/** Checks against the real sites (see tests/live). Slow and depends on the network, so not part of `npm run test:e2e`. */
export default defineConfig({
  testDir: 'tests/live',
  testMatch: '*.live.ts',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { channel: 'chromium', locale: 'en-US', viewport: { width: 1280, height: 900 } },
});
