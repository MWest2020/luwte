// The pond's model: rings on touch, lily pads that rock as a ring passes and dip, turn and drift a little when they
// are touched, fish that drift towards a hand, come up slowly beside a resting one (and now and then by themselves) and
// slip away from a fast one, and reeds that sway. Adapted from Bazibo (MWest2020/bazibo, MIT, same maker), web/games/rusttafel/scenes.js at commit d647dbeb
// (`rng`, `createPond`, `pondTouch`, `pondStep`); see NOTICE. Changes for Luwte: fish are slow shadows (no colours, no
// eyes; their look is in js/scenes/water.js), their number and the pads' follow the carer's "Drukte", every speed is
// scaled by the carer's "Beweging", and the layout is Luwte's dusk pond. Pure: no DOM, no clock; tests/unit/models.test.mjs.
//
// v3 (Mark, 28 Dec 2026: "Leliebladen doen niets. Visjes mogen iets meer interacteren, misschien zelf langzaam naar
// boven komen. Riet mag bewegen."): `padTouch`, the pads' dip, turn and drift, the fish's `rise` and `dart`, their own
// surfacing with a small ring (`blips`), and the reeds (`createReeds`, `reedPush`, `reedsStep`) are Luwte's own.
//
// Reduced motion (the device's setting or Beweging "Stil"): nothing travels; a ring appears and fades where it is, the
// fish stay where they are, a touched pad only catches a little light (`lit`), the reeds stand still.

export const MAX_RINGS = 6;
export const RING_OUT = 0.5; // s: a ring over the cap fades out in this time
export const RING_LIFE = 3.2; // s at speed 1
export const RING_SPEED = 70; // CSS px a second at speed 1
export const NOTE_GAP = 0.34; // s between two notes of one hand: never more than 3 a second
export const PAD_SPIN = 0.6; // rad a second at most: a touched pad turns slowly
export const PAD_DRIFT = 26; // CSS px: a pad never floats further from its place
export const LIT_UP = 1.2; // light per second a touched pad gains at most (never a flash)
export const LIT_DOWN = 0.4; // and loses
export const REST = 0.6; // s a hand lies still before the fish come up beside it
export const NEAR = 105; // CSS px: this close to a hand a fish circles it instead of coming closer
export const ORBIT = 95; // CSS px: the circle a fish swims round a resting hand
export const RISE_UP = 0.42; // per second: a fish comes up in two to three seconds
export const RISE_DOWN = 0.9; // and sinks faster
export const DART_SPEED = 520; // CSS px a second (real travel, touch.js handPace): a hand faster than this, close by, makes the fish slip away
export const DART_REACH = 230; // CSS px
export const DART_TIME = 1.6; // s a fish swims away
export const FISH_MAX = 104; // CSS px a second at speed 1: a fish slipping away never shoots off
export const BLIP_LIFE = 2.4; // s: the small ring a fish leaves when it touches the surface
export const MAX_BLIPS = 4;
export const REED_MAX = 0.24; // rad: a reed never bends further
export const PAD_HELD = 0.34; // how deep a pad lies while a finger stays on it
export const FISH_APART = 64; // CSS px: fish keep about this far from each other
export const REED_SWING = 0.8; // rad a second at most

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
  const pads = layout.pads.slice(0, few ? 3 : 5).map(([fx, fy, fr, rot]) => {
    const at = place(fx, fy);
    return { ...at, home: { ...at }, r: size(fr), rot, rock: 0, rv: 0, spin: 0, sv: 0, dip: 0, dv: 0, vx: 0, vy: 0, lit: 0, want: 0 };
  });
  const fish = layout.fish.slice(0, few ? 2 : 4).map(([fx, fy], k) => {
    const { x, y } = place(fx, fy);
    const f = { x, y, home: { x, y }, a: rand() * TAU, v: 0, s: (0.9 + rand() * 0.25) * clamp(Math.min(w, h) / 700, 0.6, 1.4), wob: rand() * TAU };
    // rise 0..1: how near the surface it is; dart: s it still swims away; next: s until it comes up by itself
    // each swims its own circle round a resting hand, one further out than the next, all the same way round
    return { ...f, rise: 0, dart: 0, from: { x, y }, side: 1, orbit: (ORBIT + k * 46) * clamp(Math.min(w, h) / 700, 0.6, 1.2), next: 7 + k * 5 + rand() * 6, up: 0, kissed: false };
  });
  return { w, h, rings: [], blips: [], pads, fish, t: 0, rand };
}

