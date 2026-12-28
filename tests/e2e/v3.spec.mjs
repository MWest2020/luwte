// v3 (Mark, 28 Dec 2026): more to see for every touch, in every scene, and scenes that change slowly by themselves.
// The models' own rules are in tests/unit/air.test.mjs; here: that the app shows them.
import { test, expect } from '@playwright/test';
import { open, state, touch, drag } from './helpers.mjs';

const scene = async (page) => (await state(page)).scene_;

for (const name of ['water', 'zand', 'licht', 'wind']) {
  for (const motion of ['normaal', 'stil']) {
    test(`${name} (${motion}): a light comes under every touch, follows it, and fades when it lifts`, async ({ page }) => {
      await open(page, { scene: name, motion });
      await touch(page, 'touchStart', [[400, 500], [800, 300]]);
      await page.waitForTimeout(600);
      expect((await state(page)).halos).toBe(2);
      const halo = page.locator('#glow .halo.on').first();
      const box = await halo.boundingBox();
      // round the touch, and larger than a fingertip
      expect(Math.abs(box.x + box.width / 2 - 400)).toBeLessThan(3);
      expect(Math.abs(box.y + box.height / 2 - 500)).toBeLessThan(3);
      expect(box.width).toBeGreaterThan(120);
      expect(Number(await halo.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.8);
      await touch(page, 'touchMove', [[460, 540], [800, 300]]);
      await page.waitForTimeout(100);
      const moved = await halo.boundingBox();
      expect(Math.abs(moved.x + moved.width / 2 - 460)).toBeLessThan(3);
      await touch(page, 'touchEnd', []);
      await page.waitForTimeout(300);
      expect((await state(page)).halos).toBe(0);
      // it fades (never gone at once), and it never takes a touch
      const o = await page.locator('#glow .halo').first().evaluate((e) => Number(getComputedStyle(e).opacity));
      expect(o).toBeGreaterThan(0.2);
      expect(o).toBeLessThan(1);
      expect(await page.locator('#glow').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    });
  }
}

test('a switch press shows its light at the ringed place', async ({ page }) => {
  await open(page, { scene: 'water', access: 'toetsenbord' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  const s = await state(page);
  expect(s.halos).toBe(1);
  const z = s.zones[s.scan.i];
  const box = await page.locator('#glow .halo.on').first().boundingBox();
  expect(Math.abs(box.x + box.width / 2 - z.x)).toBeLessThan(3);
  await page.waitForTimeout(1200);
  expect((await state(page)).halos).toBe(0);
});

test('water: a touched lily pad dips, turns, drifts a little and catches the light; the ring comes too', async ({ page }) => {
  await open(page, { scene: 'water', motion: 'normaal' });
  const pad = (await scene(page)).padsAt[1];
  await page.touchscreen.tap(pad.x + pad.r * 0.5, pad.y);
  await page.waitForTimeout(700);
  const s = await scene(page);
  expect(s.padTouches).toBe(1);
  expect(s.rings).toBe(1);
  expect(s.padsAt[1].dip).toBeGreaterThan(0.05);
  expect(s.padsAt[1].spin).toBeGreaterThan(0.05);
  expect(s.padsAt[1].lit).toBeGreaterThan(0.3);
  expect(s.padsAt[1].x).toBeLessThan(pad.x);
  expect(s.padsAt[0].spin).toBe(0);
  // open water: no pad answers
  await page.touchscreen.tap(640, 420);
  expect((await scene(page)).padTouches).toBe(1);
});

test('water: reduced motion: a touched pad stays where it is and only catches the light', async ({ page }) => {
  await open(page, { scene: 'water', motion: 'stil' });
  const pad = (await scene(page)).padsAt[1];
  await page.touchscreen.tap(pad.x + 20, pad.y);
  await page.waitForTimeout(700);
  const s = (await scene(page)).padsAt[1];
  expect(s.lit).toBeGreaterThan(0.3);
  expect([s.x, s.y, s.spin, s.dip]).toEqual([pad.x, pad.y, 0, 0]);
});

test('water: fish come up beside a hand that rests, and slip away and down from a fast one', async ({ page }) => {
  await open(page, { scene: 'water', motion: 'normaal' });
  const f = (await scene(page)).fish[0];
  const at = [f.x + 120, f.y + 30];
  await touch(page, 'touchStart', [at]);
  await page.waitForFunction(() => window.__luwte.state().scene_.rise[0] > 0.9, null, { timeout: 25000 });
  let s = await scene(page);
  const d = Math.hypot(s.fish[0].x - at[0], s.fish[0].y - at[1]);
  expect(d).toBeLessThan(170);
  // a fast swipe past it
  for (let i = 1; i <= 8; i++) {
    await touch(page, 'touchMove', [[at[0] + i * 45, at[1] - i * 20]]);
    await page.waitForTimeout(16);
  }
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(1500);
  s = await scene(page);
  expect(s.rise[0]).toBeLessThan(0.3);
  expect(Math.hypot(s.fish[0].x - at[0], s.fish[0].y - at[1])).toBeGreaterThan(d + 20);
});

test('water: the reeds sway by themselves and lean away from a touch beside them', async ({ page }) => {
  await open(page, { scene: 'water', motion: 'normaal' });
  await page.waitForTimeout(1500);
  let s = await scene(page);
  expect(s.reeds.length).toBe(10);
  expect(Math.max(...s.reeds.map((q) => Math.abs(q.air)))).toBeGreaterThan(0.002);
  expect(s.reeds.every((q) => q.a === 0)).toBe(true);
  expect(await page.locator('#above canvas.sprite').count()).toBe(10);
  const q = s.reeds[2];
  const mx = q.x + Math.cos(q.dir) * q.len * 0.6;
  const my = q.y + Math.sin(q.dir) * q.len * 0.6;
  await page.touchscreen.tap(mx + 30, my + 30);
  await page.waitForTimeout(500);
  s = await scene(page);
  expect(Math.abs(s.reeds[2].a)).toBeGreaterThan(0.01);
  expect(Math.abs(s.reeds[7].a)).toBeLessThan(0.003); // the far clump did not notice
});

test('wind: the breeze, the clouds and the leaves go by themselves; a touch stirs a leaf up', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'normaal', busy: 'meer' });
  const c0 = (await scene(page)).clouds;
  await page.waitForTimeout(4000);
  let s = await scene(page);
  expect(s.air).toBeGreaterThan(0.005);
  expect(s.bend).toBe(0); // nobody touched the grass
  expect(s.clouds[0]).toBeGreaterThan(c0[0]);
  expect(s.leaves.length).toBeGreaterThanOrEqual(1);
  const by = (q) => Math.abs(q.x - 500) < 40 && q.y > 520 && q.y < 620;
  expect(s.leaves.filter(by).length).toBe(0);
  await page.touchscreen.tap(500, 620);
  await page.waitForTimeout(400);
  s = await scene(page);
  expect(s.leaves.filter(by).length).toBe(1); // it rises out of the grass where the touch was
});

test('wind: the dragonfly comes to a hand that rests, lands on a blade beside it, and a fast hand sends it off', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'normaal' });
  await touch(page, 'touchStart', [[560, 560]]);
  await page.waitForFunction(() => window.__luwte.state().scene_.fly.state === 'perched', null, { timeout: 40000 });
  await page.waitForTimeout(1200);
  const f = (await scene(page)).fly;
  expect(f.visits).toBe(1);
  expect(f.op).toBe(1);
  expect(f.wing).toBeLessThan(0.1);
  const d = Math.hypot(f.x - 560, f.y - 560);
  expect(d).toBeGreaterThan(50);
  expect(d).toBeLessThan(320);
  // a fast hand to it
  for (let i = 1; i <= 6; i++) {
    await touch(page, 'touchMove', [[560 + ((f.x - 560) * i) / 6, 560 + ((f.y + 40 - 560) * i) / 6]]);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  expect((await scene(page)).fly.state).toBe('leaving');
  await touch(page, 'touchEnd', []);
  await page.waitForFunction(() => window.__luwte.state().scene_.fly.state === 'away', null, { timeout: 20000 });
});

