// Geluiden, Luwte's third Bazibo activity: animals that call when touched (core/geluiden.js; its rules in
// tests/unit/geluiden.test.mjs). Here: that the app plays them: a touch anywhere calls an animal, one voice per animal,
// at most three at once, the presets, reduced motion, the touch sensitivity, the corner, switch scanning, the sequence,
// the chooser and the carer screen, every call's loudness measured offline, the animals clear of the meadow in grey.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, touch, holdCorner } from './helpers.mjs';
import { loudness } from './loudness.mjs';

const MIN = 60000;
const G_ = (page) => state(page).then((s) => s.scene_);
const heard = (page) => state(page).then((s) => s.audio);
// the middle of animal i's area
const mid = (s, i) => [s.areas[i].x + s.areas[i].w / 2, s.areas[i].y + s.areas[i].h / 2];
const loaded = (page, n) => expect.poll(async () => (await G_(page)).loaded, { timeout: 8000 }).toBeGreaterThanOrEqual(n);
// the first call must be decoded before it sounds: wait until the audio has played something (or give up)
const calls = (page, n) => expect.poll(async () => (await heard(page)).calls, { timeout: 5000 }).toBeGreaterThanOrEqual(n);

test('geluiden: a touch on an animal: its call, its light and its lift; nothing to win or lose, no words', async ({ page }) => {
  await open(page, { scene: 'geluiden' });
  let s = await G_(page);
  expect((await state(page)).scene).toBe('geluiden');
  expect(s.tone).toBe('gewoon');
  expect(s.animals).toEqual(['koe', 'schaap', 'paard', 'eend', 'kip', 'kat']);
  await loaded(page, 6);
  await touch(page, 'touchStart', [mid(s, 0)]);
  await page.waitForTimeout(400);
  await calls(page, 1);
  s = await G_(page);
  expect(s).toMatchObject({ calls: 1, last: 0 });
  expect(s.lit[0]).toBeGreaterThan(0.5);
  expect(s.lift[0]).toBeGreaterThan(1);
  expect(s.lit[1]).toBe(0);
  expect((await state(page)).halos).toBe(1);
  await touch(page, 'touchEnd', []);
  // the light and the lift go when the call is over
  await expect.poll(async () => (await G_(page)).lit[0], { timeout: 8000 }).toBe(0);
  expect((await G_(page)).lift[0]).toBe(0);
  // the grass between two animals calls too: nothing misses
  await touch(page, 'touchStart', [[s.areas[1].x + 8, s.areas[1].y + 8]]);
  await touch(page, 'touchEnd', []);
  expect((await G_(page)).last).toBe(1);
  expect((await page.locator('#stage').textContent()).trim()).toBe('');
});

test('geluiden: one voice per animal: touching it again while it calls adds no second call; three at most at once', async ({ page }) => {
  await open(page, { scene: 'geluiden', busy: 'meer', motion: 'normaal' });
  const s = await G_(page);
  expect(s.animals.length).toBe(8);
  await loaded(page, 8);
  await touch(page, 'touchStart', [mid(s, 0)]);
  await touch(page, 'touchEnd', []);
  await calls(page, 1);
  for (let k = 0; k < 4; k++) {
    await touch(page, 'touchStart', [mid(s, 0)]);
    await page.waitForTimeout(60);
    await touch(page, 'touchEnd', []);
    await page.waitForTimeout(260);
  }
  let a = await heard(page);
  expect(a.calls).toBe(1);
  expect(a.callBusy).toBeGreaterThan(0);
  // five animals at once (two hands, five fingers): never more than three call
  await touch(page, 'touchStart', [1, 2, 3, 4, 5].map((i) => mid(s, i)));
  await page.waitForTimeout(800);
  await touch(page, 'touchEnd', []);
  a = await heard(page);
  expect(a.callMost).toBeLessThanOrEqual(3);
  expect(a.callFaded).toBeGreaterThan(0);
});

test('geluiden: a finger sliding from animal to animal calls each it comes to; a tremor on a border calls once', async ({ page }) => {
  await open(page, { scene: 'geluiden' });
  const s = await G_(page);
  const y = s.areas[0].y + s.areas[0].h / 2;
  await touch(page, 'touchStart', [[20, y]]);
  for (let x = 20; x <= 1260; x += 20) {
    await touch(page, 'touchMove', [[x, y]]);
    await page.waitForTimeout(16);
  }
  expect((await G_(page)).calls).toBe(3); // the three of the back row
  const border = s.areas[1].x;
  for (let k = 0; k < 40; k++) {
    await touch(page, 'touchMove', [[border + (k % 2 ? 10 : -10), y]]);
    await page.waitForTimeout(16);
  }
  expect((await G_(page)).calls).toBeLessThanOrEqual(4);
  await touch(page, 'touchEnd', []);
});

