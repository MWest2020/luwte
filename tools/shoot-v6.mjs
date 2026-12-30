// Films of Strooien and Geluiden (v6) for review and for Mark's mail: two hands pouring, a long pour that turns colour,
// the heap that never fills; animals called one after another and by two hands; both at Prikkelarm and Prikkelrijk; a
// phone; the chooser with seven pictures. node tools/shoot-v6.mjs <out-dir> [port] [only].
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

if (want('strooien')) {
  // one hand, then two at once, then one held long (its colour turns), the heap growing in layers
  const pg = await page(1280, 800, { scene: 'strooien' }, {}, 'strooien');
  await pg.waitForTimeout(600);
  await film(pg, 'strooien', async (p) => {
    await p.waitForTimeout(400);
    await p.touch('touchStart', [[520, 160]]);
    for (let k = 0; k < 90; k++) {
      await p.touch('touchMove', [[520 + 60 * Math.sin(k / 18), 160]]);
      await p.waitForTimeout(25);
    }
    await p.touch('touchEnd', []);
    await p.waitForTimeout(500);
    await p.touch('touchStart', [[340, 200], [900, 140]]);
    await p.waitForTimeout(3000);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(500);
    await p.touch('touchStart', [[640, 120]]);
    await p.waitForTimeout(5500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(2500);
  });
}

if (want('strooien-prikkels')) {
  // Prikkelarm (grey, three quiet tones, the sand laid at once), then Prikkelrijk (seven colours, a fuller stream)
  const pg = await page(1280, 800, { scene: 'strooien' }, {}, 'strooien-prikkels');
  await pg.waitForTimeout(600);
  await film(pg, 'strooien-prikkels', async (p) => {
    await p.corner();
    await p.click_('[data-preset="arm"]');
    await p.click_('#resume');
    await p.waitForTimeout(400);
    await p.touch('touchStart', [[400, 300], [880, 260]]);
    await p.waitForTimeout(3500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(1200);
    await p.corner();
    await p.click_('[data-preset="rijk"]');
    await p.click_('#resume');
    await p.waitForTimeout(400);
    await p.touch('touchStart', [[400, 160], [880, 200]]);
    await p.waitForTimeout(3500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(2000);
  });
}

if (want('geluiden')) {
  // animals called one after another, one again while it calls, then two hands at once, a finger sliding along a row
  const pg = await page(1280, 800, { scene: 'geluiden' }, {}, 'geluiden');
  await pg.waitForTimeout(1200);
  await film(pg, 'geluiden', async (p) => {
    await p.waitForTimeout(500);
    for (const [x, y] of [[213, 230], [640, 230], [640, 230], [1066, 600], [213, 600]]) {
      await p.tap(x, y, 160);
      await p.waitForTimeout(1300);
    }
    await p.touch('touchStart', [[1066, 230], [640, 600]]);
    await p.waitForTimeout(1600);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(900);
    await p.touch('touchStart', [[40, 620]]);
    for (let x = 40; x <= 1240; x += 18) {
      await p.touch('touchMove', [[x, 620]]);
      await p.waitForTimeout(30);
    }
    await p.touch('touchEnd', []);
    await p.waitForTimeout(2200);
  });
}

if (want('geluiden-prikkels')) {
  // Prikkelarm: four animals, grey, nothing moves, a softer light; Prikkelrijk: all eight
  const pg = await page(1280, 800, { scene: 'geluiden' }, {}, 'geluiden-prikkels');
  await pg.waitForTimeout(1200);
  await film(pg, 'geluiden-prikkels', async (p) => {
    await p.corner();
    await p.click_('[data-preset="arm"]');
    await p.click_('#resume');
    await p.waitForTimeout(800);
    await p.tap(320, 230, 200);
    await p.waitForTimeout(2200);
    await p.corner();
    await p.click_('[data-preset="rijk"]');
    await p.click_('#resume');
    await p.waitForTimeout(900);
    await p.tap(480, 600, 200);
    await p.waitForTimeout(1200);
    await p.tap(1120, 600, 200);
    await p.waitForTimeout(2200);
  });
}

if (want('v6-telefoon')) {
  // a phone upright: a thumb pours, then Geluiden's animals in two columns
  const pg = await page(390, 844, { scene: 'strooien' }, {}, 'v6-telefoon');
  await pg.waitForTimeout(600);
  await film(pg, 'v6-telefoon', async (p) => {
    await p.touch('touchStart', [[195, 180]]);
    await p.waitForTimeout(3500);
    await p.touch('touchEnd', []);
    await p.waitForTimeout(1500);
  });
  const pg2 = await page(390, 844, { scene: 'geluiden' }, {}, 'v6-telefoon-geluiden');
  await pg2.waitForTimeout(1200);
  await film(pg2, 'v6-telefoon-geluiden', async (p) => {
    await p.tap(97, 300, 160);
    await p.waitForTimeout(1500);
    await p.tap(292, 700, 160);
    await p.waitForTimeout(2200);
  });
}

if (want('v6-kiezen')) {
  // the player's chooser with seven pictures; Strooien picked, then back and Geluiden
  const pg = await page(1280, 800, { start: 'kiezen' }, {}, 'v6-kiezen');
  await pg.waitForTimeout(900);
  await film(pg, 'v6-kiezen', async (p) => {
    await p.waitForTimeout(1500);
    await p.hold('.k-tile[data-scene="geluiden"] .k-pic', 300);
    await p.waitForTimeout(1800);
    await p.tap(213, 230, 200);
    await p.waitForTimeout(2000);
  });
}

await browser.close();
