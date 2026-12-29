// Films of v4 for review and for Mark's mail: the sequence (strip, the gentle change between steps), the carer's test
// pad for touch sensitivity, the presets, the three-step setup. node tools/shoot-v4.mjs <out-dir> [port] [only]. Needs
// the dev server. Each film is the browser's own video (<name>.webm, real time, with <name>.json: how many seconds of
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
const SEQ = { on: true, steps: [{ scene: 'water', min: 2 }, { scene: 'zand', min: 2 }, { scene: 'licht', min: 5 }] };

for (const [name, w, h] of [['reeks', 1280, 800], ['reeks-staand', 800, 1280]]) {
  if (!want(name)) continue;
  // play with the strip; the first step's time runs out: dusk, the next picture, the new scene
  const pg = await page(w, h, { seq: SEQ }, {}, name);
  await pg.evaluate((m) => window.__luwte.skip(m), 2 * MIN - 5500);
  await pg.evaluate(() => window.__luwte.seqTick());
  await film(pg, name, async (p) => {
    await p.waitForTimeout(600);
    await p.tap(w * 0.45, h * 0.4, 120);
    await p.waitForTimeout(2600);
    await p.evaluate(() => window.__luwte.seqTick());
    await p.waitForTimeout(6800);
    await p.tap(w * 0.4, h * 0.42, 700);
    await p.waitForTimeout(1500);
  });
}

if (want('proefvlak')) {
  // the carer screen: the slider one step at a time, then the test pad: a quick tap, a touch that stays, a brush, a
  // double tap
  const pg = await page(1280, 800, {}, {}, 'proefvlak');
  await pg.corner();
  await pg.evaluate(() => {
    document.querySelector('#trypad').scrollIntoView({ block: 'end' }); // the slider above it stays in view
    document.querySelector('#carer').scrollBy(0, 60);
  });
  await film(pg, 'proefvlak', async (p) => {
    await p.waitForTimeout(700);
    const s = await p.locator('#touch').boundingBox();
    for (const k of [1, 2, 3]) {
      await p.tap(s.x + 17 + ((s.width - 34) * k) / 4, s.y + s.height / 2, 120);
      await p.waitForTimeout(800);
    }
    const b = await p.locator('#trypad').boundingBox();
    const y = b.y + b.height / 2;
    await p.tap(b.x + 70, y, 90); // too short
    await p.waitForTimeout(1300);
    await p.tap(b.x + 170, y, 600); // counts
    await p.waitForTimeout(1200);
    await p.touch('touchStart', [[b.x + 230, y]]); // a brush
    for (let i = 1; i <= 8; i++) {
      await p.touch('touchMove', [[b.x + 230 + i * 18, y + i * 3]]);
      await p.waitForTimeout(25);
    }
    await p.touch('touchEnd', []);
    await p.waitForTimeout(1300);
    await p.tap(b.x + 330, y, 500); // counts, then the same place again at once: a repeat
    await p.waitForTimeout(200);
    await p.tap(b.x + 340, y + 6, 400);
    await p.waitForTimeout(1800);
  });
}

if (want('prikkels')) {
  // Prikkelarm (grey, slow, soft) and Prikkelrijk (more colour, more moving) on the same scene
  const pg = await page(1280, 800, { scene: 'wind' }, {}, 'prikkels');
  await pg.waitForTimeout(2500);
  await film(pg, 'prikkels', async (p) => {
    await p.tap(500, 600, 1500);
    await p.corner();
    await p.click_('[data-preset="arm"]');
    await p.click_('#resume');
    await p.waitForTimeout(500);
    await p.tap(500, 600, 2200);
    await p.waitForTimeout(800);
    await p.corner();
    await p.click_('[data-preset="rijk"]');
    await p.click_('#resume');
    await p.waitForTimeout(500);
    await p.tap(500, 600, 2200);
    await p.waitForTimeout(1500);
  });
}

if (want('instellen')) {
  // the first visit on a device: the three-step setup (profile and stimuli, touch, sequence)
  const pg = await page(1280, 800, {}, { hinted: false, setup: false }, 'instellen');
  await pg.waitForTimeout(1000);
  await film(pg, 'instellen', async (p) => {
    await p.corner();
    await p.waitForTimeout(900);
    await p.click_('[data-profile="blad"]');
    await p.click_('[data-preset="arm"]');
    await p.waitForTimeout(500);
    await p.click_('#wiz-next');
    await p.waitForTimeout(700);
    const s = await p.locator('#touch').boundingBox();
    await p.tap(s.x + 17 + ((s.width - 34) * 2) / 4, s.y + s.height / 2, 120);
    await p.waitForTimeout(800);
    const b = await p.locator('#trypad').boundingBox();
    await p.tap(b.x + b.width / 2, b.y + b.height / 2, 400);
    await p.waitForTimeout(1200);
    await p.click_('#wiz-next');
    await p.waitForTimeout(600);
    await p.click_('#seq-on');
    await p.waitForTimeout(1400);
    await p.click_('#wiz-next');
    await p.waitForTimeout(1200);
    await p.click_('#resume');
    await p.waitForTimeout(2500);
  });
}

await browser.close();
