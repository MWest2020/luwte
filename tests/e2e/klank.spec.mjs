// Klank, Luwte's first Bazibo activity: tone bars that every touch plays (core/klank.js; its rules in
// tests/unit/klank.test.mjs). Here: that the app plays them: every finger its own note, sliding plays on, the presets,
// reduced motion, the touch sensitivity, the corner, the sequence, the chooser and the carer screen, the loudness cap.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, touch, holdCorner } from './helpers.mjs';

const MIN = 60000;
const K = (page) => state(page).then((s) => s.scene_);
const heard = (page) => state(page).then((s) => s.audio);
// 1280 x 800: five areas of 256 px, bar i in the middle of its area
const X = (i) => 128 + 256 * i;

test('klank: a touch plays its bar: a tone, the bar\'s light, a ring and the light under the touch; nothing to win or lose', async ({ page }) => {
  await open(page, { scene: 'klank' });
  let s = await state(page);
  expect(s.scene).toBe('klank');
  expect(s.scene_.bars).toBe(5);
  expect(s.scene_.tone).toBe('gewoon');
  // the notes: the calm scale, low to high from the left
  expect(s.scene_.notes).toEqual([261.63, 293.66, 329.63, 392, 440]);
  await touch(page, 'touchStart', [[X(1), 400]]);
  await page.waitForTimeout(250);
  s = await state(page);
  expect(s.scene_).toMatchObject({ strikes: 1, last: 1, rings: 1 });
  expect(s.scene_.lit[1]).toBeGreaterThan(0.4);
  expect(s.scene_.lit[0]).toBe(0);
  expect(s.halos).toBe(1);
  expect(s.audio.klank).toBe(1);
  // a resting hand keeps its bar softly lit; lifted, the light fades with the tone
  await page.waitForTimeout(2500);
  expect((await K(page)).lit[1]).toBeGreaterThan(0.2);
  await touch(page, 'touchEnd', []);
  await expect.poll(async () => (await K(page)).lit[1], { timeout: 6000 }).toBe(0);
  // the felt between two bars plays too: nothing misses
  await touch(page, 'touchStart', [[256 + 20, 60]]);
  await touch(page, 'touchEnd', []);
  expect((await K(page)).last).toBe(1);
  // no words on the play screen
  expect((await page.locator('#stage').textContent()).trim()).toBe('');
});

test('klank: every finger plays its own bar at the same moment (two hands, two notes); a palm one softer note', async ({ page }) => {
  await open(page, { scene: 'klank' });
  await touch(page, 'touchStart', [[X(0), 300], [X(4), 500]]);
  await page.waitForTimeout(200);
  let s = await state(page);
  expect(s.hands).toBe(2);
  expect(s.scene_.strikes).toBe(2);
  expect(s.audio.klank).toBe(2); // both sound: no gap between two fingers swallows one
  expect(s.scene_.lit[0]).toBeGreaterThan(0.3);
  expect(s.scene_.lit[4]).toBeGreaterThan(0.3);
  await touch(page, 'touchEnd', []);
  // three, then five fingers together (Drukte Weinig: five touches answer)
  await touch(page, 'touchStart', [0, 1, 2, 3, 4].map((i) => [X(i), 400]));
  await page.waitForTimeout(200);
  s = await state(page);
  expect(s.scene_.strikes).toBe(7);
  expect(s.audio.klank).toBe(7);
  await touch(page, 'touchEnd', []);
  // a palm (one large contact): one note
  await touch(page, 'touchStart', [[X(2), 400, 40]]);
  await page.waitForTimeout(100);
  await touch(page, 'touchEnd', []);
  expect((await heard(page)).klank).toBe(8);
});

