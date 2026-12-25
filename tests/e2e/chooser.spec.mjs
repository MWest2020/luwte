// The picture chooser: a new device opens on it (every scene is found on the first visit), the carer screen picks a
// scene and can hand the tablet over on it, the player picks by touch, switch or keyboard, and nothing in play leads
// back to it except the carer corner.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, holdCorner, touch } from './helpers.mjs';

async function fresh(page) {
  page.on('pageerror', (e) => console.log('pageerror:', String(e)));
  await page.goto('index.html?test');
  await page.waitForSelector('html[data-ready="1"]');
}

const box = (page, sel) => page.locator(sel).boundingBox();

test('a new device opens on the chooser, for the carer: four large tiles, a title and how to come back', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('#kiezen')).toBeVisible();
  await expect(page.locator('#kiezen')).toHaveAttribute('data-mode', 'eerst');
  await expect(page.locator('#kiezen-title')).toBeVisible();
  await expect(page.locator('.k-hint')).toContainText('hoek rechtsboven 3 seconden');
  const tiles = page.locator('.k-tile');
  await expect(tiles).toHaveCount(4);
  for (let i = 0; i < 4; i++) {
    const b = await tiles.nth(i).locator('img').boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(120);
    expect(b.height).toBeGreaterThanOrEqual(120);
    expect(b.y + b.height).toBeLessThanOrEqual(800);
  }
  // the tiles keep their distance (design-v0: at least 24 px between targets)
  const a = await tiles.nth(0).boundingBox();
  const b = await tiles.nth(1).boundingBox();
  expect(b.x - (a.x + a.width)).toBeGreaterThanOrEqual(24);
  expect((await state(page)).chooser).toBe(true);
});

test('picking a tile plays that scene, starts the session and is remembered; the next start goes straight in', async ({ page }) => {
  await fresh(page);
  await page.locator('.k-tile[data-scene="licht"]').click();
  await expect(page.locator('#kiezen')).toBeHidden();
  let s = await state(page);
  expect(s.scene).toBe('licht');
  expect(s.chooser).toBe(false);
  expect(s.device.started).toBe(true);
  expect(s.session.phase).toBe('play');
  await expect(page.locator('#stage')).toHaveAttribute('aria-label', /Licht/);
  await page.reload();
  await page.waitForSelector('html[data-ready="1"]');
  s = await state(page);
  expect(s.chooser).toBe(false);
  expect(s.scene).toBe('licht');
});

test('on a phone the four tiles fit, two by two, each at least 88 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fresh(page);
  const tiles = page.locator('.k-tile img');
  for (let i = 0; i < 4; i++) {
    const b = await tiles.nth(i).boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(88);
    expect(b.height).toBeGreaterThanOrEqual(88);
    expect(b.y + b.height).toBeLessThanOrEqual(844);
  }
  const hint = await box(page, '.k-hint');
  expect(hint.y + hint.height).toBeLessThanOrEqual(844);
});

test('the carer corner works over the chooser; Verder spelen starts play; the pincode\'s Terug goes back to the chooser', async ({ page }) => {
  await fresh(page);
  // the corner over the chooser: a short touch does nothing to the hidden scene
  await holdCorner(page, 300);
  expect((await state(page)).scene_.rings).toBe(0);
  await holdCorner(page, 3600);
  await expect(page.locator('#carer')).toBeVisible();
  await page.locator('label:has(input[name=scene][value=wind])').click();
  await page.locator('#resume').click();
  const s = await state(page);
  expect(s.chooser).toBe(false);
  expect(s.scene).toBe('wind');
  expect(s.device.started).toBe(true);
});

test('from the pincode, Terug returns to the chooser (nothing was chosen)', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', pin: '1357' } }));
      sessionStorage.setItem('seeded', '1');
    }
  });
  await fresh(page);
  await holdCorner(page, 3600);
  await expect(page.locator('#lock')).toBeVisible();
  await page.locator('#lock-cancel').click();
  await expect(page.locator('#kiezen')).toBeVisible();
  expect((await state(page)).device.started).toBe(false);
});

