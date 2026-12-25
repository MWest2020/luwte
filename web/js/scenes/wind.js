// Wind: long grass at dusk, seen from the side, a low tree line far off and the last warm light low in the sky
// (design-v0 section 5: "leaves or long grass that bend and drift with a swipe; no bright ribbons"). A hand drawn over
// the screen bends the grass along its way and sends a gust on ahead; a touch or a switch press sends a small gust both
// ways from where it is. The grass sways back slowly and comes to rest; then nothing moves and the scene sleeps.
//
// Layers: `base` (sky, trees, the meadow and its short back grass: drawn once per size), `fx` (the two rows of tall
// grass that bend: drawn only while something moves, two fills a row), `top` (a soft vignette).
import { createGrass, gust, brush, grassStep, maxBend } from '../core/grass.js';
import { rng } from '../core/pond.js';
import { stageFor, onScreen } from './stage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GUST_GAP = 350; // ms: a hand moving on sends at most about three gusts a second
const GUST_WALK = 60; // CSS px a hand moves sideways for the next gust

// The layouts in design units (stage.js). The horizon is low: the tall grass in front rises into the evening sky and
// stands dark against its light. Rows: [count weinig, count meer, roots from y, to y, length from, to, width from, to,
// share with a seed head]. `back`: the short grass far off (still), [count, roots from y, to y, length from, to, width
// from, to]. `trees`: the far tree line, [seed, height above the horizon].
const L = {
  land: {
    horizon: 520,
    back: [170, 540, 600, 18, 40, 5, 8],
    rows: [
      [44, 64, 640, 720, 130, 240, 9, 13, 0.25],
      [30, 44, 808, 852, 260, 520, 16, 26, 0.25],
    ],
    trees: [3, 30],
    sun: [880, 520],
    zones: [[210, 600, 125], [500, 660, 125], [790, 600, 125], [1070, 660, 125]],
  },
  port: {
    horizon: 500,
    back: [70, 516, 570, 16, 34, 4, 7],
    rows: [
      [24, 34, 650, 720, 120, 220, 8, 11, 0.25],
      [16, 22, 852, 884, 240, 470, 13, 19, 0.25],
    ],
    trees: [3, 22],
    sun: [280, 500],
    zones: [[100, 580, 92], [290, 640, 92], [110, 760, 92], [280, 800, 92]],
  },
};

const LOOK = {
  normaal: {
    sky: ['#1A2431', '#2C3546', '#5B5460', '#93775F'],
    sun: 'rgba(226,182,128,0.34)',
    trees: '#2A3038',
    meadow: ['#3A4136', '#2A3029'],
    back: 'rgba(30,37,30,0.42)',
    rows: [['#20271F', '#283025'], ['#141A14', '#1C221A']],
    seed: ['#283025', '#1C221A'],
    lit: '238,222,176',
  },
  // High contrast: a lighter evening sky and field behind darker grass.
  hoog: {
    sky: ['#162030', '#2E3848', '#77707A', '#C6A682'],
    sun: 'rgba(236,196,140,0.36)',
    trees: '#262B33',
    meadow: ['#4A5244', '#363D33'],
    back: 'rgba(16,20,16,0.55)',
    rows: [['#141912', '#191E16'], ['#060807', '#0B0E0A']],
    seed: ['#191E16', '#0B0E0A'],
    lit: '255,240,200',
  },
};

/** The blades of one row, in design units: seeded, spread evenly with a little jitter, the same every time. */
function rowBlades(spec, busy, seed, W) {
  const [nFew, nMore, y0, y1, l0, l1, w0, w1, seeds] = spec;
  const n = busy === 'meer' ? nMore : nFew;
  const rand = rng(seed);
  const out = [];
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) / n) * (W + 40) - 20 + (rand() - 0.5) * (W / n) * 0.8;
    out.push({
      x,
      y: y0 + rand() * (y1 - y0),
      len: l0 + rand() * (l1 - l0),
      w: w0 + rand() * (w1 - w0),
      lean: (rand() - 0.5) * 0.3,
      seed: rand() < seeds ? 1 : 0,
    });
  }
  return out;
}

