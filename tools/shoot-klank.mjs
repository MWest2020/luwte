// Films of Klank (v5) for review and for Mark's mail: two hands on the bars, a finger sliding over them, Prikkelarm and
// Prikkelrijk, a phone, Klank as a step in a sequence, the chooser. node tools/shoot-klank.mjs <out-dir> [port] [only].
// Needs the dev server. The films have no sound (the browser's video has none): the notes are in the tests. Each film is the browser's own video (<name>.webm, real time, with <name>.json: how many seconds of
// page loading lead it); tools/gifs-v3.sh turns them into GIFs. Small white rings show where the fingers are.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const out = process.argv[2] || '.shots';
const port = process.argv[3] || '8090';
const only = process.argv[4] || '';
const url = `http://127.0.0.1:${port}/index.html?test`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--js-flags=--max-old-space-size=384'] });
const MIN = 60000;

async function page(w, h, profile, device, film_) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, locale: 'nl-NL', recordVideo: { dir: `${out}/video-${film_}`, size: { width: w, height: h } } });
  await ctx.addInitScript(
    ([p, d]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', started: true, hinted: true, setup: true, ...d }, profiles: { maan: p } }));
      sessionStorage.setItem('seeded', '1');
      const dots = new Map();
      const set = (e) => {
        let el = dots.get(e.pointerId);
        if (!el) {
          el = document.createElement('i');
          el.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid rgba(255,255,255,.8);box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none;z-index:99';
          document.documentElement.appendChild(el);
          dots.set(e.pointerId, el);
        }
        el.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
      };
      const drop = (e) => {
        dots.get(e.pointerId)?.remove();
        dots.delete(e.pointerId);
      };
      addEventListener('pointerdown', set, true);
      addEventListener('pointermove', set, true);
      addEventListener('pointerup', drop, true);
      addEventListener('pointercancel', drop, true);
    },
    [profile, device],
  );
  const born = Date.now();
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => console.log('pageerror:', String(e)));
  await pg.goto(url);
  await pg.waitForSelector('html[data-ready="1"]');
  const cdp = await ctx.newCDPSession(pg);
  pg.touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, r], i) => ({ x, y, id: i + 1, radiusX: r || 8, radiusY: r || 8 })) });
  pg.tap = async (x, y, ms = 90, r) => {
    await pg.touch('touchStart', [[x, y, r]]);
    await pg.waitForTimeout(ms);
    await pg.touch('touchEnd', []);
  };
  pg.hold = async (sel, ms = 1300) => {
    const b = await pg.locator(sel).boundingBox();
    await pg.tap(b.x + b.width / 2, b.y + b.height / 2, ms);
  };
  pg.corner = async () => {
    const w = pg.viewportSize().width;
    await pg.tap(w - 40, 40, 1250);
    await pg.waitForTimeout(500);
  };
  pg.click_ = async (sel) => {
    await pg.locator(sel).scrollIntoViewIfNeeded();
    await pg.waitForTimeout(250);
    await pg.hold(sel, 80);
    await pg.waitForTimeout(350);
  };
  pg.born = born;
  return pg;
}

/** Record while `act` runs; the film starts now (what came before is cut off as lead). */
async function film(pg, name, act) {
  const lead = (Date.now() - pg.born) / 1000;
  const t0 = Date.now();
  await act(pg);
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  const video = pg.video();
  await pg.context().close();
  await video.saveAs(`${out}/${name}.webm`);
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ lead: Math.round(lead * 100) / 100, seconds }));
  console.log(`${name}.webm: ${seconds} s after ${lead.toFixed(1)} s of lead`);
}

const want = (n) => !only || only === n;

