// Klank (core/klank.js): the bars' layout and notes, which bar a touch plays, sliding over the bars, the tone per
// preset, and the voices' loudness cap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../../web/js/core/klank.js';
import { CALM_SCALE } from '../../web/js/audio.js';
import * as S from '../../web/js/settings.js';
import { ratio, over } from '../../web/js/contrast.js';

const SCREENS = [
  [1180, 820],
  [1280, 800],
  [820, 1180],
  [390, 844],
  [844, 390],
  [640, 360],
  [360, 640],
];

test('klank: five bars, seven at Drukte Meer; never an area under 120 px (fewer bars on a small screen)', () => {
  assert.equal(K.barCount(1180, 820), 5);
  assert.equal(K.barCount(1180, 820, 'meer'), 7);
  assert.equal(K.barCount(390, 844, 'meer'), 7);
  assert.equal(K.barCount(640, 360, 'meer'), 5);
  // never six: a 7-inch tablet (768 wide) at Meer gets five
  for (let long = 300; long <= 1400; long += 4) for (const busy of ['weinig', 'meer']) assert.notEqual(K.barCount(long, 300, busy), 6, `${long} ${busy}`);
  assert.equal(K.barCount(768, 450, 'meer'), 5);
  // every note and colour defined for any count
  for (let n = 3; n <= 7; n++) {
    assert.ok(K.notesOf(n).every((f) => f > 0));
    assert.ok(K.barColours(n).every((c) => Number.isFinite(c.h + c.s + c.l)));
  }
  for (const [w, h] of SCREENS) {
    for (const busy of ['weinig', 'meer']) {
      const bars = K.layoutBars(w, h, busy);
      assert.ok(bars.length >= 3 && bars.length <= 7);
      for (const b of bars) assert.ok(Math.min(b.area.w, b.area.h) >= 120 || Math.max(w, h) / bars.length >= 120, `${w}x${h} ${busy}`);
    }
  }
});

test('klank: the areas cover the whole screen without overlap; each bar lies inside its area; low to high', () => {
  for (const [w, h] of SCREENS) {
    const bars = K.layoutBars(w, h, 'meer');
    const area = bars.reduce((a, b) => a + b.area.w * b.area.h, 0);
    assert.ok(Math.abs(area - w * h) < 1, 'covers the screen');
    for (const b of bars) {
      assert.ok(b.bar.x >= b.area.x && b.bar.x + b.bar.w <= b.area.x + b.area.w + 0.01);
      assert.ok(b.bar.y >= b.area.y && b.bar.y + b.bar.h <= b.area.y + b.area.h + 0.01);
    }
    for (let i = 1; i < bars.length; i++) assert.ok(bars[i].f > bars[i - 1].f, 'each bar higher than the one before');
    // landscape: left to right; portrait: from the bottom up
    if (w >= h) assert.ok(bars[1].area.x > bars[0].area.x);
    else assert.ok(bars[1].area.y < bars[0].area.y);
  }
});

test('klank: every note is of the calm scale (pentatonic: any notes together sound good), none below 200 Hz', () => {
  for (const n of [3, 4, 5, 6, 7]) {
    const notes = K.notesOf(n);
    assert.equal(notes.length, n);
    for (const f of notes) {
      assert.ok(CALM_SCALE.includes(f));
      assert.ok(f >= 200 && f < 700);
    }
  }
  // C major pentatonic: no semitone between any two notes
  const pcs = K.notesOf(7).map((f) => Math.round(12 * Math.log2(f / 261.63)) % 12);
  for (const a of pcs) for (const b of pcs) assert.notEqual(Math.abs(a - b) % 12, 1);
});

test('klank: a touch anywhere plays a bar (the felt between bars too, and off the edge: the nearest)', () => {
  const bars = K.layoutBars(1180, 820);
  assert.equal(K.barAt(bars, 10, 10), 0);
  assert.equal(K.barAt(bars, 1179, 819), 4);
  assert.equal(K.barAt(bars, 590, 400), 2);
  assert.equal(K.barAt(bars, -40, 400), 0);
  assert.equal(K.barAt(bars, 2000, 400), 4);
  const port = K.layoutBars(390, 844);
  assert.equal(K.barAt(port, 200, 840), 0, 'portrait: the lowest bar at the bottom');
  assert.equal(K.barAt(port, 200, 4), 4);
  assert.equal(K.barAt([], 1, 1), -1);
});

