// What the wind carries over the grass (Wind, v3; Mark, 28 Dec 2026: "blaadjes, libelle"): a few leaves that drift
// across with the breeze, and a dragonfly that sometimes visits, comes to a hand that rests, lands on a blade near it
// and flies off again. Luwte's own. Pure: no DOM, no clock; tests/unit/air.test.mjs.
//
// Everything is slow: a leaf never goes faster than LEAF_MAX, the dragonfly never faster than FLY_MAX, both fade in
// and out (never appear or vanish at once). A touch stirs a leaf up from the grass, a gust and a hand push the leaves
// along, a fast hand or a gust close by sends the dragonfly off (softly: it speeds up from rest).
//
// Reduced motion (the device's setting or Beweging "Stil", and the session's end): no leaves (those in the air fade
// out where they are); the dragonfly does not fly: beside a hand that rests it slowly appears, sitting on a blade, and
// slowly fades again.

export const LEAVES = Object.freeze({ weinig: 3, meer: 6 }); // drifting by themselves at most
export const LEAF_MAX = 130; // CSS px a second
export const LEAF_IN = 1.2; // s a leaf takes to fade in, and out
export const FLY_MAX = 150; // CSS px a second: slower than a real one, on purpose
export const FLY_IN = 0.7; // opacity per second
export const VISIT_GAP = 10; // s at least between two visits
export const CALL_GAP = 1.5; // s, when a switch asked for it (a press is a switch user's only way to ask)
export const CALL = 1.6; // s a hand rests before the dragonfly comes to it
export const FLUSH_SPEED = 480; // CSS px a second (real travel, touch.js handPace): a hand this fast, close by, sends it off
export const FLUSH_REACH = 170; // CSS px

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function rng(seed) {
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

/**
 * The air over a field of w x h CSS px. `busy`: "weinig" or "meer" (how many leaves). `top`: the height (y) of the top
 * of the grass: leaves drift between the sky above it and the grass.
 */
export function createAir(w, h, busy = 'weinig', top = h * 0.6, seed = 11) {
  const rand = rng(seed);
  return {
    w,
    h,
    top,
    rand,
    t: 0,
    max: LEAVES[busy] || LEAVES.weinig,
    leaves: [],
    nextLeaf: 2.5,
    seq: 0,
    fly: { state: 'away', x: -80, y: top, vx: 0, vy: 0, a: 0, op: 0, wing: 1, t: 0, next: 9, since: Infinity, target: null, perch: null, hover: 0, stay: 0, visits: 0 },
    last: null, // where the last touch was (the dragonfly comes there when nobody is touching)
  };
}

// ---------- leaves ----------

function leaf(air, x, y, vx, vy) {
  const r = air.rand;
  // its slot: the lowest one free, kept for as long as the leaf lives (the scene draws slot k with one sprite, so a
  // leaf keeps its own picture and tone when another one leaves)
  let slot = 0;
  while (air.leaves.some((o) => o.slot === slot)) slot++;
  const q = { id: air.seq++, slot, x, y, vx, vy, rot: r() * TAU, vr: (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.6), s: 0.8 + r() * 0.5, tone: slot % 3, ph: r() * TAU, age: 0, op: 0, going: false };
  air.leaves.push(q);
  return q;
}

/** A touch at (x, y) in the grass stirs one leaf up: it rises a little and drifts off with the wind. */
export function leafFrom(air, x, y, strength = 1) {
  if (air.leaves.length >= air.max + 2) return null;
  return leaf(air, x, y, 14 * strength, -46 * strength);
}

/** A gust from (x, y): `dir` 1, -1 or 0 (both ways), `strength` 0..1. Leaves near it are carried along and lifted. */
export function airGust(air, x, y, dir, strength = 1) {
  for (const q of air.leaves) {
    const dx = q.x - x;
    const d = Math.hypot(dx, (q.y - y) * 0.6);
    if (d > 260) continue;
    const f = (1 - d / 260) * strength;
    q.vx = clamp(q.vx + (dir || Math.sign(dx) || 1) * 90 * f, -LEAF_MAX, LEAF_MAX);
    q.vy -= 34 * f;
  }
  const f = air.fly;
  if ((f.state === 'perched' || f.state === 'landing' || f.state === 'hover') && strength > 0.5 && Math.hypot(f.x - x, f.y - y) < 150) leave(air);
}

/** A hand moved by (dx, dy) to (x, y): the leaves near it go along a little. */
export function airBrush(air, x, y, dx, dy) {
  for (const q of air.leaves) {
    const d = Math.hypot(q.x - x, q.y - y);
    if (d > 120) continue;
    const f = 1 - d / 120;
    q.vx = clamp(q.vx + clamp(dx, -30, 30) * 3 * f, -LEAF_MAX, LEAF_MAX);
    q.vy = clamp(q.vy + clamp(dy, -30, 30) * 3 * f, -LEAF_MAX, LEAF_MAX);
  }
}

function leavesStep(air, dt, reduced, sp, wind) {
  if (!reduced) {
    // a new one comes in from the left now and then, sooner when the wind is up
    air.nextLeaf -= dt * sp * (0.4 + 1.6 * wind);
    if (air.nextLeaf <= 0) {
      air.nextLeaf = (air.max > LEAVES.weinig ? 3 : 5) + air.rand() * (air.max > LEAVES.weinig ? 5 : 8);
      if (air.leaves.filter((q) => !q.going).length < air.max) leaf(air, -30, air.top - air.h * 0.3 + air.rand() * air.h * 0.5, 30, 0);
    }
  }
  let keep = 0;
  for (const q of air.leaves) {
    q.age += dt;
    if (reduced) q.going = true; // nothing drifts: it fades out where it is
    else {
      // it goes with the wind, bobbing, sinking a trace; a push from a gust or a hand wears off
      const wx = (22 + 70 * wind) * (1.5 - q.s * 0.5);
      const wy = 9 * Math.sin(q.age * 0.9 + q.ph) + 4;
      const k = Math.min(1, dt * 0.8);
      q.vx += (wx - q.vx) * k;
      q.vy += (wy - q.vy) * k;
      const v = Math.hypot(q.vx, q.vy);
      if (v > LEAF_MAX) {
        q.vx *= LEAF_MAX / v;
        q.vy *= LEAF_MAX / v;
      }
      q.x += q.vx * dt * sp;
      q.y += q.vy * dt * sp;
      q.rot += q.vr * dt * sp;
      if (q.x > air.w + 40 || q.x < -60 || q.y > air.h + 40 || q.y < -60) continue; // gone, off the screen
    }
    q.op = q.going ? Math.max(0, q.op - dt / LEAF_IN) : Math.min(1, q.op + dt / LEAF_IN);
    if (q.going && q.op <= 0) continue;
    air.leaves[keep++] = q;
  }
  air.leaves.length = keep;
}

// ---------- the dragonfly ----------

/** How near a hand came to (f.x, f.y) on its way from where it was a moment ago (`was`) to where it is. */
function passed(q, f) {
  const a = q.was || q;
  const dx = q.x - a.x;
  const dy = q.y - a.y;
  const l2 = dx * dx + dy * dy;
  const u = l2 ? Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(a.x + dx * u - f.x, a.y + dy * u - f.y);
}

function leave(air) {
  const f = air.fly;
  if (f.state === 'away' || f.state === 'leaving') return;
  f.state = 'leaving';
  f.t = 0;
  f.perch = null;
  // off to the nearer side, and up
  f.target = { x: f.x < air.w / 2 ? -90 : air.w + 90, y: Math.max(20, f.y - 160 - air.rand() * 80) };
}

function come(air, x, y) {
  const f = air.fly;
  f.state = 'coming';
  f.t = 0;
  f.visits++;
  f.target = { x, y };
  f.home = { x, y }; // the place it comes for (a switch press there again keeps it; one elsewhere sends it over)
  // from the nearer side (it is there soon), a little above where it is going; over a wide field from above
  const left = x < air.w / 2;
  const side = Math.min(x, air.w - x);
  f.x = side > 420 ? x + (left ? -1 : 1) * (200 + air.rand() * 80) : left ? -60 : air.w + 60;
  f.y = side > 420 ? -50 : clamp(y - 120 - air.rand() * 100, 30, air.h - 60);
  f.vx = (left ? 1 : -1) * 40;
  f.vy = 0;
  f.a = left ? 0 : Math.PI;
  f.op = 0;
  f.side = air.rand() < 0.5 ? -1 : 1;
  f.hover = 0.6 + air.rand() * 0.6;
}

/** Ask the dragonfly to a place (a switch press at its zone): it comes if it is away and its last visit is a while ago. */
export function callFly(air, x, y) {
  air.last = { x, y };
  const f = air.fly;
  const here = f.home && Math.hypot(f.home.x - x, f.home.y - y) < 60; // the place it came for
  if (f.state === 'coming' || f.state === 'hover') f.target = { x, y }; // on its way: it goes to the new place
  else if (f.state === 'away' || f.state === 'leaving') air.called = true; // kept until it may come
  else if (!here) {
    // it sits at another place: it goes, and comes to the new one a moment later
    air.called = true;
    leave(air);
  } else f.t = 0; // it sits at this place already: it stays its time again
  if (f.state === 'coming' || f.state === 'hover') f.home = { x, y };
}

/** Steer: ease the speed towards `want` px a second in the direction of (tx, ty), with a slow weave across the way. */
function steer(f, tx, ty, want, dt, weave = 0) {
  const dx = tx - f.x;
  const dy = ty - f.y;
  const d = Math.hypot(dx, dy) || 1;
  let wx = (dx / d) * want;
  let wy = (dy / d) * want;
  if (weave) {
    const s = Math.sin(f.t * 2.1) * weave * Math.min(1, want / 60); // (a slow flight weaves less)
    wx += (-dy / d) * s;
    wy += (dx / d) * s;
  }
  const k = Math.min(1, dt * 2.2);
  f.vx += (wx - f.vx) * k;
  f.vy += (wy - f.vy) * k;
  const v = Math.hypot(f.vx, f.vy);
  if (v > FLY_MAX) {
    f.vx *= FLY_MAX / v;
    f.vy *= FLY_MAX / v;
  }
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  // it looks where it goes, turning slowly
  if (v > 6) {
    const want_ = Math.atan2(f.vy, f.vx);
    const da = ((((want_ - f.a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    f.a += clamp(da, -3 * dt, 3 * dt);
  }
  return d;
}

/**
 * One step. dt s; motion: { reduced, speed }; wind 0..1 (the breeze); hands: [{ x, y, still (s it has rested), speed
 * (px a second) }]; env: { perch(x, y) -> a blade's id near there or null, tip(id) -> { x, y, a } where that blade's tip
 * is now, quiet: true after the session's end (no new visit) }. Returns whether anything still changes.
 */
export function airStep(air, dt, motion = { reduced: false, speed: 1 }, wind = 0, hands = [], env = {}) {
  const reduced = !!motion.reduced;
  const sp = reduced ? 1 : Math.max(0.2, motion.speed);
  air.t += dt;
  leavesStep(air, dt, reduced, sp, wind);
  const f = air.fly;
  f.t += dt;
  f.since += dt;
  const resting = hands.filter((q) => (q.still ?? 0) > CALL).sort((a, b) => b.still - a.still)[0] || null;
  for (const q of hands) air.last = { x: q.x, y: q.y };
  const step = dt * sp;
  // its flight slows less than the rest with the carer's Langzaam (it would take too long to arrive), but with the
  // session's end (motion.fade) it slows as everything does
  const fade = motion.fade ?? 1;
  const fsp = reduced ? 1 : Math.max(0.2, Math.max(0.8, sp / fade) * fade);
  // a fast hand close by: off it goes
  if (f.state !== 'away' && f.state !== 'leaving' && !reduced && hands.some((q) => (q.speed || 0) > FLUSH_SPEED && passed(q, f) < FLUSH_REACH)) leave(air);
  const tipOf = (id) => (id === null || id === undefined || !env.tip ? null : env.tip(id));
  // nothing flies with reduced motion: one in the air fades out where it is
  if (reduced && (f.state === 'coming' || f.state === 'hover' || f.state === 'landing')) leave(air);

  if (f.state === 'away') {
    f.op = 0;
    if (!reduced) f.next -= step; // with reduced motion it only comes to a hand that rests (or a switch press)
    if (env.quiet) air.called = false;
    const due = f.since > (air.called ? CALL_GAP : VISIT_GAP) && !env.quiet;
    // a switch press that comes too soon after a visit is kept: it comes as soon as it may
    if (due && (resting || air.called || (!reduced && f.next <= 0))) {
      const at = resting || air.last || { x: air.w * (0.3 + 0.4 * air.rand()), y: air.top + 40 };
      air.called = false;
      if (reduced) {
        // it does not fly: it appears, sitting on a blade near the hand
        const id = env.perch ? env.perch(at.x, at.y) : null;
        const p = tipOf(id);
        if (p) {
          f.home = { x: at.x, y: at.y };
          Object.assign(f, { state: 'perched', t: 0, perch: id, x: p.x, y: p.y, a: p.dir ?? -Math.PI / 2 + (p.a || 0), vx: 0, vy: 0, wing: 0, op: 0, stay: 7, visits: f.visits + 1 });
          f.since = 0;
        }
      } else come(air, at.x, at.y);
    }
  } else if (f.state === 'coming') {
    f.op = Math.min(1, f.op + FLY_IN * dt);
    f.wing = 1;
    if (resting) f.target = f.home = { x: resting.x, y: resting.y };
    // to a place beside and above the hand, never under it
    const hx = clamp(f.target.x + f.side * 70, 30, air.w - 30);
    const hy = clamp(f.target.y - 90, 30, air.h - 30);
    const d = steer(f, hx, hy, Math.min(FLY_MAX, 30 + Math.hypot(hx - f.x, hy - f.y) * 1.1) * fsp, dt, 26);
    if (d < 26 || f.t > 12) {
      f.state = 'hover';
      f.t = 0;
    }
  } else if (f.state === 'hover') {
    f.wing = 1;
    f.op = Math.min(1, f.op + FLY_IN * dt);
    if (resting) f.target = f.home = { x: resting.x, y: resting.y };
    const hx = clamp(f.target.x + f.side * 70 + Math.sin(f.t * 0.9) * 14, 30, air.w - 30);
    const hy = clamp(f.target.y - 90 + Math.sin(f.t * 1.3) * 9, 30, air.h - 30);
    steer(f, hx, hy, Math.min(60, Math.hypot(hx - f.x, hy - f.y) * 1.6) * fsp, dt);
    if (f.t > f.hover) {
      const id = env.perch ? env.perch(f.target.x, f.target.y) : null;
      if (id === null || id === undefined) {
        if (f.t > f.hover + 4) leave(air); // nowhere to sit: it hovers a while and goes
      } else {
        f.state = 'landing';
        f.t = 0;
        f.perch = id;
      }
    }
  } else if (f.state === 'landing') {
    const p = tipOf(f.perch);
    if (!p) leave(air);
    else {
      const d = steer(f, p.x, p.y, Math.min(90, 10 + Math.hypot(p.x - f.x, p.y - f.y) * 1.6) * fsp, dt);
      f.wing = clamp(d / 40, 0.35, 1);
      if (d < 5 || f.t > 8) {
        f.state = 'perched';
        f.t = 0;
        f.since = 0;
        f.stay = 6 + air.rand() * 4;
      }
    }
  } else if (f.state === 'perched') {
    const p = tipOf(f.perch);
    if (!p) leave(air);
    else {
      // it sits on the tip and sways with the blade; its wings come to rest; it turns to lie along the blade
      f.x += (p.x - f.x) * Math.min(1, dt * 8);
      f.y += (p.y - f.y) * Math.min(1, dt * 8);
      f.vx = 0;
      f.vy = 0;
      f.wing = Math.max(0, f.wing - dt * 1.5);
      const want = p.dir ?? -Math.PI / 2 + (p.a || 0); // along the blade, head up
      const da = ((((want - f.a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      f.a += clamp(da, -1.5 * dt, 1.5 * dt);
      if (reduced) {
        f.op = f.t < f.stay ? Math.min(1, f.op + FLY_IN * dt) : Math.max(0, f.op - 0.5 * dt);
        if (f.t >= f.stay && f.op <= 0) {
          f.state = 'away';
          f.next = 18 + air.rand() * 20;
          f.perch = null;
        }
      } else {
        f.op = Math.min(1, f.op + FLY_IN * dt);
        // it stays while a hand rests near it (at most three times as long), and goes when the blade is bent far over
        const company = resting && Math.hypot(resting.x - f.x, resting.y - f.y) < 320;
        if (f.t > (company ? f.stay * 3 : f.stay) || Math.abs(p.bend || 0) > 0.35 || env.quiet) leave(air);
      }
    }
  } else if (f.state === 'leaving') {
    if (reduced) {
      f.op = Math.max(0, f.op - 0.5 * dt);
    } else {
      f.wing = Math.min(1, f.wing + dt * 3);
      // it sets off gently: its pace grows over the first second
      steer(f, f.target.x, f.target.y, FLY_MAX * Math.min(1, 0.15 + f.t * 0.85) * sp, dt, 18);
      const edge = Math.min(f.x, air.w - f.x, f.y);
      f.op = clamp(Math.min(f.op + FLY_IN * dt, (edge + 60) / 80), 0, 1);
    }
    if (f.op <= 0 || f.x < -70 || f.x > air.w + 70 || f.y < -70) {
      f.state = 'away';
      f.op = 0;
      f.since = 0;
      f.next = 18 + air.rand() * 22;
    }
  }
  return air.leaves.length > 0 || f.state !== 'away';
}