/**
 * A touch at (x, y) on a lily pad (or none): it dips under the finger, turns slowly (to the side it was touched on),
 * floats a little away and comes back, and catches a little light. Returns the pad, or null.
 */
export function padTouch(p, x, y, strength = 1) {
  let hit = null;
  for (const pad of p.pads) {
    const dx = x - pad.x;
    const dy = y - pad.y;
    const d = Math.hypot(dx, dy);
    if (d > pad.r * 1.08 || (hit && d > Math.hypot(x - hit.x, y - hit.y))) continue;
    hit = pad;
  }
  if (!hit) return null;
  const dx = x - hit.x;
  const dy = y - hit.y;
  const d = Math.hypot(dx, dy) || 1;
  const off = Math.min(1, d / hit.r);
  hit.dv += 2.2 * strength;
  hit.rv += 0.2 * strength;
  hit.sv = clamp(hit.sv + (dx >= 0 ? 1 : -1) * (0.25 + 0.3 * off) * strength, -PAD_SPIN, PAD_SPIN);
  hit.vx -= (dx / d) * 16 * off * strength;
  hit.vy -= (dy / d) * 16 * off * strength;
  hit.want = Math.max(hit.want, strength);
  return hit;
}

/** The point nearest to (px, py) on the way from a to b ({ x, y }). */
function nearestOn(a, b, px, py) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const u = l2 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0;
  return { x: a.x + dx * u, y: a.y + dy * u };
}

/**
 * How firmly a pad is held, 0..1: the strongest `press` of the hands on it (a hand's `press` is 1 unless it says
 * otherwise: 0 or false for a switch's pull, which is no finger; less after the session's end).
 */
function heldBy(pad, hands) {
  let m = 0;
  for (const q of hands) {
    if (Math.hypot(q.x - pad.x, q.y - pad.y) >= pad.r * 1.08) continue;
    m = Math.max(m, q.press === undefined ? 1 : Number(q.press) || 0);
  }
  return m;
}

