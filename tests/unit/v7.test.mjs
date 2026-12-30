// 0.7 (Mark's mail of 30 Dec 2026): the name Leelight everywhere a person sees it, the carer's easy reset (Opnieuw
// beginnen, and Instellingen terug naar <preset>), and sand that blends where two colours land on each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, readBrand, FILES } from '../../tools/brand.mjs';
import * as S from '../../web/js/settings.js';
import * as P from '../../web/js/core/strooi.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

// ---------- the name ----------

// the only places the old name may still stand: the lines that explain the new one, and the listings' notes for Mark
const HISTORY = [/Tot eind december 2026 heette het spel Luwte\./, /in Dutch: luwte, the name of this app until late December 2026/, /tot 0\.6\.3 Luwte/, /Luwte up to 0\.6\.3/];

test('brand: the name is Leelight, the wordmark leelight; the package id and the address stay', () => {
  const b = readBrand();
  assert.equal(b.name, 'Leelight');
  assert.equal(b.wordmark, 'leelight');
  assert.equal(b.package, 'work.westerweel.luwte', 'Play fixes the package id at the first upload');
  assert.equal(b.origin, 'https://luwte-dwc.pages.dev', 'no domain bought or attached');
  assert.deepEqual(check(b), []);
});

test('brand: no file a player, carer or store sees still says Luwte (only the line that explains the name)', () => {
  const seen = [...FILES, 'web/over.html', 'web/about.html', 'web/privacy.html', 'store/listing-nl.md', 'store/listing-en.md', 'store/privacy.md'];
  for (const f of new Set(seen)) {
    let s = read(f);
    for (const h of HISTORY) s = s.replace(h, '');
    // (comments in code are not shown; the storage key, the cache names and the package id are not words anyone reads)
    if (f.endsWith('.js')) s = s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    if (f.endsWith('.html')) s = s.replace(/<!--[\s\S]*?-->/g, '');
    const left = s.match(/.{0,40}\bLuwte\b.{0,40}/g);
    assert.equal(left, null, `${f}: ${left}`);
  }
  for (const f of ['web/index.html', 'web/over.html', 'web/about.html', 'web/privacy.html']) {
    assert.match(read(f), /<meta property="og:site_name" content="Leelight">/, f);
    assert.match(read(f), /<title>Leelight\b/, f);
  }
  const man = JSON.parse(read('web/manifest.webmanifest'));
  assert.equal(man.name, 'Leelight');
  assert.equal(man.short_name, 'Leelight');
  assert.match(read('android/app/src/main/res/values/strings.xml'), /<string name="app_name">Leelight<\/string>/);
});

test('brand: /over and /about explain the name (lee = luwte, plus light) and claim nothing medical there', () => {
  for (const f of ['web/over.html', 'web/about.html']) {
    const s = read(f);
    const name = s.match(/<h2>(De naam|The name)<\/h2>\s*<p>([^<]+)<\/p>/);
    assert.ok(name, `${f}: a short section on the name`);
    assert.match(name[2], /Lee\b/);
    assert.match(name[2], /luwte/);
    assert.match(name[2], /[Ll]ight/);
    assert.doesNotMatch(name[2], /therap|behandel|treat|heal|genees|zorg|care|health|gezond/i);
  }
});

