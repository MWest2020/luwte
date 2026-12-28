// What moves by itself and what answers a touch since v3: the leaves and the dragonfly over the grass (core/air.js),
// the breeze (core/grass.js), and in the pond the pads, the fish that come up and slip away, and the reeds (core/pond.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAir, airStep, airGust, airBrush, leafFrom, callFly, LEAVES, LEAF_MAX, FLY_MAX, CALL, VISIT_GAP, CALL_GAP } from '../../web/js/core/air.js';
import { createGrass, grassStep, gust, swell, tipOf, maxBend, AIR_MAX } from '../../web/js/core/grass.js';
import { handPace, REST_RADIUS } from '../../web/js/touch.js';
import { createPond, pondStep, pondTouch, padTouch, createReeds, reedPush, reedsStep, PAD_SPIN, PAD_DRIFT, LIT_UP, FISH_MAX, REED_MAX, MAX_BLIPS } from '../../web/js/core/pond.js';

const normal = { reduced: false, speed: 1 };
const still = { reduced: true, speed: 0 };
const run = (fn, seconds, dt = 1 / 30) => {
  for (let t = 0; t < seconds; t += dt) fn(dt, t);
};
// a row of blade tips to sit on: ids 0..9 at y 400, every 120 px
const env = (extra = {}) => ({ perch: (x) => Math.max(0, Math.min(9, Math.round(x / 120))), tip: (i) => ({ x: i * 120, y: 400, a: 0.1, bend: 0 }), ...extra });

// ---------- leaves ----------

test('leaves: a few drift in from the left with the breeze, never more than Drukte allows, never fast, and leave on the right', () => {
  for (const busy of ['weinig', 'meer']) {
    const air = createAir(1280, 800, busy, 520);
    let most = 0;
    let fastest = 0;
    const seen = new Set();
    run((dt, t) => {
      airStep(air, dt, normal, swell(t), [], {});
      most = Math.max(most, air.leaves.length);
      for (const q of air.leaves) {
        seen.add(q.id);
        fastest = Math.max(fastest, Math.hypot(q.vx, q.vy));
        assert.ok(q.op >= 0 && q.op <= 1);
      }
    }, 240);
    assert.ok(most >= 1 && most <= LEAVES[busy], `${busy}: at most ${LEAVES[busy]} at once, saw ${most}`);
    assert.ok(seen.size > most, 'leaves come and go');
    assert.ok(fastest <= LEAF_MAX + 1e-6);
  }
});

test('leaves: one fades in (never appears at once), a touch stirs one up, a gust and a hand carry it along', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  const q = leafFrom(air, 600, 600);
  assert.equal(q.op, 0);
  airStep(air, 0.1, normal, 0.3, [], {});
  assert.ok(q.op > 0 && q.op < 0.2, 'fading in');
  assert.ok(q.y < 600, 'it rises from the grass');
  const vx = q.vx;
  airGust(air, q.x - 80, q.y, 1, 1);
  assert.ok(q.vx > vx + 20, 'a gust to the right carries it to the right');
  const vy = q.vy;
  airBrush(air, q.x + 10, q.y, 0, 25);
  assert.ok(q.vy > vy, 'a hand moving down takes it down a little');
  for (let i = 0; i < 20; i++) airGust(air, q.x, q.y, 1, 1);
  assert.ok(Math.abs(q.vx) <= LEAF_MAX);
  // stirred-up leaves are capped too
  for (let i = 0; i < 30; i++) leafFrom(air, 300, 600);
  assert.ok(air.leaves.length <= LEAVES.weinig + 2);
});

test('leaves: reduced motion: none come, and those in the air fade out where they are (no jump)', () => {
  const air = createAir(1280, 800, 'meer', 520);
  run((dt, t) => airStep(air, dt, normal, swell(t), [], {}), 40);
  assert.ok(air.leaves.length > 0);
  const at = air.leaves.map((q) => [q.x, q.y]);
  const op = air.leaves.map((q) => q.op);
  airStep(air, 0.1, still, 0, [], {});
  assert.deepEqual(air.leaves.map((q) => [q.x, q.y]), at, 'nothing travels');
  air.leaves.forEach((q, i) => assert.ok(q.op < op[i] && q.op > op[i] - 0.2, 'fading, not gone at once'));
  run((dt) => airStep(air, dt, still, 0, [], {}), 20);
  assert.equal(air.leaves.length, 0);
});

// ---------- the dragonfly ----------

test('dragonfly: it visits by itself after a while, lands on a blade, sits, and flies off again; never faster than FLY_MAX', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  const states = new Set();
  let fastest = 0;
  run((dt) => {
    airStep(air, dt, normal, 0.3, [], env());
    states.add(air.fly.state);
    if (air.fly.state !== 'away') fastest = Math.max(fastest, Math.hypot(air.fly.vx, air.fly.vy));
    assert.ok(air.fly.op >= 0 && air.fly.op <= 1);
  }, 120);
  for (const s of ['away', 'coming', 'hover', 'landing', 'perched', 'leaving']) assert.ok(states.has(s), s);
  assert.ok(fastest <= FLY_MAX + 1e-6);
  assert.ok(air.fly.visits >= 2, 'and it comes back');
});