test('Eerst kiezen: every start opens on pictures only, no words on screen; the player picks by touch', async ({ page }) => {
  await open(page, { start: 'kiezen', scene: 'zand' });
  await expect(page.locator('#kiezen')).toHaveAttribute('data-mode', 'speler');
  for (const sel of ['#kiezen-title', '.k-hint', '.k-tile span']) {
    for (const el of await page.locator(sel).all()) await expect(el).not.toBeVisible();
  }
  // the tiles keep their names for a screen reader
  await expect(page.locator('.k-tile[data-scene="wind"]')).toHaveAccessibleName('Wind');
  await page.locator('.k-tile[data-scene="water"]').tap();
  const s = await state(page);
  expect(s.scene).toBe('water');
  expect(s.chooser).toBe(false);
  // in play nothing leads back to the chooser: touches everywhere answer the scene
  for (const [x, y] of [[640, 400], [200, 700], [1100, 100]]) {
    await touch(page, 'touchStart', [[x, y]]);
    await touch(page, 'touchEnd', []);
  }
  await page.waitForTimeout(300);
  expect((await state(page)).chooser).toBe(false);
  expect((await state(page)).scene_.rings).toBeGreaterThan(0);
});

test('one switch on the chooser: the ring of light moves over the tiles by itself; a press picks the ringed tile', async ({ page }) => {
  await open(page, { start: 'kiezen', scene: 'zand', access: 'schakelaar', scanSeconds: 1.5 });
  await expect(page.locator('.k-tile.on')).toHaveAttribute('data-scene', 'zand');
  await page.waitForTimeout(1700);
  await expect(page.locator('.k-tile.on')).toHaveAttribute('data-scene', 'licht');
  await expect(page.locator('#say')).toContainText('Licht');
  await page.keyboard.press('Space');
  const s = await state(page);
  expect(s.chooser).toBe(false);
  expect(s.scene).toBe('licht');
  expect(s.scan.n).toBeGreaterThan(1); // the scene's own scanning starts
});

test('two switches and the keyboard on the chooser: one moves, the other picks; arrows and Enter', async ({ page }) => {
  await open(page, { start: 'kiezen', scene: 'water', access: 'twee' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await expect(page.locator('.k-tile.on')).toHaveAttribute('data-scene', 'wind');
  await page.keyboard.press('Enter');
  expect((await state(page)).scene).toBe('wind');

  const p2 = await page.context().newPage();
  await open(p2, { start: 'kiezen', scene: 'water', access: 'toetsenbord' });
  await p2.keyboard.press('ArrowLeft');
  await expect(p2.locator('.k-tile.on')).toHaveAttribute('data-scene', 'wind');
  await p2.keyboard.press('ArrowRight');
  await p2.keyboard.press('ArrowRight');
  await expect(p2.locator('.k-tile.on')).toHaveAttribute('data-scene', 'zand');
  await p2.keyboard.press('Enter');
  expect((await state(p2)).scene).toBe('zand');
});

test('Nu laten kiezen on the carer screen hands the tablet over on the chooser', async ({ page }) => {
  await open(page, { scene: 'water' });
  await holdCorner(page, 3600);
  await expect(page.locator('#carer')).toBeVisible();
  await page.locator('#choose-now').click();
  await expect(page.locator('#carer')).toBeHidden();
  await expect(page.locator('#kiezen')).toBeVisible();
  await expect(page.locator('#kiezen')).toHaveAttribute('data-mode', 'speler');
  await page.locator('.k-tile[data-scene="zand"]').click();
  expect((await state(page)).scene).toBe('zand');
});

test('the carer picks any of the four scenes and the setting for the start', async ({ page }) => {
  await open(page);
  for (const name of ['licht', 'wind', 'zand', 'water']) {
    await holdCorner(page, 3600);
    await page.locator(`label:has(input[name=scene][value=${name}])`).click();
    await page.locator('#resume').click();
    expect((await state(page)).scene).toBe(name);
  }
  await holdCorner(page, 3600);
  await page.locator('label:has(input[name=start][value=kiezen])').click();
  await page.locator('#resume').click();
  expect((await state(page)).settings.start).toBe('kiezen');
  await page.reload();
  await page.waitForSelector('html[data-ready="1"]');
  await expect(page.locator('#kiezen')).toBeVisible();
});

for (const mode of ['eerst', 'speler']) {
  test(`axe: no violations on the chooser (${mode})`, async ({ page }) => {
    if (mode === 'eerst') await fresh(page);
    else await open(page, { start: 'kiezen', access: 'schakelaar' });
    await expect(page.locator('#kiezen')).toBeVisible();
    const r = await new AxeBuilder({ page }).include('#play').analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });
}