/** A small ring where a fish touches the surface. */
function blip(p, x, y) {
  p.blips.push({ x, y, age: 0 });
  while (p.blips.length > MAX_BLIPS) p.blips.shift();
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
  for (const b of p.blips) b.age += dt;
  p.blips = p.blips.filter((b) => b.age < BLIP_LIFE);
  for (const pad of p.pads) {
    // the light a touched pad catches: slowly up, slowly down (also with reduced motion: it is all a pad does then)
    pad.want = Math.max(0, pad.want - LIT_DOWN * dt);
    pad.lit = pad.want > pad.lit ? Math.min(pad.want, pad.lit + LIT_UP * dt) : Math.max(pad.want, pad.lit - LIT_DOWN * dt);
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
      // in small steps (springs): the dip under a finger, the slow turn, the drift away and back
      // a finger that stays on the pad keeps it down a little and softly lit, for as long as it stays
      const held = heldBy(pad, hands);
      if (held) pad.want = Math.max(pad.want, 0.7 * held);
      const level = PAD_HELD * held;
      const n = Math.max(1, Math.ceil(dt / (1 / 30)));
      const h = dt / n;
      for (let k = 0; k < n; k++) {
        pad.dv += (-6 * (pad.dip - level) - 3 * pad.dv) * h;
        pad.dip = clamp(pad.dip + pad.dv * h * sp, 0, 1);
        if (pad.dip === 0 && pad.dv < 0) pad.dv = 0;
        pad.sv *= Math.exp(-0.5 * h);
        pad.spin += pad.sv * h * sp;
        pad.vx += (-0.8 * (pad.x - pad.home.x) - 1.3 * pad.vx) * h;
        pad.vy += (-0.8 * (pad.y - pad.home.y) - 1.3 * pad.vy) * h;
        pad.x += pad.vx * h * sp;
        pad.y += pad.vy * h * sp;
      }
      const ox = pad.x - pad.home.x;
      const oy = pad.y - pad.home.y;
      const o = Math.hypot(ox, oy);
      if (o > PAD_DRIFT) {
        pad.x = pad.home.x + (ox / o) * PAD_DRIFT;
        pad.y = pad.home.y + (oy / o) * PAD_DRIFT;
        pad.vx *= 0.5;
        pad.vy *= 0.5;
      }
    } else {
      pad.want = Math.max(pad.want, 0.7 * heldBy(pad, hands));
      pad.rock = 0;
      pad.rv = 0;
      pad.dv = 0;
      pad.dip = Math.max(0, pad.dip - dt);
      pad.sv = 0;
      pad.vx = 0;
      pad.vy = 0;
    }
  }
  if (reduced) {
    for (const f of p.fish) {
      f.v = 0;
      f.dart = 0;
    }
    return;
  }
  const margin = 60;
  for (const f of p.fish) {
    // the nearest hand, if any
    let target = null;
    let best = Infinity;
    for (const q of hands) {
      const d = Math.hypot(q.x - f.x, q.y - f.y);
      if (d < best) {
        best = d;
        target = q;
      }
    }
    const still = target ? (target.still ?? Infinity) : 0; // s the hand has rested ({x, y} alone: a resting hand)
    f.dart = Math.max(0, f.dart - dt * sp);
    // a fast hand that is close, or has just passed close by (`was`: where it was a moment ago; all the way between counts)
    if (f.dart <= 0) {
      for (const q of hands) {
        if ((q.speed ?? 0) <= DART_SPEED) continue;
        const near = nearestOn(q.was || q, q, f.x, f.y);
        if (Math.hypot(near.x - f.x, near.y - f.y) >= DART_REACH) continue;
        f.dart = DART_TIME;
        f.from = { x: near.x, y: near.y };
        break;
      }
    }
    let want;
    let speed;
    let turn = 1;
    let quick = 0.9;
    let rise = 0;
    if (f.dart > 0) {
      // a fast hand close by: it slips away and down, quicker than it came but never shooting off, and slows again
      want = Math.atan2(f.y - f.from.y, f.x - f.from.x);
      speed = 30 + (FISH_MAX - 30) * (f.dart / DART_TIME);
      turn = 2.6;
      quick = 3;
      f.up = 0;
    } else if (target && best > NEAR + (f.orbit - ORBIT)) {
      // drift to the hand slowly
      want = Math.atan2(target.y - f.y, target.x - f.x);
      speed = still > REST ? 52 : 34; // to a hand that waits for it a little sooner
      rise = still > REST && best < NEAR * 2.6 ? 0.6 : 0;
    } else if (target) {
      // beside the hand: swim a slow circle round it, and come up to the surface while it rests
      const a = Math.atan2(f.y - target.y, f.x - target.x) + f.side * 0.9;
      want = Math.atan2(target.y + Math.sin(a) * f.orbit - f.y, target.x + Math.cos(a) * f.orbit - f.x);
      speed = 15;
      rise = still > REST ? 1 : 0.3;
    } else {
      // wander slowly round its home; now and then it comes up by itself, touches the surface and sinks again
      f.wob += dt * 0.35;
      want = Math.atan2(f.home.y - f.y, f.home.x - f.x) + Math.sin(f.wob) * 1.3;
      speed = 12;
      f.next -= dt * sp;
      if (f.next <= 0) {
        f.next = 14 + p.rand() * 14;
        f.up = 6;
      }
      if (f.up > 0) {
        f.up -= dt * sp;
        rise = 1;
      }
    }
    if (target) f.up = 0;
    // fish keep apart: one that is close is steered away from (they never lie over each other in a clump)
    let ax = 0;
    let ay = 0;
    for (const o of p.fish) {
      if (o === f) continue;
      const d = Math.hypot(f.x - o.x, f.y - o.y);
      if (d >= FISH_APART) continue;
      const k = (1 - d / FISH_APART) * 2.2;
      ax += d > 0.5 ? ((f.x - o.x) / d) * k : Math.cos(f.wob) * k;
      ay += d > 0.5 ? ((f.y - o.y) / d) * k : Math.sin(f.wob) * k;
    }
    if (ax || ay) {
      want = Math.atan2(Math.sin(want) + ay, Math.cos(want) + ax);
      speed = Math.max(speed, 20);
    }
    speed *= sp;
    const da = ((((want - f.a + Math.PI) % TAU) + TAU) % TAU) - Math.PI; // the turn the short way round
    f.a += clamp(da, -turn * dt * sp, turn * dt * sp);
    f.v = Math.min(FISH_MAX * sp, f.v + (speed - f.v) * clamp(dt * quick, 0, 1));
    f.x = clamp(f.x + Math.cos(f.a) * f.v * dt, margin, p.w - margin);
    f.y = clamp(f.y + Math.sin(f.a) * f.v * dt, margin, p.h - margin);
    f.rise = rise > f.rise ? Math.min(rise, f.rise + RISE_UP * dt * sp) : Math.max(rise, f.rise - RISE_DOWN * dt * sp);
    // at the surface: one small ring where its nose is, once each time it comes up
    if (f.rise > 0.97 && !f.kissed) {
      f.kissed = true;
      blip(p, f.x + Math.cos(f.a) * 34 * f.s, f.y + Math.sin(f.a) * 34 * f.s);
    } else if (f.rise < 0.4) f.kissed = false;
  }
}

