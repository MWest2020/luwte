// v2 (Mark, 25 Dec 2026: "een vinger of vingers nabootsen ... zelfde voor de anderen"): every finger answers on its own,
// in every scene; a palm is still one gentle touch; switch control keeps working. Several touch points at once go
// through CDP (helpers.touch), each with its own id and size.
import { test, expect } from '@playwright/test';
import { open, state, touch } from './helpers.mjs';

/** Several fingers drawn together from `from` (points) by (dx, dy), in `steps` moves. */
async function fingers(page, from, dx, dy, steps = 16, r = 8) {
  await touch(page, 'touchStart', from.map(([x, y]) => [x, y, r]));
  for (let i = 1; i <= steps; i++) {
    await touch(page, 'touchMove', from.map(([x, y]) => [x + (dx * i) / steps, y + (dy * i) / steps, r]));
    await page.waitForTimeout(16);
  }
}

test('zand: one finger draws one groove; three fingers at once draw three, side by side', async ({ page }) => {
  await open(page, { scene: 'zand' });
  const s0 = await state(page);
  expect(s0.scene_.tool).toBe('vingers');
  await fingers(page, [[300, 300]], 400, 40);
  let s = await state(page);
  expect(s.hands).toBe(1);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(100);
  expect((await state(page)).scene_.lines).toBe(1);
  // three fingers about 1.5 cm apart, drawn across the sand together
  await fingers(page, [[300, 440], [310, 530], [305, 620]], 380, -20);
  s = await state(page);
  expect(s.hands).toBe(3);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(300);
  s = await state(page);
  expect(s.scene_.lines).toBe(4);
  // the grooves are separate: across the stroke the sand rises again between two fingers
  const prof = await page.evaluate(() => {
    const c = document.querySelector('#fx');
    const k = c.width / c.getBoundingClientRect().width;
    const d = c.getContext('2d').getImageData(Math.round(520 * k), 0, 1, c.height).data;
    const col = [];
    for (let y = Math.round(400 * k); y <= Math.round(640 * k); y++) col.push(d[y * 4]);
    return col;
  });
  // three dark grooves (the shadowed bank of each) along the column
  const dips = prof.filter((v, i) => i > 0 && i < prof.length - 1 && v < prof[i - 1] && v <= prof[i + 1] && v < Math.max(...prof) - 6).length;
  expect(dips).toBeGreaterThanOrEqual(3);
  // the sand is moved to the banks, not lost
  expect(Math.abs(s.scene_.sum - s0.scene_.sum)).toBeLessThan(0.05);
});

test('zand: a resting palm with fingers is one gentle touch, not a groove per contact', async ({ page }) => {
  await open(page, { scene: 'zand' });
  // a palm (one large contact) and the fingertips round it
  await touch(page, 'touchStart', [[600, 450, 45], [560, 360, 8], [620, 350, 8], [680, 370, 8]]);
  await page.waitForTimeout(100);
  const s = await state(page);
  expect(s.hands).toBe(1);
  await touch(page, 'touchEnd', []);
  // a palm landing over fingers already down takes them in
  await touch(page, 'touchStart', [[300, 300, 8], [390, 310, 8]]);
  await page.waitForTimeout(50);
  expect((await state(page)).hands).toBe(2);
  await touch(page, 'touchStart', [[300, 300, 8], [390, 310, 8], [345, 380, 45]]);
  await page.waitForTimeout(50);
  expect((await state(page)).hands).toBe(1);
  await touch(page, 'touchEnd', []);
});

test('zand: with Hark chosen, a touch rakes four furrows (the v1 rake)', async ({ page }) => {
  await open(page, { scene: 'zand', zandTool: 'hark' });
  expect((await state(page)).scene_.tool).toBe('hark');
  await fingers(page, [[300, 400]], 400, 0);
  await touch(page, 'touchEnd', []);
  const s = await state(page);
  expect(s.scene_.lines).toBe(0);
  expect(s.scene_.strokes).toBeGreaterThan(5);
});

test('water: each finger makes its own ring, also several at once', async ({ page }) => {
  await open(page);
  await touch(page, 'touchStart', [[400, 400, 8], [480, 420, 8], [560, 400, 8]]);
  await page.waitForTimeout(100);
  const s = await state(page);
  expect(s.hands).toBe(3);
  expect(s.scene_.rings).toBe(3);
  expect(s.scene_.ringsAt).toEqual([{ x: 400, y: 400 }, { x: 480, y: 420 }, { x: 560, y: 400 }]);
  await touch(page, 'touchEnd', []);
});

test('water: Drukte Weinig answers at most five fingers at once, Meer ten', async ({ page }) => {
  await open(page);
  const ten = [...Array(10)].map((_, i) => [120 + i * 110, 300 + (i % 2) * 200, 8]);
  await touch(page, 'touchStart', ten);
  await page.waitForTimeout(100);
  expect((await state(page)).hands).toBe(5);
  await touch(page, 'touchEnd', []);
});

test('licht: each finger draws its own lights', async ({ page }) => {
  await open(page, { scene: 'licht', motion: 'normaal' });
  await touch(page, 'touchStart', [[300, 560, 8], [640, 560, 8], [980, 560, 8]]);
  await page.waitForTimeout(1500);
  const s = await state(page);
  expect(s.hands).toBe(3);
  expect(s.scene_.owners).toBe(3);
  await touch(page, 'touchEnd', []);
});

