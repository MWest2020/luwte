// The public pages around the app (Mark, 30 Dec 2026: a public web app): the carer screen's links to the about page
// and the privacy page (in the carer's language), the pages themselves (readable, no violations), and the way back.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, holdCorner } from './helpers.mjs';

test('carer screen: Over Luwte and Privacy at its foot, in English after the language switch', async ({ page }) => {
  await open(page, {}, { setup: true });
  await expect(page.locator('#c-foot')).toBeHidden(); // the carer screen is closed: nothing of it on the play screen
  await holdCorner(page, 1200);
  const about = page.locator('#c-foot a').first();
  const privacy = page.locator('#c-foot a').nth(1);
  await expect(about).toHaveText('Over Luwte');
  await expect(about).toHaveAttribute('href', 'over.html');
  await expect(privacy).toHaveAttribute('href', 'privacy.html');
  await page.locator('label:has(input[name="lang"][value="en"])').click();
  await expect(about).toHaveText('About Luwte');
  await expect(about).toHaveAttribute('href', 'about.html');
  await expect(privacy).toHaveAttribute('href', 'privacy.html#en');
  await page.locator('label:has(input[name="lang"][value="nl"])').click();
  await privacy.scrollIntoViewIfNeeded();
  await privacy.click();
  await expect(page).toHaveURL(/privacy\.html$/);
  await expect(page.locator('h1').first()).toHaveText('Privacy in Luwte');
});

test('the about and privacy pages: readable, no axe violations, a way to the app', async ({ page }) => {
  for (const [f, open_] of [['over.html', 'Luwte openen'], ['about.html', 'Open Luwte'], ['privacy.html', 'Luwte openen']]) {
    await page.goto(f);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.getByRole('link', { name: open_ })).toHaveAttribute('href', './');
    const ax = await new AxeBuilder({ page }).analyze();
    expect(ax.violations.map((v) => v.id), f).toEqual([]);
  }
});

test('in the Android app (Capacitor) the carer screen has no links out to the public pages', async ({ page }) => {
  await page.addInitScript(() => (window.Capacitor = { isNativePlatform: () => true }));
  await open(page, {}, { setup: true });
  await holdCorner(page, 1200);
  await expect(page.locator('#carer-title')).toBeVisible();
  await expect(page.locator('#c-foot')).toBeHidden();
});