/** Whether the pond still moves (else the loop may sleep): rings alive, or fish not yet at rest. */
export function pondMoving(p, motion) {
  if (p.rings.length || p.blips.length) return true;
  if (motion.reduced) return p.pads.some((pad) => pad.lit > 0 || pad.want > 0);
  return true; // fish wander slowly all the time (cheap: a few sprites)
}

// ---------- reeds ----------

/**
 * Reeds from stems [{ x, y (the root), dir (rad, the way it points), len }] in CSS px. Each sways a little all the time
 * (its own slow rhythm), leans away from a touch near it and rocks as a ring passes: `a` is its bend from a touch or a
 * ring (a soft spring), `air` the slow sway; the scene turns it by a + air.
 */
export function createReeds(stems) {
  return stems.map((q, k) => ({ ...q, a: 0, v: 0, air: 0, clock: 0, ph: (k * 2.39996) % TAU }));
}

/** Which side of a stem the point (x, y) is on (1 or -1), seen along the stem, and how near its middle it is (0..1). */
function beside(q, x, y, reach) {
  const mx = q.x + Math.cos(q.dir) * q.len * 0.6;
  const my = q.y + Math.sin(q.dir) * q.len * 0.6;
  const d = Math.hypot(x - mx, y - my) / reach;
  const cross = Math.cos(q.dir) * (y - q.y) - Math.sin(q.dir) * (x - q.x);
  return { side: cross >= 0 ? 1 : -1, f: Math.exp(-d * d * 1.4) };
}

/** A touch (or a hand passing) at (x, y): the reeds near it lean away from it. `amount` 0..1. */
export function reedPush(reeds, x, y, reach, amount = 1) {
  for (const q of reeds) {
    const { side, f } = beside(q, x, y, reach);
    if (f < 0.02) continue;
    q.v = clamp(q.v - side * amount * f * 0.75, -REED_SWING, REED_SWING);
  }
}

/** One step: t the pond's time, rings the pond's rings (a ring's front rocks the reeds it passes). */
export function reedsStep(reeds, t, dt, motion = { reduced: false, speed: 1 }, rings = []) {
  const reduced = motion.reduced;
  const sp = reduced ? 1 : Math.max(0.2, motion.speed);
  const life = ringLife(sp);
  for (const q of reeds) {
    if (reduced) {
      // nothing sways; a reed still bent eases straight, never a jump
      q.v = 0;
      q.a *= Math.max(0, 1 - dt * 2);
      q.air *= Math.max(0, 1 - dt * 2);
      if (Math.abs(q.a) < 0.001) q.a = 0;
      if (Math.abs(q.air) < 0.001) q.air = 0;
      continue;
    }
    let f = 0;
    for (const r of rings) {
      const front = r.age * RING_SPEED * sp;
      const mx = q.x + Math.cos(q.dir) * q.len * 0.6;
      const my = q.y + Math.sin(q.dir) * q.len * 0.6;
      const d = Math.hypot(mx - r.x, my - r.y);
      if (Math.abs(d - front) < 26) f -= beside(q, r.x, r.y, 1e6).side * 0.9 * (1 - r.age / life);
    }
    const n = Math.max(1, Math.ceil((dt * sp) / (1 / 60)));
    const h = (dt * sp) / n;
    for (let k = 0; k < n; k++) {
      q.v = clamp(q.v + (-5 * q.a - 2.4 * q.v + f) * h, -REED_SWING, REED_SWING);
      q.a = clamp(q.a + q.v * h, -REED_MAX, REED_MAX);
    }
    // the slow sway, on the reed's own clock (it slows with Beweging and with the session's end, and never runs
    // back or ahead when the pace changes); it eases in, so a scene that starts or wakes never jumps
    q.clock += dt * sp;
    const air = 0.05 * Math.sin(q.clock * 0.55 + q.ph) + 0.026 * Math.sin(q.clock * 0.31 + q.ph * 1.7);
    q.air += (air - q.air) * Math.min(1, dt * 1.5);
  }
}
