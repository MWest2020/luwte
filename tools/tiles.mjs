// The chooser's pictures (web/img/<scene>.jpg): each scene rendered by the app itself, its whole portrait layout on a
// 300 x 650 screen, a moment after a touch, without the carer corner; a 300 x 400 window of it chosen per scene so no
// stone or pad is cut at the edge. Run again after a scene's look changes:
//   node tools/tiles.mjs [port]
// Needs the dev server (npm run serve, or node tools/serve.mjs <port>).
import { chromium } from '@playwright/test';

const port = process.argv[2] || '8090';
const url = `http://127.0.0.1:${port}/index.html?test`;
const W = 300;
const H = 650;
const TOP = { water: 0, zand: 92, licht: 140, wind: 230, klank: 125 }; // where the 300 x 400 window starts
const browser = await chromium.launch();

async function shot(scene, act) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, locale: 'nl-NL' });
  await ctx.addInitScript((s) => localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', started: true }, profiles: { maan: { scene: s, brightness: 1 } } })), scene);
  const pg = await ctx.newPage();
  await pg.goto(url);
  await pg.waitForSelector('html[data-ready="1"]');
  await pg.evaluate(() => (document.querySelector('#corner').hidden = true));
  const cdp = await ctx.newCDPSession(pg);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  await pg.waitForTimeout(400);
  await act(pg, touch);
  await pg.screenshot({ path: `web/img/${scene}.jpg`, type: 'jpeg', quality: 80, clip: { x: 0, y: TOP[scene], width: W, height: 400 } });
  await ctx.close();
}

await shot('water', async (pg, touch) => {
  await touch('touchStart', [[120, 300]]);
  await touch('touchEnd', []);
  await pg.waitForTimeout(1600);
});
await shot('zand', async (pg, touch) => {
  await touch('touchStart', [[40, 440]]);
  for (let i = 1; i <= 30; i++) {
    await touch('touchMove', [[40 + i * 8, 440 + 14 * Math.sin(i / 6)]]);
    await pg.waitForTimeout(16);
  }
  await touch('touchEnd', []);
  await pg.waitForTimeout(800);
});
await shot('licht', async (pg) => {
  await pg.waitForTimeout(800);
});
await shot('wind', async (pg, touch) => {
  await touch('touchStart', [[30, 520]]);
  for (let i = 1; i <= 24; i++) {
    await touch('touchMove', [[30 + i * 10, 520]]);
    await pg.waitForTimeout(16);
  }
  await touch('touchEnd', []);
  await pg.waitForTimeout(700);
});
await shot('klank', async (pg, touch) => {
  // two hands on two bars, a moment after (each bar lit, a ring going out from each)
  await touch('touchStart', [[150, 330], [150, 470]]);
  await pg.waitForTimeout(350);
  await touch('touchEnd', []);
  await pg.waitForTimeout(250);
});
await browser.close();
