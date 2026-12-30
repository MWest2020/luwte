// The loudness of what Luwte plays, measured offline in a browser (tests/e2e/loudness.mjs): a Water note, a Klank bar,
// Strooien's hiss (one stream and five, each tone) and every Geluiden call (each tone), with the gain that would make
// each call as loud as a Water note (its `trim` in web/js/core/geluiden.js). Needs the dev server:
//   node tools/serve.mjs 8090 & node tools/call-loudness.mjs [port]
import { chromium } from '@playwright/test';
import { loudness } from '../tests/e2e/loudness.mjs';
import { CALLS } from '../web/js/core/geluiden.js';

const port = process.argv[2] || 8090;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/index.html?test`);
await page.waitForSelector('html[data-ready="1"]');
const list = [
  { id: 'water', kind: 'water' },
  { id: 'klank', kind: 'klank' },
  ...['zacht', 'gewoon', 'rijk'].flatMap((tone) => [{ id: `pour1-${tone}`, kind: 'pour', n: 1, tone }, { id: `pour5-${tone}`, kind: 'pour', n: 5, tone }]),
  ...Object.keys(CALLS).flatMap((name) => ['zacht', 'gewoon'].map((tone) => ({ id: `${name}-${tone}`, kind: 'call', name, tone }))),
  ...Object.keys(CALLS).map((name) => ({ id: `${name}-unit`, kind: 'call', name, tone: 'gewoon', peak: 1 })),
];
const r = await loudness(page, list);
const water = r.water.lufs;
console.log('sound              peak    LUFS(400ms max)  vs Water   first 10 ms');
for (const w of list) {
  if (w.id.endsWith('-unit')) continue;
  const m = r[w.id];
  console.log(`${w.id.padEnd(18)} ${m.peak.toFixed(3).padStart(6)}  ${m.lufs.toFixed(1).padStart(8)}        ${(m.lufs - water).toFixed(1).padStart(6)}    ${m.start.toFixed(4)}`);
}
console.log('\ntrim (the gain for a call as loud as a Water note):');
for (const name of Object.keys(CALLS)) console.log(`  ${name}: ${(10 ** ((water - r[`${name}-unit`].lufs) / 20)).toFixed(4)}`);
await browser.close();
