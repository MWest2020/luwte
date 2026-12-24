// The first screen appears by itself, quickly, without any touch (no gesture for sound, no wait on storage), with the
// service worker on as in the real app, on a phone with the CPU slowed 4x; and again from the service worker's cache.
// If the app cannot start, a short note for the carer appears instead of a blank screen.
import { test, expect, devices } from '@playwright/test';

const pixel = { ...devices['Pixel 7'], viewport: { width: 412, height: 915 } };
delete pixel.defaultBrowserType;
test.use(pixel);

/** How many distinct colours the still layer shows (a painted pond has many; a blank canvas has one). */
const painted = (page) =>
  page.evaluate(() => {
    const c = document.querySelector('#base');
    if (!c || !c.width) return 0;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 997) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return seen.size;
  });

test('first paint without a gesture, with the service worker, at 4x CPU slowing; and again from its cache', async ({ page, context }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const round of ['first visit', 'from the service worker', 'once more']) {
    const t0 = Date.now();
    await page.goto('./', { waitUntil: 'commit' });
    await page.waitForSelector('html[data-ready="1"]', { timeout: 2000 });
    expect(Date.now() - t0, round).toBeLessThan(2000);
    expect(await painted(page), round).toBeGreaterThan(5);
    await expect(page.locator('#boot-note')).toBeHidden();
    if (round === 'first visit') await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 5000 });
  }
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  expect(errors).toEqual([]);
});

test('/index.html (which Pages redirects to /) still opens the app', async ({ page }) => {
  await page.goto('index.html');
  await page.waitForSelector('html[data-ready="1"]', { timeout: 3000 });
});

test('if the app cannot start, the carer gets a short note instead of a blank screen', async ({ page }) => {
  await page.route('**/js/main.js', (r) => r.fulfill({ status: 500, body: 'broken' }));
  await page.goto('./');
  await expect(page.locator('#boot-note')).toBeVisible({ timeout: 6000 });
  await expect(page.locator('#boot-note')).toContainText('Vernieuw');
});
