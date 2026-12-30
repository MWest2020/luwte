// The chooser's pictures (web/img/<scene>.jpg): each scene rendered by the app itself, its whole portrait layout on a
// 300 x 650 screen, a moment after a touch, without the carer corner; a 300 x 400 window of it chosen per scene so no
// stone or pad is cut at the edge. Run again after a scene's look changes:
//   node tools/tiles.mjs [port] [scene]
// Needs the dev server (npm run serve, or node tools/serve.mjs <port>).
import { chromium } from '@playwright/test';

const port = process.argv[2] || '8090';
const url = `http://127.0.0.1:${port}/index.html?test`;
const W = 300;
const H = 650;
const TOP = { water: 0, zand: 92, licht: 140, wind: 230 }; // where the 300 x 400 window starts
const browser = await chromium.launch();

async function shot(scene, act, view = null) {
  // view: { w, h, clip } for a scene whose picture is taken from another layout (Klank: as on a tablet held wide)
  const ctx = await browser.newContext({ viewport: view ? { width: view.w, height: view.h } : { width: W, height: H }, deviceScaleFactor: view ? view.dpr || 1 : 2, hasTouch: true, locale: 'nl-NL' });
  await ctx.addInitScript(([s, p]) => localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', started: true, hinted: true, setup: true }, profiles: { maan: { scene: s, brightness: 1, ...p } } })), [scene, view?.profile || {}]);
  const pg = await ctx.newPage();
  await pg.goto(url);
  await pg.waitForSelector('html[data-ready="1"]');
  await pg.evaluate(() => (document.querySelector('#corner').hidden = true));
  const cdp = await ctx.newCDPSession(pg);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  await pg.waitForTimeout(400);
  await act(pg, touch);
  await pg.screenshot({ path: `web/img/${scene}.jpg`, type: 'jpeg', quality: 80, clip: view ? view.clip : { x: 0, y: TOP[scene], width: W, height: 400 } });
  await ctx.close();
}

const ONLY = process.argv[3] || '';
if (!ONLY || ONLY === 'water') await shot('water', async (pg, touch) => {
  await touch('touchStart', [[120, 300]]);
  await touch('touchEnd', []);
  await pg.waitForTimeout(1600);
});
if (!ONLY || ONLY === 'zand') await shot('zand', async (pg, touch) => {
  await touch('touchStart', [[40, 440]]);
  for (let i = 1; i <= 30; i++) {
    await touch('touchMove', [[40 + i * 8, 440 + 14 * Math.sin(i / 6)]]);
    await pg.waitForTimeout(16);
  }
  await touch('touchEnd', []);
  await pg.waitForTimeout(800);
});
if (!ONLY || ONLY === 'licht') await shot('licht', async (pg) => {
  await pg.waitForTimeout(800);
});
if (!ONLY || ONLY === 'wind') await shot('wind', async (pg, touch) => {
  await touch('touchStart', [[30, 520]]);
  for (let i = 1; i <= 24; i++) {
    await touch('touchMove', [[30 + i * 10, 520]]);
    await pg.waitForTimeout(16);
  }
  await touch('touchEnd', []);
  await pg.waitForTimeout(700);
});
// Klank: its bars upright, as on a tablet held wide (how it is mostly played): an almost square screen (the wide layout, five
// bars), the middle three whole in a 3 x 4 window (the outer two left out: no slivers at the edges); two hands on two bars, a moment after (each bar lit, a ring from each)
if (!ONLY || ONLY === 'klank')
  await shot(
  'klank',
  async (pg, touch) => {
    await touch('touchStart', [[246, 360], [574, 470]]);
    await pg.waitForTimeout(350);
    await touch('touchEnd', []);
    await pg.waitForTimeout(250);
  },
  { w: 820, h: 760, clip: { x: 180, y: 73, width: 460, height: 613 } },
);
// Strooien: layered sand, as poured by a few hands one after another (each touch the next colour), a stream still falling
// from the last; on a 300 x 400 screen (the picture is the whole screen)
if (!ONLY || ONLY === 'strooien')
  await shot(
    'strooien',
    async (pg, touch) => {
      for (const [x, ms] of [[150, 4200], [100, 3000], [200, 3000], [150, 3000], [80, 1800], [220, 1800], [150, 2600], [120, 1400]]) {
        await touch('touchStart', [[x, 40]]);
        await pg.waitForTimeout(ms);
        await touch('touchEnd', []);
        await pg.waitForTimeout(120);
      }
      await pg.waitForTimeout(1500);
      // the last pour still falling: the stream shows what Strooien is
      await touch('touchStart', [[168, 26]]);
      await pg.waitForTimeout(1300); // (taken while the hand still pours: its light at the top, the stream below it)
    },
    { w: 300, h: 400, dpr: 2, clip: { x: 0, y: 0, width: 300, height: 400 } },
  );
// Geluiden: four animals at the edge of the meadow (as at Prikkelarm, two by two, upright), the cow just touched (its
// light behind it)
if (!ONLY || ONLY === 'geluiden')
  await shot(
    'geluiden',
    async (pg, touch) => {
      await pg.waitForTimeout(800); // (the pictures decoded)
      await touch('touchStart', [[75, 120]]);
      await pg.waitForTimeout(500);
      await touch('touchEnd', []);
      await pg.waitForTimeout(150);
    },
    { w: 300, h: 400, dpr: 2, clip: { x: 0, y: 0, width: 300, height: 400 }, profile: { motion: 'stil' } },
  );
await browser.close();
