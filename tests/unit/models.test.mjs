import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPond, pondTouch, pondStep, ringLife, MAX_RINGS } from '../../web/js/core/pond.js';
import * as T from '../../web/js/core/tray.js';
import { rakedField, drawSand, groove, RIDGE_H } from '../../web/js/scenes/zand.js';
import { stageFor, onScreen } from '../../web/js/scenes/stage.js';

const still = { reduced: true, speed: 0 };
const slow = { reduced: false, speed: 0.6 };

test('pond: a touch makes a ring and a note from 0 to 9; rings are capped', () => {
  const p = createPond(1280, 800);
  for (let i = 0; i < 20; i++) {
    const n = pondTouch(p, (i * 61) % 1280, (i * 37) % 800);
    assert.ok(n >= 0 && n <= 9);
  }
  // at most MAX_RINGS live rings; older ones fade out quickly (never cut off), and are gone within RING_OUT
  assert.equal(p.rings.filter((r) => !r.going).length, MAX_RINGS);
  assert.ok(p.rings.length <= MAX_RINGS * 2);
  pondStep(p, 0.6, []);
  assert.equal(p.rings.length, MAX_RINGS);
});

test('pond: busyness sets the number of pads and fish', () => {
  assert.equal(createPond(1280, 800, 'weinig').fish.length, 2);
  assert.equal(createPond(1280, 800, 'meer').fish.length, 4);
  assert.ok(createPond(1280, 800, 'meer').pads.length > createPond(1280, 800, 'weinig').pads.length);
});

test('pond: rings fade away; slower motion lives longer', () => {
  const p = createPond(1280, 800);
  pondTouch(p, 400, 400);
  for (let t = 0; t < ringLife(1) + 0.1; t += 0.05) pondStep(p, 0.05, [], { reduced: false, speed: 1 });
  assert.equal(p.rings.length, 0);
  assert.ok(ringLife(0.6) > ringLife(1));
});

test('pond: fish drift towards a resting hand, and not at all with reduced motion', () => {
  const p = createPond(1280, 800, 'weinig', 7, undefined, undefined, undefined);
  const f = p.fish[0];
  const hand = { x: f.x + 300, y: f.y };
  const d0 = Math.hypot(hand.x - f.x, hand.y - f.y);
  for (let i = 0; i < 200; i++) pondStep(p, 0.05, [hand], slow);
  assert.ok(Math.hypot(hand.x - f.x, hand.y - f.y) < d0, 'came closer');
  const q = createPond(1280, 800);
  const before = q.fish.map((x) => [x.x, x.y]);
  for (let i = 0; i < 50; i++) pondStep(q, 0.05, [{ x: 100, y: 100 }], still);
  assert.deepEqual(q.fish.map((x) => [x.x, x.y]), before);
});

test('pond: fish stay on screen', () => {
  const p = createPond(800, 600);
  for (let i = 0; i < 2000; i++) pondStep(p, 0.05, [{ x: 0, y: 0 }], { reduced: false, speed: 1 });
  for (const f of p.fish) assert.ok(f.x >= 0 && f.x <= 800 && f.y >= 0 && f.y <= 600);
});

test('sand: the raked start is still (nothing slides) and raking moves sand without making or losing any', () => {
  const st = stageFor(1280, 800);
  const g = T.gridFor(1280, 800, 60000);
  const t = T.createTray(g.cols, g.rows);
  rakedField(t, st, [{ x: 640, y: 400, rx: 40, ry: 30, zone: 120 }]);
  assert.equal(T.step(t), 0, 'no step to take');
  // no neighbour step steeper than dry sand holds
  let steep = 0;
  for (let y = 0; y < t.rows; y++) for (let x = 0; x + 1 < t.cols; x++) steep = Math.max(steep, Math.abs(t.h[y * t.cols + x] - t.h[y * t.cols + x + 1]));
  assert.ok(steep < T.DRY_SLOPE, `steepest ${steep}`);
  const before = T.totals(t).sand;
  for (let i = 0; i < 40; i++) T.rake(t, 50 + i, 60, 1, 0);
  for (let i = 0; i < 200 && t.active; i++) T.step(t);
  assert.ok(Math.abs(T.totals(t).sand - before) < 1e-2, 'sand kept');
});

