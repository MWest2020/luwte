// Zand: raked sand round stones, seen from above (docs/design/mockups-v0/02-zand-scan.html). It starts raked: long,
// gently waving lines, and circles round each stone. Every finger drawn over the sand draws its own soft groove (one
// finger, or several at once: each its own line); a palm draws one broad, shallow one. With "Hark" (the carer's
// choice) every touch rakes four parallel furrows instead. A touch that stays presses a soft hollow. A switch press
// draws one slow arc round the scanned stone (a groove, or the rake's furrows), each press the next arc. Every stone's
// raked circle is one scanning zone.
//
// The sand is Bazibo's height field (core/tray.js: dig, rake, the slow sliding of steep sand), drawn by `drawSand`, an
// adaptation of Bazibo's drawTray (web/games/rusttafel/sand-draw.js at commit d647dbeb, MIT; see NOTICE): lit from the
// top left, grainy, in Luwte's muted sand. Layers: `fx` (the sand, one pixel per cell, smoothed up by the GPU), `top`
// (the stones and a still layer of fine grain, drawn once).
import * as T from '../core/tray.js';
import { stageFor, onScreen, stone } from './stage.js';
import { handPace } from '../touch.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const CELLS = 60000;
export const RIDGE = 40; // design px between two raked lines (sparse: no pattern glare)
export const RIDGE_H = 0.1; // the depth of a raked groove (sand units; its steepest step stays under T.DRY_SLOPE per cell)
/** A raked line's profile at phase th: broad flat tops, a narrow soft groove (not a fine high-contrast stripe). */
export const groove = (th) => {
  const u = 0.5 + 0.5 * Math.cos(th);
  return 0.25 - u * u * u * u;
};
const SHH_GAP = 420; // ms
// A finger's groove (in cells of the tray, about 4 CSS px on a tablet): about as wide as a fingertip's trace in fine
// sand, shallow enough that its banks stay soft folds (design-v0: no hard stripes). A palm's is broader and shallower.
export const FINGER = Object.freeze({ r: 2.8, depth: 0.028, rim: 1.9, step: 0.6 });
export const PALM_GROOVE = Object.freeze({ r: 6.5, depth: 0.014, rim: 2.8, step: 1.1 });
const FAINT = 0.3; // after the session's end: the same groove, much lighter

// Stones [x, y, rx, ry, turn, seed, zone radius] in design units.
const L = {
  land: [[205, 212, 44, 36, 0.3, 2, 104], [640, 175, 30, 24, -0.2, 4, 76], [1055, 235, 54, 42, 0.2, 6, 104], [368, 602, 38, 34, -0.5, 9, 122], [878, 570, 52, 38, 0.1, 11, 156]],
  port: [[110, 175, 34, 28, 0.3, 2, 82], [285, 330, 28, 22, -0.2, 4, 70], [120, 520, 36, 30, 0.1, 9, 92], [270, 700, 40, 32, 0.2, 11, 96]],
};

// `shade` is how strongly a slope is lit: low, so a raked line is a soft fold and never a fine hard stripe (pattern
// glare). High contrast does not make the stripes harder: it sets the stones, darker and with a firm edge, apart from
// lighter, smoother sand.
const LOOK = {
  normaal: {
    sand: [214, 200, 171], deep: [168, 150, 117], shade: 0.8, speck: 1,
    stone: { light: '#969990', mid: '#7F837C', dark: '#565A54', top: 'rgba(162,165,156,0.4)', shadow: 'rgba(74,58,30,0.5)', contact: 'rgba(58,45,25,0.55)', edge: null },
  },
  hoog: {
    sand: [220, 205, 172], deep: [150, 132, 98], shade: 0.95, speck: 0,
    stone: { light: '#5B605C', mid: '#4C514E', dark: '#363A38', top: 'rgba(110,115,110,0.3)', shadow: 'rgba(58,45,25,0.6)', contact: 'rgba(40,30,14,0.7)', edge: '#1F1B12' },
  },
};

