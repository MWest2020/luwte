// Screenshots of the chooser and the scenes Licht and Wind for review: node tools/shoot-v1.mjs <out-dir> [port]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || '.shots';
const port = process.argv[3] || '8090';
const url = `http://127.0.0.1:${port}/index.html?test`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

async function page(w, h, profile, device = { profile: 'maan', started: true }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, locale: 'nl-NL' });
  if (profile) await ctx.addInitScript(([p, d]) => localStorage.setItem('luwte.v1', JSON.stringify({ device: d, profiles: { maan: p } })), [profile, device]);
  const pg = await ctx.newPage();
  await pg.goto(url);
  await pg.waitForSelector('html[data-ready="1"]');
  const cdp = await ctx.newCDPSession(pg);
  pg.touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  await pg.waitForTimeout(500);
  return pg;
}

for (const [tag, w, h] of [['tablet', 1280, 800], ['phone', 390, 844]]) {
  const s = (x, y) => [x * w, y * h];
  let pg = await page(w, h, null);
  await pg.screenshot({ path: `${out}/kiezen-eerst-${tag}.png` });
  await pg.context().close();
  pg = await page(w, h, { start: 'kiezen', access: 'schakelaar' });
  await pg.screenshot({ path: `${out}/kiezen-speler-scan-${tag}.png` });
  await pg.context().close();
  for (const hc of [false, true]) {
    const x = hc ? '-hoog' : '';
    pg = await page(w, h, { scene: 'licht', contrast: hc ? 'hoog' : 'normaal', busy: hc ? 'meer' : 'weinig' });
    await pg.screenshot({ path: `${out}/licht${x}-${tag}.png` });
    await pg.touch('touchStart', [s(0.45, 0.72)]);
    await pg.waitForTimeout(4500);
    await pg.screenshot({ path: `${out}/licht${x}-hand-${tag}.png` });
    await pg.touch('touchEnd', []);
    await pg.context().close();
    pg = await page(w, h, { scene: 'wind', contrast: hc ? 'hoog' : 'normaal', busy: hc ? 'meer' : 'weinig' });
    await pg.screenshot({ path: `${out}/wind${x}-${tag}.png` });
    await pg.touch('touchStart', [s(0.1, 0.7)]);
    for (let i = 1; i <= 30; i++) {
      await pg.touch('touchMove', [s(0.1 + i * 0.02, 0.7 - 0.05 * Math.sin(i / 10))]);
      await pg.waitForTimeout(16);
    }
    await pg.touch('touchEnd', []);
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: `${out}/wind${x}-swipe-${tag}.png` });
    await pg.context().close();
  }
  pg = await page(w, h, { scene: 'licht', access: 'schakelaar' });
  await pg.keyboard.down('Escape');
  await pg.waitForTimeout(3300);
  await pg.keyboard.up('Escape');
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: `${out}/begeleider-${tag}.png`, fullPage: true });
  await pg.context().close();
}
await browser.close();
