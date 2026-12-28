// Wind: long grass at dusk, seen from the side, a low tree line far off and the last warm light low in the sky
// (design-v0 section 5: "leaves or long grass that bend and drift with a swipe; no bright ribbons"). A hand drawn over
// the screen bends the grass along its way and sends a gust on ahead; a touch or a switch press sends a small gust both
// ways from where it is. The grass sways back slowly and comes to rest; then nothing moves and the scene sleeps.
//
// The whole screen answers: a hand in the sky sends its wind into the grass below it.
//
// v3: the scene changes slowly by itself. A light breeze comes and goes in long swells and the grass leans and waves
// with it (core/grass.js `swell`); long clouds drift, the last light swells and dims a little and a cloud's shadow
// crosses the meadow; a few leaves drift across, a touch stirs one up, a gust or a hand carries them along; and a
// dragonfly sometimes visits, comes to a hand that rests, lands on a blade near it and flies off (core/air.js). With
// reduced motion none of that moves (the dragonfly appears, sitting, beside a resting hand and fades again).
//
// Layers: `base` (sky, the far trees in the haze and the meadow: drawn once per size), `under` (the clouds, the light
// and the cloud's shadow: a few soft elements the compositor moves and fades), `fx` (the two rows of tall grass that
// bend, one fill a row), `over` (the leaves: small sprites), `top` (short grass close by and a soft vignette) and
// `above` (the dragonfly).
import { createGrass, gust, brush, grassStep, maxBend, swell, tipOf } from '../core/grass.js';
import { createAir, airStep, airGust, airBrush, leafFrom, callFly } from '../core/air.js';
import { rng } from '../core/pond.js';
import { stageFor, onScreen } from './stage.js';
import { handPace } from '../touch.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GUST_GAP = 350; // ms: a hand moving on sends at most about three gusts a second
const GUST_WALK = 60; // CSS px a hand moves sideways for the next gust
// The grass layer's canvas pixels at most: a cheap tablet rasterises every blade every frame while the grass moves
// (tools/luwte-fps.py); over the grass band only this still gives about 0.6 canvas px per CSS px on a 1280 x 800 tablet.
const FX_PIXELS = 190000;

// The layouts in design units (stage.js). The horizon is low: the tall grass in front rises into the evening sky and
// stands dark against its light, and against the dusk-lit meadow below it. Rows: [count weinig, count meer, roots from
// y, to y, length from, to, width from, to]. `trees`: the far tree line, [seed, height above the horizon].
const L = {
  land: {
    horizon: 520,
    rows: [
      [44, 52, 800, 830, 230, 340, 7, 10],
      [34, 36, 808, 852, 260, 520, 12, 18],
    ],
    trees: [3, 26],
    tufts: [120, 812, 846, 70, 125],
    sun: [880, 520],
    zones: [[210, 600, 125], [500, 660, 125], [790, 600, 125], [1070, 660, 125]],
  },
  port: {
    horizon: 500,
    rows: [
      [28, 36, 846, 870, 280, 380, 6, 9],
      [20, 25, 852, 884, 240, 470, 10, 15],
    ],
    trees: [3, 20],
    tufts: [44, 856, 890, 70, 120],
    sun: [280, 500],
    zones: [[100, 570, 88], [290, 625, 88], [110, 690, 88], [280, 735, 88]],
  },
};