test('dragonfly: it comes to a hand that rests and lands beside it, not under it; it sits with still wings', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  const hand = { x: 600, y: 500, still: 0, speed: 0 };
  let t = 0;
  for (; t < 30 && air.fly.state !== 'perched'; t += 1 / 30) {
    hand.still = t;
    airStep(air, 1 / 30, normal, 0.3, [hand], env());
    if (t < CALL) assert.equal(air.fly.state, 'away', 'not before the hand has rested a while');
  }
  assert.equal(air.fly.state, 'perched');
  assert.ok(t < 20, `within 20 s, took ${t.toFixed(1)}`);
  for (let k = 0; k < 60; k++) airStep(air, 1 / 30, normal, 0.3, [{ ...hand, still: t + k / 30 }], env());
  const d = Math.hypot(air.fly.x - hand.x, air.fly.y - hand.y);
  assert.ok(d > 40 && d < 320, `beside the hand: ${d.toFixed(0)} px`);
  assert.ok(air.fly.wing < 0.05, 'wings at rest');
  assert.equal(air.fly.op, 1);
});

test('dragonfly: a fast hand close by sends it off, softly (it sets off from rest); a slow one does not', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  const hand = { x: 600, y: 500, still: 10, speed: 0 };
  run(() => air.fly.state !== 'perched' && airStep(air, 1 / 30, normal, 0.3, [hand], env()), 30);
  assert.equal(air.fly.state, 'perched');
  airStep(air, 1 / 30, normal, 0.3, [{ x: air.fly.x + 60, y: air.fly.y, still: 0, speed: 200 }], env());
  assert.equal(air.fly.state, 'perched', 'a slow hand may come close');
  airStep(air, 1 / 30, normal, 0.3, [{ x: air.fly.x + 60, y: air.fly.y, still: 0, speed: 900 }], env());
  assert.equal(air.fly.state, 'leaving');
  airStep(air, 1 / 30, normal, 0.3, [], env());
  assert.ok(Math.hypot(air.fly.vx, air.fly.vy) < FLY_MAX * 0.2, 'no jump to full speed');
  run(() => air.fly.state !== 'away' && airStep(air, 1 / 30, normal, 0.3, [], env()), 12);
  assert.equal(air.fly.state, 'away');
  // and not straight back: at least VISIT_GAP between two visits
  const visits = air.fly.visits;
  run((dt) => airStep(air, dt, normal, 0.3, [hand], env()), VISIT_GAP - 1);
  assert.equal(air.fly.visits, visits);
});

test('dragonfly: a strong gust beside it sends it off; a switch press calls it to its place', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  callFly(air, 840, 600);
  run((dt) => airStep(air, dt, normal, 0.3, [], env()), 2);
  assert.equal(air.fly.state, 'coming', 'called: it comes at once (no visit just before)');
  run(() => air.fly.state !== 'perched' && airStep(air, 1 / 30, normal, 0.3, [], env()), 30);
  assert.equal(air.fly.state, 'perched');
  assert.ok(Math.abs(air.fly.x - 840) < 200);
  airGust(air, air.fly.x + 40, air.fly.y, 1, 0.9);
  assert.equal(air.fly.state, 'leaving');
});

test('dragonfly: reduced motion: it never flies; beside a resting hand it slowly appears, sitting, and slowly fades again', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  const hand = { x: 600, y: 500, still: 5, speed: 0 };
  airStep(air, 0.1, still, 0, [hand], env());
  assert.equal(air.fly.state, 'perched');
  const at = [air.fly.x, air.fly.y];
  assert.ok(air.fly.op < 0.2, 'not there at once');
  let last = air.fly.op;
  let gone = false;
  run((dt) => {
    airStep(air, dt, still, 0, [hand], env());
    assert.ok(Math.abs(air.fly.op - last) < 0.05, 'no flash');
    last = air.fly.op;
    if (air.fly.state === 'perched') assert.deepEqual([air.fly.x, air.fly.y], at);
    assert.ok(['perched', 'away'].includes(air.fly.state));
    if (air.fly.state === 'away') gone = true;
  }, 9.8);
  assert.ok(gone, 'and it has faded again');
  // one in the air when motion is turned off fades out where it is
  const b = createAir(1280, 800, 'weinig', 520);
  run(() => b.fly.state !== 'hover' && airStep(b, 1 / 30, normal, 0.3, [hand], env()), 30);
  const p = [b.fly.x, b.fly.y];
  run((dt) => airStep(b, dt, still, 0, [], env()), 4);
  assert.equal(b.fly.state, 'away');
  assert.deepEqual([b.fly.x, b.fly.y], p);
});

test('dragonfly: after the session has ended it does not come, and one that sits leaves', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  const hand = { x: 600, y: 500, still: 10, speed: 0 };
  run((dt) => airStep(air, dt, normal, 0.3, [hand], env({ quiet: true })), 30);
  assert.equal(air.fly.visits, 0);
});

