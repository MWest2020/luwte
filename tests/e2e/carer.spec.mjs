import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, holdCorner, touch } from './helpers.mjs';

test('a short tap on the corner does nothing; one second held opens the carer screen', async ({ page }) => {
  await open(page);
  await holdCorner(page, 300);
  await page.waitForTimeout(1500);
  expect((await state(page)).carer).toBe(false);
  await expect(page.locator('#corner')).toHaveAttribute('data-step', '0');
  await touch(page, 'touchStart', [[1240, 40]]);
  await page.waitForTimeout(500);
  // held: the bracket grows along both edges, and nothing has opened yet
  await expect(page.locator('#corner')).toHaveAttribute('data-step', '1');
  const grown = await page.locator('#corner .grow').first().evaluate((e) => parseFloat(getComputedStyle(e).strokeDasharray));
  expect(grown).toBeGreaterThan(0.2);
  expect(grown).toBeLessThan(0.8);
  expect((await state(page)).carer).toBe(false);
  // it opens by itself when the second is over, the finger still down
  await page.waitForTimeout(700);
  await expect(page.locator('#carer')).toBeVisible();
  await touch(page, 'touchEnd', []);
  await expect(page.locator('#carer')).toBeVisible();
  await expect(page.locator('#carer-title')).toBeFocused();
});

test('letting go early stops the hold; a touch on the corner still answers the scene', async ({ page }) => {
  await open(page);
  await holdCorner(page, 750);
  await page.waitForTimeout(800);
  const s = await state(page);
  expect(s.carer).toBe(false);
  expect(s.scene_.rings).toBe(1);
  await expect(page.locator('#corner')).toHaveAttribute('data-step', '0');
});

test('the corner is not for a resting hand: a palm, a hand that lands beside the touch, and a finger that wanders never open it', async ({ page }) => {
  await open(page);
  // a palm on the corner
  await touch(page, 'touchStart', [[1240, 40, 40]]);
  await page.waitForTimeout(1500);
  await touch(page, 'touchEnd', []);
  expect((await state(page)).carer).toBe(false);
  // a hand already resting near the corner, then a finger in it
  await touch(page, 'touchStart', [[1100, 150]]);
  await touch(page, 'touchStart', [[1100, 150], [1240, 40]]);
  await page.waitForTimeout(1500);
  await touch(page, 'touchEnd', []);
  expect((await state(page)).carer).toBe(false);
  // a finger in the corner, and a hand that comes down beside it during the hold
  await page.waitForTimeout(400);
  await touch(page, 'touchStart', [[1240, 40]]);
  await page.waitForTimeout(400);
  await touch(page, 'touchStart', [[1240, 40], [1120, 160]]);
  await page.waitForTimeout(1200);
  await touch(page, 'touchEnd', []);
  expect((await state(page)).carer).toBe(false);
  // a trembling finger that stays in place still opens it (a carer's hand may tremble too)
  await page.waitForTimeout(400);
  await touch(page, 'touchStart', [[1240, 40]]);
  for (let i = 0; i < 12; i++) {
    await touch(page, 'touchMove', [[1240 + (i % 2 ? 9 : -9), 40 + (i % 3) * 5]]);
    await page.waitForTimeout(100);
  }
  await touch(page, 'touchEnd', []);
  await expect(page.locator('#carer')).toBeVisible();
});

