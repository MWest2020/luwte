// Wind's model: long grass at dusk. Each blade is a soft spring (how far it bends, and how fast); a hand drawn across
// the grass bends the blades near it along its way, and sends a gust on ahead that bends them as it passes and fades;
// a touch or a switch press sends a small gust both ways. The blades sway back slowly and come to rest: then the scene
// sleeps. The idea (a swipe makes wind) comes from Bazibo's Rusttafel "Kleurenwind" (MWest2020/bazibo, MIT, same
// maker); this is Luwte's own code and picture: grass, no ribbons, no colours. Pure: no DOM, no clock;
// tests/unit/models.test.mjs.
//
// Reduced motion (the device's setting or Beweging "Stil"): nothing bends and no gust travels; the blades near a touch
// catch a little light where they stand and lose it again slowly.

export const GUST_SPEED = 170; // CSS px a second at speed 1
export const GUST_LIFE = 2.2; // s at speed 1
export const MAX_GUSTS = 6;
export const MAX_BEND = 0.75; // rad: a blade never folds over
export const STIFF = 7; // the spring: a blade swings back in about 2.4 s at speed 1
export const DAMP = 1.5;
export const LIT_DOWN = 0.35; // light per second a blade loses (reduced motion)
const REST = 0.002;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * A field of blades, each { x, y (its root), len, w, row, lean (its own slight lean, rad), seed (a seed head or 0) },
 * CSS px. `reach`: how far (CSS px) a gust or a hand bends the grass round it.
 */
export function createGrass(blades, reach = 150) {
  return {
    blades: blades.map((b, k) => ({ ...b, bend: 0, v: 0, lit: 0, give: 0.8 + ((k * 37) % 11) / 25 })),
    gusts: [],
    reach,
    t: 0,
  };
}

/** Where a blade is pushed: the middle of its length (a hand on the tips and one at the roots both reach it). */
const mid = (b) => ({ x: b.x + Math.sin(b.lean) * b.len * 0.5, y: b.y - b.len * 0.5 });

/** How strongly a push at (x, y) reaches blade b: 1 close by, fading smoothly to 0 at about 1.5 reach. */
function near(g, b, x, y) {
  const m = mid(b);
  const dx = (m.x - x) / g.reach;
  const dy = (m.y - y) / (g.reach * 1.6); // taller than wide: a gust runs through the whole height of the grass
  return Math.exp(-(dx * dx + dy * dy) * 1.4);
}

/**
 * A gust from (x, y): `dir` 1 to the right, -1 to the left, 0 both ways (two gusts); `strength` 0..1. The oldest gust
 * gives way when there are too many (it fades out, never cut off: its force is small by then).
 */
export function gust(g, x, y, dir = 0, strength = 1) {
  const s = clamp(strength, 0, 1);
  for (const d of dir ? [Math.sign(dir)] : [-1, 1]) g.gusts.push({ x0: x, y, dir: d, s: dir ? s : s * 0.7, age: 0 });
  while (g.gusts.length > MAX_GUSTS) g.gusts.shift();
}

/**
 * A hand moved by (dx, dy) to (x, y): the blades near it bend along the move at once (a hand through grass). In
 * reduced motion they catch light instead.
 */
export function brush(g, x, y, dx, reduced = false, strength = 1) {
  for (const b of g.blades) {
    const f = near(g, b, x, y) * strength;
    if (f < 0.02) continue;
    if (reduced) b.lit = Math.min(1, b.lit + f * Math.min(1, Math.abs(dx) / 40) * 0.5);
    else b.v += clamp(dx, -40, 40) * 0.035 * f * b.give;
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
  for (const q of g.gusts) q.age += dt * sp;
  g.gusts = g.gusts.filter((q) => q.age < GUST_LIFE);
  // in small steps: a spring is only steady when its step is short next to its swing
  const n = Math.max(1, Math.ceil((dt * sp) / (1 / 60)));
  const h = (dt * sp) / n;
  let moving = g.gusts.length > 0;
  for (const b of g.blades) {
    let f = 0;
    for (const q of g.gusts) {
      // reduced motion: the gust stays where it began and only lights the grass there
      const front = reduced ? q.x0 : q.x0 + q.dir * q.age * GUST_SPEED;
      const fade = 1 - q.age / GUST_LIFE;
      f += q.dir * q.s * fade * fade * near(g, b, front, q.y);
    }
    if (reduced) {
      b.bend = 0;
      b.v = 0;
      b.lit = clamp(b.lit + Math.abs(f) * dt * 0.8 - LIT_DOWN * dt, 0, 1);
      if (b.lit > 0) moving = true;
      continue;
    }
    b.lit = Math.max(0, b.lit - LIT_DOWN * dt);
    for (let k = 0; k < n; k++) {
      const a = -STIFF * b.bend - DAMP * b.v + f * 9 * b.give;
      b.v += a * h;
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
    if (b.lit > 0) moving = true;
  }
  return moving;
}

/** The tip of a blade (where it is drawn to): its lean plus its bend, a little shorter the more it bends. */
export function tipOf(b) {
  const a = b.lean + b.bend;
  return { x: b.x + Math.sin(a) * b.len, y: b.y - Math.cos(a) * b.len * (1 - Math.abs(b.bend) * 0.08), a };
}

/** The largest bend in the field (tests). */
export const maxBend = (g) => g.blades.reduce((m, b) => Math.max(m, Math.abs(b.bend)), 0);