test('wind: each finger bends the grass where it is', async ({ page }) => {
  await open(page, { scene: 'wind', motion: 'normaal' });
  await fingers(page, [[200, 620], [1000, 620]], 60, 0, 10);
  await page.waitForTimeout(150);
  const s = await state(page);
  expect(s.hands).toBe(2);
  const near = (x) => s.scene_.bentAt.some((b) => Math.abs(b - x) < 140);
  expect(near(230)).toBe(true);
  expect(near(1030)).toBe(true);
  await touch(page, 'touchEnd', []);
});

test('a slow press and a trembling finger still answer once each', async ({ page }) => {
  await open(page);
  await touch(page, 'touchStart', [[500, 400, 8]]);
  for (let i = 0; i < 12; i++) {
    await touch(page, 'touchMove', [[500 + (i % 2 ? 3 : -3), 400 + (i % 3) - 1, 8]]);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(600);
  const s = await state(page);
  expect(s.hands).toBe(1);
  expect(s.scene_.rings).toBe(1);
  await touch(page, 'touchEnd', []);
});

test('switch control still works with fingers on the screen', async ({ page }) => {
  await open(page, { scene: 'zand', access: 'twee' });
  await touch(page, 'touchStart', [[300, 600, 8], [500, 600, 8]]);
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const s = await state(page);
  expect(s.scan.i).toBe(1);
  expect(s.scene_.arcs).toBe(1);
  expect(s.hands).toBe(2);
  await touch(page, 'touchEnd', []);
});

test('past Drukte\'s number a further finger is silent: it moves nothing, and the others draw where they are', async ({ page }) => {
  await open(page, { scene: 'zand' });
  const five = [...Array(5)].map((_, i) => [150 + i * 220, 200, 8]);
  await touch(page, 'touchStart', five);
  await touch(page, 'touchStart', [...five, [640, 650, 8]]);
  await page.waitForTimeout(50);
  const s0 = await state(page);
  expect(s0.hands).toBe(5);
  for (let i = 1; i <= 8; i++) {
    await touch(page, 'touchMove', [...five, [640 + i * 30, 650, 8]]);
    await page.waitForTimeout(16);
  }
  const s1 = await state(page);
  expect(s1.scene_.lines).toBe(s0.scene_.lines);
  await touch(page, 'touchEnd', []);
});

test('a contact that grows to palm size as it rests becomes a palm and takes in the fingers by it', async ({ page }) => {
  await open(page, { scene: 'water' });
  await touch(page, 'touchStart', [[500, 400, 8], [600, 420, 8]]);
  await page.waitForTimeout(50);
  expect((await state(page)).hands).toBe(2);
  await touch(page, 'touchMove', [[502, 402, 40], [600, 420, 8]]);
  await page.waitForTimeout(50);
  expect((await state(page)).hands).toBe(1);
  await touch(page, 'touchEnd', []);
});

test('a finger that bounces off the glass and back (a tremor) is the same touch: no second ring', async ({ page }) => {
  await open(page, { scene: 'water' });
  await touch(page, 'touchStart', [[500, 400, 8]]);
  await page.waitForTimeout(80);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(60);
  await touch(page, 'touchStart', [[510, 405, 8]]);
  await page.waitForTimeout(80);
  expect((await state(page)).scene_.rings).toBe(1);
  await touch(page, 'touchEnd', []);
  // a new touch later, or elsewhere, answers again
  await page.waitForTimeout(400);
  await touch(page, 'touchStart', [[500, 400, 8]]);
  await page.waitForTimeout(50);
  expect((await state(page)).scene_.rings).toBe(2);
  await touch(page, 'touchEnd', []);
});

test('zand with Hark: the fingers of one hand hold one rake, as in v1', async ({ page }) => {
  await open(page, { scene: 'zand', zandTool: 'hark' });
  await touch(page, 'touchStart', [[300, 400, 8], [380, 420, 8], [460, 410, 8]]);
  await page.waitForTimeout(50);
  expect((await state(page)).hands).toBe(1);
  await touch(page, 'touchEnd', []);
});

test('steady tapping on one spot answers every tap (the tremor rule only takes a bounce under 250 ms)', async ({ page }) => {
  await open(page, { scene: 'water', debounce: 1 });
  for (let i = 0; i < 4; i++) {
    await touch(page, 'touchStart', [[500, 400, 8]]);
    await page.waitForTimeout(60);
    await touch(page, 'touchEnd', []);
    await page.waitForTimeout(340);
  }
  expect((await state(page)).scene_.rings).toBe(4);
});

test('a silent finger answers once the others have lifted', async ({ page }) => {
  await open(page, { scene: 'water' });
  const cdp = await page.context().newCDPSession(page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8 })) });
  const five = [...Array(5)].map((_, i) => [150 + i * 220, 200, i + 1]);
  await send('touchStart', [...five, [640, 650, 6]]);
  await page.waitForTimeout(50);
  expect((await state(page)).hands).toBe(5);
  expect((await state(page)).scene_.rings).toBe(5);
  // the five lift (CDP: touchEnd lists the points that lift); the sixth, still down, moves on and answers now
  await send('touchEnd', five);
  await page.waitForTimeout(50);
  await send('touchMove', [[650, 650, 6]]);
  await page.waitForTimeout(50);
  await send('touchMove', [[680, 655, 6]]);
  await page.waitForTimeout(80);
  const s = await state(page);
  expect(s.hands).toBe(1);
  expect(s.scene_.rings).toBe(6);
  await send('touchEnd', []);
});