test('klank: a finger sliding over the bars plays each one it comes to; resting on a border plays nothing more', async ({ page }) => {
  await open(page, { scene: 'klank' });
  await touch(page, 'touchStart', [[60, 400]]);
  for (let x = 60; x <= 1220; x += 20) {
    await touch(page, 'touchMove', [[x, 400 + 10 * Math.sin(x / 50)]]);
    await page.waitForTimeout(16);
  }
  let s = await state(page);
  expect(s.scene_.strikes).toBe(5); // bar 0, then 1, 2, 3, 4: each once
  expect(s.scene_.last).toBe(4);
  // a trembling finger on the border of bars 3 and 4: no stream of notes
  for (let k = 0; k < 30; k++) {
    await touch(page, 'touchMove', [[1024 + (k % 2 ? 9 : -9), 400]]);
    await page.waitForTimeout(16);
  }
  s = await state(page);
  expect(s.scene_.strikes).toBeLessThanOrEqual(6);
  await touch(page, 'touchEnd', []);
});

test('klank: loudness stays capped: ten fingers again and again never ring more than eight voices', async ({ page }) => {
  await open(page, { scene: 'klank', busy: 'meer' });
  const pts = Array.from({ length: 10 }, (_, i) => [70 + i * 120, 200 + (i % 3) * 200]);
  for (let r = 0; r < 6; r++) {
    await touch(page, 'touchStart', pts);
    await page.waitForTimeout(60);
    await touch(page, 'touchEnd', []);
    await page.waitForTimeout(300);
  }
  const a = await heard(page);
  expect(a.klank).toBeGreaterThan(30);
  expect(a.most).toBeLessThanOrEqual(8);
  expect(a.peak).toBeLessThanOrEqual(0.07);
  expect(a.choked).toBeGreaterThan(0); // the same bar again fades its own tail first
});

test('klank: what reaches the speaker, rendered offline: one bar no louder than a Water note, five together at most 6 dB louder (RMS), no click', async ({ page }) => {
  await open(page, { scene: 'klank' });
  const r = await page.evaluate(async () => {
    const A = await import('./js/audio.js');
    const K = await import('./js/core/klank.js');
    const peakOf = async (play) => {
      const ctx = new OfflineAudioContext(1, 44100 * 3, 44100);
      play(ctx);
      const d = (await ctx.startRendering()).getChannelData(0);
      let m = 0;
      let early = 0;
      let sq = 0;
      for (let i = 0; i < d.length; i++) {
        m = Math.max(m, Math.abs(d[i]));
        if (i < 44100 * 0.004) early = Math.max(early, Math.abs(d[i]));
        if (i < 44100 * 0.6) sq += d[i] * d[i];
      }
      return { m, early, rms: Math.sqrt(sq / (44100 * 0.6)) };
    };
    const bars = (tone, n) => (ctx) => {
      const path = A.klankPath(ctx, ctx.destination);
      for (let i = 0; i < n; i++) A.klankVoice(ctx, path, A.CALM_SCALE[2 + i], K.TONES[tone], K.klankPeak(i, 1, tone), 0);
    };
    return {
      water: await peakOf((ctx) => A.calmVoice(ctx, ctx.destination, A.CALM_SCALE[2], 0.6, 2, 0)),
      one: await peakOf(bars('gewoon', 1)),
      five: await peakOf(bars('gewoon', 5)),
      fiveRich: await peakOf(bars('rijk', 5)),
      soft: await peakOf(bars('zacht', 1)),
    };
  });
  console.log(JSON.stringify(r));
  // loudness (RMS over the first 0.6 s) and peak: one bar no louder than one Water note
  expect(r.one.m).toBeLessThanOrEqual(r.water.m * 1.01);
  expect(r.one.rms).toBeLessThanOrEqual(r.water.rms * 1.12); // (+1 dB: a bar's strike is quicker than Water's swell)
  // five fingers at once: at most 6 dB louder than one (RMS), the peak never past 0.2 (before the carer's volume)
  for (const x of [r.five, r.fiveRich]) {
    expect(x.rms).toBeLessThanOrEqual(r.one.rms * 2);
    expect(x.m).toBeLessThanOrEqual(0.2);
  }
  expect(r.soft.m).toBeLessThan(r.one.m);
  expect(r.one.early).toBeLessThan(r.one.m * 0.5); // the rise takes its time: never a click
});