test('brand: Mark\'s Play steps say App name Leelight; the listings start with Leelight', () => {
  const md = read('docs/how-to/android.md');
  assert.match(md, /App name:\s*\n\s*```\s*\n\s*Leelight\s*\n\s*```/);
  for (const f of ['store/listing-nl.md', 'store/listing-en.md']) assert.match(read(f), /## Name \(30\)\s+Leelight: /, f);
});

test('version 0.7.0 with the next version code', () => {
  assert.equal(JSON.parse(read('package.json')).version, '0.7.0');
  assert.match(read('android/version.properties'), /^versionCode=6$/m);
  assert.match(read('web/sw.js'), /const VERSION = 'luwte-v0\.7\.0';/);
});

// ---------- Instellingen terug naar <preset> ----------

const fresh = () => S.cleanState({ device: { profile: 'maan' }, profiles: { maan: {} } });
const prof = (st) => st.profiles[st.device.profile];

test('reset: a preset is remembered per profile; a damaged one is dropped; a profile that never chose one goes back to Gewoon', () => {
  let st = fresh();
  assert.equal(prof(st).preset, '');
  assert.equal(S.presetTarget(st), 'gewoon');
  st = S.applyPreset(st, 'arm');
  assert.equal(prof(st).preset, 'arm');
  // a tweak after the preset: the profile is no longer at it, the reset still goes back to it
  st = S.update(st, { volume: 0.9 });
  assert.equal(S.presetOf(st), '');
  assert.equal(S.presetTarget(st), 'arm');
  assert.equal(S.cleanProfile({ preset: 'bogus' }).preset, '');
  assert.equal(S.cleanProfile({ preset: 'rijk' }).preset, 'rijk');
  // the other profiles keep their own
  st = S.useProfile(st, 'blad');
  assert.equal(S.presetTarget(st), 'gewoon');
});

test('reset: a profile saved before 0.7 (no preset remembered) goes back to the preset it lies nearest to, never up', () => {
  const old = (p) => S.cleanState({ device: { profile: 'maan' }, profiles: { maan: p } });
  // Prikkelarm, then one tweak: still Prikkelarm (not Gewoon: that would raise the stimuli)
  assert.equal(S.presetTarget(old({ ...S.PRESETS.arm, volume: 0.3 })), 'arm');
  assert.equal(S.presetTarget(old({ ...S.PRESETS.rijk, brightness: 0.9 })), 'rijk');
  assert.equal(S.presetTarget(old({})), 'gewoon');
  // half way between two: the calmer one
  assert.equal(S.nearestPreset({ ...S.PRESETS.gewoon, palette: 'grijs', motion: 'stil', volume: 0.2 }), 'arm');
  assert.equal(S.nearestPreset({ sound: true, volume: 0.2, brightness: 1, palette: 'kleur', motion: 'normaal', busy: 'weinig' }), 'arm', 'three each: the calmest');
});

test('reset: settings back to the preset: stimuli as the preset, every scene the same again; what is about the person stays', () => {
  let st = S.applyPreset(fresh(), 'arm');
  st = S.update(st, { contrast: 'hoog', access: 'schakelaar', scanSeconds: 3, session: 30, start: 'kiezen', ignoreBig: true });
  st = S.setTouchLevel(st, 3);
  st = S.setSeq(st, { on: true, strip: true, steps: [{ scene: 'water', min: 5 }, { scene: 'strooien', min: 10 }] });
  st = S.update(st, { volume: 1, brightness: 1, palette: 'rijk', busy: 'meer' });
  // a scene's own values: stimuli, and what is about the person (a switch user plays Klank by switch, in high contrast)
  st = S.update(st, { volume: 0.9, motion: 'normaal' }, 'strooien');
  st = S.update(st, { access: 'twee', contrast: 'normaal', scanSeconds: 4, fade: 120 }, 'klank');
  st = S.allStill(st); // and Alles stil on top
  const before = prof(st);
  const reset = S.resetToPreset(st);
  const after = prof(reset);
  for (const [k, v] of Object.entries(S.PRESETS.arm)) assert.deepEqual(after[k], v, k);
  for (const sc of S.SCENES) for (const [k, v] of Object.entries(S.PRESETS.arm)) assert.deepEqual(S.effective(reset, sc)[k], v, `${sc} ${k}`);
  assert.deepEqual(after.own.strooien, undefined, 'a scene\'s own stimuli go');
  assert.deepEqual(after.own.klank, { access: 'twee', contrast: 'normaal', scanSeconds: 4, fade: 120 }, 'a scene\'s own way of playing stays');
  assert.equal(S.effective(reset, 'klank').access, 'twee');
  for (const k of ['contrast', 'access', 'scanSeconds', 'session', 'start', 'ignoreBig', 'tapMin', 'repeatGap', 'slide', 'seq', 'key1', 'key2', 'scene']) {
    assert.deepEqual(after[k], before[k], `${k} stays`);
  }
  assert.equal(after.preset, 'arm');
  // the device's settings (pincode, the corner's time, the language) are not the profile's: untouched
  assert.deepEqual(S.resetToPreset(st).device, st.device);
  // nothing else of the other profiles changes
  assert.deepEqual(S.resetToPreset(st).profiles.blad, st.profiles.blad);
});

test('reset: Opnieuw beginnen opens what the app opens: the sequence, the pictures, or the scene (settings.js opensChooser)', () => {
  let st = S.setStarted(fresh());
  assert.equal(S.opensChooser(st), false, 'Meteen spelen: the scene');
  st = S.update(st, { start: 'kiezen' });
  assert.equal(S.opensChooser(st), true, 'Eerst kiezen: the pictures');
  st = S.setSeq(st, { on: true, strip: true, steps: [{ scene: 'licht', min: 5 }] });
  assert.equal(S.opensChooser(st), false, 'a sequence: its step 1');
});

// ---------- Strooien: the colours blend ----------

/** A tray with a floor of colour `under` (one row) and a grain of `over` laid on it at x. */
const seam = (under, over, mix = 1) => {
  const t = P.createTray(30, 30, 3);
  t.mix = mix;
  for (let x = 0; x < 30; x++) t.g[29 * 30 + x] = under;
  t.grains = 30;
  P.land(t, 15, over, 1, 0);
  return t;
};

test('mix: every pair of colours has its own blend value, both ways, inside a byte; partsOf undoes mixOf', () => {
  const seen = new Set();
  for (let a = 1; a <= P.SLOTS; a++) {
    assert.deepEqual(P.partsOf(a), [a, a]);
    for (let b = 1; b <= P.SLOTS; b++) {
      if (a === b) continue;
      const v = P.mixOf(a, b);
      assert.ok(v >= P.MIXED && v < P.VALUES && v <= 255, `${a}+${b}: ${v}`);
      assert.deepEqual(P.partsOf(v), [a, b]);
      seen.add(v);
    }
  }
  assert.equal(seen.size, P.SLOTS * (P.SLOTS - 1));
});

test('mix: a grain that comes to rest on another colour blends with it; on its own colour, or with mixing off, it does not', () => {
  const g = P.SLOT.gewoon;
  let t = seam(g + 1, g + 2);
  assert.equal(t.mixed, 1);
  assert.deepEqual(P.partsOf(t.g[28 * 30 + 15]), [g + 2, g + 1]);
  t = seam(g + 1, g + 1);
  assert.equal(t.mixed, 0);
  assert.equal(t.g[28 * 30 + 15], g + 1);
  t = seam(g + 1, g + 2, 0);
  assert.equal(t.mixed, 0);
  assert.equal(t.g[28 * 30 + 15], g + 2);
  // a blend never blends again (no muddy colours)
  t = P.createTray(30, 30, 3);
  t.mix = 1;
  t.g[29 * 30 + 15] = g + 1;
  t.g[28 * 30 + 15] = P.mixOf(g + 2, g + 1);
  assert.equal(P.blend(t, 28 * 30 + 15), false);
});

test('mix: blending never adds or loses a grain, and a blend\'s colour lies between its two colours', () => {
  const t = P.createTray(80, 80, 5);
  t.mix = P.POURS.gewoon.mix;
  const g = P.SLOT.gewoon;
  let poured = 0;
  for (let c = 0; c < 5; c++) {
    for (let k = 0; k < 40; k++) {
      poured += P.pour(t, 40, 5, g + 1 + c, 2, 1.3);
      P.step(t, 0.55);
    }
  }
  for (let k = 0; k < 400; k++) P.step(t, 0.9);
  let n = 0;
  for (const v of t.g) if (v) n++;
  assert.equal(n, poured);
  assert.equal(t.grains, poured);
  assert.ok(t.mixed > 0, 'layers met and blended');
  const cols = P.sandColours('gewoon');
  const pure = (v) => cols[v - g - 1];
  for (let a = g + 1; a <= g + 5; a++) {
    for (let b = g + 1; b <= g + 5; b++) {
      if (a === b) continue;
      const m = P.mixRgb(pure(a), pure(b), P.mixWeight(a, b));
      m.forEach((c, k) => assert.ok(c >= Math.min(pure(a)[k], pure(b)[k]) && c <= Math.max(pure(a)[k], pure(b)[k])));
    }
  }
});

test('mix: the seam is soft but thin: layers stay layers (most of each layer keeps its own colour)', () => {
  const t = P.createTray(60, 90, 9);
  t.mix = P.POURS.rijk.mix;
  const g = P.SLOT.gewoon;
  // reduced motion lays grains at once: three layers, one colour each
  for (const c of [1, 2, 3]) for (let k = 0; k < 60; k++) P.land(t, 30, g + c, 8, 20);
  let pure = 0;
  let mixed = 0;
  for (const v of t.g) if (v) v >= P.MIXED ? mixed++ : pure++;
  assert.ok(mixed > 0, 'the seams blend (also when grains are laid at once, reduced motion)');
  assert.ok(mixed < (pure + mixed) * 0.25, `${mixed} of ${pure + mixed} grains blended`);
});

test('mix: muted at Prikkelarm: less often, and a fainter blend between its three quiet tones', () => {
  assert.ok(P.POURS.zacht.mix < P.POURS.gewoon.mix);
  assert.ok(P.POURS.gewoon.mix <= P.POURS.rijk.mix);
  const z = P.SLOT.zacht;
  assert.ok(P.mixWeight(z + 1, z + 2) < P.mixWeight(P.SLOT.gewoon + 1, P.SLOT.gewoon + 2));
  // in grey (Kleuren: Grijs) a muted blend lies nearer its own grain's grey than half way
  const [a, b] = P.sandColours('zacht');
  const m = P.mixRgb(a, b, P.mixWeight(z + 1, z + 2));
  assert.ok(Math.abs(P.GREY(m) - P.GREY(a)) < Math.abs(P.GREY(b) - P.GREY(a)) * 0.45);
});

test('mix: it costs little: a whole tray of pouring on a tablet grid stays well inside a frame', () => {
  const { cols, rows } = P.gridFor(1280, 800);
  const t = P.createTray(cols, rows, 11);
  t.mix = P.POURS.rijk.mix;
  const g = P.SLOT.rijk;
  const t0 = performance.now();
  for (let k = 0; k < 300; k++) {
    for (let h = 0; h < 5; h++) P.pour(t, 20 + h * 40, 10, g + 1 + ((k >> 4) + h) % 7, 3, 1.5);
    P.step(t, 0.6);
  }
  const per = (performance.now() - t0) / 300;
  assert.ok(t.mixed > 0);
  assert.ok(per < 8, `${per.toFixed(2)} ms a step`);
  // the same without blending: the blend adds little (a generous bound: the host is shared)
  const u = P.createTray(cols, rows, 11);
  const t1 = performance.now();
  for (let k = 0; k < 300; k++) {
    for (let h = 0; h < 5; h++) P.pour(u, 20 + h * 40, 10, g + 1 + ((k >> 4) + h) % 7, 3, 1.5);
    P.step(u, 0.6);
  }
  const plain = (performance.now() - t1) / 300;
  assert.ok(per < plain * 1.6 + 0.5, `with blending ${per.toFixed(2)} ms, without ${plain.toFixed(2)} ms`);
});
