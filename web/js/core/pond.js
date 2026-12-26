// The pond's model: rings on touch, lily pads that rock as a ring passes, fish that drift towards a hand and turn away
// again. Adapted from Bazibo (MWest2020/bazibo, MIT, same maker), web/games/rusttafel/scenes.js at commit d647dbeb
// (`rng`, `createPond`, `pondTouch`, `pondStep`); see NOTICE. Changes for Luwte: fish are slow shadows (no colours, no
// eyes; their look is in js/scenes/water.js), their number and the pads' follow the carer's "Drukte", every speed is
// scaled by the carer's "Beweging", and the layout is Luwte's dusk pond. Pure: no DOM, no clock; tests/unit/models.test.mjs.
//
// Reduced motion (the device's setting or Beweging "Stil"): nothing travels; a ring appears and fades where it is, the
// fish stay where they are.

export const MAX_RINGS = 6;
export const RING_OUT = 0.5; // s: a ring over the cap fades out in this time
export const RING_LIFE = 3.2; // s at speed 1
export const RING_SPEED = 70; // CSS px a second at speed 1
export const NOTE_GAP = 0.34; // s between two notes of one hand: never more than 3 a second

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A small seeded random (the pond starts the same every time; tests). */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

// The default layout, in shares of the screen: lily pads [x, y, radius (share of sqrt(w*h)), turn] and where each fish
// shadow lives [x, y]. "weinig" uses the first three pads and the first two fish. The Water scene passes its own layout
// (landscape or portrait, in screen px).
const LAYOUT = {
  pads: [[0.69, 0.22, 0.062, 3.6], [0.235, 0.725, 0.068, -0.7], [0.765, 0.33, 0.038, 1.4], [0.56, 0.84, 0.05, 2.2], [0.12, 0.47, 0.04, 0.4]],
  fish: [[0.45, 0.55], [0.7, 0.62], [0.3, 0.38], [0.58, 0.4]],
};

/**
 * A new pond of w x h CSS px. `busy`: "weinig" (few things) or "meer". `place(x, y)` maps a layout point to the screen
 * (default: shares of w and h); `size` maps a pad's radius (default: a share of sqrt(w*h)).
 */
export function createPond(w, h, busy = 'weinig', seed = 7, layout = LAYOUT, place = (x, y) => ({ x: x * w, y: y * h }), size = (r) => r * Math.sqrt(w * h)) {
  const rand = rng(seed);
  const few = busy !== 'meer';
  const pads = layout.pads.slice(0, few ? 3 : 5).map(([fx, fy, fr, rot]) => ({ ...place(fx, fy), r: size(fr), rot, rock: 0, rv: 0 }));
  const fish = layout.fish.slice(0, few ? 2 : 4).map(([fx, fy]) => {
    const { x, y } = place(fx, fy);
    return { x, y, home: { x, y }, a: rand() * TAU, v: 0, s: (0.9 + rand() * 0.25) * clamp(Math.min(w, h) / 700, 0.6, 1.4), shy: 0, wob: rand() * TAU };
  });
  return { w, h, rings: [], pads, fish, t: 0 };
}

/** A touch on the pond: a ring at (x, y). Returns the note (0-9) its place gives, by height and side. */
export function pondTouch(p, x, y, big = false) {
  p.rings.push({ x, y, age: 0, big, out: 1 });
  // more than MAX_RINGS: the oldest fades out quickly (RING_OUT s), never vanishes at once
  const live = p.rings.filter((r) => !r.going);
  if (live.length > MAX_RINGS) live[0].going = true;
  while (p.rings.length > MAX_RINGS * 2) p.rings.shift();
  return Math.round(clamp(1 - y / p.h, 0, 1) * 6 + clamp(x / p.w, 0, 1) * 3);
}

/** How long a ring lives at a speed (slower rings live longer, so they still travel about as far). */
export const ringLife = (speed) => RING_LIFE / Math.max(0.4, speed);

/**
 * One step of the pond. dt s; hands: [{x, y}]; motion: { reduced, speed } (speed 1 = Normaal, about 0.6 = Langzaam).
 */
export function pondStep(p, dt, hands, motion = { reduced: false, speed: 1 }) {
  const { reduced } = motion;
  const sp = reduced ? 1 : motion.speed;
  const life = ringLife(sp);
  p.t += dt;
  for (const r of p.rings) {
    r.age += dt;
    if (r.going) r.out = Math.max(0, (r.out ?? 1) - dt / RING_OUT);
  }
  p.rings = p.rings.filter((r) => r.age < life && (r.out ?? 1) > 0);
  // a lily pad rocks a little as a ring's front passes under it
  for (const pad of p.pads) {
    if (!reduced) {
      for (const r of p.rings) {
        const front = r.age * RING_SPEED * sp;
        const d = Math.hypot(pad.x - r.x, pad.y - r.y);
        if (Math.abs(d - front) < pad.r * 0.5) pad.rv += 0.35 * dt * (1 - r.age / life);
      }
      pad.rv -= pad.rock * 2.2 * dt;
      pad.rv *= 1 - 1.4 * dt;
      pad.rock += pad.rv * dt * 5 * sp;
      pad.rock = clamp(pad.rock, -0.14, 0.14);
    } else {
      pad.rock = 0;
      pad.rv = 0;
    }
  }
  if (reduced) {
    for (const f of p.fish) f.v = 0;
    return;
  }
  const margin = 60;
  for (const f of p.fish) {
    // the nearest hand, if any: drift to it slowly; close by, turn away again for a while (shy)
    let target = null;
    let best = Infinity;
    for (const q of hands) {
      const d = Math.hypot(q.x - f.x, q.y - f.y);
      if (d < best) {
        best = d;
        target = q;
      }
    }
    f.shy = Math.max(0, f.shy - dt);
    let want;
    let speed;
    if (target && f.shy <= 0 && best > 90) {
      want = Math.atan2(target.y - f.y, target.x - f.x);
      speed = 34;
    } else if (target && best <= 90) {
      if (f.shy <= 0) f.shy = 2.8;
      want = Math.atan2(f.y - target.y, f.x - target.x);
      speed = 28;
    } else {
      // wander slowly round its home
      f.wob += dt * 0.35;
      want = Math.atan2(f.home.y - f.y, f.home.x - f.x) + Math.sin(f.wob) * 1.3;
      speed = 12;
    }
    speed *= sp;
    const da = ((((want - f.a + Math.PI) % TAU) + TAU) % TAU) - Math.PI; // the turn the short way round
    f.a += clamp(da, -1.0 * dt * sp, 1.0 * dt * sp);
    f.v += (speed - f.v) * clamp(dt * 0.9, 0, 1);
    f.x = clamp(f.x + Math.cos(f.a) * f.v * dt, margin, p.w - margin);
    f.y = clamp(f.y + Math.sin(f.a) * f.v * dt, margin, p.h - margin);
  }
}

/** Whether the pond still moves (else the loop may sleep): rings alive, or fish not yet at rest. */
export function pondMoving(p, motion) {
  if (p.rings.length) return true;
  if (motion.reduced) return false;
  return true; // fish wander slowly all the time (cheap: a few sprites)
}
