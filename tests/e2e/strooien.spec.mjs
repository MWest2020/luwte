// Strooien, Luwte's second Bazibo activity: soft sand poured from the hands (core/strooi.js; its rules in
// tests/unit/strooi.test.mjs). Here: that the app pours it: every hand its own stream and colour, never full, the
// presets, reduced motion, the touch sensitivity, the corner, switch scanning, the sequence, the chooser and the carer
// screen, the hiss's loudness measured offline, the sand clear of the wall in grey.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, touch, holdCorner } from './helpers.mjs';
import { loudness } from './loudness.mjs';

const MIN = 60000;
const S_ = (page) => state(page).then((s) => s.scene_);
const heard = (page) => state(page).then((s) => s.audio);

test('strooien: a hand pours sand where it is: grains fall and heap up; a soft hiss while it pours, quiet after', async ({ page }) => {
  await open(page, { scene: 'strooien' });
  let s = await state(page);
  expect(s.scene).toBe('strooien');
  expect(s.scene_).toMatchObject({ tone: 'gewoon', colours: 5, grains: 0 });
  await touch(page, 'touchStart', [[640, 200]]);
  await page.waitForTimeout(1500);
  s = await state(page);
  expect(s.scene_.streams).toBe(1);
  expect(s.scene_.grains).toBeGreaterThan(50);
  expect(s.halos).toBe(1);
  expect(s.audio.pour).toBeGreaterThan(0);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(400);
  s = await state(page);
  expect(s.scene_.streams).toBe(0);
  expect(s.audio.pour).toBe(0);
  // the heap lies on the floor and comes to rest
  await expect.poll(async () => (await S_(page)).moving, { timeout: 10000 }).toBe(0);
  expect((await S_(page)).height).toBeGreaterThan(0.02);
  expect((await page.locator('#stage').textContent()).trim()).toBe('');
});

test('strooien: every hand pours its own stream, each new touch the next colour; the hiss is fuller, never twice as loud', async ({ page }) => {
  await open(page, { scene: 'strooien' });
  await touch(page, 'touchStart', [[300, 200], [900, 260]]);
  await page.waitForTimeout(400);
  let s = await state(page);
  expect(s.hands).toBe(2);
  expect(s.scene_.streams).toBe(2);
  expect(s.scene_.pours).toBe(2);
  expect(s.scene_.next).toBe(3); // two colours taken, the third is next
  const two = s.audio.pour;
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(300);
  await touch(page, 'touchStart', [0, 1, 2, 3, 4].map((i) => [150 + i * 240, 220]));
  await page.waitForTimeout(400);
  s = await state(page);
  expect(s.scene_.streams).toBe(5);
  expect(s.audio.pour).toBeGreaterThan(two);
  expect(s.audio.pourMax).toBeLessThanOrEqual(0.055 * 1.5 + 1e-9);
  await touch(page, 'touchEnd', []);
});

test('strooien: it never runs full: five hands pouring on and on, the heap stays low and the sand runs out below', async ({ page }) => {
  await open(page, { scene: 'strooien', busy: 'meer', motion: 'normaal' });
  await touch(page, 'touchStart', [0, 1, 2, 3, 4].map((i) => [500 + i * 60, 120]));
  await page.waitForTimeout(14000);
  const s = await S_(page);
  expect(s.height).toBeLessThanOrEqual(0.62);
  expect(s.streams).toBe(5);
  await touch(page, 'touchEnd', []);
  await expect.poll(async () => (await S_(page)).drained, { timeout: 15000 }).toBeGreaterThan(0);
  await expect.poll(async () => (await S_(page)).height, { timeout: 20000 }).toBeLessThanOrEqual(0.56);
});

