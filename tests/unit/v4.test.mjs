// v4: touch sensitivity (gate.js), the sequence run (seq.js), presets, palette and language (settings.js), and the
// carer side's words in two languages (i18n.js against index.html).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../web/js/settings.js';
import { gateOf, onDown, onWaitMove, repeatOf, isLarge, createPad } from '../../web/js/gate.js';
import { createRun, leftAt, fractionAt, stopRun, nextStep, extendStep, tickRun, minutesOf, seqSig, reshapeRun } from '../../web/js/seq.js';
import { T, t, setLang } from '../../web/js/i18n.js';

const mem = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const MIN = 60000;

// ---------- settings ----------

test('v4 settings: the defaults keep every touch counting as before (no wait, the old bounce), colours as they were, no sequence', () => {
  const c = S.current(S.load(mem()));
  assert.equal(c.tapMin, 0);
  assert.equal(c.repeatGap, 0.25);
  assert.equal(c.slide, 40);
  assert.equal(c.ignoreBig, false);
  assert.equal(S.touchLevel(c), 0);
  assert.equal(c.palette, 'kleur');
  assert.deepEqual(c.seq, { on: false, strip: true, steps: [] });
  const g = gateOf(c);
  assert.deepEqual(g, { hold: 0, repeat: 250, slide: 40, big: false });
});

test('v4 settings: damaged touch, palette and sequence values are clamped or dropped', () => {
  const store = mem();
  store.setItem(S.KEY, JSON.stringify({ profiles: { maan: { tapMin: 9, repeatGap: 'x', slide: -3, ignoreBig: 'yes', palette: 'neon', seq: { on: true, steps: [{ scene: 'water', min: 7 }, { scene: 'maan', min: 5 }, null, ...Array(9).fill({ scene: 'zand', min: 2 })] } } } }));
  const c = S.current(S.load(store));
  assert.equal(c.tapMin, 0);
  assert.equal(c.repeatGap, 0.25);
  assert.equal(c.slide, 40);
  assert.equal(c.ignoreBig, false);
  assert.equal(c.palette, 'kleur');
  assert.equal(c.seq.steps.length, S.SEQ_MAX);
  assert.deepEqual(c.seq.steps[0], { scene: 'water', min: 5 }); // 7 is no length a step may have
  assert.equal(c.seq.on, true);
  // a sequence without steps is never on
  assert.equal(S.cleanSeq({ on: true, steps: [] }).on, false);
});

test('v4 settings: the touch slider sets all four values; a value set apart shows as no step (-1)', () => {
  let st = S.load(mem());
  for (let i = 0; i < S.TOUCH_LEVELS.length; i++) {
    st = S.setTouchLevel(st, i);
    assert.equal(S.touchLevel(S.base(st)), i);
  }
  // each step asks more than the one before (never less on any of the four)
  for (let i = 1; i < S.TOUCH_LEVELS.length; i++) {
    const a = S.TOUCH_LEVELS[i - 1];
    const b = S.TOUCH_LEVELS[i];
    assert.ok(b.tapMin >= a.tapMin && b.repeatGap >= a.repeatGap && b.slide >= a.slide && (b.ignoreBig || !a.ignoreBig));
  }
  st = S.update(S.setTouchLevel(st, 2), { slide: 120 });
  assert.equal(S.touchLevel(S.base(st)), -1);
  // the touch values hold for the profile, never as one scene's own (a person's hand is the same in every scene)
  st = S.update(st, { tapMin: 0.6 }, 'zand');
  assert.equal(S.base(st).tapMin, 0.6);
  assert.deepEqual(S.ownKeys(st, 'zand'), []);
  // each profile has its own
  st = S.useProfile(st, 'blad');
  assert.equal(S.touchLevel(S.base(st)), 0);
});

test('v4 settings: presets set every scene, end the scenes own values for their settings, keep contrast; presetOf tells which', () => {
  let st = S.load(mem());
  assert.equal(S.presetOf(st), 'gewoon');
  st = S.update(st, { contrast: 'hoog' });
  st = S.update(st, { brightness: 1, palette: 'rijk', access: 'schakelaar' }, 'zand');
  assert.equal(S.presetOf(st), '');
  st = S.applyPreset(st, 'arm');
  assert.equal(S.presetOf(st), 'arm');
  const z = S.effective(st, 'zand');
  assert.equal(z.palette, 'grijs');
  assert.equal(z.brightness, S.PRESETS.arm.brightness);
  assert.equal(z.access, 'schakelaar'); // not a preset's setting: the scene keeps it
  assert.equal(z.contrast, 'hoog');
  st = S.applyPreset(st, 'rijk');
  assert.equal(S.presetOf(st), 'rijk');
  assert.equal(S.base(st).motion, 'normaal');
  assert.equal(S.applyPreset(st, 'nope'), st);
  // a palette may be a scene's own (a neutral palette for one scene only)
  st = S.update(st, { palette: 'gedempt' }, 'water');
  assert.equal(S.effective(st, 'water').palette, 'gedempt');
  assert.equal(S.effective(st, 'licht').palette, 'rijk');
});

