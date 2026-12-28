import { defineConfig } from '@playwright/test';

// The test server's port: 8091, or LUWTE_PORT (another checkout's tests may be running on this host at the same time).
const port = Number(process.env.LUWTE_PORT || 8091);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: 'nl-NL',
  },
  projects: [{ name: 'tablet-chromium', use: { browserName: 'chromium' } }],
  webServer: { command: `node tools/serve.mjs ${port}`, url: `http://127.0.0.1:${port}/`, reuseExistingServer: !process.env.CI },
});