// ---------- the breeze ----------

test('breeze: it swells and fades between 0 and 1, slowly', () => {
  let lo = 1;
  let hi = 0;
  let step = 0;
  for (let t = 0; t < 600; t += 0.1) {
    const s = swell(t);
    assert.ok(s >= 0 && s <= 1);
    lo = Math.min(lo, s);
    hi = Math.max(hi, s);
    step = Math.max(step, Math.abs(swell(t + 0.1) - s));
  }
  assert.ok(lo < 0.1 && hi > 0.8, 'it comes and goes');
  assert.ok(step < 0.02, 'never a sudden gust (less than 0.2 a second)');
});

test('breeze: with it the grass leans and waves a little all the time, eased in from rest, never past AIR_MAX; a touch still bends it on top', () => {
  const g = createGrass(Array.from({ length: 30 }, (_, k) => ({ x: k * 40, y: 800, len: 300, w: 18, lean: 0, row: 1 })), 150);
  const m = { ...normal, breeze: true };
  assert.equal(grassStep(g, 1 / 60, m), true, 'the scene stays awake');
  assert.ok(Math.max(...g.blades.map((b) => Math.abs(b.air))) < 0.01, 'no jump at the start');
  let most = 0;
  let spread = 0;
  run((dt) => {
    grassStep(g, dt, m);
    const a = g.blades.map((b) => b.air);
    most = Math.max(most, ...a.map(Math.abs));
    spread = Math.max(spread, Math.max(...a) - Math.min(...a));
  }, 120);
  assert.ok(most > 0.04 && most <= AIR_MAX, `the lean ${most.toFixed(3)}`);
  assert.ok(spread > 0.02, 'a wave runs through the field: not every blade the same');
  assert.equal(maxBend(g), 0, 'the breeze is not a touch');
  gust(g, 400, 650, 1, 1);
  run((dt) => grassStep(g, dt, m), 1);
  assert.ok(maxBend(g) > 0.05);
  const b = g.blades[10];
  assert.ok(Math.abs(tipOf(b).a - (b.lean + b.arch + b.bend + b.air)) < 1e-9, 'the tip follows both');
});

test('breeze: reduced motion: the lean eases away and the grass rests (the scene sleeps)', () => {
  const g = createGrass(Array.from({ length: 30 }, (_, k) => ({ x: k * 40, y: 800, len: 300, w: 18, lean: 0, row: 1 })), 150);
  run((dt) => grassStep(g, dt, { ...normal, breeze: true }), 30);
  const before = Math.max(...g.blades.map((b) => Math.abs(b.air)));
  assert.ok(before > 0.005);
  grassStep(g, 0.05, { ...still, breeze: true });
  const after = Math.max(...g.blades.map((b) => Math.abs(b.air)));
  assert.ok(after < before && after > before * 0.7, 'eases, no jump');
  let moving = true;
  run((dt) => (moving = grassStep(g, dt, { ...still, breeze: true })), 8);
  assert.equal(moving, false);
  assert.ok(g.blades.every((b) => b.air === 0));
});

// ---------- the pond ----------

test('pads: a touched pad dips, turns slowly, floats a little away and comes back; an untouched one does none of it', () => {
  const p = createPond(1280, 800, 'meer');
  const pad = p.pads[0];
  const other = p.pads[1];
  assert.equal(padTouch(p, 5, 5), null, 'open water: no pad');
  assert.equal(padTouch(p, pad.x + pad.r * 0.5, pad.y), pad);
  let dip = 0;
  let spin = 0;
  let off = 0;
  let turn = 0;
  run((dt) => {
    const s0 = pad.spin;
    pondStep(p, dt, [], normal);
    dip = Math.max(dip, pad.dip);
    turn = Math.max(turn, Math.abs(pad.spin - s0) / dt);
    spin = pad.spin;
    off = Math.max(off, Math.hypot(pad.x - pad.home.x, pad.y - pad.home.y));
  }, 14);
  assert.ok(dip > 0.15 && dip <= 1, `it dips: ${dip.toFixed(2)}`);
  assert.ok(spin > 0.2, 'touched on its right: it turns clockwise');
  assert.ok(turn <= PAD_SPIN + 1e-6, 'slowly');
  assert.ok(off > 3 && off <= PAD_DRIFT + 1e-6, `it floats away a little: ${off.toFixed(1)} px`);
  assert.ok(pad.x < pad.home.x + 1, 'away from the finger');
  assert.ok(pad.dip < 0.01 && Math.hypot(pad.x - pad.home.x, pad.y - pad.home.y) < 2, 'and comes back');
  assert.equal(other.spin, 0);
  assert.equal(other.dip, 0);
  // many touches: it never spins fast and never floats off
  for (let i = 0; i < 40; i++) padTouch(p, pad.x + pad.r * 0.9, pad.y);
  run((dt) => {
    const s0 = pad.spin;
    pondStep(p, dt, [], normal);
    assert.ok(Math.abs(pad.spin - s0) / dt <= PAD_SPIN + 1e-6);
    assert.ok(Math.hypot(pad.x - pad.home.x, pad.y - pad.home.y) <= PAD_DRIFT + 1e-6);
    assert.ok(pad.dip >= 0 && pad.dip <= 1);
  }, 5);
});