/** The start: long waving lines, and circles round every stone (heights in sand units, on the tray's grid). */
export function rakedField(t, st, stones) {
  const { cols, rows, h } = t;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const p = st.from(((x + 0.5) / cols) * st.w, ((y + 0.5) / rows) * st.h);
      let v = null;
      for (const s of stones) {
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        if (d < s.zone) {
          const inner = Math.max(s.rx, s.ry) * 1.15;
          v = d < inner ? 0 : groove((TAU * (d - inner)) / RIDGE);
          break;
        }
        if (d < s.zone + RIDGE * 0.7) {
          v = 0; // a smooth band between the circle and the long lines
          break;
        }
      }
      if (v === null) {
        const yy = p.y + 7 * Math.sin(p.x / 150 + p.y / 420) + 4 * Math.sin(p.x / 61);
        v = groove((TAU * yy) / RIDGE);
      }
      h[y * cols + x] = T.BASE + RIDGE_H * v;
    }
  }
  t.box = null;
  t.active = 0;
  t.draw = [0, 0, cols - 1, rows - 1];
  t.dirty = true;
}

const abgr = (r, g, b) => (0xff000000 | (clamp(b | 0, 0, 255) << 16) | (clamp(g | 0, 0, 255) << 8) | clamp(r | 0, 0, 255)) >>> 0;

/** A cell's own grain, 0-3, fixed to its place (Bazibo's grainOf). */
export function grainOf(x, y) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) & 3;
}
const GRAIN = [0.984, 0.994, 1, 1.008];

/** The tray from above into `pix` (Uint32, cols x rows), lit from the top left; only `box`. */
export function drawSand(t, pix, look, box = [0, 0, t.cols - 1, t.rows - 1]) {
  const { cols, rows, h } = t;
  const { sand, deep, shade } = look;
  for (let y = box[1]; y <= box[3]; y++) {
    for (let x = box[0]; x <= box[2]; x++) {
      const i = y * cols + x;
      const hl = h[x > 0 ? i - 1 : i];
      const hr = h[x < cols - 1 ? i + 1 : i];
      const hu = h[y > 0 ? i - cols : i];
      const hd = h[y < rows - 1 ? i + cols : i];
      // light from the top left: a slope that faces it is lighter
      let k = 1 - (hr - hl + (hd - hu)) * shade + (h[i] - T.BASE) * 0.25;
      k = clamp(k, 0.6, 1.25) * GRAIN[grainOf(x, y)];
      // dug deeper than the raking: the damper sand under it shows
      const d = h[i] < T.BASE - 0.12 ? Math.min(1, (T.BASE - 0.12 - h[i]) / 0.4) : 0;
      pix[i] = abgr((sand[0] + (deep[0] - sand[0]) * d) * k, (sand[1] + (deep[1] - sand[1]) * d) * k, (sand[2] + (deep[2] - sand[2]) * d) * k);
    }
  }
}

