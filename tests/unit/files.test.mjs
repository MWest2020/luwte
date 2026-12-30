import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../../web/', import.meta.url));
// Files of the public site that the app itself does not need offline (tests/unit/public.test.mjs checks them).
const NOT_THE_APP = ['over.html', 'about.html', 'privacy.html', 'info.css', 'og.jpg', 'robots.txt', 'sitemap.xml'];
// The one origin that may be written out in full: the production address itself (brand.json), in the public pages'
// canonical and Open Graph links, robots.txt and the sitemap. Nothing ever fetches it (the CSP: 'self' only).
const { origin: OWN } = JSON.parse(readFileSync(new URL('../../brand.json', import.meta.url), 'utf8'));
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

test('the service worker caches every file the app needs', () => {
  const sw = readFileSync(join(web, 'sw.js'), 'utf8');
  for (const f of walk(web)) {
    const r = relative(web, f);
    if (['sw.js', '_headers', 'index.html'].includes(r)) continue; // index.html is cached as './' (Pages redirects /index.html)
    if (NOT_THE_APP.includes(r)) continue; // the public pages around the app: network pages, never cached as the app
    assert.ok(sw.includes(`'${r}'`), `${r} is not in sw.js FILES`);
  }
});

test('no network, no tracking: no URL to another origin anywhere in the app', () => {
  for (const f of walk(web)) {
    if (relative(web, f) === '_headers') continue; // Cloudflare's rules (its host patterns are no address), not in the app
    const s = readFileSync(f, 'utf8');
    const urls = s.match(/https?:\/\/[^\s'")]+/g) || [];
    const bad = urls.filter((u) => !u.startsWith('http://www.w3.org/') && !u.startsWith('http://www.sitemaps.org/schemas/') && !u.startsWith(`${OWN}/`));
    assert.deepEqual(bad, [], relative(web, f));
    assert.ok(!/fetch\(\s*['"`]http/.test(s) && !/sendBeacon|XMLHttpRequest|WebSocket/.test(s), relative(web, f));
  }
});

test('the play screen holds no words or buttons on screen (the chooser over it is not the play screen)', () => {
  const html = readFileSync(join(web, 'index.html'), 'utf8');
  const main = html.slice(html.indexOf('<main id="play"'), html.indexOf('</main>'));
  const k0 = main.indexOf('<div id="kiezen"');
  const k1 = main.indexOf('<div id="corner"');
  assert.ok(k0 > 0 && k1 > k0, 'the chooser lies between the stage and the corner');
  const play = main.slice(0, k0) + main.slice(k1);
  assert.ok(!/<button/.test(play), 'no buttons in the play area');
  const text = play.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
  assert.equal(text, '', 'no visible text in the play area');
});

test('the chooser has one picture tile per scene, each a button named for screen readers', async () => {
  const html = readFileSync(join(web, 'index.html'), 'utf8');
  const { SCENES } = await import('../../web/js/settings.js');
  for (const name of SCENES) {
    assert.match(html, new RegExp(`class="k-tile" data-scene="${name}" aria-label="[A-Z][a-z]+" data-t-label="s.${name}"><span class="k-pic"><img src="img/${name}.jpg" alt=""`));
    assert.match(html, new RegExp(`name="scene" value="${name}"`));
  }
});