test('sand: a groove is narrow and soft', () => {
  assert.ok(groove(0) < groove(Math.PI));
  assert.ok(Math.abs(groove(Math.PI) - 0.25) < 1e-9);
  assert.ok(RIDGE_H * 1.25 < 0.2);
});

test('sand: drawSand writes opaque pixels into the box only', () => {
  const t = T.createTray(30, 20);
  const pix = new Uint32Array(600);
  drawSand(t, pix, { sand: [214, 200, 171], deep: [168, 150, 117], shade: 1 }, [2, 2, 5, 5]);
  assert.equal(pix[0], 0);
  assert.equal(pix[3 * 30 + 3] >>> 24, 255);
});

test('stage: cover scaling maps both ways; zones stay on screen', () => {
  const st = stageFor(1180, 820);
  const p = st.to(640, 400);
  const back = st.from(p.x, p.y);
  assert.ok(Math.abs(back.x - 640) < 1e-9 && Math.abs(back.y - 400) < 1e-9);
  assert.equal(stageFor(390, 844).portrait, true);
  const z = onScreen({ x: 5, y: 5, r: 80 }, 1000, 700);
  assert.ok(z.x - z.r >= 0 && z.y - z.r >= 0);
});

// ---------- Licht ----------
import { createLights, lightsStep, gathered, meanGlow, LIGHTS, GLOW_UP, COME, FLOOR, MAX_SPEED } from '../../web/js/core/lights.js';
import { createGrass, gust, brush, grassStep, maxBend, tipOf, MAX_GUSTS, MAX_BEND, MAX_SWING, LIT_UP } from '../../web/js/core/grass.js';

const homes = Array.from({ length: 11 }, (_, k) => [100 + k * 100, 400 + (k % 3) * 10, 1]);
const normal = { reduced: false, speed: 1 };

test('lights: busyness sets how many; a held hand gathers the near ones, slowly, and they glow', () => {
  assert.equal(createLights(homes, 'weinig').lights.length, LIGHTS.weinig);
  assert.equal(createLights(homes, 'meer').lights.length, LIGHTS.meer);
  const l = createLights(homes, 'weinig', 300);
  const hand = { id: 1, x: 300, y: 650 };
  const p = l.lights[2]; // home at (300, 400): within reach
  const far = l.lights[6]; // home at (700, 400): out of reach
  lightsStep(l, 0.05, [hand], normal);
  const d1 = Math.hypot(p.x - hand.x, p.y - hand.y);
  assert.ok(d1 > 200, 'not there at once: it travels');
  for (let i = 0; i < 200; i++) lightsStep(l, 0.05, [hand], normal);
  assert.ok(Math.hypot(p.x - hand.x, p.y - hand.y) < 90, 'settled round the hand');
  assert.ok(Math.abs(far.x - 700) < 10 && Math.abs(far.y - 400) < 10, 'a far light stays home');
  assert.ok(p.glow > 0.99 && far.glow === 0);
  assert.ok(gathered(l) >= 2 && gathered(l) < l.lights.length);
});

test('lights: let go, they drift back home and their glow fades, never faster than GLOW_DOWN', () => {
  const l = createLights(homes, 'weinig', 300);
  const hand = { id: 1, x: 300, y: 650 };
  for (let i = 0; i < 200; i++) lightsStep(l, 0.05, [hand], normal);
  const g0 = meanGlow(l);
  lightsStep(l, 0.1, [], normal);
  assert.ok(g0 - meanGlow(l) <= 0.031, 'a slow fade');
  for (let i = 0; i < 600; i++) lightsStep(l, 0.05, [], normal);
  for (const p of l.lights) assert.ok(Math.hypot(p.x - p.home.x, p.y - p.home.y) < 8);
  assert.equal(gathered(l), 0);
  assert.equal(meanGlow(l), 0);
});

