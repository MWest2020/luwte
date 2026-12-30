// 0.7 (Mark's mail of 30 Dec 2026): the name Leelight in the app, the carer's easy reset (Opnieuw beginnen; Instellingen
// terug naar <preset> behind a second tap), and Strooien's sand that blends where two colours land on each other.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, holdCorner, touch } from './helpers.mjs';

const MIN = 60000;
const skip = (page, ms) => page.evaluate((m) => window.__luwte.skip(m), ms);
const S_ = (page) => state(page).then((s) => s.scene_);

test('name: Leelight in the title, the wordmarks, the manifest and the link preview; the pages explain the name', async ({ page, request }) => {
  await open(page, { start: 'kiezen' });
  await expect(page).toHaveTitle(/^Leelight · /);
  await expect(page.locator('#kiezen .wordmark')).toHaveText('leelight');
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'Leelight');
  const man = await (await request.get('manifest.webmanifest')).json();
  expect(man).toMatchObject({ name: 'Leelight', short_name: 'Leelight' });
  for (const [path, h] of [['over.html', 'De naam'], ['about.html', 'The name']]) {
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<h2>${h}</h2>`);
    expect(html).toMatch(/<title>Leelight\b/);
  }
  // the carer screen
  await page.locator('#kiezen .k-tile').first().click();
  await holdCorner(page, 1200);
  await expect(page.locator('#carer .wordmark')).toHaveText('leelight');
  await expect(page.locator('#c-foot a').first()).toHaveText('Over Leelight');
});

test('reset: Opnieuw beginnen is only on the carer screen; one tap: the scene empty and calm again, a new session, settings kept', async ({ page }) => {
  await open(page, { scene: 'strooien', session: 10 });
  // the play screen has no buttons: Opnieuw beginnen lies inside the carer screen only
  expect(await page.locator('#play button:visible, #play [role=button]:visible').count()).toBe(0); // (the chooser's tiles are hidden)
  expect(await page.locator('#carer #start-over').count()).toBe(1);
  await expect(page.locator('#start-over')).toBeHidden();
  await touch(page, 'touchStart', [[640, 200]]);
  await page.waitForTimeout(1200);
  await touch(page, 'touchEnd', []);
  expect((await S_(page)).grains).toBeGreaterThan(30);
  // the session ended (the gentle end): the scene stands still, faded
  await skip(page, 12 * MIN);
  await expect.poll(async () => (await state(page)).session.phase, { timeout: 5000 }).toBe('ended');
  await holdCorner(page, 1200);
  // Alles stil on: the reset leaves it on (it changes no setting)
  await page.locator('#all-still').click();
  const before = (await state(page)).settings;
  const btn = page.locator('#start-over');
  await expect(btn).toBeVisible();
  await expect(btn).toContainText('Opnieuw beginnen');
  await expect(page.locator('#over-sub')).toHaveText('Strooien weer leeg en rustig');
  const box = await btn.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(56);
  await btn.click();
  const s = await state(page);
  expect(s.carer).toBe(false);
  expect(s.chooser).toBe(false);
  expect(s.scene).toBe('strooien');
  expect(s.scene_.grains).toBe(0);
  expect(s.session.phase).toBe('play');
  expect(s.overs).toBe(1);
  expect(s.settings).toEqual(before);
  expect(s.settings).toMatchObject({ sound: false, motion: 'stil' });
  await expect(page.locator('#say')).toHaveText('Opnieuw begonnen');
});

test('reset: with Eerst kiezen it goes back to the pictures; with a sequence to its step 1', async ({ page }) => {
  await open(page, { scene: 'water', start: 'kiezen' });
  // (the app opened on the pictures: one chosen)
  await page.locator('#kiezen .k-tile[data-scene="licht"]').click();
  expect((await state(page)).scene).toBe('licht');
  await holdCorner(page, 1200);
  await expect(page.locator('#over-sub')).toHaveText('terug naar de plaatjes');
  await page.locator('#start-over').click();
  let s = await state(page);
  expect(s.carer).toBe(false);
  expect(s.chooser).toBe(true);
  // a sequence: the carer turned it on, it has moved on to step 2; Opnieuw beginnen: step 1, its scene, a fresh start
  await page.locator('#kiezen .k-tile[data-scene="water"]').click();
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('luwte.v1'));
    st.profiles.maan.seq = { on: true, strip: true, steps: [{ scene: 'water', min: 2 }, { scene: 'zand', min: 2 }] };
    localStorage.setItem('luwte.v1', JSON.stringify(st));
  });
  await page.reload();
  await page.waitForSelector('html[data-ready="1"]');
  await holdCorner(page, 1200);
  await page.locator('#seq-next').click();
  await page.locator('#resume').click();
  await expect.poll(async () => (await state(page)).run?.i).toBe(1);
  await holdCorner(page, 1200);
  await expect(page.locator('#over-sub')).toHaveText('de reeks weer vanaf stap 1');
  await page.locator('#start-over').click();
  s = await state(page);
  expect(s.carer).toBe(false);
  expect(s.chooser).toBe(false);
  expect(s.run).toMatchObject({ i: 0, scene: 'water', done: false });
  expect(s.scene).toBe('water');
  expect(s.session.phase).toBe('play');
});

test('reset: behind a pincode it is reached only through the pincode', async ({ page }) => {
  await open(page, { scene: 'water' }, { pin: '1234' });
  await holdCorner(page, 1200);
  await expect(page.locator('#lock')).toBeVisible();
  await expect(page.locator('#start-over')).toBeHidden();
  for (const d of '1234') await page.locator(`#lock [data-d="${d}"]`).click();
  await expect(page.locator('#start-over')).toBeVisible();
  await page.locator('#start-over').click();
  const s = await state(page);
  expect(s.carer).toBe(false);
  expect(s.lock).toBe(false);
});