export function createZand() {
  let st = null;
  let tray = null;
  let img = null;
  let pix = null;
  let look = LOOK.normaal;
  let hc = false;
  let stones = [];
  let zones = [];
  let fx = null;
  const arcs = []; // switch presses: [{ s, r, a0, a1, t, dur, done }]
  const nextArc = new Map(); // stone -> presses so far
  let moved = false;
  let strokes = 0; // how many answers the sand gave (tests)
  let tool = 'vingers'; // 'vingers': a groove per finger; 'hark': four furrows per touch (the carer's choice)
  let lines = 0; // grooves drawn by fingers (tests)

  const toCell = (x, y) => ({ x: (x / st.w) * tray.cols, y: (y / st.h) * tray.rows });

  function resize(w, h, opts) {
    st = stageFor(w, h);
    hc = opts.contrast === 'hoog';
    look = LOOK[hc ? 'hoog' : 'normaal'];
    stones = (st.portrait ? L.port : L.land).map(([x, y, rx, ry, rot, seed, zone]) => ({ x, y, rx, ry, rot, seed, zone }));
    zones = stones.map((s) => onScreen({ ...st.to(s.x, s.y), r: Math.max(64, (s.zone + RIDGE * 0.5) * st.s) }, w, h)); // round the raked circle, not through it
    const g = T.gridFor(w, h, CELLS);
    tray = T.createTray(g.cols, g.rows);
    rakedField(tray, st, stones);
    fx = opts.fx;
    fx.width = g.cols;
    fx.height = g.rows;
    const ctx = fx.getContext('2d', { alpha: false });
    img = ctx.createImageData(g.cols, g.rows);
    pix = new Uint32Array(img.data.buffer);
    drawSand(tray, pix, look);
    ctx.putImageData(img, 0, 0);
    tray.dirty = false;
    tray.draw = null;
    arcs.length = 0;
    nextArc.clear();
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    drawTop(opts.top.getContext('2d'), opts.baseScale, w, h);
    const b = opts.base.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.fillStyle = '#d6c8ab';
    b.fillRect(0, 0, opts.base.width, opts.base.height);
  }

  function drawTop(ctx, ks, w, h) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    // fine grain: a few light and dark specks, still
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const grain = ctx.createImageData(W, H);
    const d = new Uint32Array(grain.data.buffer);
    let s = 0x9e3779b9;
    for (let i = 0; i < d.length; i++) {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5;
      s >>>= 0;
      const v = s & 255;
      if (!look.speck) break;
      if (v < 30) d[i] = (((10 + (v & 7)) << 24) | 0x1f3346) >>> 0;
      else if (v > 232) d[i] = ((18 << 24) | 0xe8f6ff) >>> 0;
    }
    ctx.putImageData(grain, 0, 0);
    // a soft light from the top left over the whole tray
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const lg = ctx.createLinearGradient(0, 0, w, h);
    lg.addColorStop(0, 'rgba(255,244,220,0.16)');
    lg.addColorStop(0.5, 'rgba(255,244,220,0)');
    lg.addColorStop(1, 'rgba(84,69,43,0.16)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(ks * st.s, 0, 0, ks * st.s, ks * st.ox, ks * st.oy);
    for (const so of stones) stone(ctx, so.x, so.y, so.rx, so.ry, so.rot, so.seed, look.stone, hc);
  }

  // ---------- input ----------

  let faint = false; // after the session's end: the sand still answers, only very lightly
  /** The stone under (x, y) (screen px), by its index, or -1. */
  function stoneAt(x, y) {
    const p = st.from(x, y);
    return stones.findIndex((s) => Math.hypot(p.x - s.x, p.y - s.y) <= Math.max(s.rx, s.ry) * 1.05);
  }

  let motionNow = { reduced: false, speed: 1 };
  function down(hand) {
    // a touch on a stone: the sand cannot be pressed there, so the stone answers: one slow arc is drawn round it, as
    // for a switch press (each touch the next one)
    const k = stoneAt(hand.x, hand.y);
    if (k >= 0) {
      hand.onStone = true;
      return act(k, motionNow);
    }
    const c = toCell(hand.x, hand.y);
    T.dig(tray, c.x, c.y, hand.big ? 2.6 : 1.8, faint ? 0.015 : 0.05, 1.4);
    hand.shh = hand.t;
    moved = true;
    strokes++;
    return { shh: 0.6, note: 1, vol: 0.25 };
  }

  function move(hand, dx, dy) {
    if (hand.onStone && stoneAt(hand.x, hand.y) < 0) hand.onStone = false; // off the stone: it is on the sand now
    // The pen: where this hand's line was last drawn to. A line is always drawn on from there, so whatever is held
    // back below leaves no gap when the hand goes on.
    // (after the hand's middle jumped without a move, `shifted`: on from where the hand is now, no line across)
    if (!hand.pen) hand.pen = { x: hand.x - dx, y: hand.y - dy };
    // A touch that has not yet got anywhere draws nothing yet (a tap; a tremor's swings): the line starts when the
    // finger is well away from where it landed, or when the middle of where it has been has moved off from there
    // (a slow start). It is then drawn from where it landed.
    if (!hand.setOff) {
      const far = Math.hypot(hand.x - hand.pen.x, hand.y - hand.pen.y);
      const mid = hand.anchor ? Math.hypot(hand.anchor.x - hand.pen.x, hand.anchor.y - hand.pen.y) : 0;
      if (far < 45 && mid < 14) return null;
      hand.setOff = true;
    }
    // a hand that rests (and trembles) presses its bowl (press): it draws no groove until it sets off again, and
    // then from where its line was last drawn to
    if ((hand.rest || 0) > 0.6) return null;
    const a = toCell(hand.pen.x, hand.pen.y);
    hand.pen = { x: hand.x, y: hand.y };
    const b = toCell(hand.x, hand.y);
    if (tool === 'hark') rakeLine(a, b);
    else {
      if (!hand.drew) {
        hand.drew = true;
        lines++;
      }
      grooveLine(a, b, hand.big ? PALM_GROOVE : FINGER);
    }
    moved = true;
    strokes++;
    if (hand.t - (hand.shh || 0) > SHH_GAP && Math.hypot(dx, dy) > 4) {
      hand.shh = hand.t;
      return { shh: 0.5 };
    }
    return null;
  }

  /** Rake from cell a to cell b, a tine set every 0.8 cells. */
  function rakeLine(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const n = Math.ceil(Math.hypot(dx, dy) / 0.8);
    for (let i = 1; i <= n; i++) {
      const x = a.x + (dx * i) / n;
      const y = a.y + (dy * i) / n;
      if (faint) T.dig(tray, x, y, 1.1, 0.012, 1.1, dx, dy);
      else T.rake(tray, x, y, dx, dy);
    }
  }

  /** One finger's groove from cell a to cell b: a round brush every `g.step` cells, the sand pushed to its banks. */
  function grooveLine(a, b, g, soft = 1) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / g.step));
    const depth = g.depth * (faint ? FAINT : 1) * soft;
    for (let i = 1; i <= n; i++) T.dig(tray, a.x + (dx * i) / n, a.y + (dy * i) / n, g.r, depth, g.rim, dx, dy);
  }

  /** How many raked circles fit round a stone. */
  const ringsOf = (so) => Math.max(1, Math.floor((so.zone - Math.max(so.rx, so.ry) * 1.15) / RIDGE - 0.3));

  /** A switch press: one slow half circle round the stone, each press the next one, further out. */
  function act(i, motion) {
    const k = i % stones.length;
    const so = stones[k];
    if (faint) {
      // after the end: a light touch of the sand beside the stone, nothing more
      const p = st.to(so.x, so.y - Math.max(so.rx, so.ry) * 1.6);
      const c = toCell(p.x, p.y);
      T.dig(tray, c.x, c.y, 1.8, 0.015, 1.2);
      strokes++;
      return null;
    }
    // one arc at a time round a stone (a touch or a press while one is drawn gets the note and the light)
    if (arcs.some((arc) => arc.k === k)) return { note: 2 + (k % 3), vol: 0.3 };
    // press j: the j-th half circle; two halves make a ring, the rings step outwards and stay inside the stone's zone
    const j = nextArc.get(k) || 0;
    nextArc.set(k, j + 1);
    const inner = Math.max(so.rx, so.ry) * 1.15;
    const rings = ringsOf(so);
    const r = inner + RIDGE * (0.5 + (Math.floor(j / 2) % rings));
    const a0 = -Math.PI / 2 + (j % 2) * Math.PI;
    // once all of a stone's circles are drawn, further arcs are drawn lightly over them (three tenths as deep): the
    // sand keeps answering, visibly, however often a stone is touched or pressed, and no circle soon becomes a trench
    const pass = Math.floor(j / (2 * rings));
    const arc = { k, r, a0, a1: a0 + Math.PI, t: 0, tool, soft: pass ? 0.3 : 1, dur: motion.reduced ? 0 : 2.4 / Math.max(0.5, motion.speed) };
    arcs.push(arc);
    strokes++;
    if (motion.reduced) stepArc(arc, 1);
    return { shh: 0.6, note: 2 + (k % 3), vol: 0.4 };
  }

  const ARC_STEPS = 48;
  function stepArc(arc, upto) {
    const so = stones[arc.k];
    arc.j = arc.j || 0;
    while (arc.j <= ARC_STEPS * upto) {
      const a = arc.a0 + ((arc.a1 - arc.a0) * arc.j) / ARC_STEPS;
      const p = st.to(so.x + Math.cos(a) * arc.r, so.y + Math.sin(a) * arc.r);
      const c = toCell(p.x, p.y);
      if (arc.tool === 'hark' && arc.soft === 1) T.rake(tray, c.x, c.y, -Math.sin(a), Math.cos(a)); // the tines across the arc
      else if (arc.tool === 'hark') {
        // the rake's four tines, lightly (T.rake's own places, a part of its depth)
        const rx = Math.cos(a) * 4.2;
        const ry = Math.sin(a) * 4.2;
        for (let n = 0; n < 4; n++) T.dig(tray, c.x + rx * (n - 1.5), c.y + ry * (n - 1.5), 1.1, 0.05 * arc.soft, 1.1, -Math.sin(a), Math.cos(a));
      }
      else if (arc.last) grooveLine(arc.last, c, FINGER, arc.soft); // one groove, as a finger draws it
      arc.last = c;
      arc.j++;
    }
    arc.done = upto;
  }

  // ---------- the loop ----------

  // A finger that stays: its hollow slowly grows deeper and wider, for a few seconds (v3: a hand that cannot draw
  // still shapes the sand; the first press is `down`). The sand it presses away rises round it, as everywhere.
  // With reduced motion the hollow does not grow: one firmer press, once the finger has stayed.
  const PRESS_EVERY = 0.35; // s at speed 1
  const PRESS_TIMES = 10;
  function press(dt, hands, motion) {
    const still = !!motion?.reduced;
    const every = PRESS_EVERY / Math.max(0.4, motion?.speed || 1);
    for (const h of hands) {
      handPace(h, dt);
      if (h.onStone || stoneAt(h.anchor.x, h.anchor.y) >= 0) continue; // (a finger on a stone presses no sand)
      if (h.rest < 0.7 || h.rest < (h.pressRest || 0)) {
        // it moved on (or came to rest again somewhere else): a new hollow may grow there
        h.pressed = 0;
        h.pressAt = 0;
        h.pressRest = h.rest;
        continue;
      }
      h.pressRest = h.rest;
      if ((h.pressed || 0) >= (still ? 1 : PRESS_TIMES) || h.rest - (h.pressAt || 0) < every) continue;
      h.pressAt = h.rest;
      h.pressed = (h.pressed || 0) + 1;
      // where the hand settled (a trembling finger presses one hollow, not a smear): a bowl about a fingertip and a
      // half wide, deep enough to stay readable when the light under the finger has gone
      const c = toCell(h.anchor.x, h.anchor.y);
      // it grows from a fingertip's dent to a bowl about two fingers wide, its sand in a soft raised rim round it
      // (deep enough that the damper sand under the raking shows: a shallow wide bowl alone has no slope to see)
      const r = (h.big ? 4 : 3) + (still ? 2.5 : h.pressed * 0.38);
      T.dig(tray, c.x, c.y, r, (faint ? 0.006 : 0.046) * (still ? 6 : 1), 2.4);
      moved = true;
      presses++;
    }
  }
  let presses = 0; // (tests)

  function step(dt, hands = [], motion = null) {
    if (motion) motionNow = motion;
    press(dt, hands, motion);
    for (const arc of arcs) {
      if (arc.done >= 1) continue;
      arc.t += dt;
      stepArc(arc, arc.dur ? Math.min(1, arc.t / arc.dur) : 1);
    }
    for (let i = arcs.length - 1; i >= 0; i--) if (arcs[i].done >= 1) arcs.splice(i, 1);
    if (tray.active || moved) T.step(tray);
    moved = false;
    return tray.active > 0 || arcs.length > 0 || tray.dirty;
  }

  function draw() {
    if (tray.dirty && tray.draw) {
      const b = tray.draw;
      drawSand(tray, pix, look, b);
      fx.getContext('2d', { alpha: false }).putImageData(img, 0, 0, b[0], b[1], b[2] - b[0] + 1, b[3] - b[1] + 1);
      tray.dirty = false;
      tray.draw = null;
    }
  }

  return {
    name: 'zand',
    pixelGrid: true,
    resize,
    down,
    move,
    /** A short quick stroke that was lifted before its line had started (under 45 px) is drawn now, whole. */
    up: (hand) => {
      if (!hand.setOff && hand.pen && !hand.onStone && Math.hypot(hand.x - hand.pen.x, hand.y - hand.pen.y) >= 16 && (hand.rest || 0) < 0.3) {
        const a = toCell(hand.pen.x, hand.pen.y);
        const b = toCell(hand.x, hand.y);
        if (tool === 'hark') rakeLine(a, b);
        else grooveLine(a, b, hand.big ? PALM_GROOVE : FINGER);
        moved = true;
        strokes++;
      }
      return null;
    },
    act,
    step,
    draw,
    zones: () => zones,
    quiet: (v) => (faint = !!v),
    /** The hand's middle moved without a move of its own: its line goes on from where the hand is now. */
    shifted: (hand) => {
      hand.pen = null;
      hand.trail = null; // (and its rest is judged anew from there: the jump is not the hand moving off)
      hand.anchor = null;
    },
    /** The carer's settings that change how the sand answers, not what it looks like (no new sand). */
    configure: (c) => (tool = c.zandTool === 'hark' ? 'hark' : 'vingers'),
    state: () => ({ presses, cols: tray.cols, rows: tray.rows, arcs: arcs.length, strokes, lines, tool, sum: T.totals(tray).sand }),
  };
}
