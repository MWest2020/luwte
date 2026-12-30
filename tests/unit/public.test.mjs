// The public web app (Mark, 30 Dec 2026): the production address may be indexed, every other address of the Pages
// project not; the pages about Luwte and its privacy; the name and address in one place (brand.json); and a visit to
// one of those pages never takes the app's place in the service worker's cache.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { check, readBrand } from '../../tools/brand.mjs';
import { T } from '../../web/js/i18n.js';

const web = (f) => readFileSync(new URL(`../../web/${f}`, import.meta.url), 'utf8');
const brand = readBrand();

test('brand.json: every file that shows the name or the address agrees with it', () => {
  assert.deepEqual(check(), []);
  assert.equal(brand.package, 'work.westerweel.luwte', 'the package id is fixed for good at the first Play upload');
});

test('production may be indexed; branch and deployment addresses keep noindex', () => {
  const html = web('index.html');
  assert.ok(!/name="robots"/.test(html), 'no robots meta in index.html (it would also hold on production)');
  const headers = web('_headers');
  const blocks = headers.split(/\n(?=\S)/).filter((b) => !b.startsWith('#'));
  const all = blocks.find((b) => b.startsWith('/*'));
  assert.ok(all && !/X-Robots-Tag/i.test(all), 'the rule for every address carries no X-Robots-Tag');
  const host = new URL(brand.origin).host.endsWith('.pages.dev') ? new URL(brand.origin).host : 'luwte-dwc.pages.dev';
  const sub = blocks.find((b) => b.startsWith(`https://:sub.${host}/*`));
  assert.ok(sub && /X-Robots-Tag: noindex, nofollow/.test(sub), 'branch and deployment subdomains: noindex');
  const robots = web('robots.txt');
  assert.match(robots, /User-agent: \*\nAllow: \//);
});

test('the public pages: language, title, description, canonical, Open Graph; no script', () => {
  for (const [f, lang] of [['index.html', 'nl'], ['over.html', 'nl'], ['about.html', 'en'], ['privacy.html', 'nl']]) {
    const s = web(f);
    assert.match(s, new RegExp(`<html lang="${lang}">`), f);
    const d = s.match(/<meta name="description" content="([^"]+)">/);
    assert.ok(d && d[1].length >= 70 && d[1].length <= 200, `${f}: a description of 70 to 200 characters`);
    assert.match(s, /<link rel="canonical" href="https:\/\/[^"]+">/, f);
    for (const p of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type']) assert.match(s, new RegExp(`property="${p}" content="[^"]+"`), `${f}: ${p}`);
    if (f !== 'index.html') {
      assert.ok(!/<script/.test(s), `${f}: no script`);
      assert.match(s, /script-src 'none'/, `${f}: its CSP allows no script`);
    }
  }
  assert.ok(existsSync(new URL('../../web/og.jpg', import.meta.url)), 'og.jpg (tools/store-art.mjs og)');
  const sitemap = web('sitemap.xml');
  for (const p of ['/', '/over', '/about', '/privacy']) assert.ok(sitemap.includes(`<loc>${brand.origin}${p}</loc>`), p);
});

test('no medical claim on the public pages', () => {
  for (const f of ['over.html', 'about.html', 'privacy.html', 'index.html']) {
    const s = web(f).toLowerCase();
    for (const w of ['therapeutisch', 'geneest', 'herstel', 'verbetert', 'bewezen', 'heals', 'proven', 'improves', 'clinically']) {
      assert.ok(!s.includes(w), `${f}: "${w}"`);
    }
  }
  assert.match(web('over.html'), /geen behandeling, geen therapie en geen medisch hulpmiddel/);
  assert.match(web('about.html'), /not a treatment, not therapy and not a medical device/);
});

test('the carer screen links to the about page and the privacy page, in the carer language', () => {
  const html = web('index.html');
  const foot = html.match(/<p class="c-foot"[\s\S]*?<\/p>/);
  assert.ok(foot, 'the foot of the carer screen');
  for (const m of foot[0].matchAll(/href="([^"]+)" data-t="([^"]+)" data-t-href="([^"]+)"/g)) {
    assert.equal(m[1], T[m[3]][0], `${m[3]}: index.html's href is the Dutch one`);
    assert.ok(existsSync(new URL(`../../web/${T[m[3]][1].split('#')[0]}`, import.meta.url)), `${m[3]}: the English page exists`);
  }
  assert.ok(foot[0].includes('href="privacy.html"') && foot[0].includes('href="over.html"'));
  const carer = html.slice(html.indexOf('<section id="carer"'));
  assert.ok(carer.includes('class="c-foot"'), 'inside the carer screen, not on the play screen');
});

test('the manifest can install the app: PNG icons 192 and 512, a maskable one, fullscreen', () => {
  const m = JSON.parse(web('manifest.webmanifest'));
  const sizes = m.icons.map((i) => `${i.sizes}:${i.purpose}`);
  for (const s of ['192x192:any', '512x512:any', '512x512:maskable']) assert.ok(sizes.includes(s), s);
  for (const i of m.icons) assert.ok(existsSync(new URL(`../../web/${i.src}`, import.meta.url)), i.src);
  assert.equal(m.display, 'fullscreen');
  assert.equal(m.start_url, './');
});

/** sw.js in a sandbox: its fetch handler, a cache that records what is put in it, a network that answers. */
function loadSw() {
  const puts = [];
  const handlers = {};
  const cache = { put: (k, r) => puts.push(typeof k === 'string' ? k : k.url), match: async () => undefined };
  const ctx = {
    self: { addEventListener: (t, f) => (handlers[t] = f), location: new URL('https://luwte.test/sw.js'), registration: { scope: 'https://luwte.test/' }, clients: { claim() {} }, skipWaiting() {} },
    caches: { open: async () => cache, match: async () => undefined, keys: async () => [] },
    fetch: async (req) => ({ ok: true, redirected: false, type: 'basic', url: typeof req === 'string' ? req : req.url, clone() { return this; } }),
    URL,
    Promise,
    setTimeout,
  };
  vm.runInNewContext(web('sw.js'), ctx);
  const nav = async (url) => {
    let answered = null;
    handlers.fetch({ request: { url, method: 'GET', mode: 'navigate' }, respondWith: (p) => (answered = p) });
    if (answered) await answered;
    await new Promise((r) => setTimeout(r, 5));
    return answered !== null;
  };
  return { puts, nav };
}

test('service worker: only the app is kept as the start page; the public pages never replace it', async () => {
  const sw = loadSw();
  assert.equal(await sw.nav('https://luwte.test/privacy.html'), false, 'privacy.html: left to the network');
  assert.equal(await sw.nav('https://luwte.test/over'), false);
  assert.deepEqual(sw.puts, []);
  assert.equal(await sw.nav('https://luwte.test/'), true);
  assert.equal(await sw.nav('https://luwte.test/index.html?test'), true);
  assert.deepEqual(sw.puts, ['./', './']);
});
