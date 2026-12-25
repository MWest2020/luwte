// Screenshots and short GIF frame sets of the prototype for Mark and the reviewers:
//   node tools/capture.mjs <out-dir> [port]
// Needs the dev server (npm run serve, or node tools/serve.mjs <port>). Frames go to <out-dir>/frames-*/; turn them into
// GIFs with tools/gif.py. Uses the ?test hook only to wait for readiness and to jump the session clock for the end.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || '.shots';
const port = process.argv[3] || '8090';
const url = `http://127.0.0.1:${port}/index.html?test`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

async function page(w, h, profile = {}, device = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, locale: 'nl-NL' });
  await ctx.addInitScript(([p, d]) => localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', started: true, ...d }, profiles: { maan: p } })), [profile, device]);
  const pg = await ctx.newPage();
  await pg.goto(url);
  await pg.waitForSelector('html[data-ready="1"]');
  const cdp = await ctx.newCDPSession(pg);
  pg.touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  await pg.waitForTimeout(600);
  return pg;
}

async function frames(pg, name, seconds, fps, during = async () => {}) {
  const dir = `${out}/frames-${name}`;
  mkdirSync(dir, { recursive: true });
  const n = Math.round(seconds * fps);
  const t0 = Date.now();
  const job = during();
  for (let i = 0; i < n; i++) {
    await pg.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.png` });
    const next = t0 + ((i + 1) * 1000) / fps;
    await pg.waitForTimeout(Math.max(0, next - Date.now()));
  }
  await job;
}

async function drag(pg, pts, ms = 16) {
  await pg.touch('touchStart', [pts[0]]);
  for (const p of pts.slice(1)) {
    await pg.touch('touchMove', [p]);
    await pg.waitForTimeout(ms);
  }
  await pg.touch('touchEnd', []);
}

const wave = (x0, y0, x1, n, amp) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + amp * Math.sin(i / 8)]);

for (const [tag, w, h] of [['tablet', 1280, 800], ['phone', 390, 844]]) {
  const s = (x, y) => [x * w, y * h];
  // Water
  let pg = await page(w, h);
  await pg.touch('touchStart', [s(0.4, 0.5)]);
  await pg.touch('touchEnd', []);
  await pg.waitForTimeout(500);
  await pg.touch('touchStart', [s(0.66, 0.6)]);
  await pg.touch('touchEnd', []);
  await pg.waitForTimeout(1300);
  await pg.screenshot({ path: `${out}/water-${tag}.png` });
  await pg.context().close();
  pg = await page(w, h, { contrast: 'hoog', busy: 'meer' });
  await pg.touch('touchStart', [s(0.45, 0.5)]);
  await pg.touch('touchEnd', []);
  await pg.waitForTimeout(1500);
  await pg.screenshot({ path: `${out}/water-hoog-meer-${tag}.png` });
  await pg.context().close();
  // Zand: raked by hand, then the scan ring
  pg = await page(w, h, { scene: 'zand', access: 'twee' });
  await drag(pg, wave(0.25 * w, 0.48 * h, 0.7 * w, 60, 0.05 * h));
  await pg.keyboard.press('Space');
  await pg.waitForTimeout(400);
  await pg.keyboard.press('Space');
  await pg.waitForTimeout(400);
  await pg.keyboard.press('Enter');
  await pg.waitForTimeout(2800);
  await pg.screenshot({ path: `${out}/zand-scan-${tag}.png` });
  await pg.context().close();
  pg = await page(w, h, { scene: 'zand', contrast: 'hoog', access: 'schakelaar' });
  await pg.screenshot({ path: `${out}/zand-hoog-${tag}.png` });
  await pg.context().close();
  // the carer screen and the pincode
  pg = await page(w, h, { access: 'schakelaar' });
  await pg.keyboard.down('Escape');
  await pg.waitForTimeout(3300);
  await pg.keyboard.up('Escape');
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${out}/begeleider-${tag}.png`, fullPage: true });
  await pg.context().close();
  pg = await page(w, h, {}, { pin: '1234' });
  await pg.keyboard.down('Escape');
  await pg.waitForTimeout(3300);
  await pg.keyboard.up('Escape');
  await pg.locator('#lock [data-d="1"]').click();
  await pg.locator('#lock [data-d="2"]').click();
  await pg.screenshot({ path: `${out}/pincode-${tag}.png` });
  await pg.context().close();
  // the corner held (two of three steps) and the end
  pg = await page(w, h, { session: 10, fade: 30 });
  await pg.touch('touchStart', [[w - 40, 40]]);
  await pg.waitForTimeout(2200);
  await pg.screenshot({ path: `${out}/hoek-vast-${tag}.png` });
  await pg.touch('touchEnd', []);
  await pg.evaluate(() => window.__luwte.skip(10 * 60000 + 31000));
  await pg.waitForTimeout(3000);
  await pg.screenshot({ path: `${out}/einde-${tag}.png` });
  await pg.context().close();
}

// GIF frames (tablet)
let pg = await page(1280, 800, { motion: 'langzaam' });
await frames(pg, 'water', 5, 8, async () => {
  for (const [x, y, wait] of [[480, 400, 900], [820, 520, 700], [640, 300, 0]]) {
    await pg.touch('touchStart', [[x, y]]);
    await pg.touch('touchEnd', []);
    await pg.waitForTimeout(wait);
  }
  await drag(pg, wave(300, 560, 700, 50, 30), 30);
});
await pg.context().close();
pg = await page(1280, 800, { scene: 'zand' });
await frames(pg, 'zand', 4, 8, async () => {
  await pg.waitForTimeout(300);
  await drag(pg, wave(200, 430, 1100, 120, 40), 22);
});
await pg.context().close();
pg = await page(1280, 800, { scene: 'zand', access: 'schakelaar', scanSeconds: 1.5 });
await frames(pg, 'scan', 8, 6, async () => {
  await pg.waitForTimeout(3300);
  await pg.keyboard.press('Space');
  await pg.waitForTimeout(2600);
  await pg.keyboard.press('Space');
});
await pg.context().close();
pg = await page(1280, 800, { scene: 'water', access: 'schakelaar', scanSeconds: 1.5 });
await frames(pg, 'scan-water', 6, 6, async () => {
  await pg.waitForTimeout(1700);
  await pg.keyboard.press('Space');
  await pg.waitForTimeout(1800);
  await pg.keyboard.press('Space');
});
await pg.context().close();
await browser.close();
console.log(`shots in ${out}`);