test('strooien: at the cap it stays calm: five hands at Prikkelrijk, the sand sinks in one slow even glide and hardly flickers', async ({ page }) => {
  test.setTimeout(90000);
  const { PNG } = await import('pngjs');
  await open(page, { scene: 'strooien', busy: 'meer', motion: 'normaal' });
  await touch(page, 'touchStart', [0, 1, 2, 3, 4].map((i) => [500 + i * 60, 120]));
  await page.waitForTimeout(30000);
  let s = await S_(page);
  expect(s.height).toBeLessThanOrEqual(0.62);
  expect(s.atCap).toBe(true);
  // the glide: slow, at most about 1.2 rows a second (the thinner streams at the cap mean it hardly has to sink)
  const a0 = s.shifts + s.sink;
  await page.waitForTimeout(4000);
  s = await S_(page);
  expect(s.shifts + s.sink - a0).toBeLessThanOrEqual(4 * 1.25);
  expect(s.height).toBeLessThanOrEqual(0.62);
  // what changes besides that glide: each frame against the one before it moved down by the glide
  const frames = [];
  for (let i = 0; i < 6; i++) {
    const st = await S_(page);
    frames.push({ png: PNG.sync.read(await page.screenshot()), off: (st.shifts + st.sink) * st.rowPx });
    await page.waitForTimeout(100);
  }
  const parts = [];
  for (let i = 1; i < 6; i++) {
    const a = frames[i - 1].png.data;
    const c = frames[i].png.data;
    const dy = Math.round(frames[i].off - frames[i - 1].off);
    // (4 x 4 px blocks, averaged: the sand's fine grain, moved by less than a pixel of rounding, is not a flicker)
    const blk = (d, x, y) => {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) {
        const k = ((y + v) * 1280 + x + u) * 4;
        r += d[k];
        g += d[k + 1];
        b += d[k + 2];
      }
      return [r / 16, g / 16, b / 16];
    };
    let n = 0;
    let ch = 0;
    for (let y = 344; y < 776; y += 4) {
      for (let x = 0; x < 1276; x += 4) {
        const now = blk(c, x, y);
        if (now[0] + now[1] + now[2] <= 200) continue;
        const was = blk(a, x, y - dy);
        n++;
        if (Math.abs(was[0] - now[0]) + Math.abs(was[1] - now[1]) + Math.abs(was[2] - now[2]) > 45) ch++;
      }
    }
    expect(n).toBeGreaterThan(1500);
    parts.push(ch / n);
  }
  // (the median of five pairs of frames; a single pair may catch a stream's grains or a row's rounding)
  parts.sort((p, q) => p - q);
  expect(parts[2], `median of ${parts.map((v) => v.toFixed(3)).join(', ')}`).toBeLessThanOrEqual(0.05);
  expect(parts[4]).toBeLessThanOrEqual(0.12);
  await touch(page, 'touchEnd', []);
});

test('strooien: Prikkelarm chosen while sand is still falling: it comes down at once, nothing hangs in the air', async ({ page }) => {
  await open(page, { scene: 'strooien' }, { pin: '' });
  await holdCorner(page, 1300); // (the corner pours: a stream in the air)
  await expect(page.locator('#carer')).toBeVisible();
  await page.locator('[data-preset="arm"]').click();
  await page.locator('#resume').click();
  await expect(page.locator('#carer')).toBeHidden();
  await expect.poll(async () => (await S_(page)).air, { timeout: 3000 }).toBe(0);
  expect((await S_(page)).moving).toBe(0);
});

test('strooien: ten fingers on a phone at Prikkelrijk never fill it', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { scene: 'strooien', busy: 'meer', motion: 'normaal' });
  await touch(page, 'touchStart', Array.from({ length: 10 }, (_, i) => [30 + (i % 5) * 80, 60 + Math.floor(i / 5) * 90]));
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(5000);
    expect((await S_(page)).height, `after ${(k + 1) * 5} s`).toBeLessThanOrEqual(0.64);
  }
  await touch(page, 'touchEnd', []);
});

test('strooien: Prikkelarm: three quiet tones, grey, and the sand lies in place at once (nothing falls)', async ({ page }) => {
  await open(page, { scene: 'strooien', volume: 0.2, brightness: 0.7, palette: 'grijs', motion: 'stil', busy: 'weinig' });
  await touch(page, 'touchStart', [[640, 200]]);
  await page.waitForTimeout(1200);
  const s = await state(page);
  expect(s.scene_).toMatchObject({ tone: 'zacht', colours: 3, moving: 0 });
  expect(s.scene_.laid).toBeGreaterThan(10);
  expect(s.scene_.laid).toBe(s.scene_.grains); // every grain laid where it rests, none in the air
  expect(s.palette).toBe('grijs');
  await touch(page, 'touchEnd', []);
});

test('strooien: Prikkelrijk: seven colours and a fuller stream', async ({ page }) => {
  await open(page, { scene: 'strooien', volume: 0.65, brightness: 1, palette: 'rijk', motion: 'normaal', busy: 'meer' });
  expect((await S_(page))).toMatchObject({ tone: 'rijk', colours: 7 });
});