test('pads: reduced motion: a touched pad does not move; it catches a little light, slowly, and loses it', () => {
  const p = createPond(1280, 800);
  const pad = p.pads[0];
  padTouch(p, pad.x + 10, pad.y);
  const at = [pad.x, pad.y, pad.spin];
  pondStep(p, 0.05, [], still);
  assert.ok(pad.lit > 0 && pad.lit <= LIT_UP * 0.05 + 1e-9, 'never a flash');
  run((dt) => pondStep(p, dt, [], still), 1);
  assert.ok(pad.lit > 0.3);
  assert.deepEqual([pad.x, pad.y, pad.spin], at);
  assert.equal(pad.dip, 0);
  run((dt) => pondStep(p, dt, [], still), 6);
  assert.equal(pad.lit, 0);
});

test('fish: beside a hand that rests they circle it and come up slowly, leaving one small ring; they sink when it lifts', () => {
  const p = createPond(1280, 800);
  const f = p.fish[0];
  const hand = { x: f.x + 200, y: f.y, still: 0, speed: 0 };
  let t = 0;
  let nearest = Infinity;
  let rate = 0;
  let blips = 0;
  run((dt) => {
    t += dt;
    hand.still = t;
    const r0 = f.rise;
    pondStep(p, dt, [hand], normal);
    rate = Math.max(rate, (f.rise - r0) / dt);
    blips = Math.max(blips, p.blips.length);
    if (t > 12) nearest = Math.min(nearest, Math.hypot(f.x - hand.x, f.y - hand.y));
  }, 22);
  assert.ok(f.rise > 0.97, `it is up: ${f.rise.toFixed(2)}`);
  assert.ok(rate < 0.5, 'slowly: two to three seconds');
  assert.ok(nearest > 25 && nearest < 160, `it stays beside the hand, not under it: ${nearest.toFixed(0)} px`);
  assert.ok(blips >= 1 && blips <= MAX_BLIPS, 'a small ring where it touched the surface');
  run((dt) => pondStep(p, dt, [], normal), 3);
  assert.ok(f.rise < 0.05, 'down again');
});

test('fish: a hand that only passes does not bring them up; a fast hand close by makes them slip away, never fast', () => {
  const p = createPond(1280, 800);
  const f = p.fish[0];
  run((dt) => pondStep(p, dt, [{ x: f.x + 60, y: f.y, still: 0, speed: 80 }], normal), 6);
  assert.ok(f.rise < 0.4, 'a moving hand: they stay down');
  const from = { x: f.x + 40, y: f.y + 10 };
  const d0 = Math.hypot(f.x - from.x, f.y - from.y);
  let fastest = 0;
  let jump = 0;
  run((dt, t) => {
    const v0 = f.v;
    pondStep(p, dt, t < 0.2 ? [{ ...from, still: 0, speed: 900 }] : [], normal);
    fastest = Math.max(fastest, f.v);
    jump = Math.max(jump, f.v - v0);
  }, 2.5);
  assert.ok(Math.hypot(f.x - from.x, f.y - from.y) > d0 + 60, 'away from the hand');
  assert.ok(fastest > 45 && fastest <= FISH_MAX + 1e-6, `quicker, but not fast: ${fastest.toFixed(0)} px a second`);
  assert.ok(jump < 12, 'it speeds up, it does not jump');
  assert.ok(f.rise < 0.05, 'and down');
});

test('fish: left alone they come up by themselves now and then', () => {
  const p = createPond(1280, 800);
  let ups = 0;
  let was = false;
  run((dt) => {
    pondStep(p, dt, [], normal);
    const up = p.fish.some((f) => f.rise > 0.97);
    if (up && !was) ups++;
    was = up;
  }, 120);
  assert.ok(ups >= 3 && ups <= 14, `${ups} times in two minutes`);
});

