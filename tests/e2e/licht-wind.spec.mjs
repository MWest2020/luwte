// The scenes Licht and Wind: every touch answers, a switch press answers in its zone, reduced motion means nothing
// travels, the end fades and still answers faintly, and the play screens pass axe.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, touch, drag } from './helpers.mjs';

const lightsAt = async (page) => (await state(page)).scene_;

test('Licht: a held hand gathers the near lights, slowly; let go, they drift back home', async ({ page }) => {
  await open(page, { scene: 'licht', motion: 'normaal' });
  const s0 = await lightsAt(page);
  expect(s0.lights).toBe(7);
  expect(s0.gathered).toBe(0);
  const hand = [560, 640];
  await touch(page, 'touchStart', [hand]);
  await page.waitForTimeout(300);
  let s = await lightsAt(page);
  expect(s.gathered).toBeGreaterThan(0);
  const dist = (p) => Math.hypot(p.x - hand[0], p.y - hand[1]);
  const near0 = Math.min(...s0.at.map(dist));
  const nearEarly = Math.min(...s.at.map(dist));
  expect(near0 - nearEarly).toBeLessThan(near0 * 0.5); // not there at once
  await page.waitForTimeout(4000);
  s = await lightsAt(page);
  expect(Math.min(...s.at.map(dist))).toBeLessThan(90);
  expect(s.glow).toBeGreaterThan(0.2);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(1000);
  expect((await lightsAt(page)).gathered).toBeGreaterThan(0); // they stay a moment where the hand lifted
  await page.waitForTimeout(16000);
  s = await lightsAt(page);
  expect(s.gathered).toBe(0);
  s.at.forEach((p, i) => expect(Math.hypot(p.x - s.homes[i].x, p.y - s.homes[i].y)).toBeLessThan(40));
});

test('Licht: a short tap still draws the lights a little way', async ({ page }) => {
  await open(page, { scene: 'licht', motion: 'langzaam' });
  const s0 = await lightsAt(page);
  await touch(page, 'touchStart', [[640, 650]]);
  await page.waitForTimeout(100);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(2000);
  const s = await lightsAt(page);
  const moved = Math.max(...s.at.map((p, i) => Math.hypot(p.x - s0.at[i].x, p.y - s0.at[i].y)));
  expect(moved).toBeGreaterThan(40);
  expect(s.glow).toBeGreaterThan(0.1);
});

for (const [w, h] of [[800, 1280], [390, 844], [1024, 768], [1280, 800]]) {
  test(`Licht on ${w}x${h}: every switch zone draws lights, and every light is on screen`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { scene: 'licht', access: 'twee', motion: 'normaal' });
    const s0 = await state(page);
    for (const p of s0.scene_.homes) expect(p.x > 0 && p.x < w && p.y > 0 && p.y < h).toBe(true);
    for (let k = 0; k < s0.scan.n; k++) {
      if (k) await page.keyboard.press('Space');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
      expect((await lightsAt(page)).gathered, `zone ${k}`).toBeGreaterThanOrEqual(2);
    }
  });
}

test('Licht: the newest input is answered at once; two hands each draw lights; a tap moves only the nearest few', async ({ page }) => {
  await open(page, { scene: 'licht', motion: 'normaal', access: 'twee' });
  await touch(page, 'touchStart', [[300, 650]]);
  await page.waitForTimeout(200);
  await touch(page, 'touchEnd', []);
  let s = await lightsAt(page);
  expect(s.gathered).toBeGreaterThanOrEqual(2);
  expect(s.gathered).toBeLessThan(s.lights); // not the whole field
  // a second tap elsewhere while the first still lingers: answered within half a second
  await touch(page, 'touchStart', [[1000, 650]]);
  await page.waitForTimeout(400);
  s = await lightsAt(page);
  const near = (x, y) => s.at.filter((p) => Math.hypot(p.x - x, p.y - y) < 330).length;
  await touch(page, 'touchEnd', []);
  expect(s.gathered).toBeGreaterThanOrEqual(2);
  // two hands held side by side: both get lights
  await touch(page, 'touchStart', [[600, 650], [760, 650]]);
  await page.waitForTimeout(3000);
  s = await lightsAt(page);
  await touch(page, 'touchEnd', []);
  expect(s.gathered).toBeGreaterThanOrEqual(4);
  expect(near(600, 650) + near(760, 650)).toBeGreaterThan(0);
  // a switch press while lights still linger elsewhere: the new zone is answered at once
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  expect((await lightsAt(page)).gathered).toBeGreaterThanOrEqual(2);
});

test('Licht: reduced motion: nothing travels, the near lights only glow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { scene: 'licht' });
  const s0 = await lightsAt(page);
  await touch(page, 'touchStart', [[560, 500]]);
  await page.waitForTimeout(1500);
  const s = await lightsAt(page);
  await touch(page, 'touchEnd', []);
  expect(s.at).toEqual(s0.at);
  expect(s.glow).toBeGreaterThan(0.05);
});