test('klank: Prikkelarm is a soft tone and less to see (no rings, less light); Prikkelrijk seven bars, a fuller tone, two rings', async ({ page }) => {
  await open(page, { scene: 'klank', sound: true, volume: 0.2, brightness: 0.7, palette: 'grijs', motion: 'stil', busy: 'weinig' });
  await touch(page, 'touchStart', [[X(2), 400]]);
  await page.waitForTimeout(400);
  let s = await state(page);
  expect(s.scene_.tone).toBe('zacht');
  expect(s.scene_.rings).toBe(0);
  expect(s.scene_.strikes).toBe(1);
  expect(s.scene_.lit[2]).toBeLessThanOrEqual(0.5);
  expect(s.palette).toBe('grijs');
  await touch(page, 'touchEnd', []);
});

test('klank: Prikkelrijk: seven bars, a fuller tone, two rings per touch', async ({ page }) => {
  await open(page, { scene: 'klank', volume: 0.65, brightness: 1, palette: 'rijk', motion: 'normaal', busy: 'meer' });
  let s = await state(page);
  expect(s.scene_.bars).toBe(7);
  expect(s.scene_.tone).toBe('rijk');
  await touch(page, 'touchStart', [[640, 400]]);
  await page.waitForTimeout(500);
  s = await state(page);
  expect(s.scene_.rings).toBe(2);
  await touch(page, 'touchEnd', []);
});

test('klank: the presets from the carer screen change the tone at once', async ({ page }) => {
  await open(page, { scene: 'klank' }, { pin: '' });
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  await page.locator('[data-preset="arm"]').click();
  await page.locator('#resume').click();
  await expect(page.locator('#carer')).toBeHidden();
  expect((await K(page)).tone).toBe('zacht');
});

test('klank: with reduced motion a ring does not travel: it fades in and out where it is', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { scene: 'klank', motion: 'normaal' });
  await touch(page, 'touchStart', [[X(3), 400]]);
  await page.waitForTimeout(300);
  const a = (await K(page)).ringR;
  await page.waitForTimeout(600);
  const b = (await K(page)).ringR;
  expect(a.length).toBe(1);
  expect(b).toEqual(a);
  expect((await K(page)).tone).toBe('gewoon'); // the tablet's setting moves nothing; the tone stays the profile's
  await touch(page, 'touchEnd', []);
});

test('klank: a ring travels without reduced motion', async ({ page }) => {
  await open(page, { scene: 'klank', motion: 'normaal' });
  await touch(page, 'touchStart', [[X(3), 400]]);
  await page.waitForTimeout(300);
  const a = (await K(page)).ringR[0];
  await page.waitForTimeout(500);
  expect((await K(page)).ringR[0]).toBeGreaterThan(a + 20);
  await touch(page, 'touchEnd', []);
});

test('klank: the profile\'s touch sensitivity holds: a quick tap plays nothing, a touch that stays plays; a repeat is the same touch', async ({ page }) => {
  await open(page, { scene: 'klank', tapMin: 0.35, repeatGap: 1, slide: 100 });
  await touch(page, 'touchStart', [[X(1), 400]]);
  await page.waitForTimeout(120);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(300);
  expect((await K(page)).strikes).toBe(0);
  expect((await heard(page)).klank).toBe(0);
  await touch(page, 'touchStart', [[X(3), 400]]);
  await page.waitForTimeout(600);
  expect((await K(page)).strikes).toBe(1);
  await touch(page, 'touchEnd', []);
  // back within the repeat time near where it lifted: the same touch, no new note
  await page.waitForTimeout(150);
  await touch(page, 'touchStart', [[X(3) + 10, 405]]);
  await page.waitForTimeout(500);
  await touch(page, 'touchEnd', []);
  expect((await K(page)).strikes).toBe(1);
});

