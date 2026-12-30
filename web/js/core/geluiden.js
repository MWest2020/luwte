// Geluiden: the model of Luwte's third Bazibo activity. Its idea comes from Bazibo's Boerderijgeluiden
// (MWest2020/bazibo, MIT, same maker; web/games/geluiden/: a tap on an animal plays its real call), without the quiz:
// no question, no right or wrong, nothing to find. The recordings are Bazibo's (CC0, every source, author and change
// in docs/reference/sound-credits.md); the code and the pictures are Luwte's own; see NOTICE.
//
// Animals at the edge of a meadow in the evening. The screen is cut into as many areas as there are animals (two rows
// on a tablet held wide, two columns on one held upright), so a touch anywhere calls the animal of its area: nothing
// misses. A call that sounds already is not started again (one voice per animal); at most CALL_VOICES call at once.
// Pure; tests/unit/geluiden.test.mjs.

/**
 * The calls: file (web/snd/), length (s), and `trim`: the gain that makes the call's loudest 400 ms 1 dB softer than a
 * Water note's (the dog's 3 dB: its bark has the sharpest start of them all), measured offline (tools/call-loudness.mjs
 * renders each one in an OfflineAudioContext and measures it K-weighted as EBU R128 does; tests/e2e/geluiden.spec.mjs
 * checks it). The files themselves are already normalised to -16 LUFS (true peak at most -1.5 dBTP).
 */
export const CALLS = Object.freeze({
  koe: Object.freeze({ file: 'koe.mp3', len: 2.24, trim: 0.165 }),
  schaap: Object.freeze({ file: 'schaap.mp3', len: 1.14, trim: 0.165 }),
  paard: Object.freeze({ file: 'paard.mp3', len: 1.79, trim: 0.164 }),
  eend: Object.freeze({ file: 'eend.mp3', len: 1.29, trim: 0.171 }),
  kip: Object.freeze({ file: 'kip.mp3', len: 0.99, trim: 0.173 }),
  kat: Object.freeze({ file: 'kat.mp3', len: 0.9, trim: 0.158 }),
  varken: Object.freeze({ file: 'varken.mp3', len: 1.8, trim: 0.122 }),
  hond: Object.freeze({ file: 'hond.mp3', len: 0.98, trim: 0.14 }),
});
export const SOUND_BASE = 'snd/';
/**
 * How long each animal is drawn, as a share of the longest (the cow, the horse): their real sizes squeezed together, so
 * a cow is larger than a hen but the small ones stay easy to see.
 */
export const SIZES = Object.freeze({ koe: 1, paard: 1, varken: 0.85, schaap: 0.85, hond: 0.78, kat: 0.7, kip: 0.66, eend: 0.66 });

/**
 * Which animals, by tone: Prikkelarm four with low, soft calls (cow, sheep, horse, duck); Gewoon six (with the hen and
 * the cat); Prikkelrijk all eight (with the pig and the dog: the dog's bark is the sharpest start of them all).
 */
export const SETS = Object.freeze({
  zacht: Object.freeze(['koe', 'schaap', 'paard', 'eend']),
  gewoon: Object.freeze(['koe', 'schaap', 'paard', 'eend', 'kip', 'kat']),
  rijk: Object.freeze(['koe', 'schaap', 'paard', 'eend', 'kip', 'kat', 'varken', 'hond']),
});
export const ANIMALS = Object.freeze(Object.keys(CALLS));

/** At most this many animals call at once; a new one past it fades the oldest. */
export const CALL_VOICES = 3;
/** s: a call asked for before its file was decoded (the first touch) still plays when it is, but not later than this. */
export const CALL_LATE = 0.8;
/** CSS px: an animal's area is never smaller than this, either way. */
export const AREA_MIN = 120;

/**
 * How Geluiden sounds and shows, from the profile's settings (the presets set these): 'zacht' when Beweging is Stil
 * (Prikkelarm: four animals, softer, rounder calls, no motion, less light), 'rijk' at Drukte Meer (Prikkelrijk: all
 * eight, the full light), else 'gewoon'.
 */
export function toneOf(c = {}) {
  if (c.motion === 'stil') return 'zacht';
  if (c.busy === 'meer') return 'rijk';
  return 'gewoon';
}

/** The tones: `gain` of the calls, `glow` how bright an animal's light becomes (0..1), `sway` how far it moves (deg). */
export const LOOKS = Object.freeze({
  zacht: Object.freeze({ gain: 0.8, glow: 0.9, sway: 0 }),
  gewoon: Object.freeze({ gain: 1, glow: 0.92, sway: 1.6 }),
  rijk: Object.freeze({ gain: 1, glow: 1, sway: 2.2 }),
});

/**
 * Which set of animals a profile sees: all eight at Drukte Meer (Prikkelrijk), the four soft ones when the scene is
 * grey and still (Prikkelarm), else six. (Alles stil, which stops motion and sound but keeps the colours, keeps the
 * animals that were there: it calms, it does not take animals away.)
 */
