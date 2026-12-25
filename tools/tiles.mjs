// The chooser's pictures (web/img/<scene>.jpg): each scene rendered by the app itself, in its portrait layout, a moment
// after a touch, without the carer corner. Run again after a scene's look changes:
//   node tools/tiles.mjs [port]
// Needs the dev server (npm run serve, or node tools/serve.mjs <port>).
import { chromium } from '@playwright/test';

const port = process.argv[2] || '8090';
const url = `http://127.0.0.1:${port}/index.html?test`;
const W = 300;
const H = 400;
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
  await pg.screenshot({ path: `web/img/${scene}.jpg`, type: 'jpeg', quality: 80 });
  await ctx.close();
}

await shot('water', async (pg, touch) => {
  await touch('touchStart', [[120, 250]]);
  await touch('touchEnd', []);
  await pg.waitForTimeout(1600);
});
await shot('zand', async (pg, touch) => {
  await touch('touchStart', [[40, 300]]);
  for (let i = 1; i <= 30; i++) {
    await touch('touchMove', [[40 + i * 8, 300 + 14 * Math.sin(i / 6)]]);
    await pg.waitForTimeout(16);
  }
  await touch('touchEnd', []);
  await pg.waitForTimeout(800);
});
await shot('licht', async (pg) => {
  await pg.waitForTimeout(800);
});
await shot('wind', async (pg, touch) => {
  await touch('touchStart', [[30, 330]]);
  for (let i = 1; i <= 24; i++) {
    await touch('touchMove', [[30 + i * 10, 330]]);
    await pg.waitForTimeout(16);
  }
  await touch('touchEnd', []);
  await pg.waitForTimeout(700);
});
await browser.close();
