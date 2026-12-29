// v4: the sequence (strip, the change between steps, the carer's pause, skip and +5 min), touch sensitivity per
// profile (play, the chooser, the carer's test pad), presets and palettes, the three-step setup, Dutch and English.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, state, holdCorner, touch } from './helpers.mjs';

const MIN = 60000;
const SEQ = { on: true, steps: [{ scene: 'water', min: 2 }, { scene: 'zand', min: 2 }] };
const skip = (page, ms) => page.evaluate((m) => window.__luwte.skip(m), ms);
const tick = (page) => page.evaluate(() => window.__luwte.seqTick());
const barScale = (page, i) => page.locator('#strip .st').nth(i).locator('b').evaluate((b) => new DOMMatrix(getComputedStyle(b).transform).a);

test('sequence: the strip shows every step; the area under the playing step shrinks; a gentle change to the next step', async ({ page }) => {
  await open(page, { seq: SEQ });
  let s = await state(page);
  expect(s.run).toMatchObject({ i: 0, n: 2, scene: 'water', done: false });
  expect(s.scene).toBe('water');
  await expect(page.locator('#strip')).toBeVisible();
  await expect(page.locator('#strip .st')).toHaveCount(2);
  await expect(page.locator('#strip .st').nth(0)).toHaveAttribute('data-s', 'now');
  await expect(page.locator('#strip .st').nth(1)).toHaveAttribute('data-s', 'next');
  // no words and no buttons on the play screen, and the strip never takes a touch
  expect((await page.locator('#strip').textContent()).trim()).toBe('');
  expect(await page.locator('#strip').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  await skip(page, MIN);
  await tick(page);
  await page.waitForTimeout(1200);
  expect(await barScale(page, 0)).toBeGreaterThan(0.4);
  expect(await barScale(page, 0)).toBeLessThan(0.6);
  // a touch on the strip answers the scene under it
  const box = await page.locator('#strip .st').nth(0).boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  expect((await state(page)).scene_.rings).toBe(1);
  // the step's time is up: dusk, the next picture, the new scene
  await skip(page, MIN + 500);
  await tick(page);
  s = await state(page);
  expect(s.run.i).toBe(1);
  expect(s.turn).toBe('in');
  await expect(page.locator('#turn img')).toHaveAttribute('src', 'img/zand.jpg');
  await page.waitForTimeout(1500);
  s = await state(page);
  expect(s.turn).toBe('pic');
  expect(s.scene).toBe('zand');
  await expect(page.locator('#strip .st').nth(0)).toHaveAttribute('data-s', 'done');
  await expect(page.locator('#strip .st').nth(1)).toHaveAttribute('data-s', 'now');
  await expect.poll(async () => (await state(page)).turn, { timeout: 6000 }).toBe('off');
  // after the last step: the session's gentle end, every step quiet
  await skip(page, 2 * MIN + 500);
  await tick(page);
  s = await state(page);
  expect(s.run.done).toBe(true);
  expect(['fading', 'ended']).toContain(s.session.phase);
  await expect(page.locator('#strip .st').nth(1)).toHaveAttribute('data-s', 'done');
});

test('sequence: the time stands still on the carer screen; Pauze, Volgende stap and +5 min; the scene follows', async ({ page }) => {
  await open(page, { seq: SEQ });
  await holdCorner(page, 1200);
  await expect(page.locator('#seq-status')).toContainText('Stap 1 van 2: Water');
  // the carer screen is open: the step's time does not run
  await skip(page, 3 * MIN);
  await tick(page);
  expect((await state(page)).run).toMatchObject({ i: 0, held: true });
  await page.locator('#seq-pause').click();
  await expect(page.locator('#seq-pause')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#seq-status')).toContainText('Gepauzeerd');
  await page.locator('#resume').click();
  await skip(page, 5 * MIN);
  await tick(page);
  expect((await state(page)).run).toMatchObject({ i: 0, paused: true, held: false });
  await holdCorner(page, 1200);
  await page.locator('#seq-pause').click(); // Doorgaan
  await page.locator('#seq-more').click();
  await expect(page.locator('#seq-status')).toContainText('nog ongeveer 7 min');
  await page.locator('#seq-next').click();
  await expect(page.locator('#seq-status')).toContainText('Stap 2 van 2: Zand');
  await page.locator('#resume').click();
  expect((await state(page)).scene).toBe('zand');
  await holdCorner(page, 1200);
  await page.locator('#seq-restart').click();
  await page.locator('#resume').click();
  expect((await state(page)).run).toMatchObject({ i: 0, scene: 'water' });
});

test('sequence: the carer sets one up (three steps to start from, change, add, remove), it starts at step 1; off again', async ({ page }) => {
  await open(page, { scene: 'licht' });
  await holdCorner(page, 1200);
  await expect(page.locator('#seq-steps')).toBeHidden();
  await page.locator('#seq-on').click();
  await expect(page.locator('#seq-on')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#seq-steps li')).toHaveCount(3);
  await expect(page.locator('#seq-steps li').nth(0).locator('select')).toHaveValue('licht');
  await page.locator('#seq-steps li').nth(1).locator('select').selectOption('wind');
  await page.locator('#seq-steps li').nth(1).locator('[data-do="less"]').click();
  await expect(page.locator('#seq-steps li').nth(1).locator('output')).toHaveText('2 min');
  await page.locator('#seq-add').click();
  await page.locator('#seq-add').click();
  await expect(page.locator('#seq-steps li')).toHaveCount(5);
  await expect(page.locator('#seq-add')).toBeHidden(); // five at most
  await page.locator('#seq-steps li').nth(4).locator('[data-do="del"]').click();
  await expect(page.locator('#seq-steps li')).toHaveCount(4);
  await expect(page.locator('#seq-status')).toContainText('begint bij stap 1');
  // with a sequence the sequence chooses the scene: the chooser button goes, the scene pictures are off
  await expect(page.locator('#choose-now')).toBeHidden();
  await expect(page.locator('#scene-pick input').first()).toBeDisabled();
  await page.locator('#resume').click();
  let s = await state(page);
  expect(s.run).toMatchObject({ i: 0, n: 4, scene: 'licht' });
  expect(s.session.phase).toBe('play');
  expect(s.settings.seq.steps.map((x) => `${x.scene}:${x.min}`)).toEqual(['licht:5', 'wind:2', 'zand:5', 'water:5']);
  // strip off: the sequence still runs, the player sees no strip
  await holdCorner(page, 1200);
  await page.locator('#seq-strip').click();
  await page.locator('#resume').click();
  await expect(page.locator('#strip')).toBeHidden();
  await holdCorner(page, 1200);
  await page.locator('#seq-on').click();
  await page.locator('#resume').click();
  s = await state(page);
  expect(s.run).toBeNull();
  expect(s.scene).toBe('licht');
});

test('sequence: every start is its first step, also when the profile asks to choose first', async ({ page }) => {
  await open(page, { seq: { on: true, steps: [{ scene: 'wind', min: 5 }, { scene: 'water', min: 5 }] }, start: 'kiezen' });
  const s = await state(page);
  expect(s.chooser).toBe(false);
  expect(s.scene).toBe('wind');
});

test('touch: a touch that must stay answers only once it has; a quick tap, a brush and a palm (when left out) do not', async ({ page }) => {
  await open(page, { tapMin: 0.35, repeatGap: 0.25, slide: 60, ignoreBig: true });
  // a quick tap
  await touch(page, 'touchStart', [[500, 400]]);
  await page.waitForTimeout(120);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(400);
  let s = await state(page);
  expect(s.scene_.rings).toBe(0);
  expect(s.halos).toBe(0);
  // a touch that stays
  await touch(page, 'touchStart', [[700, 400]]);
  await page.waitForTimeout(150);
  expect((await state(page)).waiting).toBe(1);
  await page.waitForTimeout(350);
  s = await state(page);
  expect(s.scene_.rings).toBe(1);
  expect(s.scene_.ringsAt[0]).toEqual({ x: 700, y: 400 });
  await touch(page, 'touchEnd', []);
  // a sweep of the arm: slid 150 px before it counted
  await touch(page, 'touchStart', [[300, 600]]);
  await touch(page, 'touchMove', [[450, 600]]);
  await page.waitForTimeout(400);
  await touch(page, 'touchEnd', []);
  expect((await state(page)).scene_.rings).toBe(1);
  // a palm (a contact of 80 px) when large contacts are left out
  await touch(page, 'touchStart', [[900, 300, 40]]);
  await page.waitForTimeout(600);
  s = await state(page);
  expect(s.hands).toBe(0);
  expect(s.scene_.rings).toBe(1);
  await touch(page, 'touchEnd', []);
});

test('touch: a tap again within the repeat time near the last one is the same touch; by default nothing waits', async ({ page }) => {
  await open(page, { repeatGap: 1, slide: 100 });
  await page.touchscreen.tap(500, 400);
  await page.waitForTimeout(500);
  await page.touchscreen.tap(560, 420); // 0.5 s later, 63 px away
  expect((await state(page)).scene_.rings).toBe(1);
  await page.waitForTimeout(1200);
  await page.touchscreen.tap(560, 420); // after the window
  expect((await state(page)).scene_.rings).toBe(2);
});

test('touch: the chooser follows the profile: a quick tap picks nothing, a touch that stays picks', async ({ page }) => {
  await open(page, { start: 'kiezen', tapMin: 0.35 });
  expect((await state(page)).chooser).toBe(true);
  const tile = await page.locator('.k-tile[data-scene="zand"]').boundingBox();
  const at = [tile.x + tile.width / 2, tile.y + tile.height / 2];
  await touch(page, 'touchStart', [at]);
  await page.waitForTimeout(100);
  await touch(page, 'touchEnd', []);
  await page.waitForTimeout(900);
  expect((await state(page)).chooser).toBe(true);
  await touch(page, 'touchStart', [at]);
  await page.waitForTimeout(500);
  await expect(page.locator('.k-tile[data-scene="zand"]')).toHaveClass(/pressed/);
  await touch(page, 'touchEnd', []);
  await expect.poll(async () => (await state(page)).scene).toBe('zand');
});

test('touch: the slider, its words, the advanced values and the test pad on the carer screen', async ({ page }) => {
  await open(page);
  await holdCorner(page, 1200);
  await expect(page.locator('#touch-out')).toHaveText('elke aanraking telt');
  await page.locator('#touch').fill('3');
  await expect(page.locator('#touch-out')).toHaveText('veel minder gevoelig');
  await expect(page.locator('#touch-sum')).toContainText('0,35 s');
  await expect(page.locator('#touch-sum')).toContainText('Een handpalm of arm telt niet.');
  let s = await state(page);
  expect(s.settings).toMatchObject({ tapMin: 0.35, repeatGap: 1, slide: 100, ignoreBig: true });
  const pad = await page.locator('#trypad').boundingBox();
  const cx = pad.x + pad.width / 2;
  const cy = pad.y + pad.height / 2;
  await touch(page, 'touchStart', [[cx, cy]]);
  await page.waitForTimeout(100);
  await touch(page, 'touchEnd', []);
  await expect(page.locator('#pad-out')).toHaveText(/te kort/);
  await page.waitForTimeout(1100);
  await touch(page, 'touchStart', [[cx - 150, cy]]);
  await page.waitForTimeout(500);
  await expect(page.locator('#pad-out')).toHaveText(/^Telt\./);
  await touch(page, 'touchEnd', []);
  await touch(page, 'touchStart', [[cx + 150, cy, 45]]);
  await touch(page, 'touchEnd', []);
  await expect(page.locator('#pad-out')).toContainText('groot contact');
  await expect(page.locator('#pad-out')).toContainText('geeft de grootte');
  // one value set apart: the slider says so and the advanced part is open
  await page.locator('#touch-more summary').click();
  await page.locator('[data-key="slide"] label').nth(0).click();
  await expect(page.locator('#touch-out')).toHaveText('eigen waarden');
  s = await state(page);
  expect(s.settings.slide).toBe(40);
  await expect(page.locator('#touch-more')).toHaveAttribute('open', '');
});

test('presets: Prikkelarm and Prikkelrijk in one tap, the scene in grey or richer; contrast kept', async ({ page }) => {
  await open(page, { contrast: 'hoog' });
  await holdCorner(page, 1200);
  await expect(page.locator('[data-preset="gewoon"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-preset="arm"]').click();
  await expect(page.locator('[data-preset="arm"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-preset="gewoon"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-key="palette"] input[value="grijs"]')).toBeChecked();
  await page.locator('#resume').click();
  let s = await state(page);
  expect(s.settings).toMatchObject({ palette: 'grijs', volume: 0.2, motion: 'langzaam', busy: 'weinig', contrast: 'hoog' });
  expect(s.palette).toBe('grijs');
  expect(await page.locator('#stage').evaluate((e) => getComputedStyle(e).filter)).toBe('grayscale(1)');
  await holdCorner(page, 1200);
  await page.locator('[data-preset="rijk"]').click();
  await page.locator('#resume').click();
  s = await state(page);
  expect(s.settings).toMatchObject({ palette: 'rijk', motion: 'normaal', busy: 'meer', contrast: 'hoog' });
  expect(await page.locator('#stage').evaluate((e) => getComputedStyle(e).filter)).toContain('saturate(1.35)');
  // a palette for one scene only
  await holdCorner(page, 1200);
  await page.locator('#scope input[value="scene"]').check({ force: true });
  await page.locator('[data-key="palette"] label').nth(1).click();
  await expect(page.locator('[data-preset="rijk"]')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#resume').click();
  expect((await state(page)).palette).toBe('gedempt');
});

test('reduced motion: the carer screen says so; the strip does not glide', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { seq: SEQ });
  expect(await page.locator('#strip .st b').first().evaluate((b) => b.style.transition)).toBe('none');
  await holdCorner(page, 1200);
  await expect(page.locator('#rm-note')).toBeVisible();
  await page.locator('[data-preset="rijk"]').click();
  await page.locator('#resume').click();
  expect((await state(page)).scene_.reduced ?? true).toBeTruthy();
});

test('the first visit on a device opens the three-step setup (profile and stimuli, touch, sequence); skip or done ends it for good', async ({ page }) => {
  await open(page, {}, { hinted: false });
  await holdCorner(page, 1200);
  await expect(page.locator('#carer')).toHaveAttribute('data-wizard', '1');
  await expect(page.locator('#wiz-title')).toBeFocused();
  await expect(page.locator('.quick')).toBeVisible();
  await expect(page.locator('.c-touch')).toBeHidden();
  await expect(page.locator('#resume')).toBeHidden();
  await expect(page.locator('#wiz-back')).toBeHidden();
  await page.locator('[data-profile="blad"]').click();
  await page.locator('[data-preset="arm"]').click();
  await page.locator('#wiz-next').click();
  await expect(page.locator('#carer')).toHaveAttribute('data-wizard', '2');
  await expect(page.locator('.c-touch')).toBeVisible();
  await expect(page.locator('.quick')).toBeHidden();
  await page.locator('#touch').fill('2');
  await page.locator('#wiz-next').click();
  await expect(page.locator('.c-seq')).toBeVisible();
  await expect(page.locator('#wiz-next')).toHaveText(/Klaar/);
  await page.locator('#seq-on').click();
  await page.locator('#wiz-next').click();
  await expect(page.locator('#carer')).not.toHaveAttribute('data-wizard', /./);
  await expect(page.locator('#wiz')).toBeHidden();
  await expect(page.locator('.c-prikkels')).toBeVisible();
  await page.locator('#resume').click();
  const s = await state(page);
  expect(s.device).toMatchObject({ profile: 'blad', setup: true });
  expect(s.settings).toMatchObject({ palette: 'grijs', tapMin: 0.2 });
  expect(s.run).toMatchObject({ i: 0, n: 3 });
  await holdCorner(page, 1200);
  await expect(page.locator('#wiz')).toBeHidden();
  // and it can be opened again on purpose
  await page.locator('#wiz-open').click();
  await expect(page.locator('#carer')).toHaveAttribute('data-wizard', '1');
  await page.locator('#wiz-skip').click();
  await expect(page.locator('#wiz')).toBeHidden();
});

test('language: the carer side in English at one tap (and back), kept on the device; the play screen has no words', async ({ page }) => {
  await open(page, { seq: SEQ });
  await holdCorner(page, 1200);
  await page.locator('label:has(input[name="lang"][value="en"])').click();
  await expect(page.locator('#carer-title')).toHaveText('Carer');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#h-touch')).toHaveText('Touch');
  await expect(page.locator('#seq-status')).toContainText('Step 1 of 2: Water');
  await expect(page.locator('[data-preset="arm"] b')).toHaveText('Low stimulus');
  await expect(page.locator('#touch-out')).toHaveText('every touch counts');
  await expect(page.locator('#resume')).toContainText('Back to play');
  await expect(page.locator('#choose-now')).toBeHidden();
  const ax = await new AxeBuilder({ page }).include('#carer').analyze();
  expect(ax.violations.map((v) => v.id)).toEqual([]);
  await page.locator('#resume').click();
  await page.reload();
  await page.waitForSelector('html[data-ready="1"]');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await holdCorner(page, 1200);
  await expect(page.locator('#carer-title')).toHaveText('Carer');
  await page.locator('label:has(input[name="lang"][value="nl"])').click();
  await expect(page.locator('#carer-title')).toHaveText('Begeleider');
  await expect(page.locator('#h-touch')).toHaveText('Aanraken');
});

test('accessibility: the carer screen with a sequence and the touch card open, and the setup, have no axe violations', async ({ page }) => {
  await open(page, { seq: SEQ, tapMin: 0.2, slide: 120 });
  await holdCorner(page, 1200);
  let ax = await new AxeBuilder({ page }).include('#carer').analyze();
  expect(ax.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  await page.locator('#wiz-open').click();
  for (let i = 0; i < 3; i++) {
    ax = await new AxeBuilder({ page }).include('#carer').analyze();
    expect(ax.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    if (i < 2) await page.locator('#wiz-next').click();
  }
});