test('geluiden: a larger tremor (2 x 25 px, 8 s) on a border calls at most once more', async ({ page }) => {
  await open(page, { scene: 'geluiden' });
  const s = await G_(page);
  const y = s.areas[0].y + s.areas[0].h / 2;
  const border = s.areas[1].x;
  await touch(page, 'touchStart', [[border - 5, y]]);
  await page.waitForTimeout(100);
  for (let k = 0; k < 300; k++) {
    await touch(page, 'touchMove', [[border + 25 * Math.sin((2 * Math.PI * 5 * k) / 60), y]]);
    await page.waitForTimeout(16);
  }
  await touch(page, 'touchEnd', []);
  expect((await G_(page)).calls).toBeLessThanOrEqual(2);
});

test('geluiden: a finger sliding along the bottom edge of the screen still calls each animal it comes to', async ({ page }) => {
  await open(page, { scene: 'geluiden' });
  await touch(page, 'touchStart', [[20, 792]]);
  for (let x = 20; x <= 1260; x += 20) {
    await touch(page, 'touchMove', [[x, 792]]);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(400);
  expect((await G_(page)).calls).toBe(3); // the three of the front row
  await touch(page, 'touchEnd', []);
});

test('geluiden: a hand that slides into the next animal and stops there calls it (a moment later)', async ({ page }) => {
  await open(page, { scene: 'geluiden' });
  const s = await G_(page);
  const y = s.areas[0].y + s.areas[0].h / 2;
  await touch(page, 'touchStart', [[s.areas[0].x + s.areas[0].w / 2, y]]);
  for (let x = s.areas[0].x + s.areas[0].w / 2; x <= s.areas[1].x + 120; x += 30) {
    await touch(page, 'touchMove', [[x, y]]);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(500);
  expect((await G_(page)).calls).toBe(2);
  expect((await G_(page)).last).toBe(1);
  await touch(page, 'touchEnd', []);
});

test('geluiden: Prikkelarm: four animals with soft calls, softer and rounder, no lift, less light, grey', async ({ page }) => {
  await open(page, { scene: 'geluiden', volume: 0.2, brightness: 0.7, palette: 'grijs', motion: 'stil', busy: 'weinig' });
  let s = await G_(page);
  expect(s.tone).toBe('zacht');
  expect(s.animals).toEqual(['koe', 'schaap', 'paard', 'eend']);
  await loaded(page, 4);
  await touch(page, 'touchStart', [mid(s, 2)]);
  await page.waitForTimeout(500);
  s = await G_(page);
  expect(s.calls).toBe(1);
  expect(s.lift[2]).toBe(0);
  expect(s.lit[2]).toBeLessThanOrEqual(0.8);
  expect((await state(page)).palette).toBe('grijs');
  await touch(page, 'touchEnd', []);
});

test('geluiden: Prikkelrijk: all eight, the full light', async ({ page }) => {
  await open(page, { scene: 'geluiden', volume: 0.65, brightness: 1, palette: 'rijk', motion: 'normaal', busy: 'meer' });
  const s = await G_(page);
  expect(s.tone).toBe('rijk');
  expect(s.animals).toEqual(['koe', 'schaap', 'paard', 'eend', 'kip', 'kat', 'varken', 'hond']);
});

test('geluiden: the presets from the carer screen: another set of animals, the scan ring follows', async ({ page }) => {
  await open(page, { scene: 'geluiden', access: 'twee' }, { pin: '' });
  expect((await state(page)).scan.n).toBe(6);
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  await page.locator('[data-preset="arm"]').click();
  await page.locator('#resume').click();
  await expect(page.locator('#carer')).toBeHidden();
  const s = await state(page);
  expect(s.scene_.tone).toBe('zacht');
  expect(s.scene_.animals.length).toBe(4);
  expect(s.scan.n).toBe(4);
  expect(s.zones.length).toBe(4);
});

test('geluiden: Alles stil calms the animals (no lift, no sound) but keeps them all on the meadow', async ({ page }) => {
  await open(page, { scene: 'geluiden', busy: 'meer', motion: 'normaal' }, { pin: '' });
  expect((await G_(page)).animals.length).toBe(8);
  await holdCorner(page, 1300);
  await page.locator('#all-still').click();
  await page.locator('#resume').click();
  await expect(page.locator('#carer')).toBeHidden();
  const s = await G_(page);
  expect(s.animals.length).toBe(8);
  expect(s.tone).toBe('zacht');
});

test('geluiden: a touch again near the end of a call brings its light back but never lifts it without its call', async ({ page }) => {
  await open(page, { scene: 'geluiden' });
  const s = await G_(page);
  await loaded(page, 6);
  await touch(page, 'touchStart', [mid(s, 1)]); // the sheep, 1.14 s
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(950);
  await touch(page, 'touchStart', [mid(s, 1)]);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(1300); // past the call's end and the settling
  expect((await G_(page)).lift[1]).toBe(0);
});

test('geluiden: with the tablet\'s reduced motion an animal does not move: only its light', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { scene: 'geluiden', motion: 'normaal' });
  const s = await G_(page);
  expect(s.tone).toBe('gewoon'); // the tablet's setting keeps the profile's animals and calls
  await touch(page, 'touchStart', [mid(s, 1)]);
  await page.waitForTimeout(500);
  const t = await G_(page);
  expect(t.lift[1]).toBe(0);
  expect(t.lit[1]).toBeGreaterThan(0.5);
  await touch(page, 'touchEnd', []);
});

