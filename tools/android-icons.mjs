// The launcher icons for Android 7 (API 24 and 25, which have no adaptive icons), rendered from web/icon.svg with
// Playwright's Chromium: android/app/src/main/res/mipmap-<density>/ic_launcher.png (the icon as it is, rounded
// square) and ic_launcher_round.png (the same picture in a circle). Android 8 and later use the vector layers in
// res/drawable/ic_launcher_{background,foreground}.xml, drawn by hand from the same SVG. Also store/icon-512.png, the icon for a
// Google Play listing. Run it again only when
// web/icon.svg changes:   node tools/android-icons.mjs
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const svg = readFileSync(`${root}web/icon.svg`, 'utf8');
const SIZES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const data = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
// round: the square field without its rounded corners (rx 0), cut to a circle
const dataRound = `data:image/svg+xml;base64,${Buffer.from(svg.replace(' rx="96"', '')).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [density, px] of Object.entries(SIZES)) {
  const dir = `${root}android/app/src/main/res/mipmap-${density}`;
  mkdirSync(dir, { recursive: true });
  for (const [name, src, radius] of [['ic_launcher', data, '0'], ['ic_launcher_round', dataRound, '50%']]) {
    await page.setViewportSize({ width: px, height: px });
    await page.setContent(
      `<body style="margin:0;background:transparent"><img src="${src}" width="${px}" height="${px}" style="display:block;border-radius:${radius}">`,
    );
    await page.locator('img').screenshot({ path: `${dir}/${name}.png`, omitBackground: true });
  }
}
// Google Play's listing icon: 512 x 512, the full square (Play rounds the corners itself)
mkdirSync(`${root}store`, { recursive: true });
await page.setViewportSize({ width: 512, height: 512 });
await page.setContent(`<body style="margin:0"><img src="${dataRound}" width="512" height="512" style="display:block">`);
await page.locator('img').screenshot({ path: `${root}store/icon-512.png` });
await browser.close();
console.log('wrote ic_launcher.png and ic_launcher_round.png for', Object.keys(SIZES).join(', '), 'and store/icon-512.png');
