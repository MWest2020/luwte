// Klank: the model of Luwte's first Bazibo activity. Its idea comes from Bazibo's Piano and Drums free play
// (MWest2020/bazibo, MIT, same maker; web/games/piano/piano.js: a finger that slides from key to key plays each key it
// comes to, every finger its own key; web/games/drums/sound.js: one voice per pad, a new hit on a pad chokes its tail,
// a limiter before the clipper). The code is Luwte's own; see NOTICE.
//
// A row of tone bars (klankstaven) over the whole screen: the screen is cut into as many areas as there are bars, so a
// touch anywhere plays the bar of its area (nothing misses). Low to high from left to right (landscape) or from the
// bottom up (portrait). One calm scale (C major pentatonic), so any notes together sound good. Nothing is scored and
// nothing fails. Pure; tests/unit/klank.test.mjs.
import { CALM_SCALE } from '../audio.js';

/** The calm scale's steps the bars play: five (Drukte Weinig) or seven (Meer). */
export const KLANK_STEPS = Object.freeze({ 5: Object.freeze([2, 3, 4, 5, 6]), 7: Object.freeze([1, 2, 3, 4, 5, 6, 7]) });
/** CSS px: an area is never narrower than this (a large target; with fewer bars on a small screen). */
export const KLANK_MIN = 120;
/** CSS px: a sliding finger plays the next bar once it is this far into that bar's area (no flutter on a border). */
export const KLANK_EDGE = 14;

/** How many bars: five, seven at Drukte Meer, fewer where the screen is too small for areas of KLANK_MIN px. */
export function barCount(w, h, busy = 'weinig') {
  const want = busy === 'meer' ? 7 : 5;
  const long = Math.max(w, h);
  return Math.max(3, Math.min(want, Math.floor(long / KLANK_MIN)));
}

/** The notes (Hz) of n bars, low to high (n of 5 or 7: those; fewer: the lowest of the five). */
export function notesOf(n) {
  const steps = n >= 7 ? KLANK_STEPS[7] : KLANK_STEPS[5].slice(0, n);
  return steps.map((k) => CALM_SCALE[k]);
}

/**
 * The bars on a screen of w x h CSS px: [{ i, f, area: { x, y, w, h }, bar: { x, y, w, h }, cx, cy }], i = 0 the lowest.
 * Landscape: areas are columns from left to right; portrait: rows from the bottom up. A bar lies in the middle of its
 * area, shorter as it goes higher (as on a metallophone).
 */