test('strooien: the presets from the carer screen change it at once', async ({ page }) => {
  await open(page, { scene: 'strooien' }, { pin: '' });
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  await page.locator('[data-preset="arm"]').click();
  await page.locator('#resume').click();
  await expect(page.locator('#carer')).toBeHidden();
  expect((await S_(page)).tone).toBe('zacht');
  expect((await S_(page)).colours).toBe(3);
});

test('strooien: the sand poured stays as it is when a preset or Alles stil changes the colours (nothing turns invisible)', async ({ page }) => {
  await open(page, { scene: 'strooien', busy: 'meer', motion: 'normaal' }, { pin: '' });
  for (let i = 0; i < 7; i++) {
    await touch(page, 'touchStart', [[120 + i * 170, 200]]);
    await page.waitForTimeout(900);
    await touch(page, 'touchEnd', []);
  }
  await expect.poll(async () => (await S_(page)).moving, { timeout: 15000 }).toBe(0);
  const opaque = () => page.evaluate(() => {
    const c = document.querySelector('#fx');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
    return n;
  });
  const before = await opaque();
  const grains = (await S_(page)).grains;
  expect(before).toBeGreaterThan(1000);
  for (const step of ['arm', 'still']) {
    await holdCorner(page, 1300);
    await expect(page.locator('#carer')).toBeVisible();
    if (step === 'arm') await page.locator('[data-preset="arm"]').click();
    else await page.locator('#all-still').click();
    await page.locator('#resume').click();
    await expect(page.locator('#carer')).toBeHidden();
    await page.waitForTimeout(500);
    // (the corner's touch poured a little more; nothing of what lay there is gone)
    expect((await S_(page)).grains).toBeGreaterThanOrEqual(grains);
    expect(await opaque()).toBeGreaterThanOrEqual(before * 0.95);
  }
});

test('strooien: the hiss stops on the carer screen, on the chooser and when the page is hidden', async ({ page }) => {
  await open(page, { scene: 'strooien' }, { pin: '' });
  // the corner held pours (it is never a dead patch), then the carer screen: silent
  await touch(page, 'touchStart', [[1240, 40]]);
  await page.waitForTimeout(600);
  expect((await heard(page)).pour).toBeGreaterThan(0);
  await page.waitForTimeout(800);
  await touch(page, 'touchEnd', []);
  await expect(page.locator('#carer')).toBeVisible();
  await expect.poll(async () => (await heard(page)).pour, { timeout: 1000 }).toBe(0);
  // the chooser from the carer screen
  await page.locator('#choose-now').click();
  await expect(page.locator('#kiezen')).toBeVisible();
  await page.waitForTimeout(600);
  expect((await heard(page)).pour).toBe(0);
  await page.locator('.k-tile[data-scene="strooien"]').click();
  await expect(page.locator('#kiezen')).toBeHidden();
  // a hidden page while a hand pours
  await touch(page, 'touchStart', [[640, 200]]);
  await page.waitForTimeout(400);
  expect((await heard(page)).pour).toBeGreaterThan(0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(200);
  expect((await heard(page)).pour).toBe(0);
});

test('strooien: with reduced motion a faint still line runs from the pouring hand down to the heap', async ({ page }) => {
  await open(page, { scene: 'strooien', motion: 'stil' });
  await touch(page, 'touchStart', [[640, 150]]);
  await page.waitForTimeout(600);
  expect((await S_(page)).trickles).toBe(1);
  const b = await page.locator('#over .trickle').boundingBox();
  expect(Math.abs(b.x + b.width / 2 - 640)).toBeLessThan(4);
  expect(b.y).toBeGreaterThan(140);
  expect(b.height).toBeGreaterThan(400);
  await touch(page, 'touchEnd', []);
  await expect.poll(async () => (await S_(page)).trickles, { timeout: 2000 }).toBe(0);
});

test('strooien: with the tablet\'s reduced motion no grain falls: laid at once where it rests', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { scene: 'strooien', motion: 'normaal' });
  await touch(page, 'touchStart', [[640, 150]]);
  await page.waitForTimeout(800);
  const s = await S_(page);
  expect(s.tone).toBe('gewoon'); // the tablet's setting moves nothing else: the colours stay the profile's
  expect(s.laid).toBeGreaterThan(10);
  expect(s.moving).toBe(0);
  await touch(page, 'touchEnd', []);
});

