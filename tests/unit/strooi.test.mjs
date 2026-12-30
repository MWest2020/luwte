// Strooien, Luwte's second Bazibo activity: the sand model (core/strooi.js) and its sound's caps (audio.js pourGain).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../../web/js/core/strooi.js';
import { pourGain, POUR_PEAK } from '../../web/js/audio.js';

const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const run = (t, n, f = 0.55) => {
  for (let k = 0; k < n; k++) P.step(t, f);
};
// what the scene does: while the peak stands at the cap, the whole sand a row down (here at once, there gliding)
const play = (t, f = 0.55) => {
  P.step(t, f);
  if (P.peak(t) >= P.CAP) P.shift(t);
};

test('strooi: cells of about 5 CSS px, never more than CELLS; a phone and a tablet', () => {
  for (const [w, h] of [[1280, 800], [390, 844], [820, 1180], [2560, 1600]]) {
    const g = P.gridFor(w, h);
    assert.ok(g.cols * g.rows <= P.CELLS * 1.02, `${w}x${h}: ${g.cols * g.rows} cells`);
    assert.ok(g.size >= P.CELL && w / g.cols >= 4.5, `${w}x${h}: ${w / g.cols} px a cell`);
  }
});

test('strooi: poured grains fall and come to rest in a heap; nothing is lost on the way', () => {
  const t = P.createTray(120, 80, 3);
  for (let k = 0; k < 120; k++) {
    P.pour(t, 60, 10, 1, 2, 1.3);
    P.step(t);
  }
  run(t, 400);
  assert.equal(t.grains, 240);
  let n = 0;
  for (const v of t.g) if (v) n++;
  assert.equal(n, 240, 'every grain is in the grid');
  // every grain lies on the floor or on another grain: none hangs in the air
  for (let y = 0; y < t.rows - 1; y++) for (let x = 0; x < t.cols; x++) if (t.g[y * t.cols + x]) assert.ok(t.g[(y + 1) * t.cols + x], `a grain in the air at ${x},${y}`);
  // a heap: lower than 45 degrees on average (dry sand), wider than high
  const tops = Array.from({ length: t.cols }, (_, x) => t.rows - P.topOf(t, x));
  const high = Math.max(...tops);
  const wide = tops.filter((v) => v > 0).length;
  assert.ok(high > 4 && wide > high * 2, `a heap ${wide} wide, ${high} high`);
  assert.equal(t.moving, 0, 'settled: nothing moves, nothing waits');
});

test('strooi: a falling stream thins as it falls (a grain gathers speed), and the heap\'s height ignores what still falls', () => {
  const t = P.createTray(60, 120, 5);
  for (let k = 0; k < 30; k++) {
    P.pour(t, 30, 2, 1, 2, 1);
    P.step(t);
  }
  let low = 0;
  let high = 0;
  for (let y = 0; y < 20; y++) for (let x = 0; x < 60; x++) if (t.g[y * 60 + x]) high++;
  for (let y = 60; y < 80; y++) for (let x = 0; x < 60; x++) if (t.g[y * 60 + x]) low++;
  assert.ok(low < high, `fewer grains lower down the stream (${low} < ${high})`);
  assert.ok(P.height(t) < 0.2, 'the stream is not the heap');
});

test('strooi: a touch on the heap pours on top of it there (never into it, never nothing)', () => {
  const t = P.createTray(80, 60, 2);
  for (let y = 40; y < 60; y++) for (let x = 0; x < 80; x++) t.g[y * 80 + x] = 2;
  t.grains = 20 * 80;
  const put = P.pour(t, 40, 50, 1, 5, 1);
  assert.equal(put, 5);
  for (let y = 40; y < 60; y++) for (let x = 0; x < 80; x++) assert.equal(t.g[y * 80 + x], 2, 'the heap is not overwritten');
  assert.ok([...t.g.slice(0, 40 * 80)].filter((v) => v === 1).length === 5, 'the five lie above it');
});

test('strooi: it never runs full: pouring on and on at one place, the peak stays at the cap and the sand sinks out below', () => {
  const t = P.createTray(100, 70, 9);
  let poured = 0;
  for (let k = 0; k < 6000; k++) {
    poured += P.pour(t, 50, 4, 1 + (k % 5), 3, 1.6);
    play(t);
    assert.ok(P.peak(t) <= P.CAP + 0.04, `step ${k}: peak ${P.peak(t)}`);
  }
  assert.ok(poured >= 6000 * 3 * 0.95, 'every step still pours: a touch is never refused');
  assert.ok(t.drained > 0 && t.grains < poured);
});