test('lights: glow rises no faster than GLOW_UP a second (no flash), also for a big step', () => {
  const l = createLights(homes, 'weinig', 300);
  lightsStep(l, 0.1, [{ id: 1, x: 300, y: 420 }], normal);
  assert.ok(l.lights[2].glow <= GLOW_UP * 0.1 + 1e-9);
});

test('lights: reduced motion and after the end nothing travels; near lights still warm', () => {
  for (const [motion, faint] of [[still, false], [normal, true]]) {
    const l = createLights(homes, 'weinig', 300);
    l.faint = faint;
    const before = l.lights.map((p) => [p.x, p.y]);
    for (let i = 0; i < 100; i++) lightsStep(l, 0.05, [{ id: 1, x: 300, y: 600 }], motion);
    assert.deepEqual(l.lights.map((p) => [p.x, p.y]), before);
    assert.ok(l.lights[2].glow > 0.4 && l.lights[2].glow <= 1);
    if (faint) assert.ok(l.lights[2].glow < 0.5, 'after the end only faintly');
  }
});

test('lights: only the nearest few come to a hand; two hands each get some; the newest hand is answered at once', () => {
  const l = createLights(homes, 'weinig', Infinity);
  const a = { id: 'a', x: 300, y: 600 };
  lightsStep(l, 0.05, [a], normal);
  assert.equal(gathered(l), COME.weinig, 'the nearest four, not the whole field');
  const b = { id: 'b', x: 350, y: 600 }; // right next to the first: it would get nothing by nearness alone
  lightsStep(l, 0.05, [a, b], normal);
  const of = (id) => l.lights.filter((p) => p.owner === id).length;
  assert.ok(of('a') >= FLOOR && of('b') >= FLOOR, `a ${of('a')}, b ${of('b')}`);
  // the same after the first hand has held its lights a while (they stay with it: the floor still wins)
  for (const [ax, bx] of [[200, 260], [600, 680], [640, 700]]) {
    const m = createLights(homes, 'weinig', Infinity);
    const A = { id: 'A', x: ax, y: 650 };
    for (let i = 0; i < 60; i++) lightsStep(m, 0.05, [A], normal);
    const B = { id: 'B', x: bx, y: 650 };
    for (let i = 0; i < 100; i++) lightsStep(m, 0.05, [A, B], normal);
    const n = (id) => m.lights.filter((p) => p.owner === id).length;
    assert.ok(n('A') >= FLOOR && n('B') >= FLOOR, `A at ${ax} ${n('A')}, B at ${bx} ${n('B')}`);
  }
});

test('lights: never faster than MAX_SPEED', () => {
  const l = createLights(homes, 'weinig', Infinity);
  const hand = { id: 1, x: 1200, y: 780 };
  let prev = l.lights.map((p) => [p.x, p.y]);
  for (let i = 0; i < 200; i++) {
    lightsStep(l, 0.05, [hand], normal);
    l.lights.forEach((p, k) => assert.ok(Math.hypot(p.x - prev[k][0], p.y - prev[k][1]) <= MAX_SPEED * 0.05 + 1e-6));
    prev = l.lights.map((p) => [p.x, p.y]);
  }
});

// ---------- Wind ----------

const field = () =>
  createGrass(
    Array.from({ length: 30 }, (_, k) => ({ x: k * 40, y: 800, len: 300, w: 18, lean: 0, seed: 0, row: 1 })),
    150,
  );

test('grass: still at the start, so the scene can sleep', () => {
  const g = field();
  assert.equal(grassStep(g, 0.016, normal), false);
  assert.equal(maxBend(g), 0);
});

