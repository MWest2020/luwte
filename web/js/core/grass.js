// Wind's model: long grass at dusk. Each blade is a soft spring (how far it bends, and how fast); a hand drawn across
// the grass bends the blades near it along its way, and sends a gust on ahead that bends them as it passes and fades;
// a touch or a switch press sends a small gust both ways. The blades bow and come back in one slow sway, then rest:
// the scene sleeps. The idea (a swipe makes wind) comes from Bazibo's Rusttafel "Kleurenwind" (MWest2020/bazibo, MIT,
// same maker); this is Luwte's own code and picture: grass, no ribbons, no colours. Pure: no DOM, no clock;
// tests/unit/models.test.mjs.
//
// v3 (Mark, 28 Dec 2026: "Wind-scène mag er iets langzaam veranderen in de wind"): with `motion.breeze` a light wind is
// always there, in long slow swells that come and go (`swell`): every blade leans a little with it (`air`, apart from
// `bend`, which is what a hand or a gust did), and a soft wave runs through the field. Without it (the tests of the
// touch alone, and reduced motion) the grass rests when nothing touches it.
//
// Reduced motion (the device's setting or Beweging "Stil", and the session's end): nothing bends and no gust travels
// (grass still bent eases straight over a second or two, never a jump); the blades near a touch slowly catch a little
// light where they stand and slowly lose it again.

export const GUST_SPEED = 170; // CSS px a second at speed 1
export const GUST_LIFE = 2.2; // s at speed 1
export const MAX_GUSTS = 6; // more: the oldest fades out fast (never cut off)
export const MAX_BEND = 0.75; // rad: a blade never folds over
export const MAX_SWING = 1.2; // rad a second: a fast hand never whips the grass
export const STIFF = 4; // the spring: a blade bows with a gust and comes back in one slow sway (about 3 s at speed 1)
export const DAMP = 2.8; // damping ratio 0.7: one small soft overshoot, no whipping back and forth
export const LIT_UP = 0.6; // light per second a blade gains at most (reduced motion): never a flash
export const LIT_DOWN = 0.3; // and loses
export const AIR_MAX = 0.11; // rad: how far the breeze alone leans a blade at most
const REST = 0.002;