test('klank: a finger sliding over the bars plays each bar it comes to, but not on a border (no flutter)', () => {
  const bars = K.layoutBars(1180, 820); // areas 236 px wide
  assert.equal(K.slideTo(bars, 0, 240, 400), 0, '4 px into bar 1: still bar 0');
  assert.equal(K.slideTo(bars, 0, 236 + K.KLANK_EDGE, 400), 1, 'well into bar 1: bar 1');
  assert.equal(K.slideTo(bars, 1, 232, 400), 1, 'back 4 px over the border: still bar 1');
  assert.equal(K.slideTo(bars, 1, 236 - K.KLANK_EDGE, 400), 0);
  assert.equal(K.slideTo(bars, 0, 600, 400), 2, 'a fast slide skips to where it is');
  assert.equal(K.slideTo(bars, -1, 600, 400), 2);
  // a tremor across a border: one bar, never a stream of notes
  let cur = 0;
  let notes = 0;
  for (let k = 0; k < 40; k++) {
    const next = K.slideTo(bars, cur, 236 + (k % 2 ? 8 : -8), 400);
    if (next !== cur) notes++;
    cur = next;
  }
  assert.equal(notes, 0);
  // portrait: from the bottom up
  const port = K.layoutBars(390, 844);
  const ah = 844 / 5;
  assert.equal(K.slideTo(port, 0, 200, 844 - ah - 4), 0);
  assert.equal(K.slideTo(port, 0, 200, 844 - ah - K.KLANK_EDGE), 1);
  assert.equal(K.slideTo(port, 1, 200, 844 - ah + 4), 1);
});