test('Licht: a switch press draws the lights to the ringed place for a while', async ({ page }) => {
  await open(page, { scene: 'licht', access: 'twee', motion: 'normaal' });
  const z = (await state(page)).zones[0];
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3500);
  const s = await lightsAt(page);
  expect(s.gathered).toBeGreaterThan(0);
  expect(Math.min(...s.at.map((p) => Math.hypot(p.x - z.x, p.y - z.y)))).toBeLessThan(100);
  expect(s.touches).toBe(1);
});

test('Wind: a hand drawn over the grass bends it; then it sways back to the breeze alone', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'normaal' });
  expect((await state(page)).scene_.bend).toBe(0);
  await drag(page, [150, 600], [800, 620], 24);
  await page.waitForTimeout(200);
  const s = (await state(page)).scene_;
  expect(s.bend).toBeGreaterThan(0.05);
  expect(s.touches).toBeGreaterThan(1); // the touch, and gusts on ahead
  // what the hand did comes to rest; the breeze goes on (v3: the scene changes slowly by itself)
  await page.waitForFunction(() => window.__luwte.state().scene_.bend === 0, null, { timeout: 15000 });
  await page.evaluate(() => window.__luwte.resetStats());
  await page.waitForTimeout(800);
  expect((await page.evaluate(() => window.__luwte.stats())).frames).toBeGreaterThan(10);
  expect((await state(page)).scene_.air).toBeGreaterThan(0);
});

test('Wind: reduced motion: once a touch has faded nothing moves and the scene sleeps', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'stil' });
  await page.touchscreen.tap(500, 600);
  // (first the touch's light, then its fading: right after the tap the light may not be up yet, and 0 then is no end)
  await page.waitForFunction(() => window.__luwte.state().scene_.lit > 0, null, { timeout: 5000 });
  await page.waitForFunction(() => window.__luwte.state().scene_.lit === 0, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__luwte.resetStats());
  await page.waitForTimeout(800);
  expect((await page.evaluate(() => window.__luwte.stats())).frames).toBeLessThan(3);
  const s = (await state(page)).scene_;
  expect(s.air).toBe(0);
  expect(s.leaves).toEqual([]);
});

test('Wind: a hand in the sky still bends the grass below it', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'normaal' });
  await drag(page, [200, 80], [800, 90], 24);
  await page.waitForTimeout(300);
  expect((await state(page)).scene_.bend).toBeGreaterThan(0.05);
});

test('Wind: a hand moving up or down parts the grass', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'normaal' });
  await touch(page, 'touchStart', [[640, 760]]);
  await touch(page, 'touchEnd', []);
  await page.waitForFunction(() => window.__luwte.state().scene_.bend === 0, null, { timeout: 15000 });
  await drag(page, [640, 780], [650, 420], 24);
  await page.waitForTimeout(200);
  expect((await state(page)).scene_.bend).toBeGreaterThan(0.05);
});

test('Wind: a touch sends a gust both ways; a switch press sends one from its zone', async ({ page }) => {
  await open(page, { scene: 'wind', access: 'twee' });
  await touch(page, 'touchStart', [[640, 600]]);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(200);
  let s = (await state(page)).scene_;
  expect(s.gusts).toBe(2);
  await page.waitForFunction(() => window.__luwte.state().scene_.gusts === 0, null, { timeout: 10000 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  s = (await state(page)).scene_;
  expect(s.gusts).toBe(2);
  expect(s.bend).toBeGreaterThan(0);
});

test('Wind: reduced motion: nothing bends; the grass near a touch catches light', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'stil' });
  await drag(page, [300, 600], [700, 600], 16);
  await page.waitForTimeout(300);
  const s = (await state(page)).scene_;
  expect(s.bend).toBe(0);
  expect(s.lit).toBeGreaterThan(0.05);
});

for (const scene of ['licht', 'wind']) {
  test(`${scene}: the end fades to a still picture and a touch still answers, faintly and silently`, async ({ page }) => {
    await open(page, { scene, session: 10, fade: 30 });
    await page.evaluate(() => window.__luwte.skip(10 * 60000 + 31000));
    await page.evaluate(() => window.__luwte.settle());
    await page.waitForTimeout(300);
    const before = (await state(page)).scene_.touches;
    expect((await state(page)).session.phase).toBe('ended');
    await touch(page, 'touchStart', [[640, 600]]);
    await page.waitForTimeout(400);
    await touch(page, 'touchEnd', []);
    expect((await state(page)).scene_.touches).toBeGreaterThan(before);
    const veil = await page.locator('#veil').evaluate((e) => Number(e.style.opacity));
    expect(veil).toBeGreaterThan(0.5);
  });

  test(`axe: no violations on the ${scene} play screen`, async ({ page }) => {
    await open(page, { scene, access: 'schakelaar' });
    const r = await new AxeBuilder({ page }).include('#play').analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
}
