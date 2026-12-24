import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:8091/',
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: 'nl-NL',
  },
  projects: [{ name: 'tablet-chromium', use: { browserName: 'chromium' } }],
  webServer: { command: 'node tools/serve.mjs 8091', url: 'http://127.0.0.1:8091/index.html', reuseExistingServer: !process.env.CI },
});