export function createWind() {
  let st = null;
  let lay = L.land;
  let look = LOOK.normaal;
  let grass = null;
  let rows = []; // [[blade, ...], ...] (the model's blades, by row)
  let fills = []; // per row: its gradient
  let zones = [];
  let fx = null;
  let k = 1;
  let dirty = true;
  let reduced = false;
  let faint = false;
  let touches = 0;
  const head = { x: 0, y: 0, a: 0 };
  const heads = []; // the seed heads' places, filled while the blades are drawn (no garbage per frame)

  function resize(w, h, opts) {
    st = stageFor(w, h);
    lay = st.portrait ? L.port : L.land;
    look = LOOK[opts.contrast === 'hoog' ? 'hoog' : 'normaal'];
    k = opts.fxScale;
    fx = opts.fx;
    const all = [];
    rows = lay.rows.map((spec, r) =>
      rowBlades(spec, opts.busy, 31 + r * 17, st.W).map((b) => {
        const p = st.to(b.x, b.y);
        const blade = { x: p.x, y: p.y, len: b.len * st.s, w: b.w * st.s, lean: b.lean, seed: b.seed, row: r };
        all.push(blade);
        return blade;
      }),
    );
    grass = createGrass(all, 150 * clamp(st.s, 0.6, 1.4));
    // the model copies each blade: index its rows by the copies
    let i = 0;
    rows = rows.map((row) => row.map(() => grass.blades[i++]));
    const ctx = fx.getContext('2d');
    fills = lay.rows.map((spec, r) => {
      const top = st.to(0, spec[2] - spec[5]).y;
      const g = ctx.createLinearGradient(0, st.to(0, spec[3]).y, 0, top);
      g.addColorStop(0, look.rows[r][0]);
      g.addColorStop(0.45, look.rows[r][0]);
      g.addColorStop(1, look.rows[r][1]);
      return g;
    });
    zones = lay.zones.map(([x, y, r]) => onScreen({ ...st.to(x, y), r: Math.max(64, r * st.s) }, w, h));
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    drawBase(opts.base.getContext('2d'), opts.baseScale);
    drawTop(opts.top.getContext('2d'), opts.baseScale);
    dirty = true;
  }

  // ---------- still layers ----------

  function drawBase(ctx, ks) {
    const { w, h } = st;
    const hy = st.to(0, lay.horizon).y;
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, look.sky[0]);
    sky.addColorStop(0.5, look.sky[1]);
    sky.addColorStop(0.85, look.sky[2]);
    sky.addColorStop(1, look.sky[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, hy + 2);
    // the last light, low behind the trees: a wide flat glow, never a disc
    const s = st.to(lay.sun[0], lay.sun[1]);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(1, 0.42);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.5);
    g.addColorStop(0, look.sun);
    g.addColorStop(1, look.sun.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = g;
    ctx.fillRect(-w * 1.5, -h * 2.4, w * 3, h * 4.8);
    ctx.restore();
    // the meadow
    const m = ctx.createLinearGradient(0, hy, 0, h);
    m.addColorStop(0, look.meadow[0]);
    m.addColorStop(1, look.meadow[1]);
    ctx.fillStyle = m;
    ctx.fillRect(0, hy - 2, w, h - hy + 2);
    // the far trees: one low, uneven line of small crowns in the haze (no single shapes to read)
    const [tseed, th] = lay.trees;
    const tr = rng(tseed);
    ctx.beginPath();
    ctx.moveTo(-40, lay.horizon + 6);
    let tx = -40;
    let ty = lay.horizon - th * 0.5;
    ctx.lineTo(tx, ty);
    while (tx < st.W + 40) {
      const nx = tx + 14 + tr() * 46;
      const ny = lay.horizon - th * (0.15 + tr() * 0.85) * (0.45 + 0.55 * Math.abs(Math.sin(nx / 260 + 0.6)));
      ctx.quadraticCurveTo((tx + nx) / 2, Math.min(ty, ny) - 3 - tr() * (nx - tx) * 0.3, nx, ny);
      tx = nx;
      ty = ny;
    }
    ctx.lineTo(st.W + 40, lay.horizon + 6);
    ctx.closePath();
    ctx.fillStyle = look.trees;
    ctx.fill();
    // the short grass far off: still, many small blades in one tone
    const [n, y0, y1, l0, l1, w0, w1] = lay.back;
    const rand = rng(5);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i / n) * (st.W + 20) - 10 + rand() * 10;
      const y = y0 + rand() * (y1 - y0);
      const len = l0 + rand() * (l1 - l0);
      const wd = w0 + rand() * (w1 - w0);
      const lean = (rand() - 0.5) * 0.5;
      bladePath(ctx, x, y, len, wd, lean, 0);
    }
    ctx.fillStyle = look.back;
    ctx.fill();
  }

  function drawTop(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const v = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.45, w / 2, h * 0.5, Math.hypot(w, h) * 0.62);
    v.addColorStop(0, 'rgba(10,14,16,0)');
    v.addColorStop(1, 'rgba(10,14,16,0.38)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }

  /**
   * One blade onto the current path: from its root, broadest there, curving to a point; `bend` bows it over (the tip
   * bends most, the root least). Broad on purpose: thin stems read as scribbles.
   */
  function bladePath(ctx, x, y, len, wd, lean, bend, head = null) {
    const a = lean + bend;
    const tx = x + Math.sin(a) * len;
    const ty = y - Math.cos(a) * len * (1 - Math.abs(bend) * 0.08);
    const am = lean + bend * 0.35;
    const cx = x + Math.sin(am) * len * 0.55;
    const cy = y - Math.cos(am) * len * 0.55;
    const nx = Math.cos(am) * wd * 0.5;
    const ny = Math.sin(am) * wd * 0.5;
    ctx.moveTo(x - nx, y - ny);
    ctx.quadraticCurveTo(cx - nx * 0.75, cy - ny * 0.75, tx, ty);
    ctx.quadraticCurveTo(cx + nx * 0.75, cy + ny * 0.75, x + nx, y + ny);
    ctx.closePath();
    if (head) {
      // where a seed head sits: on the blade's own curve a little below the tip, and which way the curve runs there
      const t = 0.86;
      head.x = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * tx;
      head.y = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ty;
      head.a = Math.atan2(2 * (1 - t) * (cy - y) + 2 * t * (ty - cy), 2 * (1 - t) * (cx - x) + 2 * t * (tx - cx));
    }
  }

  // ---------- input ----------

  function down(hand) {
    hand.walk = 0;
    hand.gustAt = hand.t;
    gust(grass, hand.x, hand.y, 0, faint ? 0.25 : hand.big ? 0.9 : 0.6);
    touches++;
    dirty = true;
    return { breeze: hand.big ? 0.6 : 0.45 };
  }

  function move(hand, dx) {
    brush(grass, hand.x, hand.y, dx, reduced, faint ? 0.3 : 1);
    hand.walk = (hand.walk || 0) + dx;
    dirty = true;
    if (Math.abs(hand.walk) > GUST_WALK && hand.t - (hand.gustAt || 0) > GUST_GAP) {
      const s = clamp(Math.abs(hand.walk) / 240, 0.35, 1) * (faint ? 0.3 : 1);
      gust(grass, hand.x, hand.y, Math.sign(hand.walk), s);
      hand.walk = 0;
      hand.gustAt = hand.t;
      touches++;
      return { breeze: 0.25 + 0.3 * s };
    }
    return null;
  }

  function act(i) {
    const z = zones[i % zones.length];
    gust(grass, z.x, z.y, 0, faint ? 0.3 : 1);
    touches++;
    dirty = true;
    return { breeze: 0.6, note: 1 + (i % 3), vol: 0.3 };
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    reduced = !!motion.reduced;
    const moving = grassStep(grass, dt, motion);
    if (moving) dirty = true;
    return moving;
  }

  function draw() {
    if (!dirty) return;
    dirty = false;
    const ctx = fx.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fx.width, fx.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    rows.forEach((row, r) => {
      ctx.beginPath();
      for (const b of row) {
        bladePath(ctx, b.x, b.y, b.len, b.w, b.lean, b.bend, b.seed ? head : null);
        if (b.seed) heads.push(head.x, head.y, head.a);
      }
      ctx.fillStyle = fills[r];
      ctx.fill();
      // seed heads: a slim spindle on the blade's curve a little below the tip, along it, part of the silhouette
      ctx.beginPath();
      let j = 0;
      for (const b of row) {
        if (!b.seed) continue;
        const hx = heads[j++];
        const hy = heads[j++];
        const ha = heads[j++];
        const along = b.len * 0.05;
        ctx.moveTo(hx + along * Math.cos(ha), hy + along * Math.sin(ha));
        ctx.ellipse(hx, hy, along, b.w * 0.3, ha, 0, Math.PI * 2);
      }
      heads.length = 0;
      ctx.fillStyle = look.seed[r];
      ctx.fill();
      // reduced motion: the blades a touch reached hold a little light, fading
      for (const b of row) {
        if (b.lit < 0.01) continue;
        ctx.beginPath();
        bladePath(ctx, b.x, b.y, b.len, b.w, b.lean, b.bend);
        ctx.fillStyle = `rgba(${look.lit},${(0.45 * b.lit).toFixed(3)})`;
        ctx.fill();
      }
    });
  }

  return {
    name: 'wind',
    resize,
    down,
    move,
    up: () => null,
    act,
    step,
    draw,
    zones: () => zones,
    quiet: (v) => (faint = !!v),
    state: () => ({
      blades: grass.blades.length,
      gusts: grass.gusts.length,
      bend: maxBend(grass),
      lit: grass.blades.reduce((m, b) => Math.max(m, b.lit), 0),
      touches,
    }),
  };
}
