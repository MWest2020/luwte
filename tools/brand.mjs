// The product's name and public address in one place: brand.json. Luwte is a working name (Mark chooses the final
// one); until then everything shows "Luwte". To rename, or to move to another address:
//
//   node tools/brand.mjs                                   check: every file below agrees with brand.json
//   node tools/brand.mjs --name Leelight [--wordmark leelight] [--origin https://leelight.app]
//                                                          rewrite those files and brand.json, then check
//
// After a rename: node tools/store-art.mjs og / feature (the pictures carry the wordmark), npm test, and a new build.
// The package id (brand.json "package") never changes: Google Play fixes it at the first upload, and no user sees it.
// What it does not touch: the storage key, the cache names, file names and the repository (none of them is shown).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** The files that show the name to people (or carry the public address). */
export const FILES = [
  'web/index.html',
  'web/over.html',
  'web/about.html',
  'web/privacy.html',
  'web/manifest.webmanifest',
  'web/robots.txt',
  'web/sitemap.xml',
  'web/js/i18n.js',
  'store/listing-nl.md',
  'store/listing-en.md',
  'capacitor.config.json',
  'android/app/src/main/res/values/strings.xml',
];

export const readBrand = () => JSON.parse(readFileSync(`${root}brand.json`, 'utf8'));
const read = (f) => readFileSync(`${root}${f}`, 'utf8');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What does not agree with brand.json, as a list of lines (empty: all agree). */
export function check(b = readBrand()) {
  const bad = [];
  const want = (ok, msg) => ok || bad.push(msg);
  const man = JSON.parse(read('web/manifest.webmanifest'));
  want(man.name === b.name && man.short_name === b.name, 'web/manifest.webmanifest: name, short_name');
  const cap = JSON.parse(read('capacitor.config.json'));
  want(cap.appName === b.name && cap.appId === b.package, 'capacitor.config.json: appName, appId');
  const strings = read('android/app/src/main/res/values/strings.xml');
  want(strings.includes(`<string name="app_name">${b.name}</string>`), 'strings.xml: app_name');
  want(strings.includes(`<string name="package_name">${b.package}</string>`), 'strings.xml: package_name');
  for (const f of ['web/index.html', 'web/over.html', 'web/about.html', 'web/privacy.html']) {
    const s = read(f);
    want(new RegExp(`<title>${esc(b.name)}\\b`).test(s), `${f}: <title> starts with ${b.name}`);
    want(s.includes(`<meta property="og:site_name" content="${b.name}">`), `${f}: og:site_name`);
    for (const m of s.matchAll(/(?:rel="canonical"|hreflang="[a-z]+"|property="og:(?:url|image)") (?:href|content)="([^"]+)"/g)) {
      want(m[1].startsWith(`${b.origin}/`), `${f}: ${m[1]} is not at ${b.origin}`);
    }
    for (const m of s.matchAll(/class="wordmark"[^>]*>([^<]*)</g)) want(m[1] === b.wordmark, `${f}: wordmark ${m[1]}`);
  }
  want(read('web/robots.txt').includes(`Sitemap: ${b.origin}/sitemap.xml`), 'web/robots.txt: Sitemap');
  for (const m of read('web/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)) want(m[1].startsWith(`${b.origin}/`), `web/sitemap.xml: ${m[1]}`);
  for (const f of ['store/listing-nl.md', 'store/listing-en.md']) {
    want(new RegExp(`## Name \\(30\\)\\s+${esc(b.name)}\\b`).test(read(f)), `${f}: Name starts with ${b.name}`);
  }
  return bad;
}

/** Rewrite every file from the brand `from` to the brand `to` (the name as a whole word, the wordmark, the address). */
export function rename(from, to) {
  for (const f of FILES) {
    let s = read(f);
    const before = s;
    if (to.origin !== from.origin) s = s.split(from.origin).join(to.origin);
    if (to.name !== from.name) s = s.replace(new RegExp(`\\b${esc(from.name)}\\b`, 'g'), to.name);
    if (to.wordmark !== from.wordmark) s = s.replace(new RegExp(`(class="wordmark"[^>]*>)${esc(from.wordmark)}<`, 'g'), `$1${to.wordmark}<`);
    if (s !== before) writeFileSync(`${root}${f}`, s);
  }
  writeFileSync(`${root}brand.json`, `${JSON.stringify(to, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (k) => {
    const i = process.argv.indexOf(`--${k}`);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  const from = readBrand();
  const name = arg('name');
  const origin = arg('origin');
  if (name || origin) {
    if (origin && !/^https:\/\/[a-z0-9.-]+$/.test(origin)) throw new Error('--origin: https://host, no path, no slash at the end');
    const to = { ...from, name: name || from.name, wordmark: arg('wordmark') || (name ? name.toLowerCase() : from.wordmark), origin: origin || from.origin };
    rename(from, to);
    console.log(`renamed: ${JSON.stringify(from)} -> ${JSON.stringify(to)}`);
  }
  const bad = check();
  if (bad.length) {
    console.error(bad.join('\n'));
    process.exit(1);
  }
  console.log(`brand.json and ${FILES.length} files agree`);
}