test('wind: reduced motion: no breeze and no leaves; beside a resting hand the dragonfly appears sitting, slowly', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'stil' });
  await touch(page, 'touchStart', [[560, 560]]);
  await page.waitForFunction(() => window.__luwte.state().scene_.fly.state === 'perched', null, { timeout: 10000 });
  let s = await scene(page);
  expect(s.fly.op).toBeLessThan(0.7); // not there at once
  const at = [s.fly.x, s.fly.y];
  await page.waitForTimeout(2200);
  s = await scene(page);
  expect([s.fly.x, s.fly.y]).toEqual(at);
  expect(s.fly.op).toBeGreaterThan(0.9);
  expect(s.air).toBe(0);
  expect(s.leaves).toEqual([]);
  await touch(page, 'touchEnd', []);
});

test('wind: a switch press calls the dragonfly to its place', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'normaal', access: 'toetsenbord' });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__luwte.state().scene_.fly.state !== 'away', null, { timeout: 8000 });
  await page.waitForFunction(() => window.__luwte.state().scene_.fly.state === 'perched', null, { timeout: 40000 });
  const s = await state(page);
  const z = s.zones[0];
  expect(Math.hypot(s.scene_.fly.x - z.x, s.scene_.fly.y - z.y)).toBeLessThan(330);
});