test('strooien: the profile\'s touch sensitivity holds: a quick tap pours nothing, a touch that stays pours; a palm left out', async ({ page }) => {
  await open(page, { scene: 'strooien', tapMin: 0.35, repeatGap: 1, slide: 100, ignoreBig: true });
  await touch(page, 'touchStart', [[400, 300]]);
  await page.waitForTimeout(120);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(300);
  expect((await S_(page)).pours).toBe(0);
  expect((await S_(page)).grains).toBe(0);
  await touch(page, 'touchStart', [[700, 300, 45]]); // a palm
  await page.waitForTimeout(500);
  await touch(page, 'touchEnd', []);
  expect((await S_(page)).pours).toBe(0);
  await touch(page, 'touchStart', [[700, 300]]);
  await page.waitForTimeout(700);
  expect((await S_(page)).pours).toBe(1);
  expect((await S_(page)).grains).toBeGreaterThan(0);
  await touch(page, 'touchEnd', []);
});

test('strooien: the corner held one second opens the carer screen (and a touch there pours too)', async ({ page }) => {
  await open(page, { scene: 'strooien' }, { pin: '' });
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  expect((await S_(page)).pours).toBe(1);
});

test('strooien: switch scanning: the ring goes over spouts along the top, a press pours a short stream there', async ({ page }) => {
  await open(page, { scene: 'strooien', access: 'twee' });
  let s = await state(page);
  expect(s.scan.n).toBe(5);
  for (const z of s.zones) {
    expect(z.r).toBeGreaterThanOrEqual(64);
    expect(z.y).toBeLessThan(800 * 0.45); // above where the heap may stand
  }
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  s = await state(page);
  expect(s.scene_.pours).toBe(1);
  expect(s.scene_.streams).toBe(1);
  expect(s.audio.pour).toBeGreaterThan(0);
  await expect.poll(async () => (await S_(page)).streams, { timeout: 4000 }).toBe(0);
  expect((await S_(page)).grains).toBeGreaterThan(20);
});

test('strooien: a step in a sequence: its picture in the strip, the change into it, it pours', async ({ page }) => {
  await open(page, { seq: { on: true, steps: [{ scene: 'water', min: 2 }, { scene: 'strooien', min: 2 }] } });
  await expect(page.locator('#strip .st img').nth(1)).toHaveAttribute('src', 'img/strooien.jpg');
  await page.evaluate((m) => window.__luwte.skip(m), 2 * MIN + 500);
  await page.evaluate(() => window.__luwte.seqTick());
  await expect(page.locator('#turn img')).toHaveAttribute('src', 'img/strooien.jpg');
  await expect.poll(async () => (await state(page)).turn, { timeout: 8000 }).toBe('off');
  expect((await state(page)).scene).toBe('strooien');
  await touch(page, 'touchStart', [[640, 300]]);
  await page.waitForTimeout(300);
  await touch(page, 'touchEnd', []);
  expect((await S_(page)).pours).toBe(1);
});

test('strooien: after the session\'s end a touch still pours, faintly and without a sound', async ({ page }) => {
  await open(page, { scene: 'strooien', session: 10, fade: 30 });
  await page.evaluate((m) => window.__luwte.skip(m), 11 * MIN);
  await page.evaluate(() => window.__luwte.settle());
  await expect.poll(async () => (await state(page)).session.phase, { timeout: 4000 }).toBe('ended');
  await page.waitForTimeout(300);
  await touch(page, 'touchStart', [[640, 300]]);
  await page.waitForTimeout(1500);
  const s = await state(page);
  expect(s.scene_.pours).toBe(1);
  expect(s.scene_.grains).toBeGreaterThan(0);
  expect(s.audio.pourMax).toBe(0);
  await touch(page, 'touchEnd', []);
});

test('strooien: the sand stays when the screen turns (scaled, standing on the floor)', async ({ page }) => {
  await open(page, { scene: 'strooien' });
  await touch(page, 'touchStart', [[640, 300]]);
  await page.waitForTimeout(1500);
  await touch(page, 'touchEnd', []);
  await expect.poll(async () => (await S_(page)).moving, { timeout: 8000 }).toBe(0);
  const before = (await S_(page)).grains;
  await page.setViewportSize({ width: 800, height: 1280 });
  await expect.poll(async () => (await S_(page)).rows, { timeout: 4000 }).toBeGreaterThan(200);
  expect((await S_(page)).grains).toBeGreaterThan(before * 0.25);
});

