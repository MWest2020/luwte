// Films and screenshots of v3 for review (what a touch does in every scene, what moves by itself, the one-second
// corner hold): node tools/shoot-v3.mjs <out-dir> [port] [only]. Needs the dev server. Each film is the browser's own
// video (<name>.webm, real time, with <name>.json: how many seconds of page loading lead it); tools/gifs-v3.sh turns
// them into GIFs.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const out = process.argv[2] || '.shots';
const port = process.argv[3] || '8090';
const only = process.argv[4] || '';
const url = `http://127.0.0.1:${port}/index.html?test`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--js-flags=--max-old-space-size=384'] });

async function page(w, h, profile, film_ = '') {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: 'nl-NL',
    ...(film_ ? { recordVideo: { dir: `${out}/video-${film_}`, size: { width: w, height: h } } } : {}),
  });
  await ctx.addInitScript((p) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', started: true, hinted: true }, profiles: { maan: p } }));
    sessionStorage.setItem('seeded', '1');
  }, profile);
  const born = Date.now(); // the video starts with the page
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => console.log('pageerror:', String(e)));
  await pg.goto(url);
  await pg.waitForSelector('html[data-ready="1"]');
  const cdp = await ctx.newCDPSession(pg);
  pg.touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, r], i) => ({ x, y, id: i + 1, radiusX: r || 8, radiusY: r || 8 })) });
  pg.state = () => pg.evaluate(() => window.__luwte.state());
  pg.born = born;
  await pg.waitForTimeout(500);
  return pg;
}

/**
 * A film of `seconds` (the context's own video, real time) while the touches of `script` play: [[from s, to s, at],
 * ...], a touch held from `from` to `to` at `at(u)` (u from 0 to 1 over that time: [[x, y, radius?], ...]) or at a
 * fixed list of points. Saved as <out>/<name>.webm; `lead` s before it are cut off by the GIF step (the page loading).
 */
async function film(pg, name, seconds, script) {
  // show where the fingers are (a real finger hides its place; a film needs to show it): a small ring per touch
  await pg.evaluate(() => {
    const dots = new Map();
    const set = (e) => {
      let d = dots.get(e.pointerId);
      if (!d) {
        d = document.createElement('i');
        d.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid rgba(255,255,255,.75);box-shadow:0 0 0 1px rgba(0,0,0,.35);pointer-events:none;z-index:99';
        document.body.appendChild(d);
        dots.set(e.pointerId, d);
      }
      d.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    };
    const drop = (e) => {
      dots.get(e.pointerId)?.remove();
      dots.delete(e.pointerId);
    };
    addEventListener('pointerdown', set, true);
    addEventListener('pointermove', set, true);
    addEventListener('pointerup', drop, true);
    addEventListener('pointercancel', drop, true);
  });
  const lead = (Date.now() - pg.born) / 1000;
  const t0 = Date.now();
  let live = null;
  for (;;) {
    const t = (Date.now() - t0) / 1000;
    if (t >= seconds) break;
    const seg = script.find(([a, b]) => t >= a && t < b) || null;
    if (seg !== live) {
      if (live) await pg.touch('touchEnd', []);
      live = seg;
      if (seg) await pg.touch('touchStart', typeof seg[2] === 'function' ? seg[2](0) : seg[2]);
    } else if (seg && typeof seg[2] === 'function') await pg.touch('touchMove', seg[2]((t - seg[0]) / (seg[1] - seg[0])));
    await pg.waitForTimeout(16);
  }
  if (live) await pg.touch('touchEnd', []);
  const video = pg.video();
  await pg.context().close();
  await video.saveAs(`${out}/${name}.webm`);
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ lead: Math.round(lead * 100) / 100, seconds }));
  console.log(`${name}.webm: ${seconds} s after ${lead.toFixed(1)} s of lead`);
}

const line = (from, to, r) => (u) => [[from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, r]];

const W = 1280;
const H = 800;
const want = (n) => !only || only === n;

if (want('water')) {
  // a tap on a lily pad twice (it dips, turns, catches the light), a finger resting by the fish (they come up), a fast
  // swipe (they slip away), a touch by the reeds
  const pg = await page(W, H, { scene: 'water', motion: 'normaal', busy: 'meer' }, 'water');
  const s = (await pg.state()).scene_;
  const pad = s.padsAt[1];
  const fish = s.fish[0];
  const rest = [fish.x + 150, fish.y + 40];
  await film(pg, 'water', 21, [
    [0.6, 1.0, [[pad.x + pad.r * 0.5, pad.y - 6]]],
    [3.4, 3.8, [[pad.x - pad.r * 0.5, pad.y + 10]]],
    [5.6, 15.0, [rest]],
    [15.0, 15.4, line(rest, [rest[0] + 330, rest[1] - 190])],
    [17.2, 17.6, [[420, 150]]],
  ]);
}

if (want('wind')) {
  // the breeze and the leaves by themselves, a finger that rests (the dragonfly comes and lands), a slow sweep that
  // carries the leaves, a fast one that sends the dragonfly off
  const pg = await page(W, H, { scene: 'wind', motion: 'normaal', busy: 'meer' }, 'wind');
  await pg.waitForTimeout(6000); // a few leaves are on their way
  await film(pg, 'wind', 24, [
    [2.5, 15.5, [[520, 560]]],
    [15.5, 16.6, line([520, 560], [760, 540])],
    [18.5, 19.0, line([300, 600], [900, 500])],
  ]);
}

if (want('licht')) {
  // a hand held (lights gather, a mote rises), moved (motes along its way), a touch on the water (a slow flat ring)
  const pg = await page(W, H, { scene: 'licht', motion: 'normaal', busy: 'meer' }, 'licht');
  await film(pg, 'licht', 16, [
    [1.0, 5.0, [[420, 300]]],
    [5.0, 7.8, line([420, 300], [820, 260])],
    [9.4, 12.5, [[640, 620]]],
    [13.0, 13.3, [[300, 680]]],
  ]);
}

if (want('zand')) {
  // a finger draws its groove, the light under it going along; a touch that stays; three fingers
  const pg = await page(W, H, { scene: 'zand', motion: 'normaal' }, 'zand');
  const three = (u) => [0, 1, 2].map((i) => [260 + u * 600 + (i === 1 ? 12 : 0), 520 + 30 * Math.sin(u * 6) + i * 80, 8]);
  await film(pg, 'zand', 12, [
    [0.6, 3.6, line([200, 420], [760, 360])],
    [4.6, 6.6, [[980, 420]]],
    [7.4, 10.4, three],
  ]);
}

if (want('corner')) {
  // the carer's way out: the corner held for one second (the bracket grows), the carer screen opens
  const pg = await page(W, H, { scene: 'water', motion: 'normaal' }, 'corner');
  await film(pg, 'corner', 4, [[0.8, 2.4, [[1240, 40]]]]);
}

if (want('stil')) {
  // reduced motion (Beweging Stil): what a touch still shows in every scene
  for (const scene of ['water', 'wind', 'licht', 'zand']) {
    const pg = await page(W, H, { scene, motion: 'stil', busy: 'meer' });
    const at = scene === 'water' ? (await pg.state()).scene_.padsAt[1] : { x: 520, y: 600 };
    await pg.touch('touchStart', [[at.x + 20, at.y]]);
    await pg.waitForTimeout(scene === 'wind' ? 5200 : 1500);
    await pg.screenshot({ path: `${out}/stil-${scene}.png` });
    await pg.touch('touchEnd', []);
    await pg.context().close();
  }
}
await browser.close();
