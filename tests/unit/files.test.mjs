import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../../web/', import.meta.url));
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

test('the service worker caches every file the app needs', () => {
  const sw = readFileSync(join(web, 'sw.js'), 'utf8');
  for (const f of walk(web)) {
    const r = relative(web, f);
    if (['sw.js', '_headers', 'index.html'].includes(r)) continue; // index.html is cached as './' (Pages redirects /index.html)
    assert.ok(sw.includes(`'${r}'`), `${r} is not in sw.js FILES`);
  }
});

test('no network, no tracking: no URL to another origin anywhere in the app', () => {
  for (const f of walk(web)) {
    const s = readFileSync(f, 'utf8');
    const urls = s.match(/https?:\/\/[^\s'")]+/g) || [];
    const bad = urls.filter((u) => !u.startsWith('http://www.w3.org/'));
    assert.deepEqual(bad, [], relative(web, f));
    assert.ok(!/fetch\(\s*['"`]http/.test(s) && !/sendBeacon|XMLHttpRequest|WebSocket/.test(s), relative(web, f));
  }
});

test('the play screen holds no words or buttons on screen', () => {
  const html = readFileSync(join(web, 'index.html'), 'utf8');
  const play = html.slice(html.indexOf('<main id="play"'), html.indexOf('</main>'));
  assert.ok(!/<button/.test(play), 'no buttons in the play area');
  const text = play.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
  assert.equal(text, '', 'no visible text in the play area');
});
