// The Android wrapper (docs/how-to/android.md): what can be checked without building it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { strip, SITE_ONLY } from '../../tools/cap-strip.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

test('the Android app asks for no permission and keeps its data out of backups', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(!/<uses-permission/.test(manifest), 'no <uses-permission> at all, not even INTERNET');
  assert.match(manifest, /android:allowBackup="false"/);
  assert.ok(!/<provider|<service|<receiver/.test(manifest), 'one activity, nothing else');
});

test('the fallback build adds the internet permission and nothing else', () => {
  const extra = read('android/app/src/releaseInternet/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, '');
  assert.deepEqual(extra.match(/<[a-z-]+[^>]*>/g), ['<manifest xmlns:android="http://schemas.android.com/apk/res/android">', '<uses-permission android:name="android.permission.INTERNET" />']);
  // an XML comment may not hold "--" (the manifest merger refuses the file)
  for (const f of ['android/app/src/releaseInternet/AndroidManifest.xml', 'android/app/src/main/AndroidManifest.xml']) {
    for (const c of read(f).match(/<!--[\s\S]*?-->/g) || []) assert.ok(!c.slice(4, -3).includes('--'), f);
  }
  assert.match(read('android/app/build.gradle'), /releaseInternet \{\s+initWith release\s+matchingFallbacks = \['release'\]/);
});

test('one app id everywhere', () => {
  const id = JSON.parse(read('capacitor.config.json')).appId;
  assert.equal(id, 'work.westerweel.luwte');
  assert.match(read('android/app/build.gradle'), new RegExp(`applicationId "${id}"`));
  assert.match(read('android/app/build.gradle'), new RegExp(`namespace = "${id}"`));
  assert.match(read('tools/build-apk.sh'), new RegExp(`^PACKAGE=${id}$`, 'm'));
  assert.match(read('android/version.properties'), /^versionCode=[1-9][0-9]*$/m);
});

test('the upload certificate in the build script is the one in the docs', () => {
  const cert = read('tools/build-apk.sh').match(/^CERT=([0-9A-F:]{95})$/m)?.[1];
  assert.ok(cert, 'CERT in tools/build-apk.sh');
  assert.ok(read('docs/how-to/android.md').includes(cert));
});

test("the app's copy of web/ loses the service worker and the site's headers, nothing else", () => {
  assert.deepEqual(SITE_ONLY, ['sw.js', '_headers']);
  const dir = mkdtempSync(join(tmpdir(), 'luwte-strip-'));
  try {
    for (const f of ['index.html', 'sw.js', '_headers', 'app.css']) writeFileSync(join(dir, f), 'x');
    assert.deepEqual(strip(dir), ['sw.js', '_headers']);
    assert.ok(existsSync(join(dir, 'index.html')) && existsSync(join(dir, 'app.css')) && !existsSync(join(dir, 'sw.js')));
    assert.deepEqual(strip(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // the page must survive a missing sw.js: the registration's failure is caught
  assert.match(read('web/js/main.js'), /serviceWorker\.register\('sw\.js'\)\.catch\(/);
});

test('the store texts fit the store (name 30, short description 80, description 4000) and claim nothing medical', () => {
  for (const lang of ['nl', 'en']) {
    const md = read(`store/listing-${lang}.md`);
    const part = (h) => md.match(new RegExp(`^## ${h} \\((\\d+)\\)\\n\\n([\\s\\S]*?)(?=\\n## |$(?![\\s\\S]))`, 'm'));
    for (const [h, max] of [['Name', 30], ['Short description', 80], ['Description', 4000]]) {
      const m = part(h);
      assert.ok(m, `${lang}: ${h}`);
      assert.equal(Number(m[1]), max);
      const n = [...m[2].trim()].length;
      assert.ok(n > 0 && n <= max, `${lang} ${h}: ${n} of ${max}`);
    }
    const text = part('Name')[2] + part('Short description')[2] + part('Description')[2];
    assert.ok(!/therap|behandelt|geneest|helpt bij|heals|treats|cure|improves|verbetert|bewezen|proven|ontspan|relax/i.test(text.replace(/geen behandeling|not a treatment/g, '')), `${lang}: no health claim`);
    for (const scene of ['Water', 'Zand', 'Licht', 'Wind']) assert.ok(text.includes(scene), `${lang}: ${scene}`);
  }
});

// res/raw/keep_awake.js in a stand-in page: navigator, document and Capacitor's bridge
function page() {
  const calls = [];
  const document = new EventTarget();
  document.visibilityState = 'visible';
  const navigator = {};
  const window = { Capacitor: { nativePromise: async (plugin, method, options) => void calls.push([plugin, method, options.on]) } };
  const ctx = vm.createContext({ navigator, document, window, EventTarget, Event, DOMException, Promise });
  vm.runInContext(read('android/app/src/main/res/raw/keep_awake.js'), ctx);
  return { calls, document, navigator, ctx };
}

test('the wake lock of the Android app: on at a request, off at release, as the web app uses it', async () => {
  const { calls, navigator } = page();
  // exactly what web/js/main.js does
  let lock = await navigator.wakeLock.request('screen');
  let released = 0;
  lock.addEventListener('release', () => released++);
  assert.deepEqual(calls, [['KeepAwake', 'set', true]]);
  await lock.release();
  await lock.release(); // a second release does nothing
  assert.deepEqual(calls, [['KeepAwake', 'set', true], ['KeepAwake', 'set', false]]);
  assert.equal(released, 1);
  assert.equal(lock.released, true);
});

test('the wake lock of the Android app: released when the page is hidden, refused while it is', async () => {
  const { calls, document, navigator } = page();
  const lock = await navigator.wakeLock.request('screen');
  let released = 0;
  lock.addEventListener('release', () => released++);
  document.visibilityState = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(released, 1);
  assert.deepEqual(calls.at(-1), ['KeepAwake', 'set', false]);
  await assert.rejects(navigator.wakeLock.request('screen'), /not visible/);
  document.visibilityState = 'visible';
  await navigator.wakeLock.request('screen');
  assert.deepEqual(calls.at(-1), ['KeepAwake', 'set', true]);
});

test('the wake lock of the Android app: two locks, the screen may sleep only when both are gone; no bridge, no lock', async () => {
  const { calls, navigator, ctx } = page();
  const a = await navigator.wakeLock.request('screen');
  const b = await navigator.wakeLock.request('screen');
  await a.release();
  assert.ok(!calls.some((c) => c[2] === false));
  await b.release();
  assert.deepEqual(calls.at(-1), ['KeepAwake', 'set', false]);
  ctx.window.Capacitor = undefined;
  await assert.rejects(navigator.wakeLock.request('screen')); // web/js/main.js catches this and plays on
});