export function layoutBars(w, h, busy = 'weinig') {
  const n = barCount(w, h, busy);
  const notes = notesOf(n);
  const land = w >= h;
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    let area;
    let bar;
    if (land) {
      const aw = w / n;
      area = { x: i * aw, y: 0, w: aw, h };
      const bw = Math.min(aw * 0.6, 150);
      const bh = h * (0.84 - 0.24 * t);
      bar = { x: area.x + (aw - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
    } else {
      const ah = h / n;
      area = { x: 0, y: h - (i + 1) * ah, w, h: ah };
      const bh = Math.min(ah * 0.6, 150);
      const bw = w * (0.9 - 0.22 * t);
      bar = { x: (w - bw) / 2, y: area.y + (ah - bh) / 2, w: bw, h: bh };
    }
    out.push({ i, f: notes[i], area, bar, cx: area.x + area.w / 2, cy: area.y + area.h / 2 });
  }
  return out;
}

const inside = (a, x, y, m = 0) => x >= a.x + m && x < a.x + a.w - m && y >= a.y + m && y < a.y + a.h - m;

/** The bar whose area holds (x, y); a point off the screen goes to the nearest area (a touch never misses). */
export function barAt(bars, x, y) {
  if (!bars.length) return -1;
  let best = 0;
  let d = Infinity;
  for (const b of bars) {
    if (inside(b.area, x, y)) return b.i;
    const dx = Math.max(b.area.x - x, 0, x - (b.area.x + b.area.w));
    const dy = Math.max(b.area.y - y, 0, y - (b.area.y + b.area.h));
    const e = Math.hypot(dx, dy);
    if (e < d) {
      d = e;
      best = b.i;
    }
  }
  return best;
}

/**
 * A hand on bar `cur` moved to (x, y): the bar it plays now. It changes only once the hand is KLANK_EDGE px into the
 * next area, so a finger resting on a border (or trembling there) does not play two bars over and over.
 */
export function slideTo(bars, cur, x, y, edge = KLANK_EDGE) {
  const next = barAt(bars, x, y);
  if (next === cur || cur < 0 || !bars[cur]) return next;
  const a = bars[next].area;
  // (only the edge towards the old bar counts: a bar at the screen's edge has no margin to its outer side)
  const land = bars.length < 2 || bars[1].area.x > bars[0].area.x;
  const into = land ? (next > cur ? x - a.x : a.x + a.w - x) : next > cur ? a.y + a.h - y : y - a.y;
  return into >= edge ? next : cur;
}

/**
 * How Klank sounds and shows, from the profile's settings (the presets set these): 'zacht' when Beweging is Stil
 * (Prikkelarm: a round tone with a slow start, no rings), 'rijk' at Drukte Meer (Prikkelrijk: seven bars, a fuller tone
 * with a little room, two rings), else 'gewoon'.
 */
export function toneOf(c = {}) {
  if (c.motion === 'stil') return 'zacht';
  if (c.busy === 'meer') return 'rijk';
  return 'gewoon';
}

/**
 * The three tones. attack and decay in s (decay: the time constant of the fade), gain relative to 'gewoon', partials
 * [ratio, level, decay factor], room: how much goes into the soft echo, rings: how many rings a strike sends out, glow:
 * how bright a struck bar becomes (0..1), rise: how long its light takes to come (s).
 */
export const TONES = Object.freeze({
  zacht: Object.freeze({ attack: 0.05, decay: 0.9, gain: 0.8, partials: [[1, 1, 1], [2, 0.08, 0.5]], room: 0, rings: 0, glow: 0.5, rise: 0.25 }),
  gewoon: Object.freeze({ attack: 0.012, decay: 0.8, gain: 1, partials: [[1, 1, 1], [2, 0.12, 0.45], [3.98, 0.05, 0.12]], room: 0, rings: 1, glow: 0.8, rise: 0.08 }),
  rijk: Object.freeze({ attack: 0.01, decay: 0.9, gain: 1, partials: [[1, 1, 1], [1.004, 0.35, 1], [2, 0.16, 0.5], [3.98, 0.07, 0.14]], room: 0.28, rings: 2, glow: 1, rise: 0.06 }),
});

/** At most this many bars ring at once; a new one past it fades the oldest out (never a pile of tails). */
export const KLANK_VOICES = 8;
/**
 * The loudest a single strike may be (the voice's peak gain before the master level, all its partials together: they
 * share it), and all voices together at the worst moment (KLANK_VOICES struck at once, at full strength).
 */
export const KLANK_PEAK = 0.1; // (Water's and Licht's notes peak at about 0.06: a bar is a little louder, it is the activity)
export const KLANK_SUM = 0.45;

/**
 * The peak of a new strike while `ringing` others still sound: softer the more there are, so ten fingers together are
 * never ten times as loud. `vol` 0..1 (a palm or a slide a little softer).
 */
export function klankPeak(ringing, vol = 1, tone = 'gewoon') {
  const t = TONES[tone] || TONES.gewoon;
  const v = Math.max(0, Math.min(1, Number(vol) || 0));
  return (KLANK_PEAK * t.gain * v) / Math.sqrt(1 + Math.max(0, ringing));
}

/**
 * Which voices to fade when bar `bar` is struck at `now`: { choke: [indexes into voices], ringing } with voices
 * [{ bar, until }]: the bar's own voice (one voice per bar, as one pad of a drum kit), and the oldest ones while there
 * would be more than `cap` (ringing: how many sound on).
 */
export function planVoice(voices, bar, now, cap = KLANK_VOICES) {
  const live = voices.map((v, k) => ({ ...v, k })).filter((v) => v.until > now && !v.choked);
  const choke = live.filter((v) => v.bar === bar).map((v) => v.k);
  const rest = live.filter((v) => v.bar !== bar);
  while (rest.length >= cap) choke.push(rest.shift().k);
  return { choke, ringing: rest.length };
}

/** How bright a struck bar is `age` s after the strike (0..1): it comes in over `rise` s and fades over two seconds. */
export function glowAt(age, rise = 0.08) {
  if (age < 0) return 0;
  if (age < rise) return age / rise;
  return Math.exp(-(age - rise) / 0.75);
}
