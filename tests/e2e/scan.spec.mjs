import { test, expect } from '@playwright/test';
import { open, state, holdCorner } from './helpers.mjs';

test('one switch: the ring moves by itself at the set pace; a press answers in that zone', async ({ page }) => {
  await open(page, { access: 'schakelaar', scanSeconds: 1.5 });
  await expect(page.locator('#scan')).toBeVisible();
  const s0 = await state(page);
  expect(s0.scan.i).toBe(0);
  await page.waitForTimeout(1700);
  const s1 = await state(page);
  expect(s1.scan.i).toBe(1);
  await page.keyboard.press('Space');
  const s2 = await state(page);
  expect(s2.scene_.rings).toBe(1);
  const z = s2.zones[s2.scan.i];
  expect(s2.scene_.ringsAt[0]).toEqual({ x: Math.round(z.x), y: Math.round(z.y) });
  // the ring sits on the zone it acted on
  await expect(async () => {
    const box = await page.locator('#scan').boundingBox();
    const cur = (await state(page)).zones[(await state(page)).scan.i];
    expect(Math.abs(box.x + box.width / 2 - cur.x)).toBeLessThan(4);
  }).toPass({ timeout: 4000 });
});

test('one switch: a held switch (key repeat) and a bounce are one press', async ({ page }) => {
  await open(page, { access: 'schakelaar', scanSeconds: 5 });
  // in one go, so the timing is the page's own: a press, its key repeat, a release and a bounce 100 ms later
  await page.evaluate(async () => {
    const k = (type, repeat = false) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', repeat }));
    k('keydown');
    k('keydown', true);
    k('keydown', true);
    k('keyup');
    await new Promise((r) => setTimeout(r, 100));
    k('keydown');
    k('keyup');
  });
  expect((await state(page)).scene_.rings).toBe(1);
});

test('two switches: one moves the ring, the other acts; keyboard: arrows and Space', async ({ page }) => {
  await open(page, { access: 'twee' });
  await page.waitForTimeout(3500);
  expect((await state(page)).scan.i).toBe(0);
  await page.keyboard.press('Space');
  expect((await state(page)).scan.i).toBe(1);
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  expect((await state(page)).scene_.rings).toBe(1);
});

test('keyboard: arrows move between the zones, Enter acts', async ({ page }) => {
  await open(page, { access: 'toetsenbord', scene: 'zand' });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  expect((await state(page)).scan.i).toBe(1);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  expect((await state(page)).scene_.strokes).toBe(1);
});

test('the switch key is a real control: learn another key on the carer screen', async ({ page }) => {
  await open(page, { access: 'schakelaar', scanSeconds: 5 });
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  await page.locator('#key1-learn').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#learn-note')).toContainText('begeleider');
  // Escape stopped the listening; listen again
  await page.locator('#key1-learn').click();
  await page.keyboard.press('KeyJ');
  await expect(page.locator('#key1-out')).toHaveText('J');
  await page.locator('#resume').click();
  const before = (await state(page)).scene_.rings; // the corner touch made one
  await page.keyboard.press('Space');
  expect((await state(page)).scene_.rings).toBe(before);
  await page.keyboard.press('j');
  expect((await state(page)).scene_.rings).toBe(before + 1);
});

test('two switches cannot be given the same key', async ({ page }) => {
  await open(page, { access: 'twee' });
  await holdCorner(page, 1300);
  await page.locator('#key2-learn').click();
  await page.keyboard.press('Space');
  await expect(page.locator('#learn-note')).toContainText('al schakelaar 1');
  await expect(page.locator('#key2-out')).toHaveText('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('#key2-learn')).toHaveText('Andere toets');
});

test('the ring rests after two quiet rounds and a press wakes it', async ({ page }) => {
  await open(page, { access: 'schakelaar', scanSeconds: 1.5, scene: 'zand' });
  await expect.poll(async () => (await state(page)).scan.resting, { timeout: 25000 }).toBe(true);
  await expect(page.locator('#scan')).toHaveClass(/resting/);
  await page.keyboard.press('Space');
  const s = await state(page);
  expect(s.scan.resting).toBe(false);
  expect(s.scene_.strokes).toBe(1);
});

test('acceptance time: a brief press does not count, a held one does', async ({ page }) => {
  await open(page, { access: 'schakelaar', scanSeconds: 5, accept: 0.3 });
  await page.keyboard.down('Space');
  await page.waitForTimeout(100);
  await page.keyboard.up('Space');
  await page.waitForTimeout(400);
  expect((await state(page)).scene_.rings).toBe(0);
  await page.keyboard.down('Space');
  await page.waitForTimeout(450);
  await page.keyboard.up('Space');
  expect((await state(page)).scene_.rings).toBe(1);
});

test('moves are announced for a screen reader; after the end a press still answers faintly', async ({ page }) => {
  await open(page, { access: 'twee', session: 10, fade: 30 });
  await page.keyboard.press('Space');
  await expect(page.locator('#say')).toHaveText(/Plek 2 van/);
  await page.evaluate(() => window.__luwte.skip(10 * 60000 + 31000));
  await page.evaluate(() => window.__luwte.settle());
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  expect((await state(page)).scene_.rings).toBe(1);
});

test('acceptance time: the press acts on the zone it began on, and the ring waits while it is held', async ({ page }) => {
  await open(page, { access: 'schakelaar', scanSeconds: 1.5, accept: 0.6 });
  await page.waitForTimeout(1300); // near the end of the first step
  const i = (await state(page)).scan.i;
  await page.keyboard.down('Space');
  await page.waitForTimeout(800);
  await page.keyboard.up('Space');
  const s = await state(page);
  const z = s.zones[i];
  expect(s.scene_.ringsAt.at(-1)).toEqual({ x: Math.round(z.x), y: Math.round(z.y) });
});

test('the carer can set a longer debounce for a tremor', async ({ page }) => {
  await open(page, { access: 'schakelaar', scanSeconds: 5, debounce: 1 });
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  expect((await state(page)).scene_.rings).toBe(1);
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  expect((await state(page)).scene_.rings).toBe(2);
});
