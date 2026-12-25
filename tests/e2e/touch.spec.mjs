import { test, expect } from '@playwright/test';
import { open, state, touch, drag } from './helpers.mjs';

test('water: every touch answers with a ring, where it touched', async ({ page }) => {
  await open(page);
  await page.touchscreen.tap(500, 420);
  const s = await state(page);
  expect(s.scene).toBe('water');
  expect(s.scene_.rings).toBe(1);
  expect(s.scene_.ringsAt[0]).toEqual({ x: 500, y: 420 });
});

test('water: a whole hand (five touch points close together) is one soft answer', async ({ page }) => {
  await open(page);
  await touch(page, 'touchStart', [[600, 400, 20], [630, 380, 20], [660, 390, 20], [690, 410, 20], [620, 450, 30]]);
  await page.waitForTimeout(100);
  let s = await state(page);
  expect(s.hands).toBe(1);
  expect(s.scene_.rings).toBe(1);
  await touch(page, 'touchEnd', []);
  // two hands far apart: two answers
  await touch(page, 'touchStart', [[200, 300], [1000, 600]]);
  await page.waitForTimeout(100);
  s = await state(page);
  expect(s.hands).toBe(2);
  expect(s.scene_.rings).toBe(3);
  await touch(page, 'touchEnd', []);
});

test('water: fish drift towards a resting hand', async ({ page }) => {
  await open(page, { motion: 'normaal' });
  const before = (await state(page)).scene_.fish[0];
  const target = [before.x + 260, before.y];
  await touch(page, 'touchStart', [target]);
  await page.waitForTimeout(2500);
  const after = (await state(page)).scene_.fish[0];
  await touch(page, 'touchEnd', []);
  expect(Math.hypot(after.x - target[0], after.y - target[1])).toBeLessThan(Math.hypot(before.x - target[0], before.y - target[1]));
});

test('reduced motion: the fish stay where they are, a touch still answers', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { motion: 'normaal' });
  const a = (await state(page)).scene_.fish;
  await page.touchscreen.tap(400, 400);
  await page.waitForTimeout(1200);
  const s = await state(page);
  expect(s.scene_.fish).toEqual(a);
  expect(s.scene_.rings).toBe(1);
});

test('zand: a hand rakes the sand, a tap presses it', async ({ page }) => {
  await open(page, { scene: 'zand' });
  const s0 = await state(page);
  expect(s0.scene).toBe('zand');
  const px = () => page.evaluate(() => {
    const c = document.querySelector('#fx');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) >>> 0;
    return h;
  });
  const before = await px();
  await drag(page, [300, 450], [700, 420]);
  await page.waitForTimeout(300);
  const s1 = await state(page);
  expect(s1.scene_.strokes).toBeGreaterThan(5);
  expect(await px()).not.toBe(before);
  expect(Math.abs(s1.scene_.sum - s0.scene_.sum)).toBeLessThan(0.05);
});

test('the play area has no words and no buttons, and leaves nothing to fail', async ({ page }) => {
  await open(page);
  await expect(page.locator('#play button:visible')).toHaveCount(0); // the chooser's tiles are hidden in play
  expect((await page.locator('#play').innerText()).trim()).toBe('');
});