test('a drag that starts in the corner is play, not a hold; a hand far away does not stop a hold', async ({ page }) => {
  await open(page);
  await touch(page, 'touchStart', [[1240, 40]]);
  for (let i = 1; i <= 10; i++) {
    await touch(page, 'touchMove', [[1240 - i * 30, 40 + i * 20]]);
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(1300);
  await touch(page, 'touchEnd', []);
  expect((await state(page)).carer).toBe(false);
  // a player's hand resting far away, the carer holds the corner
  await touch(page, 'touchStart', [[300, 600], [1240, 40]]);
  await page.waitForTimeout(1300);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(500);
  await expect(page.locator('#carer')).toBeVisible();
});

test('the pincode is a device setting: wrong code stays locked, the right one opens', async ({ page }) => {
  await open(page, {}, { pin: '2468' });
  await holdCorner(page, 1300);
  await expect(page.locator('#lock')).toBeVisible();
  for (const d of '1111') await page.locator(`#lock [data-d="${d}"]`).click();
  await expect(page.locator('#lock-note')).toContainText('Niet juist');
  await expect(page.locator('#carer')).toBeHidden();
  for (const d of '2468') await page.locator(`#lock [data-d="${d}"]`).click();
  await expect(page.locator('#carer')).toBeVisible();
  // switching the profile keeps the pincode
  await page.locator('[data-profile="golf"]').click();
  expect((await state(page)).device).toEqual({ profile: 'golf', pin: '2468', started: true, hinted: true, hold: 1, lang: '', setup: false });
});

test('Escape held for a second opens it from a keyboard (a short press does not)', async ({ page }) => {
  await open(page);
  await page.keyboard.down('Escape');
  await page.waitForTimeout(500);
  await page.keyboard.up('Escape');
  await page.waitForTimeout(900);
  expect((await state(page)).carer).toBe(false);
  await page.keyboard.down('Escape');
  await page.waitForTimeout(1300);
  await page.keyboard.up('Escape');
  await expect(page.locator('#carer')).toBeVisible();
});

test('settings are saved on the device and apply to the play screen', async ({ page }) => {
  await open(page);
  await holdCorner(page, 1300);
  await page.locator('label:has(input[name=contrast][value=hoog])').click();
  await page.locator('label:has(input[name=scene][value=zand])').click();
  await page.locator('label:has(input[name=access][value=schakelaar])').click();
  await page.locator('#scan-more').click();
  await expect(page.locator('#scan-out')).toHaveText('3,5 s');
  await page.locator('#resume').click();
  await expect(page.locator('body')).toHaveClass(/hc/);
  await expect(page.locator('#scan')).toBeVisible();
  await page.reload();
  await page.waitForSelector('html[data-ready="1"]');
  const s = await state(page);
  expect(s.scene).toBe('zand');
  expect(s.settings.scanSeconds).toBe(3.5);
  expect(s.settings.contrast).toBe('hoog');
});

test('Alles stil turns sound and motion off, and back', async ({ page }) => {
  await open(page);
  await holdCorner(page, 1300);
  await page.locator('#all-still').click();
  await expect(page.locator('#all-still')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sound')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('input[name=motion][value=stil]')).toBeChecked();
  await page.locator('#all-still').click();
  await expect(page.locator('input[name=motion][value=langzaam]')).toBeChecked();
});

test('the device back button does not leave the play screen', async ({ page }) => {
  await open(page);
  await page.touchscreen.tap(500, 400); // the guard entry needs a user gesture first
  await page.goBack();
  await page.waitForTimeout(300);
  expect(new URL(page.url()).host).toBe(`127.0.0.1:${process.env.LUWTE_PORT || 8091}`);
  expect((await state(page)).scene).toBe('water');
});

for (const [name, w, h] of [['tablet', 1280, 800], ['phone', 390, 844]]) {
  test(`axe: no violations on the carer screen (${name})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { access: 'twee' }, { pin: '' });
    await page.evaluate(() => window.__luwte && null);
    await page.keyboard.down('Escape');
    await page.waitForTimeout(1300);
    await page.keyboard.up('Escape');
    await expect(page.locator('#carer')).toBeVisible();
    const r = await new AxeBuilder({ page }).include('#carer').analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });
}

test('axe: no violations on the pincode screen', async ({ page }) => {
  await open(page, {}, { pin: '1357' });
  await holdCorner(page, 1300);
  await expect(page.locator('#lock')).toBeVisible();
  const r = await new AxeBuilder({ page }).include('#lock').analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('carer screen targets are at least 44 px', async ({ page }) => {
  await open(page, { access: 'twee' });
  await holdCorner(page, 1300);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('#carer button, #carer .seg label, #carer .opts label, #carer input[type=range]')]
      .filter((e) => e.offsetParent)
      .map((e) => [e.id || e.textContent.trim().slice(0, 20), e.getBoundingClientRect().height])
      .filter(([, h]) => h < 44),
  );
  expect(small).toEqual([]);
});

test('the release of the hold does not press the button now under the finger', async ({ page }) => {
  await open(page);
  // hold where "Verder spelen" will be, then let go there: the carer screen stays open
  await page.touchscreen.tap(10, 10); // a first touch elsewhere, so the page is awake
  const { touch } = await import('./helpers.mjs');
  await touch(page, 'touchStart', [[1210, 50]]);
  await page.waitForTimeout(1150);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(200);
  await expect(page.locator('#carer')).toBeVisible();
});

test('a carer visit that changes nothing of the scene keeps the player\'s sand', async ({ page }) => {
  await open(page, { scene: 'zand' });
  const { drag } = await import('./helpers.mjs');
  await drag(page, [300, 450], [700, 420]);
  await page.waitForTimeout(300);
  const hash = () => page.evaluate(() => {
    const c = document.querySelector('#fx');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) >>> 0;
    return h;
  });
  const before = await hash();
  await page.keyboard.down('Escape'); // (a hold on the corner would also touch the sand)
  await page.waitForTimeout(1300);
  await page.keyboard.up('Escape');
  await page.locator('#volume').fill('0.7');
  await page.locator('#resume').click();
  await page.waitForTimeout(300);
  expect(await hash()).toBe(before);
});

test('holding Escape with a pincode: the lock opens and stays open (key repeat does not close it)', async ({ page }) => {
  await open(page, {}, { pin: '2468' });
  await page.keyboard.down('Escape');
  await page.waitForTimeout(1300);
  // a real keyboard repeats while held
  await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', repeat: true, bubbles: true })));
  await page.keyboard.up('Escape');
  await expect(page.locator('#lock')).toBeVisible();
});

test('the pincode switch is on only when a code is saved', async ({ page }) => {
  await open(page);
  await holdCorner(page, 1300);
  await page.locator('#pin-on').click();
  await expect(page.locator('#pin-on')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#pin-input').fill('1357');
  await page.locator('#pin-input').press('Enter');
  await expect(page.locator('#pin-on')).toHaveAttribute('aria-checked', 'true');
  expect((await state(page)).device.pin).toBe('1357');
});

test('axe: no violations on the play screen', async ({ page }) => {
  await open(page, { access: 'schakelaar' });
  const r = await new AxeBuilder({ page }).include('#play').analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('the carer header fits a 360 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await open(page);
  await page.keyboard.down('Escape');
  await page.waitForTimeout(500);
  await page.keyboard.up('Escape');
  await page.waitForTimeout(900);
  expect((await state(page)).carer).toBe(false);
  await page.keyboard.down('Escape');
  await page.waitForTimeout(1300);
  await page.keyboard.up('Escape');
  await expect(page.locator('#carer')).toBeVisible();
  const over = await page.evaluate(() => document.querySelector('#carer').scrollWidth - document.querySelector('#carer').clientWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test('Escape closes the carer screen', async ({ page }) => {
  await open(page);
  await holdCorner(page, 1300);
  await expect(page.locator('#carer')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#carer')).toBeHidden();
});