// The meadow is lit by the evening sky, lighter towards the horizon: the dark grass stands out against it (front
// blades against the meadow 2.7:1 to 3.3:1 (high contrast 3.0 to 3.8), against the sky more; the vignette stays off
// the meadow).
const LOOK = {
  normaal: {
    sky: ['#1A2431', '#2C3546', '#5B5460', '#93775F'],
    sun: 'rgba(226,182,128,0.34)',
    cloud: 'rgba(176,146,128,0.2)',
    trees: '#3E3C45',
    haze: 'rgba(150,132,120,0.22)',
    seam: 'rgba(120,118,108,0.6)',
    meadow: ['#646C57', '#5B644F', '#555E4A'],
    far: '#57575A',
    glow: '236,212,160',
    rows: ['#1D241C', '#121712'],
    lit: '214,192,146',
    leaves: ['#B49A62', '#9C8A5C', '#A9784F'],
    shadow: 'rgba(14,20,16,0.3)',
    fly: { body: '#6F9197', edge: 'rgba(14,20,22,0.5)', wing: 'rgba(236,230,210,0.5)', vein: 'rgba(236,230,210,0.75)', blur: 'rgba(236,230,210,0.26)' },
  },
  // High contrast: a lighter evening sky and meadow behind near-black grass.
  hoog: {
    sky: ['#162030', '#2E3848', '#77707A', '#C6A682'],
    sun: 'rgba(236,196,140,0.36)',
    cloud: 'rgba(176,146,128,0.16)',
    trees: '#47444D',
    haze: 'rgba(190,168,140,0.24)',
    seam: 'rgba(130,126,112,0.55)',
    meadow: ['#7A826A', '#68705A', '#5A624E'],
    far: '#66626A',
    glow: '246,224,176',
    rows: ['#121610', '#070907'],
    lit: '226,204,156',
    leaves: ['#DCC68C', '#C9B57E', '#D2A070'],
    shadow: 'rgba(10,14,10,0.26)',
    fly: { body: '#9FCDD2', edge: 'rgba(6,10,12,0.9)', wing: 'rgba(246,242,226,0.72)', vein: 'rgba(250,246,232,0.95)', blur: 'rgba(246,242,226,0.4)' },
  },
};