test('klank: the bars get lighter with the pitch in what the eye sees, in colour and in grey: a clear step each, and the lowest clear of the felt at Prikkelarm', () => {
  const felt = [0x1b, 0x20, 0x27];
  const dim = [0x0b, 0x12, 0x16]; // #dim (main.js): its opacity is 1 - brightness
  for (const contrast of ['normaal', 'hoog']) {
    for (const n of [5, 7]) {
      const rgb = K.barColours(n, contrast).map((c) => K.hslRgb(c.h, c.s, c.l));
      const grey = rgb.map((c) => {
        const v = Math.round(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
        return [v, v, v];
      });
      for (let i = 1; i < n; i++) {
        assert.ok(ratio(grey[i], grey[i - 1]) >= (n === 5 ? 1.25 : 1.18), `${contrast} ${n}: grey ${i - 1}-${i} ${ratio(grey[i], grey[i - 1]).toFixed(2)}`);
        assert.ok(ratio(rgb[i], rgb[i - 1]) >= (n === 5 ? 1.2 : 1.12), `${contrast} ${n}: colour ${i - 1}-${i}`);
      }
      // at Prikkelarm's brightness (0.7) and in grey: the lowest bar still 2:1 against the felt
      const a = over(dim, grey[0], 0.3);
      const b = over(dim, felt.map(() => Math.round(0.2126 * felt[0] + 0.7152 * felt[1] + 0.0722 * felt[2])), 0.3);
      assert.ok(ratio(a, b) >= 2, `${contrast} ${n}: lowest bar on the felt ${ratio(a, b).toFixed(2)}`);
    }
  }
});

test('klank: a tremor over a border plays one note, never a trill; a real slide plays every bar, back again too', () => {
  const bars = K.layoutBars(1180, 820); // areas 236 px wide, border at 236
  const run = (slide, amp, hz, secs = 2) => {
    const h = { bar: 0, prev: -1, at: 0, ax: 220, ay: 400 };
    let n = 0;
    for (let t = 0.02; t < secs; t += 0.016) if (K.slideStep(bars, h, 236 + amp * Math.sin(2 * Math.PI * hz * t), 400, t, slide) >= 0) n++;
    return n;
  };
  assert.ok(run(40, 20, 5) <= 1, 'default slide, a 2 x 20 px tremor at 5 Hz: at most one note');
  assert.ok(run(40, 10, 8) <= 1);
  assert.ok(run(120, 55, 4) <= 1, 'the carer\'s widest slide, a 2 x 55 px tremor');
  // a real slide from bar 0 to bar 4 in 0.6 s: every bar
  const h = { bar: 0, prev: -1, at: 0, ax: 100, ay: 400 };
  const got = [];
  let t = 0.2;
  for (let x = 100; x <= 1100; x += 20, t += 0.012) {
    const j = K.slideStep(bars, h, x, 400, t, 40);
    if (j >= 0) got.push(j);
  }
  assert.deepEqual(got, [1, 2, 3, 4]);
  // a fast sweep (160 px a move, a move every 16 ms): every bar still
  const f = { bar: 0, prev: -1, dir: 0, at: 0, ax: 100, ay: 400 };
  const fast = [];
  t = 5;
  for (let x = 100; x <= 1180; x += 160, t += 0.016) {
    const j = K.slideStep(bars, f, x, 400, t, 40);
    if (j >= 0) fast.push(j);
  }
  assert.deepEqual(fast, [1, 2, 3, 4]);
  t = 0.2 + 51 * 0.012;
  // and back, a moment later: every bar again
  const back = [];
  t += 0.4;
  for (let x = 1100; x >= 100; x -= 20, t += 0.012) {
    const j = K.slideStep(bars, h, x, 400, t, 40);
    if (j >= 0) back.push(j);
  }
  assert.deepEqual(back, [3, 2, 1, 0]);
});

test('klank: at the calmest touch setting (slide 120 px) a deliberate slide back still plays, on seven narrow bars too', () => {
  for (const [w, h] of [[1180, 820], [390, 844]]) {
    const bars = K.layoutBars(w, h, 'meer');
    assert.equal(bars.length, 7);
    const land = w >= h;
    const P = (i) => (land ? [bars[i].cx, 400] : [195, bars[i].cy]);
    const st = { bar: 0, prev: -1, dir: 0, at: 0, ax: P(0)[0], ay: P(0)[1] };
    // to the next bar's middle, a moment later back to the first's, then on to the third
    assert.equal(K.slideStep(bars, st, ...P(1), 1, 120), 1);
    assert.equal(K.slideStep(bars, st, ...P(0), 2, 120), 0, `${w}x${h}: back`);
    assert.equal(K.slideStep(bars, st, ...P(1), 3, 120), 1);
    assert.equal(K.slideStep(bars, st, ...P(2), 3.5, 120), 2);
    assert.equal(K.slideStep(bars, st, ...P(1), 4.5, 120), 1, `${w}x${h}: back from the third`);
  }
});

test('klank: the tone follows the presets (Prikkelarm soft, Gewoon, Prikkelrijk full), and a carer\'s own Beweging and Drukte', () => {
  const st = (name) => S.current(S.applyPreset(S.cleanState({}), name));
  assert.equal(K.toneOf(st('arm')), 'zacht');
  assert.equal(K.toneOf(st('gewoon')), 'gewoon');
  assert.equal(K.toneOf(st('rijk')), 'rijk');
  assert.equal(K.toneOf(S.current(S.cleanState({}))), 'gewoon', 'a new profile');
  assert.equal(K.toneOf({ motion: 'stil', busy: 'meer' }), 'zacht', 'still wins: the calmer');
  assert.equal(K.toneOf({}), 'gewoon');
  // soft: a slower start, no overtones to speak of, no rings, less light; full: rings and a little room
  const { zacht, gewoon, rijk } = K.TONES;
  assert.ok(zacht.attack > gewoon.attack && zacht.rings === 0 && zacht.glow < gewoon.glow && zacht.room === 0);
  assert.ok(rijk.rings > gewoon.rings && rijk.room > 0 && rijk.partials.length > gewoon.partials.length);
  // never a click: every attack at least 10 ms
  for (const t of Object.values(K.TONES)) assert.ok(t.attack >= 0.01);
});

test('klank: loudness capped: one strike, and all voices struck at once, never past the caps; more voices, softer each', () => {
  for (const tone of ['zacht', 'gewoon', 'rijk']) {
    assert.ok(K.klankPeak(0, 1, tone) <= K.KLANK_PEAK);
    let sum = 0;
    for (let r = 0; r < K.KLANK_VOICES; r++) sum += K.klankPeak(r, 1, tone);
    assert.ok(sum <= K.KLANK_SUM, `${tone}: ${sum}`);
    for (let r = 1; r < 10; r++) assert.ok(K.klankPeak(r, 1, tone) < K.klankPeak(r - 1, 1, tone));
  }
  assert.ok(K.klankPeak(0, 0.75) < K.klankPeak(0, 1), 'a palm softer');
  assert.equal(K.klankPeak(0, 5), K.klankPeak(0, 1), 'vol clamped');
  assert.equal(K.klankPeak(0, NaN), 0);
});

test('klank: one voice per bar (a new strike fades its tail), at most KLANK_VOICES ring: the oldest fades', () => {
  const v = [
    { bar: 0, until: 5 },
    { bar: 1, until: 5 },
    { bar: 2, until: 0.5 }, // already quiet
  ];
  assert.deepEqual(K.planVoice(v, 1, 1), { choke: [1], ringing: 1 });
  assert.deepEqual(K.planVoice(v, 3, 1), { choke: [], ringing: 2 });
  const many = Array.from({ length: 9 }, (_, i) => ({ bar: i % 7, until: 10 + i }));
  const p = K.planVoice(many, 6, 1, 8);
  // bar 6's own voice goes, and the oldest of the rest until seven others ring (the new one is the eighth)
  assert.ok(p.choke.includes(6));
  assert.equal(p.ringing, 7);
  assert.ok(p.choke.includes(0) && !p.choke.includes(8));
  // choked voices are not counted again
  assert.deepEqual(K.planVoice([{ bar: 0, until: 5, choked: true }], 0, 1), { choke: [], ringing: 0 });
});

test('klank: a struck bar\'s light comes in over its rise and fades, never a jump to full', () => {
  assert.equal(K.glowAt(-1), 0);
  assert.equal(K.glowAt(0), 0);
  assert.ok(K.glowAt(0.04, 0.08) > 0.4 && K.glowAt(0.04, 0.08) < 0.6);
  assert.equal(K.glowAt(0.08, 0.08), 1);
  assert.ok(K.glowAt(1) < 0.4 && K.glowAt(1) > 0.2);
  assert.ok(K.glowAt(5) < 0.01);
});

test('klank: Klank is an activity in the settings, in a sequence and as a profile\'s scene', () => {
  assert.ok(S.SCENES.includes('klank') && S.ACTIVITIES.includes('klank'));
  const st = S.setSeq(S.cleanState({}), { on: true, steps: [{ scene: 'water', min: 5 }, { scene: 'klank', min: 2 }] });
  assert.deepEqual(S.base(st).seq.steps.map((s) => s.scene), ['water', 'klank']);
  assert.equal(S.current(S.update(S.cleanState({}), { scene: 'klank' })).scene, 'klank');
  // its own values, as any scene
  const own = S.update(S.cleanState({}), { volume: 0.3 }, 'klank');
  assert.equal(S.effective(own, 'klank').volume, 0.3);
  assert.equal(S.effective(own, 'water').volume, S.DEFAULTS.volume);
});

test('klank: the carer screen marks exactly the activities as "activiteit" and says what Klank does', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const marked = [...html.matchAll(/value="(\w+)"[^>]*><span><img class="pic"[^>]*><i[^>]*>[^<]*<\/i><small class="kind"/g)].map((m) => m[1]);
  assert.deepEqual(marked, [...S.ACTIVITIES]);
  assert.match(html, /id="klank-note"/);
});