test('v4 settings: language follows the device until chosen; the setup flag; a sequence skips Eerst kiezen', () => {
  let st = S.load(mem());
  assert.equal(S.langOf(st, 'nl-BE'), 'nl');
  assert.equal(S.langOf(st, 'en-GB'), 'en');
  assert.equal(S.langOf(st, 'fr-BE'), 'en');
  st = S.setLang(st, 'en');
  assert.equal(S.langOf(st, 'nl-NL'), 'en');
  assert.equal(S.setLang(st, 'xx').device.lang, '');
  assert.equal(st.device.setup, false);
  assert.equal(S.setSetup(st).device.setup, true);
  st = S.setStarted(S.update(st, { start: 'kiezen' }));
  assert.equal(S.opensChooser(st), true);
  st = S.setSeq(st, { on: true, steps: [{ scene: 'zand', min: 2 }] });
  assert.equal(S.opensChooser(st), false);
  const store = mem();
  S.save(store, st);
  assert.deepEqual(S.base(S.load(store)).seq, { on: true, strip: true, steps: [{ scene: 'zand', min: 2 }] });
});

// ---------- the touch gate ----------

test('gate: a large contact is left out only when the carer asks; a device that reports no size never has one', () => {
  const off = gateOf({ ignoreBig: false });
  const on = gateOf({ ignoreBig: true });
  assert.equal(onDown(off, { big: true, repeat: false }), 'now');
  assert.equal(onDown(on, { big: true, repeat: false }), 'big');
  assert.equal(isLarge(1, 1), false); // an iPad's finger, a palm on an iPad: size 1
  assert.equal(isLarge(70, 20), true);
});

test('gate: a touch that must stay waits; lifted sooner it is short; it counts where it is then, however far it went (a swipe still answers)', () => {
  const g = gateOf({ tapMin: 0.35, slide: 100 });
  assert.equal(g.hold, 350);
  assert.equal(onDown(g, { big: false, repeat: false }), 'wait');
  assert.equal(onDown(g, { big: false, repeat: true }), 'repeat'); // a repeat goes on as the same touch at once
  assert.equal(onWaitMove(g, 0, 0, 400, 300, false), null); // moving while it waits never refuses it
  assert.equal(onWaitMove(gateOf({ tapMin: 0.35, ignoreBig: true }), 0, 0, 1, 1, true), 'big'); // grew to a palm
  // the palm switch is its own: no slider step turns it on
  assert.ok(S.TOUCH_LEVELS.every((l) => !('ignoreBig' in l)));
  let st = S.update(S.load(mem()), { ignoreBig: true });
  st = S.setTouchLevel(st, 1);
  assert.equal(S.base(st).ignoreBig, true);
  assert.equal(S.touchLevel(S.base(st)), 1);
});

test('gate: a repeat is near and soon (never less than the old 250 ms and 40 px); the newest lift wins', () => {
  const g0 = gateOf({ repeatGap: 0.25, slide: 40 });
  const lifted = [{ x: 100, y: 100, t: 1000 }];
  assert.ok(repeatOf(lifted, 120, 110, 1200, g0));
  assert.equal(repeatOf(lifted, 150, 100, 1200, g0), null); // 50 px
  assert.equal(repeatOf(lifted, 110, 100, 1300, g0), null); // 300 ms
  const g = gateOf({ repeatGap: 1.5, slide: 120 });
  assert.ok(repeatOf(lifted, 200, 120, 2400, g)); // 102 px, 1.4 s
  assert.equal(repeatOf(lifted, 100, 100, 2600, g), null);
  const two = [{ x: 100, y: 100, t: 1000, k: 'a' }, { x: 110, y: 100, t: 1100, k: 'b' }];
  assert.equal(repeatOf(two, 105, 100, 1200, g).k, 'b');
});

