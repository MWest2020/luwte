// v2 (Mark, 25 Dec 2026: "Settings ook globaal kunnen instellen aub" and "Ik kan niet terug na ik iets gekozen heb?"):
// the carer sets Prikkels, Bediening and Sessie once for every scene, may give the playing scene its own values, and
// sees which apply; "Andere scène kiezen" is in the carer screen's bar; a new device shows once how to come back.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, holdCorner } from './helpers.mjs';

async function carer(page) {
  await page.keyboard.down('Escape');
  await page.waitForTimeout(3200);
  await page.keyboard.up('Escape');
  await expect(page.locator('#carer')).toBeVisible();
}

test('a setting for every scene holds in every scene', async ({ page }) => {
  await open(page, { scene: 'water' });
  await carer(page);
  await expect(page.locator('#scope input[value="all"]')).toBeChecked();
  await expect(page.locator('#h-prikkels .scope-tag')).toHaveText('alle scènes');
  await page.locator('[data-key="contrast"] input[value="hoog"]').check({ force: true });
  await page.locator('[data-key="scene"] input[value="wind"]').check({ force: true });
  await page.locator('#resume').click();
  const s = await state(page);
  expect(s.scene).toBe('wind');
  expect(s.settings.contrast).toBe('hoog');
  await expect(page.locator('body')).toHaveClass(/hc/);
});

test('Alleen Zand: the playing scene gets its own value, marked; the other scenes keep every scene\'s', async ({ page }) => {
  await open(page, { scene: 'zand', motion: 'langzaam' });
  await carer(page);
  await page.locator('#scope input[value="scene"]').check({ force: true });
  await expect(page.locator('#scope-scene')).toHaveText('Alleen Zand');
  await expect(page.locator('#h-prikkels .scope-tag')).toHaveText('alleen Zand');
  await page.locator('[data-key="motion"] input[value="stil"]').check({ force: true });
  const mark = page.locator('[data-key="motion"]').locator('xpath=ancestor::fieldset[1]').locator('.own-tag');
  await expect(mark).toBeVisible();
  await expect(mark).toHaveText('eigen voor Zand');
  await expect(page.locator('#scope-note')).toContainText('Eigen voor Zand: beweging');
  // back to every scene: the controls show every scene's value, the note says Zand has its own
  await page.locator('#scope input[value="all"]').check({ force: true });
  await expect(page.locator('[data-key="motion"] input[value="langzaam"]')).toBeChecked();
  await expect(page.locator('#scope-note')).toContainText('Zand heeft een eigen beweging');
  await expect(mark).toBeVisible();
  await page.locator('#resume').click();
  let s = await state(page);
  expect(s.settings.motion).toBe('stil');
  // another scene follows every scene
  await carer(page);
  await page.locator('[data-key="scene"] input[value="water"]').check({ force: true });
  await expect(mark).toBeHidden();
  await page.locator('#resume').click();
  s = await state(page);
  expect(s.scene).toBe('water');
  expect(s.settings.motion).toBe('langzaam');
  // and Zand again: its own value is still there; "Zand weer als alle scènes" drops it
  await carer(page);
  await page.locator('[data-key="scene"] input[value="zand"]').check({ force: true });
  await expect(page.locator('#scope-clear')).toHaveText('Zand weer als alle scènes');
  await page.locator('#scope-clear').click();
  await expect(page.locator('#scope-clear')).toBeHidden();
  await expect(mark).toBeHidden();
  await page.locator('#resume').click();
  expect((await state(page)).settings.motion).toBe('langzaam');
});

test('the switch keys hold for every scene, also under Alleen Zand', async ({ page }) => {
  await open(page, { scene: 'zand', access: 'schakelaar' });
  await carer(page);
  await page.locator('#scope input[value="scene"]').check({ force: true });
  await expect(page.locator('#keys-all')).toBeVisible();
  await page.locator('#key1-learn').click();
  await page.keyboard.press('KeyJ');
  await page.locator('#scope input[value="all"]').check({ force: true });
  await expect(page.locator('#key1-out')).toHaveText('J');
});

test('Andere scène kiezen sits in the carer bar, visible without scrolling, on a tablet and a phone', async ({ page }) => {
  for (const [w, h] of [[1280, 800], [390, 844], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await carer(page);
    const b = page.locator('#choose-now');
    await expect(b).toBeInViewport({ ratio: 1 });
    await expect(b).toContainText('Andere scène kiezen');
    const r = await b.boundingBox();
    expect(r.height).toBeGreaterThanOrEqual(44);
    // the bar never runs off the screen
    const over = await page.evaluate(() => [...document.querySelectorAll('.bar > *')].some((e) => e.getBoundingClientRect().right > innerWidth + 1));
    expect(over).toBe(false);
    await page.keyboard.press('Escape');
  }
  // it opens the picture chooser
  await carer(page);
  await page.locator('#choose-now').click();
  const s = await state(page);
  expect(s.chooser).toBe(true);
  expect(s.carer).toBe(false);
});

test('a new device: after the first pick, one line tells the carer how to come back; it goes by itself and never again', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.removeItem('luwte.v1');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('index.html?test');
  await page.waitForSelector('html[data-ready="1"]');
  await page.locator('.k-tile[data-scene="zand"]').click();
  await expect(page.locator('#back-hint')).toBeVisible();
  await expect(page.locator('#back-hint')).toHaveText('Terug: houd de hoek rechtsboven 3 seconden vast');
  // a touch under it still plays (the line takes no touch)
  const r = await page.locator('#back-hint').boundingBox();
  await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  expect((await state(page)).scene_.strokes).toBeGreaterThan(0);
  const axe = await new AxeBuilder({ page }).include('#play').analyze();
  expect(axe.violations).toEqual([]);
  await expect(page.locator('#back-hint')).toBeHidden({ timeout: 13000 });
  await page.reload();
  await page.waitForSelector('html[data-ready="1"]');
  expect((await state(page)).hint).toBe(false);
});

test('the corner hold opens the carer screen and hides the hint at once', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.removeItem('luwte.v1');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('index.html?test');
  await page.waitForSelector('html[data-ready="1"]');
  await page.locator('.k-tile[data-scene="water"]').click();
  await expect(page.locator('#back-hint')).toBeVisible();
  await holdCorner(page, 3400);
  expect((await state(page)).carer).toBe(true);
  await page.locator('#resume').click();
  await expect(page.locator('#back-hint')).toBeHidden({ timeout: 3000 });
});

for (const scope of ['all', 'scene']) {
  test(`axe: no violations on the carer screen with the scope ${scope}`, async ({ page }) => {
    await open(page, { scene: 'zand', own: { zand: { contrast: 'hoog', session: 10 } } });
    await carer(page);
    await page.locator(`#scope input[value="${scope}"]`).check({ force: true });
    const axe = await new AxeBuilder({ page }).include('#carer').analyze();
    expect(axe.violations).toEqual([]);
  });
}
