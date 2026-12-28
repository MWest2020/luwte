import { test, expect } from '@playwright/test';
import { open, state, holdCorner } from './helpers.mjs';

test('the session ends with a slow fade to a still picture; touches then answer only faintly; the carer can add time', async ({ page }) => {
  await open(page, { session: 10, fade: 30 });
  expect((await state(page)).session.phase).toBe('play');
  await page.evaluate(() => window.__luwte.skip(10 * 60000 + 15000));
  await page.waitForTimeout(400);
  let s = await state(page);
  expect(s.session.phase).toBe('fading');
  expect(s.session.level).toBeGreaterThan(0.3);
  expect(s.session.level).toBeLessThan(0.7);
  const veil = Number(await page.locator('#veil').evaluate((e) => getComputedStyle(e).opacity));
  expect(veil).toBeGreaterThan(0);
  expect(veil).toBeLessThan(0.5);
  await page.evaluate(() => window.__luwte.skip(20000));
  await page.evaluate(() => window.__luwte.settle());
  await page.waitForTimeout(300);
  s = await state(page);
  expect(s.session.phase).toBe('ended');
  // after the end a touch still answers, faintly and silently
  await page.touchscreen.tap(500, 400);
  expect((await state(page)).scene_.rings).toBe(1);
  expect(Number(await page.locator('#veil').evaluate((e) => getComputedStyle(e).opacity))).toBeCloseTo(0.62, 2);
  // the carer screen: the fade cannot be switched off (there is no 0 choice); ten more minutes
  await holdCorner(page, 1300);
  await expect(page.locator('input[name=fade]')).toHaveCount(3);
  await expect(page.locator('#session-out')).toContainText('afgelopen');
  await page.locator('#more10').click();
  await page.locator('#resume').click();
  await page.waitForTimeout(200);
  expect((await state(page)).session.phase).toBe('play');
  const before = (await state(page)).scene_.rings;
  await page.touchscreen.tap(500, 400);
  expect((await state(page)).scene_.rings).toBe(before + 1);
});

test('Nu afronden starts the fade at once (never a cut)', async ({ page }) => {
  await open(page, { session: 0 });
  await holdCorner(page, 1300);
  await page.locator('#finish').click();
  await expect(page.locator('#carer')).toBeHidden();
  await page.waitForTimeout(300);
  const s = await state(page);
  expect(s.session.phase).toBe('fading');
  expect(s.session.shown).toBeGreaterThan(0.9);
});

test('a still scene that nobody touches still fades at the end (the loop wakes for it)', async ({ page }) => {
  await open(page, { scene: 'zand', session: 10, fade: 30 });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__luwte.skip(10 * 60000 + 40000));
  await expect.poll(async () => (await state(page)).session.shown, { timeout: 8000 }).toBeLessThan(0.05);
  expect(Number(await page.locator('#veil').evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.5);
  expect(Number(await page.locator('#scan').evaluate((e) => (e.hidden ? 0 : getComputedStyle(e).opacity)))).toBeLessThan(0.1);
});