test('reeds: they sway a little all the time, lean away from a touch near them, never far, and stand still with reduced motion', () => {
  const stems = [{ x: 300, y: 60, dir: 0.6, len: 180 }, { x: 320, y: 70, dir: 0.9, len: 140 }, { x: 1200, y: 560, dir: 3.8, len: 200 }];
  const r = createReeds(stems);
  const p = createPond(1280, 800);
  let most = 0;
  run((dt, t) => {
    reedsStep(r, t, dt, normal, []);
    most = Math.max(most, ...r.map((q) => Math.abs(q.air)));
  }, 40);
  assert.ok(most > 0.03 && most < 0.09, `a slow small sway: ${most.toFixed(3)} rad`);
  assert.ok(r.every((q) => q.a === 0), 'nothing touched them');
  assert.notEqual(r[0].air, r[1].air, 'each in its own rhythm');
  // a touch just beside the first clump: those stems lean away from it, the far clump does not
  const q = r[0];
  const mx = q.x + Math.cos(q.dir) * q.len * 0.6;
  const my = q.y + Math.sin(q.dir) * q.len * 0.6;
  reedPush(r, mx - Math.sin(q.dir) * 40, my + Math.cos(q.dir) * 40, 150, 1); // on its left-hand side (seen along the stem)
  let bent = 0;
  run((dt, t) => {
    reedsStep(r, 40 + t, dt, normal, []);
    if (Math.abs(q.a) > Math.abs(bent)) bent = q.a;
    assert.ok(Math.abs(q.a) <= REED_MAX + 1e-9);
  }, 1.5);
  assert.ok(bent < -0.03, `it leans away: ${bent.toFixed(3)}`);
  assert.equal(r[2].a, 0);
  run((dt, t) => reedsStep(r, 42 + t, dt, normal, []), 10);
  assert.ok(Math.abs(q.a) < 0.005, 'and comes back');
  // a ring passing rocks them
  pondTouch(p, mx + 80, my);
  let rocked = 0;
  run((dt, t) => {
    pondStep(p, dt, [], normal);
    reedsStep(r, 52 + t, dt, normal, p.rings);
    rocked = Math.max(rocked, Math.abs(q.a));
  }, 3);
  assert.ok(rocked > 0.004, `a ring rocks it: ${rocked.toFixed(4)}`);
  // reduced motion
  reedPush(r, mx, my + 30, 150, 1);
  run((dt, t) => reedsStep(r, 60 + t, dt, still, []), 5);
  assert.ok(r.every((s) => s.a === 0 && s.air === 0 && s.v === 0));
});

// ---------- round 2 ----------

test('a hand\'s rest and pace: a tremor is a resting hand with no pace; a swipe is fast; a slow drift is neither', () => {
  // a tremor: 20 px to and fro at 5 Hz, for four seconds
  const h = { x: 500, y: 400 };
  let fastest = 0;
  run((dt, t) => {
    h.x = 500 + 20 * Math.sin(t * 2 * Math.PI * 5);
    handPace(h, dt);
    if (t > 0.5) fastest = Math.max(fastest, h.pace);
  }, 4, 1 / 60);
  assert.ok(h.rest > 3.1, `it rests: ${h.rest.toFixed(1)} s`);
  assert.ok(fastest < 200, `no pace to speak of: ${fastest.toFixed(0)} px a second`);
  // a swipe: 400 px in 0.3 s
  const s = { x: 100, y: 400 };
  let top = 0;
  run((dt, t) => {
    s.x = 100 + Math.min(1, t / 0.3) * 400;
    handPace(s, dt);
    top = Math.max(top, s.pace);
  }, 0.6, 1 / 60);
  assert.ok(top > 900, `fast: ${top.toFixed(0)}`);
  assert.ok(s.rest < 0.4);
  // lying still again, the pace is gone within a moment
  run((dt) => handPace(s, dt), 0.5, 1 / 60);
  assert.equal(s.pace, 0);
  // a hand that draws slowly across the screen does not rest
  const d = { x: 100, y: 400 };
  run((dt, t) => {
    d.x = 100 + t * 60;
    handPace(d, dt);
    assert.ok(d.rest < 0.45, `${d.rest}`);
  }, 8, 1 / 60);
  // a tremor of 20 px at 5 Hz rests wherever in its swing the finger landed
  for (const phase of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    const q = { x: 500 + 20 * Math.sin(phase), y: 400 };
    run((dt, t) => {
      q.x = 500 + 20 * Math.sin(phase + t * 2 * Math.PI * 5);
      handPace(q, dt);
    }, 3, 1 / 60);
    assert.ok(q.rest > 1.6, `landed at phase ${phase.toFixed(2)}: rest ${q.rest.toFixed(2)}`);
    assert.ok(REST_RADIUS >= 40);
    // and a large one (30 px each way, 4 Hz) just the same
    const big = { x: 500 + 30 * Math.sin(phase), y: 400 };
    run((dt, t) => {
      big.y = 400 + 30 * Math.sin(phase + t * 2 * Math.PI * 4);
      handPace(big, dt);
    }, 3, 1 / 60);
    assert.ok(big.rest > 1.6, `30 px, phase ${phase.toFixed(2)}: rest ${big.rest.toFixed(2)}`);
    assert.ok(big.pace < 300);
  }
  // a hand that draws very slowly (30 px a second) is drawing, not resting; when it stops it rests again
  const slowly = { x: 100, y: 400 };
  let longest = 0;
  run((dt, t) => {
    slowly.x = 100 + Math.min(t, 6) * 30;
    handPace(slowly, dt);
    if (t > 2 && t < 6) longest = Math.max(longest, slowly.rest);
  }, 8.2, 1 / 60);
  assert.ok(longest < 0.1, `it does not rest while it draws: ${longest.toFixed(2)}`);
  assert.ok(slowly.rest > 0.3, 'it rests once it has stopped');
});