if (want('klank')) {
  // two hands, then a finger sliding over all the bars and back, then five fingers together
  const pg = await page(1280, 800, { scene: 'klank' }, {}, 'klank');
  await pg.waitForTimeout(600);
  await film(pg, 'klank', async (p) => {
    await p.waitForTimeout(500);
    await p.tap(384, 420, 300);
    await p.waitForTimeout(900);
    await p.touch('touchStart', [[128, 380], [896, 460]]);
    await p.waitForTimeout(1400);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(700);
    await p.touch('touchStart', [[80, 520]]);
    for (let x = 80; x <= 1200; x += 16) {
      await p.touch('touchMove', [[x, 520 - 60 * Math.sin(x / 300)]]);
      await p.waitForTimeout(22);
    }
    await p.touch('touchEnd', []);
    await p.waitForTimeout(900);
    await p.touch('touchStart', [0, 1, 2, 3, 4].map((i) => [128 + 256 * i, 400 + (i % 2) * 60]));
    await p.waitForTimeout(500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(2200);
  });
}

if (want('klank-prikkels')) {
  // the same two touches at Prikkelarm (grey, a soft tone, no rings) and at Prikkelrijk (seven bars, two rings)
  const pg = await page(1280, 800, { scene: 'klank' }, {}, 'klank-prikkels');
  await pg.waitForTimeout(600);
  await film(pg, 'klank-prikkels', async (p) => {
    await p.corner();
    await p.click_('[data-preset="arm"]');
    await p.click_('#resume');
    await p.waitForTimeout(500);
    await p.touch('touchStart', [[384, 400], [896, 400]]);
    await p.waitForTimeout(1500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(1500);
    await p.corner();
    await p.click_('[data-preset="rijk"]');
    await p.click_('#resume');
    await p.waitForTimeout(500);
    await p.touch('touchStart', [[384, 400], [896, 400]]);
    await p.waitForTimeout(1500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(2000);
  });
}

if (want('klank-telefoon')) {
  // a phone upright: the bars lie across, the lowest at the bottom; a thumb slides up
  const pg = await page(390, 844, { scene: 'klank' }, {}, 'klank-telefoon');
  await pg.waitForTimeout(600);
  await film(pg, 'klank-telefoon', async (p) => {
    await p.waitForTimeout(400);
    await p.touch('touchStart', [[195, 800]]);
    for (let y = 800; y >= 60; y -= 14) {
      await p.touch('touchMove', [[195 + 40 * Math.sin(y / 120), y]]);
      await p.waitForTimeout(24);
    }
    await p.touch('touchEnd', []);
    await p.waitForTimeout(800);
    await p.touch('touchStart', [[120, 760], [270, 420]]);
    await p.waitForTimeout(1200);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(1800);
  });
}

if (want('klank-reeks')) {
  // a sequence Water, Klank: the strip; Water's time runs out: dusk, Klank's picture, the bars
  const pg = await page(1280, 800, { seq: { on: true, steps: [{ scene: 'water', min: 2 }, { scene: 'klank', min: 5 }, { scene: 'zand', min: 5 }] } }, {}, 'klank-reeks');
  await pg.evaluate((m) => window.__luwte.skip(m), 2 * MIN - 3500);
  await pg.evaluate(() => window.__luwte.seqTick());
  await film(pg, 'klank-reeks', async (p) => {
    await p.waitForTimeout(600);
    await p.tap(560, 360, 150);
    await p.waitForTimeout(3200);
    await p.evaluate(() => window.__luwte.seqTick());
    await p.waitForTimeout(6800);
    await p.touch('touchStart', [[384, 400], [896, 420]]);
    await p.waitForTimeout(1500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(1500);
  });
}

if (want('klank-kiezen')) {
  // the player's chooser with five pictures; Klank picked
  const pg = await page(1280, 800, { start: 'kiezen' }, {}, 'klank-kiezen');
  await pg.waitForTimeout(600);
  await film(pg, 'klank-kiezen', async (p) => {
    await p.waitForTimeout(1200);
    await p.hold('.k-tile[data-scene="klank"] .k-pic', 300);
    await p.waitForTimeout(1500);
    await p.tap(640, 420, 300);
    await p.waitForTimeout(1800);
  });
}

await browser.close();