test('licht: a touch leaves a mote of light, a moving hand a few along its way, a touch on the water a slow ring', async ({ page }) => {
  await open(page, { scene: 'licht', motion: 'normaal' });
  await touch(page, 'touchStart', [[400, 250]]);
  await page.waitForTimeout(200);
  let s = await scene(page);
  expect(s.motes).toBe(1);
  expect(s.ripples).toBe(0); // in the sky: no ring
  for (let i = 1; i <= 30; i++) {
    await touch(page, 'touchMove', [[400 + i * 16, 250]]);
    await page.waitForTimeout(30);
  }
  s = await scene(page);
  expect(s.motes).toBeGreaterThanOrEqual(3);
  expect(s.motes).toBeLessThanOrEqual(5); // never a shower
  await touch(page, 'touchEnd', []);
  await page.touchscreen.tap(640, 650);
  await page.waitForTimeout(300);
  expect((await scene(page)).ripples).toBe(1);
  // all of it goes again by itself
  await page.waitForFunction(() => window.__luwte.state().scene_.motes === 0 && window.__luwte.state().scene_.ripples === 0, null, { timeout: 10000 });
});

test('licht: reduced motion: once the mote is gone and the lights are dim again the scene sleeps', async ({ page }) => {
  await open(page, { scene: 'licht', motion: 'stil' });
  await page.touchscreen.tap(640, 650);
  await page.waitForTimeout(300);
  expect((await scene(page)).motes).toBe(1);
  await page.waitForFunction(() => window.__luwte.state().scene_.motes === 0 && window.__luwte.state().scene_.glow === 0, null, { timeout: 15000 });
  await page.waitForTimeout(4500);
  await page.evaluate(() => window.__luwte.resetStats());
  await page.waitForTimeout(800);
  expect((await page.evaluate(() => window.__luwte.stats())).frames).toBeLessThan(3);
});

test('after the end the light under a touch is much fainter, and nothing new comes by itself', async ({ page }) => {
  await open(page, { scene: 'wind', session: 10, fade: 30 });
  await page.evaluate(() => window.__luwte.skip(10 * 60000 + 31000));
  await page.evaluate(() => window.__luwte.settle());
  await page.waitForTimeout(400);
  await touch(page, 'touchStart', [[640, 600]]);
  await page.waitForTimeout(3200);
  const o = await page.locator('#glow .halo.on').first().evaluate((e) => Number(getComputedStyle(e).opacity));
  expect(o).toBeGreaterThan(0.1);
  expect(o).toBeLessThan(0.5);
  const s = await scene(page);
  expect(s.fly.state).toBe('away');
  expect(s.leaves).toEqual([]);
  await touch(page, 'touchEnd', []);
});

test('zand: the groove and the light go together; a drag keeps one light, not a trail of them', async ({ page }) => {
  await open(page, { scene: 'zand' });
  await drag(page, [200, 400], [700, 380], 20);
  await page.waitForTimeout(100);
  expect(await page.locator('#glow .halo').count()).toBe(1);
  expect((await scene(page)).lines).toBe(1);
});
