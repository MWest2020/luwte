// The pictures of the public site and the Play listing, all from the real app (nothing painted by hand):
//   web/icon-192.png, icon-512.png, icon-maskable-512.png, icon-180.png  from web/icon.svg (PWA install, iOS home screen)
//   web/og.jpg                          1200 x 630, the link preview (Open Graph) and the about pages' picture
//   store/feature-graphic-1024x500.jpg   Play's feature graphic (nl; -en- for English)
//   store/screenshots/<lang>/<set>/NN-<name>.jpg  Play's screenshots: phone, 7" and 10" tablet, all 16:9 landscape
// The name on og.jpg and the feature graphic is brand.json's wordmark. JPEG (no alpha), as Play wants.
// Needs the dev server:   npm run serve   (or node tools/serve.mjs <port>)   then   node tools/store-art.mjs [port] [only]
// only: icons | og | feature | shots
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = process.argv[2] || '8090';
const only = process.argv[3] || '';
const want = (n) => !only || only === n;
const brand = JSON.parse(readFileSync(`${root}brand.json`, 'utf8'));
const base = `http://127.0.0.1:${port}/index.html?test`;
const browser = await chromium.launch({ args: ['--js-flags=--max-old-space-size=384'] });

const svg = readFileSync(`${root}web/icon.svg`, 'utf8');
const svgData = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`;

if (want('icons')) {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const full = svg.replace(' rx="96"', ''); // the square to its edges: Android's mask and iOS cut the corners themselves
  for (const [file, px, src, alpha] of [
    ['icon-192.png', 192, svg, true],
    ['icon-512.png', 512, svg, true],
    ['icon-maskable-512.png', 512, full, false], // the arcs lie well inside the safe circle (r 40 %)
    ['icon-180.png', 180, full, false],
  ]) {
    await page.setViewportSize({ width: px, height: px });
    await page.setContent(`<body style="margin:0;background:transparent"><img src="${svgData(src)}" width="${px}" height="${px}" style="display:block">`);
    await page.locator('img').screenshot({ path: `${root}web/${file}`, omitBackground: alpha });
  }
  await page.close();
  console.log('icons: web/icon-192.png, icon-512.png, icon-maskable-512.png, icon-180.png');
}

/** A page of the app at w x h CSS px, `scale` device px per CSS px, with these settings. */
async function app(w, h, scale, profile = {}, device = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: true, locale: device.lang === 'en' ? 'en-GB' : 'nl-NL' });
  await ctx.addInitScript(
    ([p, d]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', started: true, hinted: true, setup: true, ...d }, profiles: { maan: p } }));
      sessionStorage.setItem('seeded', '1');
    },
    [profile, device],
  );
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => console.log('pageerror:', String(e)));
  await pg.goto(base);
  await pg.waitForSelector('html[data-ready="1"]');
  const cdp = await ctx.newCDPSession(pg);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, r], i) => ({ x, y, id: i + 1, radiusX: r || 8, radiusY: r || 8 })) });
  pg.tap = async (x, y, ms = 90) => {
    await send('touchStart', [[x, y]]);
    await pg.waitForTimeout(ms);
    await send('touchEnd', []);
  };
  /** One finger (or several, side by side) along a path of points, in `ms`. */
  pg.stroke = async (path, ms = 900, fingers = 1) => {
    const at = (x, y) => Array.from({ length: fingers }, (_, i) => [x + i * 46, y + i * 18]);
    await send('touchStart', at(...path[0]));
    const steps = 30;
    for (let s = 1; s <= steps; s++) {
      const f = (s / steps) * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(f));
      const t = f - i;
      await send('touchMove', at(path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t));
      await pg.waitForTimeout(ms / steps);
    }
    await send('touchEnd', []);
  };
  /** A hand resting: fingers held at once for `ms`. */
  pg.rest = async (pts, ms) => {
    await send('touchStart', pts);
    await pg.waitForTimeout(ms);
    await send('touchEnd', []);
  };
  pg.corner = async () => {
    await pg.tap(w - 40, 40, 1250);
    await pg.waitForTimeout(700);
  };
  return pg;
}

const has = async (pg, scene) => (await pg.locator(`.k-tile[data-scene="${scene}"]`).count()) > 0;

/** What each picture shows: the scene, then what the hands do, then a moment for the answer to show. */
const SHOTS = [
  ['kiezen', null, async (pg) => pg.waitForTimeout(900)],
  ['water', 'water', async (pg, w, h) => {
    await pg.tap(w * 0.38, h * 0.46, 120);
    await pg.waitForTimeout(500);
    await pg.tap(w * 0.62, h * 0.58, 120);
    await pg.waitForTimeout(700);
    await pg.tap(w * 0.5, h * 0.34, 120);
    await pg.waitForTimeout(900);
  }],
  ['zand', 'zand', async (pg, w, h) => {
    await pg.stroke([[w * 0.16, h * 0.62], [w * 0.4, h * 0.42], [w * 0.66, h * 0.55], [w * 0.86, h * 0.36]], 1400, 3);
    await pg.waitForTimeout(300);
    await pg.stroke([[w * 0.2, h * 0.3], [w * 0.5, h * 0.22], [w * 0.8, h * 0.26]], 1000, 1);
    await pg.waitForTimeout(500);
  }],
  ['licht', 'licht', async (pg, w, h) => {
    await pg.rest([[w * 0.46, h * 0.5, 20], [w * 0.52, h * 0.46, 20], [w * 0.58, h * 0.48, 20]], 4200);
  }],
  ['klank', 'klank', async (pg, w, h) => {
    for (const x of [0.2, 0.45, 0.7]) {
      await pg.tap(w * x, h * 0.5, 160);
      await pg.waitForTimeout(260);
    }
    await pg.waitForTimeout(200);
  }],
  ['strooien', 'strooien', async (pg, w, h) => {
    // slow pours back and forth, so the heaps have grown and every touch's colour shows
    for (const [a, b] of [[0.18, 0.42], [0.4, 0.62], [0.6, 0.84], [0.84, 0.6], [0.3, 0.5]]) await pg.stroke([[w * a, h * 0.25], [w * b, h * 0.3]], 3200);
    await pg.waitForTimeout(3000);
  }],
  ['geluiden', 'geluiden', async (pg) => pg.waitForTimeout(1500)],
  ['begeleider', 'water', async (pg) => {
    await pg.corner();
    await pg.waitForTimeout(600);
  }],
  ['wind', 'wind', async (pg, w, h) => {
    await pg.stroke([[w * 0.12, h * 0.66], [w * 0.5, h * 0.6], [w * 0.88, h * 0.64]], 1300, 2);
    await pg.waitForTimeout(250);
  }],
];

async function scenePicture(w, h, scale, name, scene, act, lang = 'nl') {
  const pg = await app(w, h, scale, scene ? { scene } : {}, scene ? { lang } : { started: false, lang });
  if (scene && !(await has(pg, scene))) {
    await pg.context().close();
    return null;
  }
  await pg.waitForTimeout(1200);
  await act(pg, w, h);
  const buf = await pg.screenshot({ type: 'jpeg', quality: 92 });
  await pg.context().close();
  return buf;
}

/** The wordmark and one line over a scene picture, at w x h: the link preview and Play's feature graphic. */
async function poster(w, h, file, line) {
  const pic = await scenePicture(w, h, 1, 'water', 'water', SHOTS[1][2]);
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(`<!DOCTYPE html><body style="margin:0;width:${w}px;height:${h}px;position:relative;overflow:hidden;font-family:system-ui,'Noto Sans',sans-serif">
    <img src="data:image/jpeg;base64,${pic.toString('base64')}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(18,28,34,.72),rgba(18,28,34,.28) 55%,rgba(18,28,34,0))"></div>
    <div style="position:absolute;left:${Math.round(w * 0.07)}px;top:50%;transform:translateY(-50%);color:#F6EEDC">
      <div style="font-size:${Math.round(h * 0.15)}px;font-weight:500;letter-spacing:.28em;line-height:1">${brand.wordmark}</div>
      <div style="margin-top:${Math.round(h * 0.05)}px;font-size:${Math.round(h * 0.055)}px;line-height:1.3;color:#E8DFCC;max-width:${Math.round(w * 0.62)}px">${line}</div>
    </div></body>`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 90 });
  await page.close();
  console.log(file.replace(root, ''));
}

if (want('og')) await poster(1200, 630, `${root}web/og.jpg`, 'rustig aanraakspel zonder woorden');
if (want('feature')) {
  await poster(1024, 500, `${root}store/feature-graphic-1024x500.jpg`, 'rustig aanraakspel zonder woorden');
  await poster(1024, 500, `${root}store/feature-graphic-en-1024x500.jpg`, 'calm touch play without words');
}

if (want('shots')) {
  // Play: 16:9, every side 320 to 3840 px. CSS size x scale = the file's size.
  const SETS = [
    ['phone-1920x1080', 800, 450, 2.4],
    ['tablet-7-1920x1080', 960, 540, 2],
    ['tablet-10-2560x1440', 1280, 720, 2],
  ];
  // per language: the chooser's title and the carer screen are in the carer language (the scenes have no words)
  for (const lang of ['nl', 'en'])
  for (const [set, w, h, scale] of SETS) {
    const dir = `${root}store/screenshots/${lang}/${set}`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    let n = 0;
    for (const [name, scene, act] of SHOTS) {
      if (n === 8) break; // Play takes up to 8 per set
      const buf = await scenePicture(w, h, scale, name, scene, act, lang);
      if (!buf) continue;
      n++;
      writeFileSync(`${dir}/${String(n).padStart(2, '0')}-${name}.jpg`, buf);
    }
    console.log(`store/screenshots/${lang}/${set}: ${n}`);
  }
}
await browser.close();