/** How strong the breeze is at time t (s), 0..1: long slow swells that come and go, never a sudden gust. */
export function swell(t) {
  const a = 0.5 + 0.5 * Math.sin(t * 0.13 + 0.9 * Math.sin(t * 0.041));
  return clamp(a * a + 0.16 * a * Math.sin(t * 0.31 + 2), 0, 1);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * A field of blades, each { x, y (its root), len, w, lean (its own slight lean, rad), arch (its resting curve, rad) },
 * CSS px. `reach`: how far (CSS px) across a gust or a hand bends the grass round it.
 */
export function createGrass(blades, reach = 150) {
  return {
    blades: blades.map((b, k) => ({ arch: 0, ...b, bend: 0, v: 0, air: 0, lit: 0, want: 0, give: 0.8 + ((k * 37) % 11) / 25 })),
    gusts: [],
    reach,
    t: 0,
    wind: 0, // the breeze's own clock (it slows with the carer's Beweging and with the session's end)
  };
}

/**
 * How strongly a push at (x, y) reaches blade b: 1 close by, fading smoothly to 0 at about 1.5 reach across. Measured
 * to the blade's middle; up and down it reaches far (a gust runs through the whole height of the grass).
 */
function near(g, b, x, y) {
  const dx = (b.x + Math.sin(b.lean) * b.len * 0.5 - x) / g.reach;
  const dy = (b.y - b.len * 0.5 - y) / (g.reach * 2.5);
  return Math.exp(-(dx * dx + dy * dy) * 1.4);
}

/**
 * A gust from (x, y): `dir` 1 to the right, -1 to the left, 0 both ways (two gusts); `strength` 0..1. When there are
 * too many, the oldest fade out fast.
 */
export function gust(g, x, y, dir = 0, strength = 1) {
  const s = clamp(strength, 0, 1);
  for (const d of dir ? [Math.sign(dir)] : [-1, 1]) g.gusts.push({ x0: x, y, dir: d, s: dir ? s : s * 0.7, age: 0, fast: false });
  const live = g.gusts.filter((q) => !q.fast);
  for (let i = 0; i < live.length - MAX_GUSTS; i++) live[i].fast = true;
}

/**
 * A hand moved by dx (CSS px) to (x, y): the blades near it bend along the move (a hand through grass), never faster
 * than MAX_SWING. In reduced motion they are to catch light instead (they gain it slowly, in grassStep).
 */
export function brush(g, x, y, dx, reduced = false, strength = 1, dy = 0) {
  const part = Math.min(40, Math.abs(dy)); // a hand moving up or down parts the grass: each side leans away from it
  for (const b of g.blades) {
    const f = near(g, b, x, y) * strength;
    if (f < 0.02) continue;
    if (reduced) b.want = Math.min(1, b.want + f * Math.min(1, Math.hypot(dx, dy) / 40) * 0.5);
    else {
      const push = clamp(dx, -40, 40) + (b.x >= x ? 1 : -1) * part * 0.6;
      b.v = clamp(b.v + push * 0.03 * f * b.give, -MAX_SWING, MAX_SWING);
    }
  }
}

/**
 * One step: the gusts travel and fade, every blade swings on its spring. dt s; motion: { reduced, speed }. Returns
 * whether anything still moves (else the scene can sleep).
 */
export function grassStep(g, dt, motion = { reduced: false, speed: 1 }) {
  const reduced = motion.reduced;
  const sp = reduced ? 1 : Math.max(0.2, motion.speed);
  g.t += dt;
  let keep = 0;
  for (const q of g.gusts) {
    q.age += dt * sp * (q.fast ? 4 : 1);
    if (q.age < GUST_LIFE) g.gusts[keep++] = q;
  }
  g.gusts.length = keep;
  // in small steps: a spring is only steady when its step is short next to its swing
  const n = Math.max(1, Math.ceil((dt * sp) / (1 / 60)));
  const h = (dt * sp) / n;
  let moving = keep > 0;
  const breeze = !!motion.breeze && !reduced;
  if (breeze) g.wind += dt * sp;
  const sw = breeze ? swell(g.wind) : 0;
  for (let i = 0; i < g.blades.length; i++) {
    const b = g.blades[i];
    // the breeze: a lean that swells and fades, a slow wave through the field, and each blade's own small flutter
    const air = breeze ? ((0.014 + 0.07 * sw) * (0.55 + 0.45 * Math.sin(b.x / 240 - g.wind * 0.75)) + 0.006 * Math.sin(g.wind * 1.3 + i * 1.7)) * b.give : 0;
    if (b.air !== air) {
      b.air = Math.abs(air - b.air) < 0.0004 ? air : clamp(b.air + (air - b.air) * Math.min(1, dt * 2), -AIR_MAX, AIR_MAX);
      moving = true;
    }
    let f = 0;
    let light = 0; // reduced motion: how much gust reaches the blade, whichever way (two gusts from one touch add up)
    for (const q of g.gusts) {
      // reduced motion: the gust stays where it began and only lights the grass there
      const front = reduced ? q.x0 : q.x0 + q.dir * q.age * GUST_SPEED;
      const fade = 1 - q.age / GUST_LIFE;
      const k = q.s * fade * fade * near(g, b, front, q.y);
      f += q.dir * k;
      light += k;
    }
    // light: the blade wants some (a touch, a gust), gains it slowly and loses it slowly
    b.want = clamp(Math.max(b.want - LIT_DOWN * dt, reduced && light > 0.01 ? light * 1.5 : 0), 0, 1);
    const lit0 = b.lit;
    b.lit = b.want > b.lit ? Math.min(b.want, b.lit + LIT_UP * dt) : Math.max(b.want, b.lit - LIT_DOWN * dt);
    if (b.lit > 0 || b.lit !== lit0) moving = true;
    if (reduced) {
      // nothing swings; grass still bent (the end came, or the carer chose Stil) eases straight
      b.v = 0;
      if (b.bend) {
        b.bend *= Math.max(0, 1 - dt * 2);
        if (Math.abs(b.bend) < REST) b.bend = 0;
        else moving = true;
      }
      continue;
    }
    for (let k = 0; k < n; k++) {
      const a = -STIFF * b.bend - DAMP * b.v + f * 6 * b.give;
      b.v = clamp(b.v + a * h, -MAX_SWING, MAX_SWING);
      b.bend += b.v * h;
    }
    if (Math.abs(b.bend) > MAX_BEND) {
      b.bend = Math.sign(b.bend) * MAX_BEND;
      b.v *= 0.5;
    }
    if (Math.abs(b.bend) < REST && Math.abs(b.v) < REST && !f) {
      b.bend = 0;
      b.v = 0;
    } else moving = true;
  }
  return moving;
}

/** The tip of a blade: its lean, resting curve, bend and the breeze, a little shorter the more it bends. */
export function tipOf(b) {
  const bow = b.bend + (b.air || 0);
  const a = b.lean + (b.arch || 0) + bow;
  return { x: b.x + Math.sin(a) * b.len, y: b.y - Math.cos(a) * b.len * (1 - Math.abs((b.arch || 0) + bow) * 0.08), a };
}

/** The largest bend in the field (tests). */
export const maxBend = (g) => g.blades.reduce((m, b) => Math.max(m, Math.abs(b.bend)), 0);