test('a trembling hand still brings the fish up and the dragonfly down (and does not chase them off)', () => {
  const p = createPond(1280, 800);
  const f = p.fish[0];
  const h = { x: f.x + 120, y: f.y + 20 };
  const x0 = h.x;
  const air = createAir(1280, 800, 'weinig', 520);
  const g = { x: 600, y: 500 };
  run((dt, t) => {
    h.x = x0 + 20 * Math.sin(t * 2 * Math.PI * 5);
    g.x = 600 + 20 * Math.sin(t * 2 * Math.PI * 5);
    handPace(h, dt);
    handPace(g, dt);
    pondStep(p, dt, [{ x: h.x, y: h.y, still: h.rest, speed: h.pace }], normal);
    airStep(air, dt, normal, 0.3, [{ x: g.x, y: g.y, still: g.rest, speed: g.pace }], env());
    assert.equal(f.dart, 0, 'no fish slips away from a tremor');
  }, 20, 1 / 60);
  assert.ok(f.rise > 0.9, `the fish is up: ${f.rise.toFixed(2)}`);
  assert.equal(air.fly.state, 'perched');
});

test('a held pad stays down a little and softly lit while the finger stays, and comes up when it lifts', () => {
  const p = createPond(1280, 800);
  const pad = p.pads[0];
  const hand = { x: pad.x + 10, y: pad.y, still: 0, speed: 0 };
  padTouch(p, hand.x, hand.y);
  run((dt) => pondStep(p, dt, [hand], normal), 8);
  assert.ok(pad.dip > 0.25 && pad.dip < 0.45, `still down: ${pad.dip.toFixed(2)}`);
  assert.ok(pad.lit > 0.6, `still lit: ${pad.lit.toFixed(2)}`);
  run((dt) => pondStep(p, dt, [], normal), 6);
  assert.ok(pad.dip < 0.02 && pad.lit === 0);
  // a switch's pull at a pad's place is not a finger on it
  run((dt) => pondStep(p, dt, [{ x: pad.x, y: pad.y, still: Infinity, speed: 0, press: false }], normal), 3);
  assert.ok(pad.dip < 0.02);
});

test('fish keep apart, also all four beside one resting hand', () => {
  const p = createPond(1280, 800, 'meer');
  const hand = { x: 640, y: 420, still: Infinity, speed: 0 };
  let close = 0;
  let n = 0;
  run((dt, t) => {
    pondStep(p, dt, [hand], normal);
    if (t < 25) return;
    n++;
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (Math.hypot(p.fish[i].x - p.fish[j].x, p.fish[i].y - p.fish[j].y) < 40) close++;
  }, 60);
  assert.ok(close / n < 0.05, `two fish within 40 px in ${((100 * close) / n).toFixed(1)} % of the frames`);
  assert.ok(p.fish.every((f) => Math.hypot(f.x - hand.x, f.y - hand.y) < 320), 'and they are all still with the hand');
});

test('a leaf keeps its slot (its picture and tone) all its life, whatever leaves come and go', () => {
  const air = createAir(1280, 800, 'meer', 520);
  const slots = new Map();
  run((dt, t) => {
    airStep(air, dt, normal, swell(t), [], {});
    const seen = new Set();
    for (const q of air.leaves) {
      if (!slots.has(q.id)) slots.set(q.id, q.slot);
      assert.equal(q.slot, slots.get(q.id));
      assert.equal(q.tone, q.slot % 3);
      assert.ok(!seen.has(q.slot), 'no two leaves in one slot');
      seen.add(q.slot);
      assert.ok(q.slot < LEAVES.meer + 3);
    }
  }, 200);
  assert.ok(slots.size > 8);
});

test('dragonfly: a switch press too soon after a visit is kept, and it comes as soon as it may; with reduced motion it never comes by itself', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  callFly(air, 600, 600);
  run(() => air.fly.state !== 'perched' && airStep(air, 1 / 30, normal, 0.3, [], env()), 30);
  airGust(air, air.fly.x + 30, air.fly.y, 1, 1);
  run(() => air.fly.state !== 'away' && airStep(air, 1 / 30, normal, 0.3, [], env()), 15);
  assert.equal(air.fly.state, 'away');
  callFly(air, 300, 600); // right after it left
  run((dt) => airStep(air, dt, normal, 0.3, [], env()), CALL_GAP - 0.5);
  assert.equal(air.fly.state, 'away', 'not yet');
  run((dt) => airStep(air, dt, normal, 0.3, [], env()), 2);
  assert.notEqual(air.fly.state, 'away', 'the press was not lost');
  const b = createAir(1280, 800, 'weinig', 520);
  run((dt) => airStep(b, dt, still, 0, [], env()), 120);
  assert.equal(b.fly.visits, 0);
});

test('reeds: when the pace changes (the session fades) the sway slows, it never races', () => {
  const r = createReeds([{ x: 300, y: 60, dir: 0.6, len: 180 }]);
  let t = 0;
  for (; t < 1800; t += 1 / 30) reedsStep(r, t, 1 / 30, normal, []); // half an hour of play
  let fastest = 0;
  for (let k = 0; k < 30 * 30; k++) {
    const a0 = r[0].air;
    t += 1 / 30;
    reedsStep(r, t, 1 / 30, { reduced: false, speed: 1 - (k / 900) * 0.9 }, []);
    fastest = Math.max(fastest, Math.abs(r[0].air - a0) * 30);
  }
  assert.ok(fastest < 0.03, `at most ${fastest.toFixed(4)} rad a second`);
});