test('strooi: a settled heap stays settled however long the tray runs (no counter that wraps), also after a resize', () => {
  const t = P.createTray(80, 50, 4);
  for (let k = 0; k < 200; k++) {
    P.pour(t, 40, 5, 1, 2, 1);
    P.step(t);
  }
  run(t, 300);
  const h = P.height(t);
  assert.ok(h > 0.1);
  for (let k = 0; k < 600; k++) {
    P.step(t);
    assert.equal(P.height(t), h, `step ${k}`);
  }
  for (let i = 0; i < t.g.length; i++) if (t.g[i]) assert.ok(P.still(t, i));
  const u = P.resize(t, 70, 60);
  const hu = P.height(u);
  for (let k = 0; k < 400; k++) P.step(u);
  assert.ok(Math.abs(P.height(u) - hu) < 0.05, `${hu} -> ${P.height(u)}`);
});

test('strooi: heavy pouring (five palms at Prikkelrijk\'s rate, on a phone\'s tray) never fills it: the peak stays at the cap', () => {
  const t = P.createTray(78, 168, 3);
  for (let k = 0; k < 9000; k++) {
    for (let h = 0; h < 5; h++) P.pour(t, 8 + h * 15, 6, 1 + (h % 5), 3, 1.95);
    play(t, 0.6);
    if (k % 50 === 0) assert.ok(P.peak(t) <= P.CAP + 0.06, `step ${k}: ${P.peak(t)}`);
  }
  assert.ok(t.drained > 0);
});

test('strooi: a palm pouring densely from high (Prikkelrijk\'s rate) builds a heap; nothing runs out in the air', () => {
  const t = P.createTray(256, 160, 6);
  for (let k = 0; k < 700; k++) {
    P.pour(t, 128, 24, 9, 3, 1.95); // (a palm at Prikkelrijk: 2.5 x 1.2 grains, radius 1.5 x 1.3)
    P.step(t, 0.6);
    // nothing runs out while the heap stands under FILL (no grain is lost in the air)
    if (P.height(t) < P.FILL - 0.05) assert.equal(t.drained, 0, `step ${k}`);
  }
  run(t, 500, 0.6);
  assert.ok(P.height(t) >= 0.15, `height ${P.height(t)}`);
  // a heap, wider than high, not a pillar
  const tops = Array.from({ length: t.cols }, (_, x) => t.rows - P.topOf(t, x));
  assert.ok(tops.filter((v) => v > 0).length > Math.max(...tops) * 2);
});

test('strooi: at the cap nothing is deleted on the heap: only what sinks under the ledge leaves; most of the poured sand stays', () => {
  const t = P.createTray(120, 80, 8);
  let poured = 0;
  let shifted = 0;
  for (let k = 0; k < 3000; k++) {
    for (let h = 0; h < 5; h++) poured += P.pour(t, 40 + h * 10, 4, 1 + h, 2.5, 1.5);
    P.step(t, 0.6);
    if (P.peak(t) >= P.CAP) {
      let bottom = 0;
      for (let x = 0; x < t.cols; x++) if (t.g[(t.rows - 1) * t.cols + x]) bottom++;
      P.shift(t);
      shifted += bottom;
    }
  }
  assert.equal(t.drained, shifted, 'every grain that left went out under the ledge, a row at a time');
  assert.equal(t.grains + t.drained, poured);
});

test('strooi: once nothing moves, every grain lies still (the loop may sleep)', () => {
  const t = P.createTray(60, 40, 9);
  for (let k = 0; k < 100; k++) {
    P.pour(t, 30, 3, 1, 2, 1);
    P.step(t);
  }
  let k = 0;
  while (t.moving && k < 2000) {
    P.step(t);
    k++;
  }
  for (let i = 0; i < t.g.length; i++) if (t.g[i]) assert.ok(P.still(t, i), `grain ${i} not still after ${k} steps`);
});

test('strooi: settleAir brings every grain in the air down onto what is under it, lying still; nothing lost', () => {
  const t = P.createTray(60, 50, 4);
  for (let k = 0; k < 160; k++) {
    P.pour(t, 30, 3, 1, 2, 1.3);
    P.step(t);
  }
  const n = t.grains;
  P.settleAir(t);
  // a heap, not a needle: no column's top more than two rows above both its neighbours
  const tops = Array.from({ length: t.cols }, (_, x) => t.rows - P.topOf(t, x));
  for (let x = 1; x < t.cols - 1; x++) assert.ok(tops[x] - Math.max(tops[x - 1], tops[x + 1]) <= 2, `column ${x}: ${tops[x - 1]} ${tops[x]} ${tops[x + 1]}`);
  let count = 0;
  for (let i = 0; i < t.g.length; i++) {
    if (!t.g[i]) continue;
    count++;
    assert.ok(i >= t.g.length - t.cols || t.g[i + t.cols], 'none in the air');
    assert.ok(P.still(t, i));
  }
  assert.equal(count, n);
  assert.equal(t.grains, n);
});

test('strooi: reduced motion at the cap: the heap grows wider, never higher; only a full width sinks a row', () => {
  const t = P.createTray(60, 50, 2);
  for (let k = 0; k < 3000; k++) P.land(t, 30, 1, 2, 1);
  for (let x = 0; x < t.cols; x++) assert.ok((t.rows - P.topOf(t, x)) / t.rows <= P.CAP + 0.05);
  assert.equal(t.full, true, 'the whole width at its cap');
  assert.equal(P.sink(t), true);
  assert.equal(t.full, false);
});