test('klank: a palm left out (Grote aanraking negeren) plays nothing', async ({ page }) => {
  await open(page, { scene: 'klank', ignoreBig: true });
  await touch(page, 'touchStart', [[X(2), 400, 45]]);
  await page.waitForTimeout(300);
  await touch(page, 'touchEnd', []);
  expect((await K(page)).strikes).toBe(0);
  await touch(page, 'touchStart', [[X(2), 400]]);
  await touch(page, 'touchEnd', []);
  expect((await K(page)).strikes).toBe(1);
});

test('klank: the corner held one second opens the carer screen (and a touch there still plays its bar)', async ({ page }) => {
  await open(page, { scene: 'klank' }, { pin: '' });
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  expect((await K(page)).strikes).toBe(1); // the corner is never a dead patch: it played the highest bar
  expect((await K(page)).last).toBe(4);
});

test('klank: switch scanning: the ring goes over the bars, a press plays the ringed bar', async ({ page }) => {
  await open(page, { scene: 'klank', access: 'twee' });
  let s = await state(page);
  expect(s.scan.n).toBe(5);
  expect(s.zones.length).toBe(5);
  for (const z of s.zones) expect(z.r).toBeGreaterThanOrEqual(64);
  await page.keyboard.press('Space'); // next
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter'); // act
  await page.waitForTimeout(150);
  s = await state(page);
  expect(s.scene_.strikes).toBe(1);
  expect(s.scene_.last).toBe(s.scan.i);
  expect(s.audio.klank).toBe(1);
});

test('klank: a step in a sequence: its picture in the strip, the change into it, it plays', async ({ page }) => {
  await open(page, { seq: { on: true, steps: [{ scene: 'water', min: 2 }, { scene: 'klank', min: 2 }] } });
  await expect(page.locator('#strip .st img').nth(1)).toHaveAttribute('src', 'img/klank.jpg');
  await page.evaluate((m) => window.__luwte.skip(m), 2 * MIN + 500);
  await page.evaluate(() => window.__luwte.seqTick());
  await expect(page.locator('#turn img')).toHaveAttribute('src', 'img/klank.jpg');
  await expect.poll(async () => (await state(page)).turn, { timeout: 8000 }).toBe('off');
  expect((await state(page)).scene).toBe('klank');
  await touch(page, 'touchStart', [[X(2), 400]]);
  await touch(page, 'touchEnd', []);
  expect((await K(page)).strikes).toBe(1);
});

test('klank: after the session\'s end a touch still answers, faintly and without a sound', async ({ page }) => {
  await open(page, { scene: 'klank', session: 10, fade: 30 });
  await page.evaluate((m) => window.__luwte.skip(m), 11 * MIN);
  await page.evaluate(() => window.__luwte.settle());
  await expect.poll(async () => (await state(page)).session.phase, { timeout: 4000 }).toBe('ended');
  await page.waitForTimeout(300);
  await touch(page, 'touchStart', [[X(2), 400]]);
  await page.waitForTimeout(300);
  const s = await state(page);
  expect(s.scene_.strikes).toBe(1);
  expect(s.scene_.lit[2]).toBeLessThan(0.4);
  expect(s.scene_.rings).toBe(0);
  expect(s.audio.klank).toBe(0);
  await touch(page, 'touchEnd', []);
});

test('klank: on the chooser and the carer screen: its tile, its picture, "activiteit", and picking it plays it', async ({ page }) => {
  await open(page, { start: 'kiezen' }, { pin: '' });
  await expect(page.locator('.k-tile[data-scene="klank"]')).toHaveAccessibleName('Klank');
  await page.locator('.k-tile[data-scene="klank"]').click();
  await expect(page.locator('#kiezen')).toBeHidden();
  expect((await state(page)).scene).toBe('klank');
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  const pick = page.locator('#scene-pick input[value="klank"]');
  await expect(pick).toBeChecked();
  await expect(page.locator('#scene-pick label:has(input[value="klank"])')).toContainText('activiteit');
  const r = await new AxeBuilder({ page }).include('#carer').analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
});