/** The blades of one row, in design units: seeded, spread evenly over [x0, x1] with a little jitter, the same every time. */
function rowBlades(spec, busy, seed, x0, x1) {
  const [nFew, nMore, y0, y1, l0, l1, w0, w1] = spec;
  const n = busy === 'meer' ? nMore : nFew;
  const rand = rng(seed);
  const span = x1 - x0 + 40;
  const out = [];
  for (let k = 0; k < n; k++) {
    // grass in a light steady breeze: most blades lean and droop the same way, a few a little the other way
    const one = rand() < 0.75;
    const lean = one ? 0.02 + rand() * 0.12 : -(0.01 + rand() * 0.04);
    out.push({
      x: x0 - 20 + ((k + 0.5) / n) * span + (rand() - 0.5) * (span / n) * 0.8,
      y: y0 + rand() * (y1 - y0),
      len: l0 + rand() * (l1 - l0),
      w: w0 + rand() * (w1 - w0),
      lean,
      // its own resting curve, the way it leans: grass droops, it is never a straight spike
      arch: one ? 0.28 + rand() * 0.24 : -(0.18 + rand() * 0.12),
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
  let zones = [];
  let fx = null;
  let k = 1;
  let dirty = true;
  let reduced = false;
  let faint = false;
  let touches = 0;
  let bandTop = 0; // screen y where the grass layer begins
  let grassTop = 0; // screen y: a hand above this sends its wind into the grass at this height
  let air = null; // the leaves and the dragonfly (core/air.js)
  let leafEls = []; // a pool of leaf sprites
  let fly = null; // the dragonfly's sprites: { box, still, beat }
  let sky = []; // the clouds, the light and the cloud's shadow: [{ el, x, y, w, pace, kind }]
  let unit = 1;
  let leafAt = -Infinity; // when a touch last stirred a leaf up (the scene's own time)
  let flyVisits = 0;

  function resize(w, h, opts) {
    st = stageFor(w, h);
    lay = st.portrait ? L.port : L.land;
    look = LOOK[opts.contrast === 'hoog' ? 'hoog' : 'normaal'];
    fx = opts.fx;
    const all = [];
    const x0 = st.from(0, 0).x; // the design's visible width (a 4:3 screen cuts its sides off)
    const x1 = st.from(w, 0).x;
    grassTop = st.to(0, lay.horizon + 60).y;
    rows = lay.rows.map((spec, r) =>
      rowBlades(spec, opts.busy, 31 + r * 17, x0, x1).map((b) => {
        const p = st.to(b.x, b.y);
        const blade = { x: p.x, y: p.y, len: b.len * st.s, w: b.w * st.s, lean: b.lean, arch: b.arch, row: r };
        all.push(blade);
        return blade;
      }),
    );
    grass = createGrass(all, 150 * clamp(st.s, 0.6, 1.4));
    // the grass layer covers only the band the blades can reach (from the highest tip down), so its canvas pixels go
    // where the grass is: sharp blade edges at a cheap tablet's budget
    bandTop = Math.max(0, Math.floor(Math.min(...all.map((b) => b.y - b.len)) - 12));
    const bandH = Math.max(1, h - bandTop);
    k = Math.min(opts.spriteScale, Math.sqrt(FX_PIXELS / Math.max(1, w * bandH)));
    fx.width = Math.round(w * k);
    fx.height = Math.round(bandH * k);
    fx.style.top = `${bandTop}px`;
    fx.style.height = `${bandH}px`;
    // the model copies each blade: index its rows by the copies
    let i = 0;
    rows = rows.map((row) => row.map(() => grass.blades[i++]));
    zones = lay.zones.map(([x, y, r]) => onScreen({ ...st.to(x, y), r: Math.max(64, r * st.s) }, w, h));
    for (const layer of [opts.under, opts.over, opts.above]) layer.replaceChildren();
    unit = clamp(st.s, 0.8, 1.4);
    air = createAir(w, h, opts.busy, st.to(0, lay.horizon).y);
    leafAt = -Infinity; // the grass's clock starts again too
    buildSky(opts.under);
    leafEls = Array.from({ length: air.max + 3 }, (_, i) => leafSprite(opts.over, i % 3, opts.spriteScale)); // one a slot (air.js)
    fly = flySprite(opts.above, opts.spriteScale);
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
    // (the long soft clouds drift: they are elements of their own, buildSky)
    // the meadow, lit by the sky: lighter towards the horizon
    const m = ctx.createLinearGradient(0, hy, 0, h);
    m.addColorStop(0, look.far); // far off the meadow fades into the haze of the tree line: no ruled seam
    m.addColorStop(0.1, look.meadow[0]);
    m.addColorStop(0.35, look.meadow[1]);
    m.addColorStop(1, look.meadow[2]);
    ctx.fillStyle = m;
    ctx.fillRect(0, hy - 2, w, h - hy + 2);
    // two gentle folds in the field far off, a shade darker: the meadow has depth, not one flat band
    for (const [y, amp, a] of [[hy + 28 * st.s, 7, 0.07], [hy + 70 * st.s, 11, 0.06]]) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, y);
      for (let x = 0; x <= w + 40; x += 40) ctx.lineTo(x, y + Math.sin(x / (180 * st.s) + y) * amp * st.s);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = `rgba(20,26,20,${a})`;
      ctx.fill();
    }
    // the far trees: a low, uneven line of crowns of many sizes in the haze, close to the sky's own tone
    ctx.setTransform(ks * st.s, 0, 0, ks * st.s, ks * st.ox, ks * st.oy);
    const [tseed, th] = lay.trees;
    const tr = rng(tseed);
    ctx.beginPath();
    ctx.moveTo(-40, lay.horizon + 4);
    let tx = -40;
    let ty = lay.horizon - th * 0.4;
    ctx.lineTo(tx, ty);
    while (tx < st.W + 40) {
      const gap = tr() < 0.2 ? 60 + tr() * 90 : 8 + tr() * 34; // now and then a long low stretch
      const nx = tx + gap;
      const ny = lay.horizon - th * (gap > 60 ? 0.1 + tr() * 0.2 : 0.25 + tr() * 0.75) * (0.5 + 0.5 * Math.abs(Math.sin(nx / 330 + 0.6)));
      ctx.quadraticCurveTo((tx + nx) / 2, Math.min(ty, ny) - (gap > 60 ? 1 : 2 + tr() * gap * 0.25), nx, ny);
      tx = nx;
      ty = ny;
    }
    ctx.lineTo(st.W + 40, lay.horizon + 4);
    ctx.closePath();
    ctx.fillStyle = look.trees;
    ctx.fill();
    // a soft haze over the horizon, thickest right on it: the trees and the meadow meet in it, no ruled line
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const hz = ctx.createLinearGradient(0, hy - 40 * st.s, 0, hy + 70 * st.s);
    hz.addColorStop(0, look.haze.replace(/[\d.]+\)$/, '0)'));
    hz.addColorStop(0.28, look.haze);
    hz.addColorStop(0.36, look.seam);
    hz.addColorStop(0.46, look.haze);
    hz.addColorStop(1, look.haze.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = hz;
    ctx.fillRect(0, hy - 40 * st.s, w, 110 * st.s);
  }

  function drawTop(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    // short stiff grass close by along the bottom (still): the tall grass rises out of it, no blade stands on a cut end
    ctx.setTransform(ks * st.s, 0, 0, ks * st.s, ks * st.ox, ks * st.oy);
    // in clumps of different sizes with gaps between them, every blade its own height: no even sawtooth
    const [n, y0, y1, l0, l1] = lay.tufts;
    const x0 = st.from(0, 0).x - 20;
    const x1 = st.from(w, 0).x + 20;
    const r = rng(77);
    const step = (x1 - x0) / n;
    ctx.beginPath();
    for (let x = x0; x < x1; ) {
      const k = 2 + Math.floor(r() * 6); // blades in this clump
      for (let i = 0; i < k; i++) {
        const one = r() < 0.75;
        const lean = one ? 0.05 + r() * 0.25 : -(0.03 + r() * 0.12);
        const len = (l0 + r() * (l1 - l0)) * (0.5 + r());
        bladePath(ctx, x + r() * step * 1.5, y0 + r() * (y1 - y0), len, 7 + r() * 6, lean, one ? 0.2 + r() * 0.2 : -0.08, 0);
        x += step * (0.4 + r() * 0.6);
      }
      x += step * (0.5 + r() * 2.5); // a gap
    }
    ctx.fillStyle = look.rows[1];
    ctx.fill();
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // a soft vignette over the sky, fading out towards the horizon: the meadow, where the hands are, keeps its contrast
    const hy = st.to(0, lay.horizon).y;
    const v = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.45, w / 2, h * 0.5, Math.hypot(w, h) * 0.62);
    v.addColorStop(0, 'rgba(10,14,16,0)');
    v.addColorStop(1, 'rgba(10,14,16,0.38)');
    const c = document.createElement('canvas');
    c.width = ctx.canvas.width;
    c.height = ctx.canvas.height;
    const x = c.getContext('2d');
    x.setTransform(ks, 0, 0, ks, 0, 0);
    x.fillStyle = v;
    x.fillRect(0, 0, w, hy);
    x.globalCompositeOperation = 'destination-out';
    const fade = x.createLinearGradient(0, hy - 90 * st.s, 0, hy);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = fade;
    x.fillRect(0, hy - 90 * st.s, w, 90 * st.s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-over'; // under the short grass already drawn
    ctx.drawImage(c, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * One blade onto the current path: from its root, broadest there, curving to a point; `arch` is its own resting
   * curve, `bend` bows it over (the tip bends most, the root least). Broad on purpose: thin stems read as scribbles.
   */
  function bladePath(ctx, x, y, len, wd, lean, arch, bend) {
    const a = lean + arch + bend;
    const tx = x + Math.sin(a) * len;
    const ty = y - Math.cos(a) * len * (1 - Math.abs(arch + bend) * 0.08);
    const am = lean + arch * 0.13 + bend * 0.35; // the curve sits in the upper part: a blade droops, it is no wedge
    const cx = x + Math.sin(am) * len * 0.55;
    const cy = y - Math.cos(am) * len * 0.55;
    const nx = Math.cos(am) * wd * 0.5;
    const ny = Math.sin(am) * wd * 0.5;
    ctx.moveTo(x - nx, y - ny);
    ctx.quadraticCurveTo(cx - nx * 0.75, cy - ny * 0.75, tx, ty);
    ctx.quadraticCurveTo(cx + nx * 0.75, cy + ny * 0.75, x + nx, y + ny);
    ctx.closePath();
  }

  // ---------- what moves by itself: the sky's light, the leaves, the dragonfly ----------

  const clear = (c) => c.replace(/[\d.]+\)$/, '0)');

  /** A soft flat patch: an element w x h CSS px with its middle at (x, y), `colour` in the middle fading to nothing. */
  function patch(layer, x, y, pw, ph, colour, kind, pace) {
    const el = document.createElement('i');
    el.className = 'sprite';
    el.style.width = `${Math.round(pw)}px`;
    el.style.height = `${Math.round(ph)}px`;
    el.style.background = `radial-gradient(closest-side, ${colour}, ${clear(colour)})`;
    layer.appendChild(el);
    return { el, x, y, w: pw, h: ph, kind, pace, last: '', op: '' };
  }

  /** Three long clouds lit from below, a swell of the last light low in the sky, and one cloud's shadow on the meadow. */
  function buildSky(layer) {
    const { w, h } = st;
    const hy = st.to(0, lay.horizon).y;
    sky = [];
    for (const [fx, fy, rx, ry, pace] of [[0.3, 0.3, 0.3, 26, 3.2], [0.62, 0.22, 0.24, 20, 4.4], [0.78, 0.4, 0.2, 16, 2.6]]) {
      sky.push(patch(layer, w * fx, hy * fy, w * rx * 2, ry * st.s * 2, look.cloud, 'cloud', pace * st.s));
    }
    const s = st.to(lay.sun[0], lay.sun[1]);
    sky.push(patch(layer, s.x, s.y - 10 * st.s, w * 1.1, hy * 0.62, look.sun.replace(/[\d.]+\)$/, '0.2)'), 'light', 0));
    sky.push(patch(layer, w * 0.2, hy + (h - hy) * 0.42, w * 0.62, (h - hy) * 0.5, look.shadow, 'shadow', 7 * st.s));
    placeSky(0);
  }

  /** Move the sky's elements on by dt s (the clouds and the shadow go with the wind, round and round). */
  function placeSky(dt, wind = 0, reduced = false) {
    for (const q of sky) {
      if (q.pace && !reduced) {
        q.x += q.pace * (0.5 + wind) * dt;
        if (q.x - q.w / 2 > st.w) q.x = -q.w / 2;
      }
      const v = `translate3d(${(q.x - q.w / 2).toFixed(1)}px,${(q.y - q.h / 2).toFixed(1)}px,0)`;
      if (v !== q.last) {
        q.el.style.transform = v;
        q.last = v;
      }
      if (q.kind !== 'light') continue;
      // the last light swells and dims a little, very slowly (about forty seconds there and back)
      // (it eases there: when motion stops, at the end or with Stil, it settles, it does not jump)
      const want = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(grass.wind * 0.16 + 1);
      q.level = q.level === undefined ? want : q.level + (want - q.level) * Math.min(1, Math.max(dt, 0.016) * 0.6);
      const o = q.level.toFixed(2);
      if (o !== q.op) {
        q.el.style.opacity = o;
        q.op = o;
      }
    }
  }

  function canvasSprite(layer, sw, sh, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(sw * dpr);
    c.height = Math.ceil(sh * dpr);
    c.style.width = `${Math.ceil(sw)}px`;
    c.style.height = `${Math.ceil(sh)}px`;
    c.className = 'sprite';
    c.setAttribute('aria-hidden', 'true');
    c.style.opacity = '0';
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(Math.ceil(sw) / 2, Math.ceil(sh) / 2);
    layer.appendChild(c);
    return { el: c, x, hw: Math.ceil(sw) / 2, hh: Math.ceil(sh) / 2, last: '', op: '0' };
  }

  /** A leaf: a small almond with a midrib, one muted tone, no detail. */
  function leafSprite(layer, tone, dpr) {
    const L2 = 40 * unit;
    const sp = canvasSprite(layer, L2 + 4, L2 * 0.5 + 4, dpr);
    const x = sp.x;
    const a = L2 / 2;
    const b = L2 * 0.2;
    x.beginPath();
    x.moveTo(-a, 0);
    x.quadraticCurveTo(-a * 0.1, -b * 1.5, a, 0);
    x.quadraticCurveTo(-a * 0.1, b * 1.5, -a, 0);
    x.fillStyle = look.leaves[tone];
    x.fill();
    x.beginPath();
    x.moveTo(-a * 0.8, 0);
    x.lineTo(a * 0.85, 0);
    x.strokeStyle = 'rgba(40,36,24,0.4)';
    x.lineWidth = Math.max(1, unit);
    x.stroke();
    return sp;
  }

  /**
   * The dragonfly from above, head to the right: a slim body and four long wings. Three sprites in one box: the body,
   * its wings at rest (clear, with a fine edge) and its wings in flight (only a soft pale blur: nothing flickers).
   */
  function flySprite(layer, dpr) {
    const u = unit * 1.25;
    const S = 96 * u;
    const body = canvasSprite(layer, S, S, dpr);
    const still = canvasSprite(layer, S, S, dpr);
    const beat = canvasSprite(layer, S, S, dpr);
    const c = look.fly;
    const wings = (x, len, wd) => {
      x.beginPath();
      for (const [ox, ang] of [[9, 1.45], [9, -1.45], [4, 1.85], [4, -1.85]]) {
        const cx = ox * u + Math.cos(ang) * len * 0.52 * u;
        const cy = Math.sin(ang) * len * 0.52 * u;
        x.moveTo(cx + Math.cos(ang) * len * 0.5 * u, cy + Math.sin(ang) * len * 0.5 * u);
        x.ellipse(cx, cy, len * 0.5 * u, wd * u, ang, 0, Math.PI * 2);
      }
    };
    // wings at rest
    wings(still.x, 34, 5.4);
    still.x.fillStyle = c.wing;
    still.x.fill();
    still.x.strokeStyle = c.vein;
    still.x.lineWidth = Math.max(1, 0.9 * u);
    still.x.stroke();
    // wings in flight: wider and softer, twice
    beat.x.fillStyle = c.blur;
    wings(beat.x, 35, 10);
    beat.x.fill();
    wings(beat.x, 33, 6);
    beat.x.fill();
    // the body: abdomen, thorax, head; a fine dark edge so it shows against the sky's light too
    const x = body.x;
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(4 * u, -2.3 * u);
    x.lineTo(-33 * u, -1.1 * u);
    x.lineTo(-33 * u, 1.1 * u);
    x.lineTo(4 * u, 2.3 * u);
    x.closePath();
    x.moveTo(13 * u, 0);
    x.ellipse(7 * u, 0, 6.5 * u, 3.8 * u, 0, 0, Math.PI * 2);
    x.moveTo(18.4 * u, 0);
    x.arc(15 * u, 0, 3.4 * u, 0, Math.PI * 2);
    x.strokeStyle = c.edge;
    x.lineWidth = 1.4 * u;
    x.stroke();
    x.fillStyle = c.body;
    x.fill();
    return { body, still, beat };
  }

  function placeAt(sp, x, y, a, sx, sy, opacity) {
    const o = opacity.toFixed(2);
    if (o !== sp.op) {
      sp.el.style.opacity = o;
      sp.op = o;
    }
    if (o === '0.00') return;
    const v = `translate3d(${(x - sp.hw).toFixed(1)}px,${(y - sp.hh).toFixed(1)}px,0) rotate(${a.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    if (v !== sp.last) {
      sp.el.style.transform = v;
      sp.last = v;
    }
  }

  function placeAir() {
    leafEls.forEach((sp, i) => {
      const q = air.leaves.find((o) => o.slot === i); // a leaf keeps its sprite (and so its tone) all its life
      if (!q) return placeAt(sp, 0, 0, 0, 1, 1, 0);
      // it turns over slowly as it goes: its breadth swells and thins
      placeAt(sp, q.x, q.y, q.rot, q.s, q.s * (0.5 + 0.5 * Math.abs(Math.sin(q.age * 0.8 + q.ph))), q.op * 0.92);
    });
    const f = air.fly;
    placeAt(fly.body, f.x, f.y, f.a, 1, 1, f.op);
    placeAt(fly.still, f.x, f.y, f.a, 1, 1, f.op * (1 - f.wing));
    placeAt(fly.beat, f.x, f.y, f.a, 1, 1, f.op * f.wing);
  }

  // where the dragonfly can sit: the tip of a tall blade near (x, y), beside or above the hand, never under it
  const env = {
    perch(x, y) {
      let best = null;
      let bd = Infinity;
      grass.blades.forEach((b, i) => {
        if (b.row !== 1) return; // the front row: the tallest blades
        const t = tipOf(b);
        if (t.y < 40 || t.x < 40 || t.x > st.w - 40) return;
        const d = Math.hypot(t.x - x, t.y - y);
        const want = Math.abs(d - 150 * unit) + (t.y > y ? 60 : 0); // about a hand's breadth away, rather above
        if (want < bd) {
          bd = want;
          best = i;
        }
      });
      return best;
    },
    // where it sits: not on the hairline tip but a little way down, where the blade has some breadth, and along the
    // blade there (the same curve bladePath draws)
    tip(i) {
      const b = grass.blades[i];
      if (!b) return null;
      const bow = b.bend + b.air;
      const t = tipOf(b);
      const am = b.lean + b.arch * 0.13 + bow * 0.35;
      const cx = b.x + Math.sin(am) * b.len * 0.55;
      const cy = b.y - Math.cos(am) * b.len * 0.55;
      const u = 0.86;
      const x = (1 - u) * (1 - u) * b.x + 2 * (1 - u) * u * cx + u * u * t.x;
      const y = (1 - u) * (1 - u) * b.y + 2 * (1 - u) * u * cy + u * u * t.y;
      const dir = Math.atan2((1 - u) * (cy - b.y) + u * (t.y - cy), (1 - u) * (cx - b.x) + u * (t.x - cx));
      return { x, y, a: t.a, dir, bend: b.bend };
    },
    quiet: false,
  };

  /** Where a hand's wind enters the grass: at its own height, or, from the sky, at the top of the grass below it. */
  const into = (y) => Math.max(y, grassTop);

  // ---------- input ----------

  function down(hand) {
    hand.from = { x: hand.x, y: hand.y };
    hand.gustAt = hand.t;
    gust(grass, hand.x, into(hand.y), 0, faint ? 0.25 : hand.big ? 0.9 : 0.6);
    airGust(air, hand.x, into(hand.y), 0, faint ? 0.2 : 0.5);
    // a touch stirs a leaf up out of the grass (not every touch: at most one in two seconds)
    if (!faint && !reduced && grass.t - leafAt > 2) {
      leafAt = grass.t;
      leafFrom(air, hand.x, into(hand.y) - 20 * unit);
    }
    touches++;
    dirty = true;
    return { breeze: hand.big ? 0.6 : 0.45 };
  }

  function move(hand, dx, dy) {
    // a hand that rests and trembles strokes the grass only lightly (it does not beat it flat)
    const resting = (hand.rest || 0) > 0.4;
    brush(grass, hand.x, into(hand.y), dx, reduced, (faint ? 0.3 : 1) * (resting ? 0.2 : 1), resting ? 0 : dy);
    if (!faint) airBrush(air, hand.x, hand.y, dx, dy);
    // how far the hand got since its last gust (not its path: a tremor gets nowhere and sends no gusts)
    if (!hand.from) hand.from = { x: hand.x - dx, y: hand.y - dy };
    hand.walk = hand.x - hand.from.x;
    hand.climb = Math.abs(hand.y - hand.from.y);
    dirty = true;
    const way = Math.abs(hand.walk) >= hand.climb * 0.5 ? Math.sign(hand.walk) : 0; // up and down: a gust both ways
    const moved = Math.hypot(hand.walk, hand.climb);
    if (!resting && moved > GUST_WALK && hand.t - (hand.gustAt || 0) > GUST_GAP) {
      const s = clamp(moved / 240, 0.35, 1) * (faint ? 0.3 : 1);
      gust(grass, hand.x, into(hand.y), way, s);
      airGust(air, hand.x, into(hand.y), way, s);
      hand.from = { x: hand.x, y: hand.y };
      hand.walk = 0;
      hand.climb = 0;
      hand.gustAt = hand.t;
      touches++;
      return { breeze: 0.25 + 0.3 * s };
    }
    return null;
  }

  function act(i) {
    const z = zones[i % zones.length];
    // (a press at the place where the dragonfly sits: a light gust, it stays)
    const f = air.fly;
    const sits = (f.state === 'perched' || f.state === 'landing') && f.home && Math.hypot(f.home.x - z.x, f.home.y - z.y) < 60;
    gust(grass, z.x, z.y, 0, faint ? 0.3 : sits ? 0.35 : 1);
    airGust(air, z.x, z.y, 0, faint ? 0.2 : sits ? 0.3 : 0.5);
    if (!faint) {
      // a switch press stirs a leaf up and asks the dragonfly to its place, as a hand that rests does
      if (!reduced && grass.t - leafAt > 2) {
        leafAt = grass.t;
        leafFrom(air, z.x, z.y - 20 * unit);
      }
      callFly(air, z.x, z.y);
    }
    touches++;
    dirty = true;
    return { breeze: 0.6, note: 1 + (i % 3), vol: 0.3 };
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    reduced = !!motion.reduced;
    // the breeze is always there (not with reduced motion, and not once the session has ended)
    let moving = grassStep(grass, dt, { ...motion, breeze: !faint });
    const wind = reduced || faint ? 0 : swell(grass.wind);
    const at = [];
    for (const h of hands) {
      handPace(h, dt); // rest and pace, tremor-tolerant (touch.js)
      at.push({ x: h.x, y: h.y, was: h.was, still: h.rest, speed: h.pace });
    }
    env.quiet = faint;
    const visits = air.fly.visits;
    if (airStep(air, dt, motion, wind, at, env)) moving = true;
    flyVisits += air.fly.visits - visits;
    placeSky(dt * (reduced ? 0 : Math.max(0.2, motion.speed)), wind, reduced || faint);
    if (moving) dirty = true;
    return moving;
  }

  function draw() {
    placeAir();
    if (!dirty) return;
    dirty = false;
    const ctx = fx.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fx.width, fx.height);
    ctx.setTransform(k, 0, 0, k, 0, -bandTop * k);
    // reduced motion: the air behind the blades a touch reached glows softly warm, so they stand out dark against it
    for (const row of rows) {
      for (const b of row) {
        if (b.lit < 0.01) continue;
        const gx = b.x + Math.sin(b.lean) * b.len * 0.45;
        const gy = b.y - b.len * 0.45;
        const gr = 70 * st.s;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
        g.addColorStop(0, `rgba(${look.glow},${(0.28 * b.lit).toFixed(3)})`);
        g.addColorStop(1, `rgba(${look.glow},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
    }
    rows.forEach((row, r) => {
      ctx.beginPath();
      for (const b of row) bladePath(ctx, b.x, b.y, b.len, b.w, b.lean, b.arch, b.bend + b.air);
      ctx.fillStyle = look.rows[r]; // one flat tone a row: a gradient over the blades costs a cheap tablet a third of its frames
      ctx.fill();
      // and the blades themselves catch only a trace of it (they stay darker than the glow behind them)
      for (const b of row) {
        if (b.lit < 0.01) continue;
        ctx.beginPath();
        bladePath(ctx, b.x, b.y, b.len, b.w, b.lean, b.arch, b.bend + b.air);
        ctx.fillStyle = `rgba(${look.lit},${(0.15 * b.lit).toFixed(3)})`;
        ctx.fill();
      }
    });
  }

  return {
    name: 'wind',
    pixelGrid: true, // sizes its own moving layer (the grass band)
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
      bentAt: grass.blades.filter((b) => Math.abs(b.bend) > 0.03).map((b) => Math.round(b.x)), // where blades bend now
      touches,
      air: grass.blades.reduce((m, b) => Math.max(m, Math.abs(b.air)), 0), // the breeze's lean
      wind: swell(grass.wind),
      leaves: air.leaves.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y), op: q.op })),
      fly: { state: air.fly.state, x: Math.round(air.fly.x), y: Math.round(air.fly.y), op: air.fly.op, wing: air.fly.wing, visits: flyVisits },
      clouds: sky.filter((q) => q.kind === 'cloud').map((q) => Math.round(q.x)),
    }),
  };
}
