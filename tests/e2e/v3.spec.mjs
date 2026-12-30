// v3 (Mark, 28 Dec 2026): more to see for every touch, in every scene, and scenes that change slowly by themselves.
// The models' own rules are in tests/unit/air.test.mjs; here: that the app shows them.
import { test, expect } from '@playwright/test';
import { open, state, touch, drag, holdCorner } from './helpers.mjs';

const scene = async (page) => (await state(page)).scene_;

for (const name of ['water', 'zand', 'licht', 'wind', 'klank', 'strooien', 'geluiden']) {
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
  // a fast swipe away past it (three moves at once: as fast on a busy host as on a quiet one)
  for (let i = 1; i <= 3; i++) await touch(page, 'touchMove', [[at[0] + i * 120, at[1] - i * 50]]);
  await page.waitForTimeout(150);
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
  // (through where it sits and well past it)
  const far = (d + 260) / d;
  for (let i = 1; i <= 2; i++) await touch(page, 'touchMove', [[560 + ((f.x - 560) * far * i) / 2, 560 + ((f.y - 560) * far * i) / 2]]);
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
  expect(o).toBeGreaterThan(0.3);
  expect(o).toBeLessThan(0.7);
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

// ---------- round 2: the corner's holes, the shortest tap, a hand that stays ----------

test('the corner refuses a contact that grows to a palm, a second finger in it, and a hand that slides beside it', async ({ page }) => {
  await open(page);
  // it lands small (contacts do) and flattens to a palm
  await touch(page, 'touchStart', [[1240, 40, 8]]);
  await page.waitForTimeout(300);
  await touch(page, 'touchMove', [[1241, 41, 45]]);
  await page.waitForTimeout(1100);
  await touch(page, 'touchEnd', []);
  expect((await state(page)).carer).toBe(false);
  await expect(page.locator('#corner')).toHaveAttribute('data-step', '0');
  // two fingers, both in the corner: not a carer's one finger; the second one still answers the scene
  await page.waitForTimeout(400);
  const rings = (await state(page)).scene_.rings;
  await touch(page, 'touchStart', [[1240, 40]]);
  await page.waitForTimeout(250);
  await touch(page, 'touchStart', [[1240, 40], [1190, 90]]);
  await page.waitForTimeout(1200);
  expect((await state(page)).carer).toBe(false);
  expect((await state(page)).scene_.rings).toBeGreaterThanOrEqual(rings + 1);
  await touch(page, 'touchEnd', []);
  // a hand already on the screen far away slides up beside the corner during the hold
  await page.waitForTimeout(400);
  await touch(page, 'touchStart', [[300, 600], [1240, 40]]);
  await page.waitForTimeout(150);
  for (let i = 1; i <= 3; i++) await touch(page, 'touchMove', [[300 + i * 280, 600 - i * 146], [1240, 40]]);
  await expect(page.locator('#corner')).toHaveAttribute('data-step', '0');
  await page.waitForTimeout(1100);
  await touch(page, 'touchEnd', []);
  expect((await state(page)).carer).toBe(false);
});

test('over the chooser too: a hand on a picture near the corner stops a hold, and the pictures stay clear of the corner', async ({ page }) => {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { start: 'kiezen' });
    expect((await state(page)).chooser).toBe(true);
    const c = await page.locator('#corner').boundingBox();
    for (const t of await page.locator('.k-tile').all()) {
      const b = await t.boundingBox();
      const apart = b.x >= c.x + c.width || b.x + b.width <= c.x || b.y >= c.y + c.height || b.y + b.height <= c.y;
      expect(apart).toBe(true);
    }
    await page.evaluate(() => sessionStorage.removeItem('seeded'));
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, { start: 'kiezen' });
  await touch(page, 'touchStart', [[1110, 150], [1240, 40]]);
  await page.waitForTimeout(1400);
  expect((await state(page)).carer).toBe(false);
  await touch(page, 'touchEnd', []);
});

test('Dit apparaat: the corner held for three seconds instead of one, with its words', async ({ page }) => {
  await open(page);
  expect(await page.locator('.k-hint').textContent()).toContain('1 seconde');
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  const sw = page.locator('#hold-long');
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  expect((await state(page)).device.hold).toBe(3);
  await page.locator('#resume').click();
  // one second is not enough now
  await holdCorner(page, 1500);
  expect((await state(page)).carer).toBe(false);
  await expect(page.locator('#back-hint')).toHaveText('Houd 3 seconden vast');
  await holdCorner(page, 3300);
  await expect(page.locator('#carer')).toBeVisible();
  // it is kept on the device
  await page.reload();
  await page.waitForSelector('html[data-ready="1"]');
  expect((await state(page)).device.hold).toBe(3);
  expect(await page.locator('.k-hint').textContent()).toContain('3 seconden');
});