for (const [name, w, h, n] of [['phone', 390, 844, 5], ['tablet portrait', 820, 1180, 5], ['phone landscape', 844, 390, 5]]) {
  test(`klank on a ${name}: the bars fill the screen, large areas, a touch at the bottom plays the lowest`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { scene: 'klank' });
    const s = await K(page);
    expect(s.bars).toBe(n);
    for (const a of s.areas) expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(120);
    await touch(page, 'touchStart', [[w / 2, h - 30]]);
    await touch(page, 'touchEnd', []);
    expect((await K(page)).last).toBe(w >= h ? 2 : 0);
  });
}

test('axe: the chooser with seven tiles has no violations', async ({ page }) => {
  await open(page, { start: 'kiezen' });
  const r = await new AxeBuilder({ page }).include('#kiezen').analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
});

test('klank: a trembling hand on a border plays one note, not a trill', async ({ page }) => {
  await open(page, { scene: 'klank' });
  await touch(page, 'touchStart', [[256, 400]]);
  await page.waitForTimeout(50);
  for (let k = 0; k < 120; k++) {
    await touch(page, 'touchMove', [[256 + 20 * Math.sin((2 * Math.PI * 5 * k) / 60), 400]]); // 2 x 20 px, 5 Hz
    await page.waitForTimeout(16);
  }
  await touch(page, 'touchEnd', []);
  expect((await K(page)).strikes).toBeLessThanOrEqual(2);
});

test('klank: with Aanraken at its calmest (slide 120 px), a 2 x 50 px tremor on a border plays one note', async ({ page }) => {
  await open(page, { scene: 'klank', tapMin: 0.6, repeatGap: 1.5, slide: 120 });
  await touch(page, 'touchStart', [[256, 400]]);
  await page.waitForTimeout(700);
  for (let k = 0; k < 120; k++) {
    await touch(page, 'touchMove', [[256 + 50 * Math.sin((2 * Math.PI * 4 * k) / 60), 400]]);
    await page.waitForTimeout(16);
  }
  await touch(page, 'touchEnd', []);
  expect((await K(page)).strikes).toBeLessThanOrEqual(2);
});

test('the chooser upright on a tablet: seven pictures, each still 3 x 4 (never cut to a strip)', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  for (const start of ['kiezen']) {
    await open(page, { start });
    for (const b of await page.locator('.k-tile img').all()) {
      const r = await b.boundingBox();
      expect(r.height / r.width).toBeGreaterThan(1.3);
      expect(r.height / r.width).toBeLessThan(1.37);
      expect(r.y + r.height).toBeLessThanOrEqual(1180);
    }
  }
});

for (const [name, profile, step, felt] of [
  ['Prikkelarm (grey, brightness 0.7)', { palette: 'grijs', brightness: 0.7, motion: 'stil', volume: 0.2 }, 1.2, 2],
  ['Gewoon in grey', { palette: 'grijs' }, 1.2, 2],
  ['Prikkelrijk, seven bars, in grey', { palette: 'grijs', busy: 'meer', motion: 'normaal' }, 1.12, 2],
]) {
  test(`klank on screen, ${name}: each bar a clear step lighter than the one below, the lowest clear of the felt`, async ({ page }) => {
    const { PNG } = await import('pngjs');
    const { ratio } = await import('../../web/js/contrast.js');
    await open(page, { scene: 'klank', ...profile });
    await page.waitForTimeout(300);
    const s = await K(page);
    const png = PNG.sync.read(await page.screenshot());
    const at = (x, y) => {
      const i = (Math.round(y) * png.width + Math.round(x)) * 4;
      return [png.data[i], png.data[i + 1], png.data[i + 2]];
    };
    const mid = s.areas.map((a) => at(a.x + a.w / 2, a.y + a.h / 2));
    for (let i = 1; i < mid.length; i++) expect(ratio(mid[i], mid[i - 1]), `bar ${i - 1} to ${i}`).toBeGreaterThanOrEqual(step);
    const a1 = s.areas[1];
    expect(ratio(mid[0], at(a1.x, a1.y + a1.h / 2))).toBeGreaterThanOrEqual(felt);
  });
}
