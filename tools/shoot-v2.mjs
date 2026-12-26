// Screenshots of v2 for review (fingers in every scene, the carer screen's scope, the back hint) and GIF frame sets
// (turn them into GIFs with tools/gif.py): node tools/shoot-v2.mjs <out-dir> [port]. Needs the dev server.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || '.shots';
const port = process.argv[3] || '8090';
const only = process.argv[4] || '';
const url = `http://127.0.0.1:${port}/index.html?test`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--js-flags=--max-old-space-size=384'] });

async function page(w, h, profile, device = { profile: 'maan', started: true, hinted: true }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, locale: 'nl-NL', bypassCSP: true });
  await ctx.addInitScript(
    ([p, d]) => {
      if (sessionStorage.getItem('seeded')) return;
      if (p) localStorage.setItem('luwte.v1', JSON.stringify({ device: d, profiles: { maan: p } }));
      else localStorage.removeItem('luwte.v1');
      sessionStorage.setItem('seeded', '1');
    },
    [profile, device],
  );
  const pg = await ctx.newPage();
  await pg.goto(url);
  await pg.waitForSelector('html[data-ready="1"]');
  const cdp = await ctx.newCDPSession(pg);
  pg.touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, r], i) => ({ x, y, id: i + 1, radiusX: r || 8, radiusY: r || 8 })) });
  await pg.waitForTimeout(500);
  return pg;
}

/** Fingers drawn together along a gentle curve; a frame every `every` moves into frames/<name>-NN.png. */
async function draw(pg, from, dx, dy, steps, gif, every = 3) {
  await pg.touch('touchStart', from);
  let f = 0;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    await pg.touch('touchMove', from.map(([x, y, r]) => [x + dx * k, y + dy * k + 26 * Math.sin(k * Math.PI), r]));
    await pg.waitForTimeout(16);
    if (gif && i % every === 0) await pg.screenshot({ path: `${out}/frames/${gif}-${String(f++).padStart(3, '0')}.png` });
  }
  await pg.touch('touchEnd', []);
}

const carer = async (pg) => {
  await pg.keyboard.down('Escape');
  await pg.waitForTimeout(3200);
  await pg.keyboard.up('Escape');
  await pg.waitForTimeout(300);
};

mkdirSync(`${out}/frames`, { recursive: true });
for (const [tag, w, h] of [['tablet', 1280, 800], ['phone', 390, 844]]) {
  if (only && only !== tag) continue;
  const s = (x, y) => [x * w, y * h];
  // three fingertips about 1.5 cm apart, across the way they are drawn
  const hand = (x, y, gap = 90) => [0, 1, 2].map((i) => [x * w + (i === 1 ? 12 : 0), y * h + i * gap, 8]);
  // Zand: one finger, then three fingers, then a palm (one broad groove)
  let pg = await page(w, h, { scene: 'zand' });
  await draw(pg, [[...s(0.12, 0.3), 8]], 0.5 * w, 0.05 * h, 40, tag === 'tablet' ? 'zand-fingers' : null);
  await draw(pg, hand(0.14, 0.42), 0.55 * w, -0.06 * h, 44, tag === 'tablet' ? 'zand-fingers' : null);
  await draw(pg, [[...s(0.2, 0.85), 40]], 0.45 * w, -0.02 * h, 30);
  await pg.waitForTimeout(600);
  await pg.screenshot({ path: `${out}/zand-fingers-${tag}.png` });
  await pg.context().close();
  pg = await page(w, h, { scene: 'zand', contrast: 'hoog', zandTool: 'hark' });
  await draw(pg, [[...s(0.12, 0.5), 8]], 0.6 * w, 0.02 * h, 40);
  await draw(pg, hand(0.14, 0.6), 0.5 * w, -0.04 * h, 40);
  await pg.waitForTimeout(600);
  await pg.screenshot({ path: `${out}/zand-hark-hoog-${tag}.png` });
  await pg.context().close();
  // Water: three fingers at once
  pg = await page(w, h, { scene: 'water', motion: 'normaal' });
  await pg.touch('touchStart', [0, 1, 2].map((i) => [...s(0.3 + i * 0.12, 0.5 + (i === 1 ? 0.05 : 0)), 8]));
  for (let i = 0; i < 8; i++) {
    await pg.waitForTimeout(150);
    if (tag === 'tablet') await pg.screenshot({ path: `${out}/frames/water-fingers-${String(i).padStart(3, '0')}.png` });
  }
  await pg.screenshot({ path: `${out}/water-fingers-${tag}.png` });
  await pg.touch('touchEnd', []);
  await pg.context().close();
  // Licht: three fingers far apart, each draws its lights
  pg = await page(w, h, { scene: 'licht', motion: 'normaal' });
  await pg.touch('touchStart', [[...s(0.2, 0.7), 8], [...s(0.5, 0.72), 8], [...s(0.8, 0.7), 8]]);
  for (let i = 0; i < 12; i++) {
    await pg.waitForTimeout(350);
    if (tag === 'tablet') await pg.screenshot({ path: `${out}/frames/licht-fingers-${String(i).padStart(3, '0')}.png` });
  }
  await pg.screenshot({ path: `${out}/licht-fingers-${tag}.png` });
  await pg.touch('touchEnd', []);
  await pg.context().close();
  // Wind: two fingers apart
  pg = await page(w, h, { scene: 'wind', motion: 'normaal' });
  await draw(pg, [[...s(0.1, 0.75), 8], [...s(0.6, 0.75), 8]], 0.2 * w, 0, 30, tag === 'tablet' ? 'wind-fingers' : null);
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${out}/wind-fingers-${tag}.png` });
  await pg.context().close();
  // the carer screen: every scene, and Alleen Zand with its own values
  pg = await page(w, h, { scene: 'zand', own: { zand: { contrast: 'hoog', motion: 'stil' } } });
  await carer(pg);
  await pg.screenshot({ path: `${out}/carer-alle-${tag}.png` });
  await pg.locator('#scope input[value="scene"]').check({ force: true });
  await pg.waitForTimeout(200);
  await pg.screenshot({ path: `${out}/carer-alleen-zand-${tag}.png` });
  // the whole carer screen (it scrolls inside a fixed sheet): let it grow to its full height for this one picture
  await pg.addStyleTag({ content: '#carer { position: absolute !important; height: auto !important; overflow: visible !important; } .bar { position: static !important; }' });
  await pg.screenshot({ path: `${out}/carer-alleen-zand-full-${tag}.png`, fullPage: true });
  await pg.context().close();
  // a new device: the chooser, a pick, the one-line hint
  pg = await page(w, h, null);
  await pg.locator('.k-tile[data-scene="water"]').click();
  await pg.waitForTimeout(900);
  await pg.screenshot({ path: `${out}/terug-hint-${tag}.png` });
  await pg.context().close();
}
await browser.close();