test('geluiden: the profile\'s touch sensitivity holds: a quick tap calls nothing, a touch that stays calls; a palm left out', async ({ page }) => {
  await open(page, { scene: 'geluiden', tapMin: 0.35, repeatGap: 1, slide: 100, ignoreBig: true });
  const s = await G_(page);
  await touch(page, 'touchStart', [mid(s, 1)]);
  await page.waitForTimeout(120);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(300);
  expect((await G_(page)).calls).toBe(0);
  await touch(page, 'touchStart', [[...mid(s, 2), 45]]);
  await page.waitForTimeout(500);
  await touch(page, 'touchEnd', []);
  expect((await G_(page)).calls).toBe(0);
  await touch(page, 'touchStart', [mid(s, 3)]);
  await page.waitForTimeout(600);
  expect((await G_(page)).calls).toBe(1);
  await touch(page, 'touchEnd', []);
});

test('geluiden: the corner held one second opens the carer screen (and a touch there calls the animal of that corner)', async ({ page }) => {
  await open(page, { scene: 'geluiden' }, { pin: '' });
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  const s = await G_(page);
  expect(s.calls).toBe(1);
  expect(s.last).toBe(2); // the top right animal
});

test('geluiden: switch scanning: the ring goes over the animals, a press calls the ringed one', async ({ page }) => {
  await open(page, { scene: 'geluiden', access: 'twee' });
  let s = await state(page);
  expect(s.scan.n).toBe(6);
  for (const z of s.zones) expect(z.r).toBeGreaterThanOrEqual(64);
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  s = await state(page);
  expect(s.scene_.calls).toBe(1);
  expect(s.scene_.last).toBe(s.scan.i);
  await calls(page, 1);
});

test('geluiden: a step in a sequence: its picture in the strip, the change into it, it calls', async ({ page }) => {
  await open(page, { seq: { on: true, steps: [{ scene: 'water', min: 2 }, { scene: 'geluiden', min: 2 }] } });
  await expect(page.locator('#strip .st img').nth(1)).toHaveAttribute('src', 'img/geluiden.jpg');
  await page.evaluate((m) => window.__luwte.skip(m), 2 * MIN + 500);
  await page.evaluate(() => window.__luwte.seqTick());
  await expect(page.locator('#turn img')).toHaveAttribute('src', 'img/geluiden.jpg');
  await expect.poll(async () => (await state(page)).turn, { timeout: 8000 }).toBe('off');
  expect((await state(page)).scene).toBe('geluiden');
  const s = await G_(page);
  await touch(page, 'touchStart', [mid(s, 0)]);
  await touch(page, 'touchEnd', []);
  expect((await G_(page)).calls).toBe(1);
});

test('geluiden: after the session\'s end a touch still answers, faintly and without a sound', async ({ page }) => {
  await open(page, { scene: 'geluiden', session: 10, fade: 30 });
  await page.evaluate((m) => window.__luwte.skip(m), 11 * MIN);
  await page.evaluate(() => window.__luwte.settle());
  await expect.poll(async () => (await state(page)).session.phase, { timeout: 4000 }).toBe('ended');
  await page.waitForTimeout(300);
  const s0 = await G_(page);
  await touch(page, 'touchStart', [mid(s0, 0)]);
  await page.waitForTimeout(400);
  const s = await state(page);
  expect(s.scene_.calls).toBe(1);
  expect(s.scene_.lit[0]).toBeLessThan(0.4);
  expect(s.audio.calls).toBe(0);
  await touch(page, 'touchEnd', []);
});