test('gate, the test pad: the verdicts play would give (counts, short, slid, big, repeat), and whether sizes are reported', () => {
  let c = { tapMin: 0.2, repeatGap: 1, slide: 60, ignoreBig: true };
  const pad = createPad(() => gateOf(c));
  assert.deepEqual(pad.down(1, 10, 10, 1, 1, 0), []); // waits
  assert.deepEqual(pad.up(1, 10, 10, 100).map((v) => v.verdict), ['short']);
  pad.down(2, 50, 50, 1, 1, 1000);
  assert.deepEqual(pad.move(2, 60, 55, 1, 1, 1100), []);
  assert.deepEqual(pad.move(2, 62, 56, 1, 1, 1250).map((v) => v.verdict), ['counts']); // stayed 250 ms
  assert.deepEqual(pad.up(2, 62, 56, 1400), []);
  assert.deepEqual(pad.down(3, 70, 60, 1, 1, 1800).map((v) => v.verdict), ['repeat']); // 0.4 s later, 9 px away
  pad.up(3, 70, 60, 1900);
  // a repeat's lift opens no new window: steady tapping still counts after the first lift's window
  assert.deepEqual(pad.down(4, 70, 60, 1, 1, 2500), []);
  pad.up(4, 70, 60, 2510);
  // a brush: lifted before it counted, far from where it landed
  pad.down(5, 10, 10, 1, 1, 5000);
  assert.deepEqual(pad.move(5, 190, 10, 1, 1, 5050), []);
  assert.deepEqual(pad.up(5, 190, 10, 5100).map((v) => v.verdict), ['slid']);
  // a swipe that lasts: it counts where it is when its time is up
  pad.down(9, 10, 100, 1, 1, 5500);
  pad.move(9, 120, 100, 1, 1, 5600);
  assert.deepEqual(pad.move(9, 260, 100, 1, 1, 5720).map((v) => [v.verdict, v.x]), [['counts', 260]]);
  pad.up(9, 260, 100, 5800);
  // sizes: a fixed small size reported for every contact is not "reports sizes"; 20 px or two sizes is
  pad.down(10, 300, 300, 8, 8, 6000);
  pad.up(10, 300, 300, 6010);
  assert.equal(pad.sized, false);
  assert.deepEqual(pad.down(6, 10, 10, 80, 70, 6500).map((v) => v.verdict), ['big']);
  assert.equal(pad.sized, true);
  c = { tapMin: 0, repeatGap: 0.25, slide: 40, ignoreBig: false };
  assert.deepEqual(pad.down(7, 300, 10, 80, 70, 9000).map((v) => v.verdict), ['counts']); // a palm counts by default
  // a waiting touch counts by the clock too, without a move
  c = { tapMin: 0.35, repeatGap: 0.25, slide: 40, ignoreBig: false };
  pad.down(8, 200, 100, 1, 1, 10000);
  assert.deepEqual(pad.tick(10200), []);
  assert.deepEqual(pad.tick(10360).map((v) => v.verdict), ['counts']);
});

// ---------- the sequence ----------

test('seq: a run plays its steps in order, its area shrinks with the step time, after the last it is done', () => {
  let r = createRun([{ scene: 'water', min: 2 }, { scene: 'zand', min: 5 }], 0);
  assert.equal(r.i, 0);
  assert.equal(fractionAt(r, 0), 1);
  assert.equal(fractionAt(r, MIN), 0.5);
  assert.equal(minutesOf(r, MIN + 1), 1);
  let k = tickRun(r, 1.9 * MIN);
  assert.equal(k.turned, false);
  k = tickRun(r, 2 * MIN);
  assert.equal(k.turned, true);
  r = k.run;
  assert.equal(r.i, 1);
  assert.equal(r.steps[r.i].scene, 'zand');
  assert.equal(leftAt(r, 3 * MIN), 4 * MIN);
  k = tickRun(r, 7 * MIN);
  assert.equal(k.ended, true);
  assert.equal(k.run.done, true);
  assert.equal(fractionAt(k.run, 8 * MIN), 0);
  assert.equal(tickRun(k.run, 9 * MIN).ended, false); // done once
  // a long gap moves one step at a time (a sleeping tablet does not skip steps unseen)
  const s = createRun([{ scene: 'water', min: 2 }, { scene: 'zand', min: 2 }, { scene: 'licht', min: 2 }], 0);
  assert.equal(tickRun(s, 60 * MIN).run.i, 1);
});

