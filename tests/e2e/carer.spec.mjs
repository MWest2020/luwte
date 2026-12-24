import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, holdCorner, touch } from './helpers.mjs';

test('a short tap on the corner does nothing; three seconds held opens the carer screen', async ({ page }) => {
  await open(page);
  await holdCorner(page, 400);
  await page.waitForTimeout(3000);
  expect((await state(page)).carer).toBe(false);
  await expect(page.locator('#corner')).toHaveAttribute('data-step', '0');
  await touch(page, 'touchStart', [[1240, 40]]);
  await page.waitForTimeout(1200);
  await expect(page.locator('#corner')).toHaveAttribute('data-step', '1');
  await page.waitForTimeout(2300);
  await touch(page, 'touchEnd', []);
  await expect(page.locator('#carer')).toBeVisible();
  await expect(page.locator('#carer-title')).toBeFocused();
});

test('letting go early stops the hold; the corner never answers the scene', async ({ page }) => {
  await open(page);
  await holdCorner(page, 2500);
  await page.waitForTimeout(800);
  const s = await state(page);
  expect(s.carer).toBe(false);
  expect(s.scene_.rings).toBe(0);
});

test('the pincode is a device setting: wrong code stays locked, the right one opens', async ({ page }) => {
  await open(page, {}, { pin: '2468' });
  await holdCorner(page, 3600);
  await expect(page.locator('#lock')).toBeVisible();
  for (const d of '1111') await page.locator(`#lock [data-d="${d}"]`).click();
  await expect(page.locator('#lock-note')).toContainText('Niet juist');
  await expect(page.locator('#carer')).toBeHidden();
  for (const d of '2468') await page.locator(`#lock [data-d="${d}"]`).click();
  await expect(page.locator('#carer')).toBeVisible();
  // switching the profile keeps the pincode
  await page.locator('[data-profile="golf"]').click();
  expect((await state(page)).device).toEqual({ profile: 'golf', pin: '2468' });
});

test('Escape held for three seconds opens it from a keyboard', async ({ page }) => {
  await open(page);
  await page.keyboard.down('Escape');
  await page.waitForTimeout(3300);
  await page.keyboard.up('Escape');
  await expect(page.locator('#carer')).toBeVisible();
});

test('settings are saved on the device and apply to the play screen', async ({ page }) => {
  await open(page);
  await holdCorner(page, 3600);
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
  await holdCorner(page, 3600);
  await page.locator('#all-still').click();
  await expect(page.locator('#all-still')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sound')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('input[name=motion][value=stil]')).toBeChecked();
  await page.locator('#all-still').click();
  await expect(page.locator('input[name=motion][value=langzaam]')).toBeChecked();
});

test('the device back button does not leave the play screen', async ({ page }) => {
  await open(page);
  await page.goBack();
  await page.waitForTimeout(300);
  expect(page.url()).toContain('index.html');
  expect((await state(page)).scene).toBe('water');
});

for (const [name, w, h] of [['tablet', 1280, 800], ['phone', 390, 844]]) {
  test(`axe: no violations on the carer screen (${name})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, { access: 'twee' }, { pin: '' });
    await page.evaluate(() => window.__luwte && null);
    await page.keyboard.down('Escape');
    await page.waitForTimeout(3300);
    await page.keyboard.up('Escape');
    await expect(page.locator('#carer')).toBeVisible();
    const r = await new AxeBuilder({ page }).include('#carer').analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });
}

test('axe: no violations on the pincode screen', async ({ page }) => {
  await open(page, {}, { pin: '1357' });
  await holdCorner(page, 3600);
  await expect(page.locator('#lock')).toBeVisible();
  const r = await new AxeBuilder({ page }).include('#lock').analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('carer screen targets are at least 44 px', async ({ page }) => {
  await open(page, { access: 'twee' });
  await holdCorner(page, 3600);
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
  await page.waitForTimeout(3600);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(200);
  await expect(page.locator('#carer')).toBeVisible();
});