test('geluiden: on the chooser and the carer screen: its tile, "activiteit", its line only while it is chosen; axe', async ({ page }) => {
  await open(page, { start: 'kiezen' }, { pin: '' });
  await expect(page.locator('.k-tile[data-scene="geluiden"]')).toHaveAccessibleName('Geluiden');
  await page.locator('.k-tile[data-scene="geluiden"]').click();
  await expect(page.locator('#kiezen')).toBeHidden();
  expect((await state(page)).scene).toBe('geluiden');
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  await expect(page.locator('#scene-pick input[value="geluiden"]')).toBeChecked();
  await expect(page.locator('#scene-pick label:has(input[value="geluiden"])')).toContainText('activiteit');
  await expect(page.locator('#geluiden-note')).toBeVisible();
  await expect(page.locator('#strooien-note')).toBeHidden();
  const r = await new AxeBuilder({ page }).include('#carer').analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
});

for (const [name, w, h] of [['phone', 390, 844], ['tablet portrait', 820, 1180], ['phone landscape', 844, 390]]) {
  test(`geluiden on a ${name}: every animal in its own large area, each drawn whole on the screen`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { scene: 'geluiden', busy: 'meer', motion: 'normaal' });
    await loaded(page, 8);
    const s = await G_(page);
    expect(s.animals.length).toBe(8);
    for (const a of s.areas) expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(120);
    for (const b of s.boxes) {
      expect(b.x).toBeGreaterThanOrEqual(-2);
      expect(b.y).toBeGreaterThanOrEqual(-2);
      expect(b.x + b.w).toBeLessThanOrEqual(w + 2);
      expect(b.y + b.h).toBeLessThanOrEqual(h + 2);
    }
  });
}

test('geluiden: every call, rendered offline: 1 dB under a Water note (the dog 3 dB), all within 1 dB, Prikkelarm softer, no click', async ({ page }) => {
  await open(page, { scene: 'geluiden' });
  const names = ['koe', 'schaap', 'paard', 'eend', 'kip', 'kat', 'varken', 'hond'];
  const r = await loudness(page, [{ id: 'water', kind: 'water' }, ...names.flatMap((name) => [{ id: name, kind: 'call', name }, { id: `${name}-z`, kind: 'call', name, tone: 'zacht' }])]);
  const water = r.water.lufs;
  for (const n of names) {
    const want = n === 'hond' ? -3 : -1;
    expect(r[n].lufs - water, `${n}: ${(r[n].lufs - water).toFixed(2)} LU`).toBeLessThanOrEqual(want + 0.5);
    expect(r[n].lufs - water, `${n}`).toBeGreaterThanOrEqual(want - 1);
    expect(r[`${n}-z`].lufs, `${n} at Prikkelarm`).toBeLessThan(r[n].lufs);
    expect(r[n].peak).toBeLessThan(0.2); // (a Water note peaks at 0.073; the soft clipper starts far above)
    expect(r[n].start, `${n}: the first 10 ms`).toBeLessThan(0.02);
  }
});

for (const [name, profile] of [
  ['Prikkelarm (grey, brightness 0.7)', { palette: 'grijs', brightness: 0.7, motion: 'stil', volume: 0.2 }],
  ['Prikkelrijk in grey', { palette: 'grijs', busy: 'meer', motion: 'normaal' }],
  ['high contrast in grey', { palette: 'grijs', contrast: 'hoog', busy: 'meer', motion: 'normaal' }],
]) {
  test(`geluiden on screen, ${name}: every animal stands clear of the meadow round it`, async ({ page }) => {
    const { PNG } = await import('pngjs');
    const { ratio } = await import('../../web/js/contrast.js');
    await open(page, { scene: 'geluiden', ...profile });
    const n = (await G_(page)).animals.length;
    await loaded(page, n);
    await page.waitForTimeout(300);
    const s = await G_(page);
    const png = PNG.sync.read(await page.screenshot());
    const lum = (x, y) => {
      const k = (Math.round(y) * png.width + Math.round(x)) * 4;
      return [png.data[k], png.data[k + 1], png.data[k + 2]];
    };
    for (let i = 0; i < n; i++) {
      const b = s.boxes[i];
      // the animal's body (the middle of its box) against the meadow beside its box
      const body = lum(b.x + b.w / 2, b.y + b.h * 0.5);
      const side = lum(Math.max(2, b.x - 6), b.y + b.h * 0.6);
      expect(ratio(body, side), `${s.animals[i]}`).toBeGreaterThanOrEqual(1.8);
    }
  });
}