export function setOf(c = {}) {
  if (c.busy === 'meer') return 'rijk';
  if (c.motion === 'stil' && c.palette === 'grijs') return 'zacht';
  return 'gewoon';
}

/** The animals of set `set` on a screen of w x h: that set, fewer only where the areas would be too small. */
export function animalsFor(set_, w, h) {
  const set = SETS[set_] || SETS.gewoon;
  const fits = (n) => {
    const [c, r] = gridOf(n, w, h);
    return w / c >= AREA_MIN && h / r >= AREA_MIN;
  };
  let n = set.length;
  while (n > 2 && !fits(n)) n -= 2;
  return set.slice(0, n);
}

/** Columns and rows for n animals: two rows when the screen is wide, two columns when it is upright. */
export function gridOf(n, w, h) {
  const half = Math.ceil(n / 2);
  return w >= h ? [half, n > 1 ? 2 : 1] : [n > 1 ? 2 : 1, half];
}

/**
 * The animals on a screen of w x h: [{ i, name, area: { x, y, w, h }, foot: { x, y }, size, depth, flip }], in the order
 * of `names`. The back row stands smaller near the horizon, the front row larger (a little depth, never a cartoon stage).
 * `size` is the height (CSS px) the animal is drawn at at most, `foot` where it stands, `flip` whether it faces left.
 */
export function layoutAnimals(names, w, h) {
  const [cols, rows] = gridOf(names.length, w, h);
  const aw = w / cols;
  const ah = h / rows;
  return names.map((name, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const area = { x: c * aw, y: r * ah, w: aw, h: ah };
    const back = rows > 1 ? r / (rows - 1) : 1; // 0: the back row, 1: the front row
    const depth = 0.82 + 0.18 * back;
    const size = Math.min(ah * 0.7, aw * 0.8) * depth;
    // standing a little below the area's middle, so the call's light has room above; not on a grid: each a little to
    // one side and a little nearer or further (the same every time), half of them facing the other way
    // (at most 3 % to a side: an animal drawn 84 % as wide as its area stays inside it, so a touch on it is its own)
    const jx = [0.03, -0.03, 0.02, -0.025, 0.03, -0.02, 0.025, -0.03][i % 8];
    const jy = [0.02, -0.02, 0.0, 0.025, -0.01, 0.02, -0.025, 0.01][i % 8];
    const foot = { x: area.x + aw * (0.5 + jx), y: area.y + ah * (0.84 + jy) };
    return { i, name, area, foot, size, depth, flip: (c + r) % 2 === 1 };
  });
}

const inside = (a, x, y) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h;

/** The animal whose area holds (x, y); a point off the screen goes to the nearest area (a touch never misses). */
export function animalAt(list, x, y) {
  if (!list.length) return -1;
  let best = 0;
  let d = Infinity;
  for (const a of list) {
    if (inside(a.area, x, y)) return a.i;
    const dx = Math.max(a.area.x - x, 0, x - (a.area.x + a.area.w));
    const dy = Math.max(a.area.y - y, 0, y - (a.area.y + a.area.h));
    const e = Math.hypot(dx, dy);
    if (e < d) {
      d = e;
      best = a.i;
    }
  }
  return best;
}

/**
 * A call's gain: the animal's trim (as loud as a Water note), the tone's gain, `vol` (a palm a little softer), and
 * softer the more animals call already (two calls together are never twice as loud).
 */
export function callPeak(name, ringing = 0, vol = 1, tone = 'gewoon') {
  const c = CALLS[name];
  if (!c) return 0;
  const v = Math.max(0, Math.min(1, Number(vol) || 0));
  return (c.trim * (LOOKS[tone] || LOOKS.gewoon).gain * v) / Math.sqrt(1 + Math.max(0, ringing));
}

/**
 * Which calls to fade when `name` starts at `now`, with voices [{ name, until, faded }]: the oldest while there would be
 * more than `cap`. { fade: [indexes], ringing: how many sound on }.
 */
export function planCall(voices, name, now, cap = CALL_VOICES) {
  const live = voices.map((v, k) => ({ ...v, k })).filter((v) => v.until > now && !v.faded);
  const fade = [];
  while (live.length >= cap) fade.push(live.shift().k);
  return { fade, ringing: live.length };
}

/**
 * How an animal moves while it calls, `age` s after the touch, for a call of `len` s: 0 at rest .. 1 at its height. It
 * lifts in over a third of a second, holds while the call sounds and settles over 0.6 s. Never a bounce or a shake.
 */
export function poseAt(age, len) {
  if (!(age >= 0)) return 0;
  const up = 0.32;
  if (age < up) return 0.5 - 0.5 * Math.cos((Math.PI * age) / up);
  if (age < len) return 1;
  const d = (age - len) / 0.6;
  return d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d);
}

/** How lit an animal is `age` s after a touch for a call of `len` s (0..1): in over 0.15 s, held, out over 1.2 s. */
export function glowAt(age, len) {
  if (!(age >= 0)) return 0;
  if (age < 0.15) return age / 0.15;
  if (age < len) return 1;
  return Math.max(0, Math.exp(-(age - len) / 0.4));
}