test('another scene takes nothing of the last one along: no reeds over the sand, no dragonfly over the lights', async ({ page }) => {
  await open(page, { scene: 'water' });
  expect(await page.locator('#above > *').count()).toBe(10);
  for (const [name, n] of [['zand', 0], ['wind', 3], ['licht', 0], ['water', 10]]) {
    await page.keyboard.down('Escape');
    await page.waitForTimeout(1300);
    await page.keyboard.up('Escape');
    await page.locator(`label:has(input[name=scene][value=${name}])`).click();
    await page.locator('#resume').click();
    await page.waitForTimeout(200);
    expect((await state(page)).scene).toBe(name);
    expect(await page.locator('#above > *').count()).toBe(n);
    expect(await page.locator('#glow > *').count()).toBe(0);
  }
});

test('the shortest tap still shows its light, and steady tapping keeps one light, not a row of them', async ({ page }) => {
  await open(page, { scene: 'wind' });
  await touch(page, 'touchStart', [[500, 500]]);
  await page.waitForTimeout(40);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(330);
  const halo = page.locator('#glow .halo').first();
  expect(Number(await halo.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.7);
  await page.waitForTimeout(600);
  const o = Number(await halo.evaluate((e) => getComputedStyle(e).opacity));
  expect(o).toBeGreaterThan(0.1); // a slow fade from its full strength
  expect(o).toBeLessThan(0.95);
  for (let i = 0; i < 6; i++) {
    await touch(page, 'touchStart', [[500 + (i % 2) * 8, 500]]);
    await page.waitForTimeout(120);
    await touch(page, 'touchEnd', []);
    await page.waitForTimeout(330);
    // it never goes dark between two taps
    expect(Number(await halo.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.45);
  }
  expect(await page.locator('#glow .halo').count()).toBe(1);
});

test('zand: a finger that stays presses its hollow slowly deeper, for a few seconds, then it is done', async ({ page }) => {
  await open(page, { scene: 'zand' });
  await touch(page, 'touchStart', [[640, 420]]);
  await page.waitForTimeout(1500);
  const a = (await scene(page)).presses;
  expect(a).toBeGreaterThanOrEqual(1);
  expect(a).toBeLessThanOrEqual(4);
  await page.waitForTimeout(5000);
  const b = (await scene(page)).presses;
  expect(b).toBeGreaterThan(a);
  expect(b).toBeLessThanOrEqual(10);
  await touch(page, 'touchEnd', []);
});

test('water: a switch press makes the lily pad nearest its place answer, and the fish come up there', async ({ page }) => {
  await open(page, { scene: 'water', motion: 'normaal', access: 'toetsenbord' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(600);
  let s = await scene(page);
  expect(s.padTouches).toBe(1);
  expect(Math.max(...s.padsAt.map((q) => q.dip))).toBeGreaterThan(0.05);
  await page.waitForFunction(() => Math.max(...window.__luwte.state().scene_.rise) > 0.9, null, { timeout: 30000 });
});

// ---------- round 4: Zand under tapping and trembling hands ----------

test('zand: taps on a stone draw its arcs one at a time and stop when its circles are done; dragged off the stone, the finger presses a bowl again', async ({ page }) => {
  await open(page, { scene: 'zand', motion: 'normaal' });
  const z = (await state(page)).zones[1]; // a zone lies round its stone
  let most = 0;
  for (let i = 0; i < 14; i++) {
    await page.touchscreen.tap(z.x, z.y);
    await page.waitForTimeout(250);
    most = Math.max(most, (await scene(page)).arcs);
  }
  expect(most).toBe(1);
  await page.waitForFunction(() => window.__luwte.state().scene_.arcs === 0, null, { timeout: 15000 });
  // a finger that lands on the stone, is drawn off it and stays
  await touch(page, 'touchStart', [[z.x, z.y]]);
  await page.waitForTimeout(200);
  for (let i = 1; i <= 8; i++) {
    await touch(page, 'touchMove', [[z.x + i * 22, z.y + i * 14]]);
    await page.waitForTimeout(30);
  }
  const before = (await scene(page)).presses;
  await page.waitForTimeout(4500);
  expect((await scene(page)).presses).toBeGreaterThan(before);
  await touch(page, 'touchEnd', []);
});

test('zand: a trembling finger presses its bowl and draws no ragged grooves over it', async ({ page }) => {
  await open(page, { scene: 'zand', motion: 'normaal' });
  await touch(page, 'touchStart', [[640, 420]]);
  await page.waitForTimeout(900);
  const s0 = (await scene(page)).strokes;
  for (let i = 0; i < 40; i++) {
    await touch(page, 'touchMove', [[640 + (i % 2 ? 14 : -14), 420 + (i % 3) * 4]]);
    await page.waitForTimeout(100);
  }
  const s = await scene(page);
  expect(s.strokes - s0).toBeLessThanOrEqual(3); // (a move or two before the rule sees that it rests again)
  expect(s.presses).toBeGreaterThanOrEqual(5);
  await touch(page, 'touchEnd', []);
});

// ---------- round 5: a slow line is a whole line ----------

for (const [tool, wobble] of [['vingers', 0], ['hark', 0], ['vingers', 5], ['hark', 4]]) {
  test(`zand (${tool}${wobble ? `, a hand that trembles ${wobble} px as it draws` : ''}): a line drawn slowly has no gap, from its first moment and after a pause`, async ({ page }) => {
    await open(page, { scene: 'zand', motion: 'normaal', zandTool: tool });
    // the sand's surface along the line's way, read from the picture: a drawn stretch differs from the raked start
    const row = () =>
      page.evaluate(() => {
        const c = document.querySelector('#fx');
        const y = Math.round((300 / innerHeight) * c.height);
        const d = c.getContext('2d').getImageData(0, y - 2, c.width, 5).data;
        const out = [];
        for (let x = 0; x < c.width; x++) {
          let v = 0;
          for (let r = 0; r < 5; r++) v += d[(r * c.width + x) * 4];
          out.push(v);
        }
        return out;
      });
    const before = await row();
    const at = (x) => [[x, 300 + wobble * Math.sin((Date.now() / 1000) * 2 * Math.PI * 5)]];
    // 60 px a second for 3.5 s, a pause of 1.5 s, and on for 2.5 s (the page's own clock paces it)
    await touch(page, 'touchStart', at(300));
    const t0 = Date.now();
    for (;;) {
      const t = (Date.now() - t0) / 1000;
      if (t > 7.5) break;
      const x = t < 3.5 ? 300 + 60 * t : t < 5 ? 510 : 510 + 60 * (t - 5);
      await touch(page, 'touchMove', at(x));
      await page.waitForTimeout(30);
    }
    await touch(page, 'touchEnd', []);
    await page.waitForTimeout(300);
    const after = await row();
    const k = after.length / 1280;
    // every stretch of 24 px between the line's start and its end has changed sand in it
    const gaps = [];
    for (let x = 310; x < 640; x += 24) {
      let changed = 0;
      for (let i = Math.round(x * k); i < Math.round((x + 24) * k); i++) if (Math.abs(after[i] - before[i]) > 6) changed++;
      if (!changed) gaps.push(x);
    }
    expect(gaps).toEqual([]);
  });
}

test('zand: switch presses on one stone draw one arc at a time and stop when its circles are drawn twice', async ({ page }) => {
  await open(page, { scene: 'zand', motion: 'normaal', access: 'toetsenbord' });
  let most = 0;
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    most = Math.max(most, (await scene(page)).arcs);
  }
  expect(most).toBe(1);
});

test('zand: a short quick stroke (25 px) is drawn as it lifts; a tap that hardly moves draws no line', async ({ page }) => {
  await open(page, { scene: 'zand', motion: 'normaal' });
  const s0 = (await scene(page)).strokes;
  await touch(page, 'touchStart', [[600, 420]]);
  await touch(page, 'touchMove', [[612, 420]]);
  await touch(page, 'touchMove', [[625, 420]]);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(100);
  const s1 = (await scene(page)).strokes;
  expect(s1).toBe(s0 + 2); // the press of the touch itself, and the stroke
  await touch(page, 'touchStart', [[800, 420]]);
  await touch(page, 'touchMove', [[806, 422]]);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(100);
  expect((await scene(page)).strokes).toBe(s1 + 1);
});