test('grass: a gust bends the blades it passes, travels, fades and the grass comes to rest', () => {
  const g = field();
  gust(g, 200, 650, 1, 1);
  let first = null;
  let t = 0;
  let farBent = false;
  while (grassStep(g, 0.016, normal) && t < 30) {
    t += 0.016;
    if (first === null && Math.abs(g.blades[5].bend) > 0.01) first = t;
    if (Math.abs(g.blades[12].bend) > 0.01) farBent = true;
  }
  assert.ok(first !== null && first < 0.5, 'the blade at the gust bends at once');
  assert.ok(farBent, 'the gust travels on and bends blades further along');
  assert.ok(g.blades[5].bend === 0 || Math.abs(g.blades[5].bend) < 0.01);
  assert.ok(t < 20, 'comes to rest');
  assert.equal(maxBend(g), 0);
});

test('grass: a gust to the right bends to the right; a touch sends one both ways', () => {
  const g = field();
  gust(g, 600, 650, 1, 1);
  for (let i = 0; i < 20; i++) grassStep(g, 0.016, normal);
  assert.ok(g.blades[16].bend > 0);
  const h = field();
  gust(h, 600, 650, 0, 1);
  assert.equal(h.gusts.length, 2);
  for (let i = 0; i < 40; i++) grassStep(h, 0.016, normal);
  assert.ok(h.blades[12].bend < 0 && h.blades[18].bend > 0);
});

test('grass: never folds over, and at most MAX_GUSTS gusts at once', () => {
  const g = field();
  for (let i = 0; i < 40; i++) {
    gust(g, 600, 650, 1, 1);
    brush(g, 600, 650, 40);
    grassStep(g, 0.05, normal);
    assert.ok(maxBend(g) <= MAX_BEND + 1e-9);
  }
  assert.ok(g.gusts.filter((q) => !q.fast).length <= MAX_GUSTS, 'the oldest fade out fast');
});

test('grass: a hand drawn through bends the blades near it along its way', () => {
  const g = field();
  brush(g, 400, 650, -30);
  for (let i = 0; i < 10; i++) grassStep(g, 0.016, normal);
  assert.ok(g.blades[10].bend < 0);
  assert.equal(g.blades[29].bend, 0, 'far blades are untouched');
});

test('grass: reduced motion: nothing bends and no gust travels; the blades near a touch catch light and lose it', () => {
  const g = field();
  gust(g, 400, 650, 0, 1);
  brush(g, 400, 650, 30, true);
  let lit = 0;
  for (let i = 0; i < 30; i++) {
    grassStep(g, 0.05, still);
    lit = Math.max(lit, g.blades[10].lit);
    assert.equal(maxBend(g), 0);
  }
  assert.ok(lit > 0.2);
  assert.equal(g.blades[29].lit, 0);
  for (let i = 0; i < 200; i++) grassStep(g, 0.05, still);
  assert.equal(g.blades[10].lit, 0);
  assert.equal(grassStep(g, 0.05, still), false);
});

test('grass: a blade bent over has its tip to that side and a little lower', () => {
  const b = { x: 100, y: 800, len: 300, lean: 0, bend: 0.5 };
  const t = tipOf(b);
  assert.ok(t.x > 200 && t.y > 500);
});

test('lights: once home and still, the step says nothing changes (the scene sleeps)', () => {
  const l = createLights(homes, 'weinig', 300);
  for (let i = 0; i < 100; i++) lightsStep(l, 0.05, [{ id: 1, x: 300, y: 650 }], normal);
  let busy = true;
  for (let i = 0; i < 2000 && busy; i++) busy = lightsStep(l, 0.05, [], normal);
  assert.equal(busy, false);
});