test('strooien: on the chooser and the carer screen: its tile, "activiteit", its line only while it is chosen; axe', async ({ page }) => {
  await open(page, { start: 'kiezen' }, { pin: '' });
  await expect(page.locator('.k-tile[data-scene="strooien"]')).toHaveAccessibleName('Strooien');
  await page.locator('.k-tile[data-scene="strooien"]').click();
  await expect(page.locator('#kiezen')).toBeHidden();
  expect((await state(page)).scene).toBe('strooien');
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  await expect(page.locator('#scene-pick input[value="strooien"]')).toBeChecked();
  await expect(page.locator('#scene-pick label:has(input[value="strooien"])')).toContainText('activiteit');
  await expect(page.locator('#strooien-note')).toBeVisible();
  await expect(page.locator('#klank-note')).toBeHidden();
  await expect(page.locator('#geluiden-note')).toBeHidden();
  const r = await new AxeBuilder({ page }).include('#carer').analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
});

for (const [name, w, h, n] of [['phone', 390, 844, 3], ['tablet portrait', 820, 1180, 3], ['phone landscape', 844, 390, 5]]) {
  test(`strooien on a ${name}: cells of about 5 px, the spouts large, a touch anywhere pours`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { scene: 'strooien', access: 'twee' });
    const s = await state(page);
    expect(s.zones.length).toBe(n);
    for (const z of s.zones) expect(z.r).toBeGreaterThanOrEqual(64);
    expect(s.scene_.cell).toBeGreaterThanOrEqual(4.5);
    await touch(page, 'touchStart', [[w / 2, h - 20]]);
    await page.waitForTimeout(400);
    await touch(page, 'touchEnd', []);
    expect((await S_(page)).grains).toBeGreaterThan(0);
  });
}

test('strooien: the hiss, rendered offline: one stream well under a Water note, five still under it, Prikkelarm softer, no click', async ({ page }) => {
  await open(page, { scene: 'strooien' });
  const r = await loudness(page, [
    { id: 'water', kind: 'water' },
    { id: 'one', kind: 'pour', n: 1 },
    { id: 'five', kind: 'pour', n: 5 },
    { id: 'fiveRijk', kind: 'pour', n: 5, tone: 'rijk' },
    { id: 'soft', kind: 'pour', n: 1, tone: 'zacht' },
  ]);
  expect(r.one.lufs).toBeLessThanOrEqual(r.water.lufs - 6);
  expect(r.five.lufs).toBeLessThanOrEqual(r.water.lufs - 3);
  expect(r.fiveRijk.lufs).toBeLessThanOrEqual(r.water.lufs - 3);
  expect(r.soft.lufs).toBeLessThan(r.one.lufs);
  for (const k of ['one', 'five', 'soft']) expect(r[k].start).toBeLessThan(0.01); // it comes in, never a click
});

for (const [name, profile] of [
  ['Prikkelarm (grey, brightness 0.7)', { palette: 'grijs', brightness: 0.7, motion: 'stil', volume: 0.2 }],
  ['Gewoon in grey', { palette: 'grijs', motion: 'stil' }],
  ['high contrast in grey', { palette: 'grijs', contrast: 'hoog', motion: 'stil' }],
]) {
  test(`strooien on screen, ${name}: every colour of sand stands clear of the wall`, async ({ page }) => {
    const { PNG } = await import('pngjs');
    const { ratio } = await import('../../web/js/contrast.js');
    await open(page, { scene: 'strooien', ...profile });
    // (motion Stil: each touch lays its colour at once; one touch per colour, side by side)
    const n = (await S_(page)).colours;
    for (let i = 0; i < n; i++) {
      const x = 140 + i * 160;
      await touch(page, 'touchStart', [[x, 300]]);
      await page.waitForTimeout(1200);
      await touch(page, 'touchEnd', []);
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(300);
    const png = PNG.sync.read(await page.screenshot());
    const at = (x, y) => {
      const k = (Math.round(y) * png.width + Math.round(x)) * 4;
      return [png.data[k], png.data[k + 1], png.data[k + 2]];
    };
    for (let i = 0; i < n; i++) {
      const x = 140 + i * 160;
      const sand = at(x, 800 - 14);
      const wall = at(x, 800 - 200);
      expect(ratio(sand, wall), `colour ${i + 1} against the wall`).toBeGreaterThanOrEqual(2);
    }
  });
}