test('seq: the time stands still while paused or held (the carer screen), and runs on after; +5 min and skip', () => {
  let r = createRun([{ scene: 'water', min: 5 }, { scene: 'licht', min: 5 }], 0);
  r = stopRun(r, MIN, 'paused', true);
  assert.equal(leftAt(r, 4 * MIN), 4 * MIN);
  r = stopRun(r, 4 * MIN, 'held', true);
  r = stopRun(r, 5 * MIN, 'paused', false);
  assert.equal(leftAt(r, 6 * MIN), 4 * MIN); // still held
  assert.equal(tickRun(r, 60 * MIN).turned, false);
  r = stopRun(r, 6 * MIN, 'held', false);
  assert.equal(leftAt(r, 7 * MIN), 3 * MIN);
  assert.equal(stopRun(r, 7 * MIN, 'held', false), r); // no change, the same run
  r = extendStep(r, 7 * MIN);
  assert.equal(leftAt(r, 7 * MIN), 8 * MIN);
  assert.equal(fractionAt(r, 7 * MIN), 1); // the area grows back
  r = nextStep(r, 8 * MIN);
  assert.equal(r.i, 1);
  assert.equal(fractionAt(r, 8 * MIN), 1);
  r = nextStep(r, 9 * MIN);
  assert.equal(r.done, true);
  assert.equal(extendStep(r, 9 * MIN), r);
  // a pause belongs to its step: the next step runs
  let p = stopRun(createRun([{ scene: 'water', min: 5 }, { scene: 'licht', min: 5 }], 0), 0, 'paused', true);
  p = nextStep(p, MIN);
  assert.equal(p.paused, false);
  assert.equal(leftAt(p, 2 * MIN), 4 * MIN);
  assert.equal(seqSig({ on: false, steps: [{ scene: 'water', min: 5 }] }), '');
  assert.equal(seqSig({ on: true, steps: [{ scene: 'water', min: 5 }, { scene: 'zand', min: 2 }] }), 'water:5,zand:2');
});

test('seq: steps changed while it plays: it goes on from the playing step when that step is still there, else null', () => {
  let r = createRun([{ scene: 'water', min: 5 }, { scene: 'zand', min: 5 }], 0);
  r = extendStep(r, MIN); // 9 min left of a 10 min step
  // a later step changed and one added: the step that plays goes on, its time played so far and its +5 min kept
  let k = reshapeRun(r, [{ scene: 'water', min: 5 }, { scene: 'licht', min: 2 }, { scene: 'wind', min: 2 }], 2 * MIN);
  assert.equal(k.i, 0);
  assert.equal(k.steps.length, 3);
  assert.equal(leftAt(k, 2 * MIN), 8 * MIN);
  // its own length set longer: the time played so far is kept
  k = reshapeRun(createRun([{ scene: 'water', min: 5 }], 0), [{ scene: 'water', min: 10 }], 2 * MIN);
  assert.equal(leftAt(k, 2 * MIN), 8 * MIN);
  // shorter than it has played: its time is up (the next tick moves on)
  k = reshapeRun(createRun([{ scene: 'water', min: 10 }], 0), [{ scene: 'water', min: 2 }], 5 * MIN);
  assert.equal(leftAt(k, 5 * MIN), 0);
  // the playing step's scene changed, or it is gone: start again
  assert.equal(reshapeRun(r, [{ scene: 'zand', min: 5 }], 2 * MIN), null);
  assert.equal(reshapeRun(nextStep(r, MIN), [{ scene: 'water', min: 5 }], 2 * MIN), null);
});

// ---------- the carer side's words ----------

test('i18n: every key has Dutch and English; the Dutch in index.html is the dictionary Dutch; every key used exists', () => {
  for (const [k, v] of Object.entries(T)) {
    assert.equal(v.length, 2, k);
    assert.ok(v[0] && v[1], k);
  }
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  for (const m of html.matchAll(/data-t="([^"]+)"[^>]*>([^<]*)/g)) {
    assert.ok(T[m[1]], `missing key ${m[1]}`);
    assert.equal(m[2].trim(), T[m[1]][0], m[1]);
  }
  for (const m of html.matchAll(/aria-label="([^"]+)"[^>]*?data-t-label="([^"]+)"/g)) {
    assert.ok(T[m[2]], `missing key ${m[2]}`);
    assert.equal(m[1], T[m[2]][0], m[2]);
  }
  // keys used in the scripts
  for (const f of ['carer.js', 'main.js']) {
    const js = readFileSync(new URL(`../../web/js/${f}`, import.meta.url), 'utf8');
    for (const m of js.matchAll(/\bt\('([a-z0-9.]+)'/gi)) assert.ok(T[m[1]], `${f}: missing key ${m[1]}`);
  }
  setLang('en');
  assert.equal(t('r.status', { i: 2, n: 4, name: 'Sand', m: 3 }), 'Step 2 of 4: Sand, about 3 min left.');
  setLang('nl');
  assert.equal(t('r.status', { i: 2, n: 4, name: 'Zand', m: 3 }), 'Stap 2 van 4: Zand, nog ongeveer 3 min.');
  assert.equal(t('nope'), 'nope');
});

test('i18n: the player sees no words; no word on the play screen depends on the carer language', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const main = html.slice(html.indexOf('<main id="play"'), html.indexOf('<div id="kiezen"'));
  assert.ok(!/data-t="/.test(main), 'no translated text in the play area');
});