test('lights: set off gently (no full speed in the first frame) and keep their places when another light joins', () => {
  const l = createLights(homes, 'weinig', Infinity);
  const hand = { id: 1, x: 300, y: 650 };
  const p = l.lights[2];
  const y0 = p.y;
  lightsStep(l, 1 / 60, [hand], normal);
  assert.ok(Math.abs(p.y - y0) < 0.5, 'barely moved in the first frame');
  for (let i = 0; i < 300; i++) lightsStep(l, 0.05, [hand], normal);
  const places = l.lights.filter((q) => q.owner !== null).map((q) => q.place);
  assert.equal(new Set(places).size, places.length, 'each its own place');
  // a second hand comes and goes: the lights that stayed with the first keep their places
  const stay = l.lights.filter((q) => q.owner === 1).map((q) => [q, q.place]);
  lightsStep(l, 0.05, [hand, { id: 2, x: 1100, y: 650 }], normal);
  lightsStep(l, 0.05, [hand], normal);
  for (const [q, k] of stay) if (q.owner === 1) assert.equal(q.place, k);
});

test('lights: the way home keeps its pace while the session fades', () => {
  const l = createLights(homes, 'weinig', 300);
  for (let i = 0; i < 200; i++) lightsStep(l, 0.05, [{ id: 1, x: 300, y: 650 }], normal);
  for (let i = 0; i < 700; i++) lightsStep(l, 0.05, [], { reduced: false, speed: 0.06 });
  for (const p of l.lights) assert.ok(Math.hypot(p.x - p.home.x, p.y - p.home.y) < 10);
});

test('grass: reduced motion lights the grass slowly (never a flash); grass still bent eases straight, no jump', () => {
  const g = field();
  for (let i = 0; i < 5; i++) brush(g, 400, 650, 40, true);
  grassStep(g, 1 / 30, still);
  assert.ok(g.blades[10].lit <= LIT_UP / 30 + 1e-9);
  const h = field();
  gust(h, 400, 650, 1, 1);
  for (let i = 0; i < 20; i++) grassStep(h, 0.016, normal);
  const b0 = maxBend(h);
  assert.ok(b0 > 0.05);
  grassStep(h, 0.016, still);
  assert.ok(maxBend(h) > b0 * 0.9, 'not straight at once');
  for (let i = 0; i < 300; i++) grassStep(h, 0.016, still);
  assert.equal(maxBend(h), 0);
});

test('grass: a hand in the sky still bends the grass below it (the scene clamps its height); never faster than MAX_SWING', () => {
  const g = field();
  for (let i = 0; i < 30; i++) brush(g, 400, 650, 40);
  for (const b of g.blades) assert.ok(Math.abs(b.v) <= MAX_SWING + 1e-9);
});

test('lights: a trembling hand on the border of two sets keeps its lights, and they arrive', () => {
  const l = createLights(homes, 'weinig', Infinity);
  let changes = 0;
  let prev = l.lights.map((p) => p.owner);
  for (let i = 0; i < 240; i++) {
    const hand = { id: 1, x: 450 + 3 * Math.sin(i * 0.8), y: 650 + 3 * Math.cos(i * 1.1) };
    lightsStep(l, 1 / 30, [hand], { reduced: false, speed: 0.6 });
    const now = l.lights.map((p) => p.owner);
    changes += now.filter((o, k) => o !== prev[k]).length;
    prev = now;
  }
  assert.ok(changes <= COME.weinig + 2, `owner changes: ${changes}`);
  for (const p of l.lights) if (p.owner === 1) assert.ok(Math.hypot(p.x - 450, p.y - 650) < 120);
});

test('lights: with many fingers down every finger gets at least one light, two when there are enough', async () => {
  const { floorFor } = await import('../../web/js/core/lights.js');
  assert.equal(floorFor(7, 1), 2);
  assert.equal(floorFor(7, 3), 2);
  assert.equal(floorFor(7, 5), 1);
  assert.equal(floorFor(11, 10), 1);
  assert.equal(floorFor(7, 0), 2);
});