test('a fast hand that passes close by counts, also when it began and ended far away', () => {
  const p = createPond(1280, 800);
  const f = p.fish[0];
  // from 300 px on one side to 300 px on the other, straight past the fish, in a quarter of a second
  pondStep(p, 1 / 60, [{ x: f.x + 300, y: f.y + 20, was: { x: f.x - 300, y: f.y + 20 }, still: 0, speed: 2400 }], normal);
  assert.ok(f.dart > 0, 'the fish slips away');
  const q = createPond(1280, 800);
  pondStep(q, 1 / 60, [{ x: q.fish[0].x + 300, y: q.fish[0].y + 400, was: { x: q.fish[0].x - 300, y: q.fish[0].y + 400 }, still: 0, speed: 2400 }], normal);
  assert.equal(q.fish[0].dart, 0, 'a fast hand far away is nothing to it');
  const air = createAir(1280, 800, 'weinig', 520);
  const hand = { x: 600, y: 500, still: 10, speed: 0 };
  run(() => air.fly.state !== 'perched' && airStep(air, 1 / 30, normal, 0.3, [hand], env()), 30);
  const fly = air.fly;
  airStep(air, 1 / 30, normal, 0.3, [{ x: fly.x + 320, y: fly.y + 30, was: { x: fly.x - 320, y: fly.y + 30 }, still: 0, speed: 2400 }], env());
  assert.equal(fly.state, 'leaving');
});

test('at the default pace (Langzaam) a resting hand is not kept waiting: a fish up within about 8 s, the dragonfly seated within about 10 s', () => {
  const slow = { reduced: false, speed: 0.6 };
  const times = [];
  for (const [dx, dy] of [[150, 40], [-200, 100], [260, -120], [0, 220]]) {
    const p = createPond(1280, 800);
    const hand = { x: Math.max(100, Math.min(1180, p.fish[0].x + dx)), y: Math.max(100, Math.min(700, p.fish[0].y + dy)), still: 0, speed: 0 };
    let t = 0;
    for (; t < 40 && !p.fish.some((f) => f.rise > 0.9); t += 1 / 30) {
      hand.still = t;
      pondStep(p, 1 / 30, [hand], slow);
    }
    times.push(t);
  }
  times.sort((a, b) => a - b);
  assert.ok(times[1] < 8.5 && times[3] < 14, `fish: ${times.map((t) => t.toFixed(1)).join(', ')} s`);
  const fly = [];
  for (const x of [200, 640, 1000]) {
    const air = createAir(1280, 800, 'weinig', 520);
    const hand = { x, y: 560, still: 0, speed: 0 };
    let t = 0;
    for (; t < 40 && air.fly.state !== 'perched'; t += 1 / 30) {
      hand.still = t;
      airStep(air, 1 / 30, slow, 0.3, [hand], env());
    }
    fly.push(t);
  }
  assert.ok(Math.max(...fly) < 10.5, `dragonfly: ${fly.map((t) => t.toFixed(1)).join(', ')} s`);
});

test('dragonfly: a switch press while it sits elsewhere sends it over; one where it sits keeps it there', () => {
  const air = createAir(1280, 800, 'weinig', 520);
  callFly(air, 240, 600);
  run(() => air.fly.state !== 'perched' && airStep(air, 1 / 30, normal, 0.3, [], env()), 30);
  callFly(air, 260, 600); // here already
  assert.equal(air.fly.state, 'perched');
  callFly(air, 1000, 600); // over there
  assert.equal(air.fly.state, 'leaving');
  let t = 0;
  for (; t < 40 && !(air.fly.state === 'perched' && Math.abs(air.fly.x - 1000) < 220); t += 1 / 30) airStep(air, 1 / 30, normal, 0.3, [], env());
  assert.ok(t < 25, `it sits at the new place after ${t.toFixed(1)} s`);
});

test('a hand that draws is never resting: from its first moment, at 30, 60 and 100 px a second, and again after a pause', () => {
  for (const v of [30, 60, 100, 160]) {
    const h = { x: 100, y: 400 };
    let longest = 0;
    run((dt, t) => {
      h.x = 100 + v * t;
      handPace(h, dt);
      longest = Math.max(longest, h.rest);
    }, 5, 1 / 60);
    assert.ok(longest < 0.45, `${v} px a second from the first moment: rest reached ${longest.toFixed(2)} s`);
    // it stops for 1.5 s (rests), and goes on
    run((dt) => handPace(h, dt), 1.5, 1 / 60);
    assert.ok(h.rest > 0.3, `stopped: it rests (${h.rest.toFixed(2)})`);
    const x0 = h.x;
    let t0 = -1;
    run((dt, t) => {
      h.x = x0 + v * t;
      handPace(h, dt);
      if (t0 < 0 && h.rest === 0) t0 = t;
    }, 3, 1 / 60);
    assert.ok(t0 >= 0 && t0 < 1.05, `${v} px a second after a pause: drawing again after ${t0.toFixed(2)} s`);
    assert.equal(h.rest, 0);
  }
  // diagonal and curved too
  const c = { x: 400, y: 400 };
  let longest = 0;
  run((dt, t) => {
    c.x = 400 + 120 * Math.cos(t * 0.4);
    c.y = 400 + 120 * Math.sin(t * 0.4);
    handPace(c, dt);
    longest = Math.max(longest, c.rest);
  }, 8, 1 / 60);
  assert.ok(longest < 0.45, `a slow circle (48 px a second): ${longest.toFixed(2)}`);
});

