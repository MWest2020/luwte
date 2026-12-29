// Klank: the model of Luwte's first Bazibo activity. Its idea comes from Bazibo's Piano and Drums free play
// (MWest2020/bazibo, MIT, same maker; web/games/piano/piano.js: a finger that slides from key to key plays each key it
// comes to, every finger its own key; web/games/drums/sound.js: one voice per pad, a new hit on a pad chokes its tail,
// a limiter before the clipper). The code is Luwte's own; see NOTICE.
//
// A row of tone bars (klankstaven) over the whole screen: the screen is cut into as many areas as there are bars, so a
// touch anywhere plays the bar of its area (nothing misses). Low to high from left to right (landscape) or from the
// bottom up (portrait). One calm scale (C major pentatonic), so any notes together sound good. Nothing is scored and
// nothing fails. Pure; tests/unit/klank.test.mjs.
import { CALM_SCALE } from './scale.js';

/** The calm scale's steps the bars play: five (Drukte Weinig) or seven (Meer). */
export const KLANK_STEPS = Object.freeze({ 5: Object.freeze([2, 3, 4, 5, 6]), 7: Object.freeze([1, 2, 3, 4, 5, 6, 7]) });
/** CSS px: an area is never narrower than this (a large target; with fewer bars on a small screen). */
export const KLANK_MIN = 120;
/** CSS px: a sliding finger plays the next bar once it is this far into that bar's area (no flutter on a border). */
export const KLANK_EDGE = 14;

/**
 * How many bars: five, seven at Drukte Meer where there is room for seven areas of KLANK_MIN px (else five), fewer
 * than five only where there is no room for five. Never six: the bars' notes and tones are made for five and seven.
 */
export function barCount(w, h, busy = 'weinig') {
  const room = Math.floor(Math.max(w, h) / KLANK_MIN);
  if (busy === 'meer' && room >= 7) return 7;
  return Math.max(3, Math.min(5, room));
}

/** The notes (Hz) of n bars, low to high (5 or 7: those; fewer: the lowest of the five; six: the lowest of the seven). */
export function notesOf(n) {
  const steps = n >= 6 ? KLANK_STEPS[7].slice(0, n) : KLANK_STEPS[5].slice(0, n);
  return steps.map((k) => CALM_SCALE[k]);
}

// ---------- the bars' colours ----------
// Clay, ochre, sage, slate blue, heather (seven: with sand and a grey teal between), each made as light as it must be
// for its place: the bars get lighter with the pitch in what the eye sees (luminance, not HSL lightness), and in grey
// too (Kleuren: Grijs is a grayscale filter, which weighs the sRGB values: GREY below), each a clear step from the next.
const HUES = { 5: [14, 40, 96, 206, 276], 7: [14, 32, 48, 96, 170, 210, 276] };
const SATS = { 5: [30, 32, 24, 30, 26], 7: [30, 32, 30, 24, 22, 30, 26] };
/** The grey value (0..1, luminance) of the lowest and the highest bar: normal contrast, and high contrast. */
export const BAR_Y = Object.freeze({ normaal: Object.freeze([0.16, 0.56]), hoog: Object.freeze([0.16, 0.64]) });

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** [r, g, b] 0..255 of hsl(h, s%, l%). */
export function hslRgb(h, s, l) {
  const S = s / 100;
  const L = l / 100;
  const a = S * Math.min(L, 1 - L);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}
/** The luminance of a colour once Grijs (CSS grayscale(1)) has made it grey. */
export const GREY = ([r, g, b]) => lin((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);

/** The bars' colours: [{ h, s, l }] (HSL, l in %), low to high, for n bars in contrast 'normaal' or 'hoog'. */
export function barColours(n, contrast = 'normaal') {
  const hues = n >= 6 ? HUES[7].slice(0, n) : HUES[5].slice(0, n);
  const sats = n >= 6 ? SATS[7].slice(0, n) : SATS[5].slice(0, n);
  const [y0, y1] = BAR_Y[contrast === 'hoog' ? 'hoog' : 'normaal'];
  return hues.map((h, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    // evenly spaced in contrast ratio: each bar the same step lighter than the one before
    const want = (y0 + 0.05) * ((y1 + 0.05) / (y0 + 0.05)) ** t - 0.05;
    let lo = 0;
    let hi = 100;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      if (GREY(hslRgb(h, sats[i], mid)) < want) lo = mid;
      else hi = mid;
    }
    return { h, s: sats[i], l: Math.round(((lo + hi) / 2) * 10) / 10 };
  });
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
export const KLANK_PEAK = 0.07; // (a Water note peaks at about 0.08, a Licht note at 0.05: a bar is no louder than Water)
export const KLANK_SUM = 0.32;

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

// ---------- a hand sliding over the bars ----------

/**
 * A hand that slides (or trembles) over the bars: whether its move to (x, y) at t (s) plays a bar now. `h` is the
 * hand's own state, changed in place: { bar, prev, dir, at, ax, ay } (the bar it plays, the one it came from, the way it
 * went, when and where it last played). `slide` is the profile's touch slide (px, gate.js: how far a tremor goes). Rules:
 * - the next bar plays once the hand is max(KLANK_EDGE, 0.6 x slide) px into its area;
 * - not more than one bar in SLIDE_GAP s from one hand when it turns (a tremor); a hand that keeps going the same way
 *   plays every bar it comes to, however fast;
 * - back to the bar it just came from only after BACK_GAP s and once it moved far from where it last played: a
 *   tremor over a border plays one note, never a trill; a real slide back plays. Further: 1.5 x slide px (a tremor
 *   of the size the carer set, from one side to the other, stays one note).
 * Returns the bar to play, or -1.
 */
export const SLIDE_GAP = 0.12;
export const BACK_GAP = 0.35;
export function slideStep(bars, h, x, y, t, slide = 40) {
  const s = Math.max(40, Number(slide) || 40);
  // (never more than the bars allow: on a narrow area the margins shrink, so a deliberate slide still plays)
  const span = bars.length ? Math.min(bars[0].area.w, bars[0].area.h) : 120;
  const j = slideTo(bars, h.bar ?? -1, x, y, Math.min(Math.max(KLANK_EDGE, 0.6 * s), span * 0.35));
  if (j === h.bar || j < 0) return -1;
  const dir = Math.sign(j - h.bar);
  if (t - h.at < SLIDE_GAP && dir !== h.dir) return -1;
  if (j === h.prev && (t - h.at < BACK_GAP || Math.hypot(x - h.ax, y - h.ay) < Math.min(1.5 * s, span * 0.75))) return -1;
  h.prev = h.bar;
  h.dir = dir;
  h.bar = j;
  h.at = t;
  h.ax = x;
  h.ay = y;
  return j;
}

/** How bright a struck bar is `age` s after the strike (0..1): it comes in over `rise` s and fades over two seconds. */
export function glowAt(age, rise = 0.08) {
  if (age < 0) return 0;
  if (age < rise) return age / rise;
  return Math.exp(-(age - rise) / 0.75);
}