test('reset: Instellingen terug naar <preset> asks a second tap, then the stimuli go back to the preset; the rest stays', async ({ page }) => {
  await open(page, { scene: 'water', contrast: 'hoog', access: 'toetsenbord' });
  await holdCorner(page, 1200);
  await page.locator('[data-preset="arm"]').click();
  // a tweak after the preset
  await page.locator('#volume').fill('0.9');
  await page.locator('#sound').click(); // off
  const btn = page.locator('#preset-reset');
  await expect(btn).toHaveText('Instellingen terug naar Prikkelarm');
  await btn.click();
  await expect(btn).toHaveText('Zeker? Tik nog eens: terug naar Prikkelarm');
  await expect(page.locator('#preset-reset-done')).toHaveText('Zeker? Tik nog eens: terug naar Prikkelarm');
  await btn.click(); // at once (a bounce): not a second tap
  expect((await state(page)).settings.volume).toBe(0.9); // nothing changed yet
  await page.waitForTimeout(600);
  await btn.click();
  const s = (await state(page)).settings;
  expect(s).toMatchObject({ sound: true, volume: 0.2, brightness: 0.7, palette: 'grijs', motion: 'stil', busy: 'weinig', contrast: 'hoog', access: 'toetsenbord' });
  await expect(page.locator('#preset-reset-done')).toHaveText('Terug naar Prikkelarm.');
  await expect(page.locator('[data-preset="arm"]')).toHaveAttribute('aria-pressed', 'true');
  expect((await state(page)).carer).toBe(true); // it stays on the carer screen
  // the second tap is needed again after four seconds
  await btn.click();
  await expect(btn).toHaveText('Zeker? Tik nog eens: terug naar Prikkelarm');
  await page.waitForTimeout(4300);
  await expect(btn).toHaveText('Instellingen terug naar Prikkelarm');
});

test('reset: in English; the carer screen with the new buttons passes axe; on a phone the button is big and stands clear', async ({ page }) => {
  await open(page, { scene: 'strooien' }, { lang: 'en' });
  await holdCorner(page, 1200);
  await expect(page.locator('#start-over')).toContainText('Start over');
  await expect(page.locator('#over-sub')).toHaveText('Pouring empty and calm again');
  await expect(page.locator('#preset-reset')).toHaveText('Settings back to Standard');
  const res = await new AxeBuilder({ page }).include('#carer').analyze();
  expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  // a tablet: the bar is one row as in 0.6 (Verder spelen stays top right), Opnieuw beginnen first under it
  const bar = await page.locator('#carer .bar').boundingBox();
  expect(bar.height).toBeLessThan(110);
  const resume = await page.locator('#resume').boundingBox();
  expect(resume.x + resume.width).toBeGreaterThan(1180);
  let over = await page.locator('#start-over').boundingBox();
  expect(over.y).toBeGreaterThan(bar.y + bar.height);
  expect(over.y + over.height).toBeLessThan(800);
  expect(over.height).toBeGreaterThanOrEqual(64);
  // a phone: big, whole, inside the screen
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  over = await page.locator('#start-over').boundingBox();
  expect(over.height).toBeGreaterThanOrEqual(56);
  expect(over.width).toBeGreaterThanOrEqual(300);
  expect(over.x).toBeGreaterThanOrEqual(0);
  expect(over.x + over.width).toBeLessThanOrEqual(390);
});

test('strooien: where two colours land on each other they blend; a soft seam, not a mess', async ({ page }) => {
  await open(page, { scene: 'strooien', motion: 'normaal' });
  for (let k = 0; k < 3; k++) {
    await touch(page, 'touchStart', [[640, 300]]);
    await page.waitForTimeout(1200);
    await touch(page, 'touchEnd', []);
    await page.waitForTimeout(300);
  }
  await expect.poll(async () => (await S_(page)).moving, { timeout: 15000 }).toBe(0);
  const s = await S_(page);
  expect(s.blends).toBeGreaterThan(0);
  expect(s.blends).toBeLessThan(s.grains * 0.35);
});

test('strooien: Prikkelarm (grey and still): the blend is there but muted; nothing falls', async ({ page }) => {
  await open(page, { scene: 'strooien', volume: 0.2, brightness: 0.7, palette: 'grijs', motion: 'stil', busy: 'weinig' });
  for (let k = 0; k < 3; k++) {
    await touch(page, 'touchStart', [[640, 300]]);
    await page.waitForTimeout(1500);
    await touch(page, 'touchEnd', []);
    await page.waitForTimeout(200);
  }
  const s = await S_(page);
  expect(s.tone).toBe('zacht');
  expect(s.air).toBe(0);
  expect(s.blends).toBeGreaterThan(0);
  expect(s.blends).toBeLessThan(s.grains * 0.3);
});
