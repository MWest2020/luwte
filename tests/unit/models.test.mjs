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