test('a hand that trembles as it draws is drawing: slow lines with a wobble across them never rest', () => {
  for (const [v, amp, hz] of [[30, 1, 9], [30, 2, 9], [30, 5, 5], [60, 2, 9], [60, 5, 5], [80, 5, 5], [100, 8, 5], [45, 12, 4]]) {
    const h = { x: 100, y: 400 };
    let longest = 0;
    let resting = 0;
    let n = 0;
    run((dt, t) => {
      h.x = 100 + v * t;
      h.y = 400 + amp * Math.sin(t * 2 * Math.PI * hz);
      handPace(h, dt);
      longest = Math.max(longest, h.rest);
      n++;
      if (h.rest > 0.5) resting++;
    }, 6, 1 / 60);
    assert.ok(longest < 0.5, `${v} px a second with ${amp} px at ${hz} Hz: rest reached ${longest.toFixed(2)} s`);
    assert.equal(resting, 0);
  }
  // with a touch screen's own noise (half a pixel)
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 1.7;
  const h = { x: 100, y: 400 };
  let longest = 0;
  run((dt, t) => {
    h.x = 100 + 30 * t + noise();
    h.y = 400 + noise();
    handPace(h, dt);
    longest = Math.max(longest, h.rest);
  }, 6, 1 / 60);
  assert.ok(longest < 0.5, `noise: ${longest.toFixed(2)}`);
  // and a tremor in place, large or small, fast or slow, wherever it landed, still rests
  for (const amp of [8, 15, 22, 30]) for (const hz of [3, 4, 5, 6]) for (const phase of [0, 1, 2, 3, 4, 5]) {
    const q = { x: 500, y: 400 + amp * Math.sin(phase) };
    let resets = 0;
    run((dt, t) => {
      const r0 = q.rest || 0;
      q.y = 400 + amp * Math.sin(phase + t * 2 * Math.PI * hz);
      handPace(q, dt);
      if (t > 1.5 && q.rest < r0) resets++;
    }, 6, 1 / 60);
    assert.equal(resets, 0, `${amp} px at ${hz} Hz, phase ${phase}: rest was lost after the first second and a half`);
    assert.ok(q.rest > 4.4, `${amp} px at ${hz} Hz, phase ${phase}: rest ${q.rest.toFixed(2)}`);
  }
});

test('rest holds on any tablet\'s frame times: a large slow tremor (30 px, 2.9 to 3.1 Hz) at 60, 90 and 120 frames a second and with uneven frames, for ten seconds', () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const hz of [2.9, 3, 3.1, 4.5]) for (const fps of [30, 60, 90, 120, 0]) for (const phase of [0, 1.3, 2.6, 3.9, 5.2]) {
    const q = { x: 500, y: 400 + 30 * Math.sin(phase) };
    let t = 0;
    let lost = 0;
    while (t < 10) {
      const dt = fps ? 1 / fps : 1 / 60 + (rnd() - 0.5) * 0.004; // 0: 60 a second, each frame up to 2 ms early or late
      t += dt;
      const r0 = q.rest || 0;
      q.y = 400 + 30 * Math.sin(phase + t * 2 * Math.PI * hz);
      handPace(q, dt);
      if (t > 2 && q.rest < r0) lost++;
    }
    assert.equal(lost, 0, `${hz} Hz at ${fps || 'uneven 60'} fps, phase ${phase}: rest lost ${lost} times after the first two seconds`);
    assert.ok(q.rest > 7.5);
  }
});

test('a very slow line (18 to 23 px a second) never rests for long: its creep ends the rest', () => {
  for (const v of [18, 20, 22, 23]) for (const wobble of [0, 3]) {
    const h = { x: 100, y: 400 };
    let first = 0;
    let later = 0;
    run((dt, t) => {
      h.x = 100 + v * t;
      h.y = 400 + wobble * Math.sin(t * 2 * Math.PI * 5);
      handPace(h, dt);
      if (t < 2.5) first = Math.max(first, h.rest);
      else later = Math.max(later, h.rest);
    }, 20, 1 / 60);
    assert.ok(first < 1.05, `${v} px a second${wobble ? ' with a wobble' : ''}: at its start rest reached ${first.toFixed(2)} s`);
    assert.ok(later < 0.62, `${v} px a second${wobble ? ' with a wobble' : ''}: under way rest reached ${later.toFixed(2)} s`);
  }
});