test('strooi: reduced motion: grains are laid at once where they rest, never in the air; a high heap sinks a row at once', () => {
  const t = P.createTray(90, 60, 4);
  let laid = 0;
  for (let k = 0; k < 900; k++) {
    laid += P.land(t, 45, 1, 2, 1);
    if (k % 12 === 0) P.sink(t);
  }
  assert.ok(laid > 1500);
  for (let y = 0; y < t.rows - 1; y++) for (let x = 0; x < t.cols; x++) if (t.g[y * t.cols + x]) assert.ok(t.g[(y + 1) * t.cols + x], `a laid grain in the air at ${x},${y}`);
  assert.ok(P.height(t) <= P.FILL + 0.05, `height ${P.height(t)}`);
  assert.ok(t.drained > 0);
  // laid as a heap (rolled down its sides), not a pillar
  const tops = Array.from({ length: t.cols }, (_, x) => t.rows - P.topOf(t, x));
  assert.ok(tops.filter((v) => v > 0).length > Math.max(...tops), 'wider than high');
});

test('strooi: the same sand on another screen size (turned): kept, its foot on the floor', () => {
  const t = P.createTray(100, 60, 1);
  for (let k = 0; k < 300; k++) {
    P.pour(t, 50, 5, 1, 2, 1);
    P.step(t);
  }
  run(t, 300);
  const u = P.resize(t, 60, 100);
  assert.ok(u.grains > t.grains * 0.25 && u.grains < t.grains * 1.2, `${t.grains} -> ${u.grains}`);
  assert.ok(u.g.slice((u.rows - 1) * u.cols).some(Boolean), 'it stands on the floor');
});

test('strooi: only the cells that changed are drawn again (a rectangle round them)', () => {
  const t = P.createTray(100, 60, 1);
  P.takeDirty(t);
  assert.equal(P.takeDirty(t), null);
  P.pour(t, 30, 10, 1, 1, 0);
  P.step(t);
  const [x0, y0, x1, y1] = P.takeDirty(t);
  assert.ok(x0 >= 27 && x1 <= 33 && y0 >= 8 && y1 <= 14, `${x0},${y0}-${x1},${y1}`);
});

test('strooi: the presets: Prikkelarm soft (three tones, a narrow stream), Gewoon, Prikkelrijk (seven colours, fuller)', () => {
  assert.equal(P.toneOf({ motion: 'stil', palette: 'grijs', busy: 'weinig' }), 'zacht');
  assert.equal(P.toneOf({ motion: 'stil', palette: 'kleur' }), 'gewoon', 'Alles stil keeps the colours');
  assert.equal(P.toneOf({ motion: 'stil', palette: 'grijs', busy: 'meer' }), 'rijk');
  assert.equal(P.toneOf({ motion: 'langzaam', busy: 'meer' }), 'rijk');
  assert.equal(P.toneOf({}), 'gewoon');
  const { zacht, gewoon, rijk } = P.POURS;
  assert.deepEqual([zacht.colours, gewoon.colours, rijk.colours], [3, 5, 7]);
  assert.ok(zacht.radius < gewoon.radius && gewoon.rate < rijk.rate); // (Prikkelarm lays its grains at once: its rate is laid grains)
  assert.ok(zacht.hiss < gewoon.hiss && zacht.dark < gewoon.dark, 'Prikkelarm: a softer, darker hiss');
});

test('strooi: the colours: two layers one after the other always differ clearly, also in grey; all clear of the wall', () => {
  for (const tone of ['zacht', 'gewoon', 'rijk']) {
    for (const contrast of ['normaal', 'hoog']) {
      const cs = P.sandColours(tone, contrast);
      assert.equal(cs.length, P.POURS[tone].colours);
      const ys = cs.map(P.GREY);
      for (let i = 0; i < ys.length; i++) {
        const next = ys[(i + 1) % ys.length];
        assert.ok(ratio(ys[i], next) >= 1.25, `${tone}/${contrast}: colour ${i} and the next in grey ${ratio(ys[i], next).toFixed(2)}`);
        assert.ok(ratio(ys[i], P.WALL_Y[contrast]) >= 2.4, `${tone}/${contrast}: colour ${i} against the wall ${ratio(ys[i], P.WALL_Y[contrast]).toFixed(2)}`);
      }
    }
  }
});

test('strooi: the hiss: one stream at its gain, many at most 1.5x, Prikkelarm softer, none when nothing pours', () => {
  assert.equal(pourGain(0), 0);
  assert.equal(pourGain(1), POUR_PEAK);
  assert.ok(pourGain(10) <= POUR_PEAK * 1.5 + 1e-9);
  assert.ok(pourGain(2) > pourGain(1) && pourGain(2) < pourGain(1) * 1.4);
  assert.ok(pourGain(1, 'zacht') < pourGain(1, 'gewoon'));
});
