// Klank: tone bars (klankstaven) on dark felt in the evening, seen from above: a calm music activity, Luwte's first from
// Bazibo (the idea of its Piano and Drums free play; core/klank.js). Every touch plays the bar of its area: a soft tone
// of the calm scale, so any notes together sound good. Every finger plays its own bar (two hands, two notes); a finger
// that slides on plays each bar it comes to; a palm plays its bar a little softer. Nothing is scored, nothing fails,
// nothing moves by itself.
//
// What a strike shows: the bar's own light comes up and fades with the tone (opacity only, so also with reduced motion);
// a bar under a resting hand stays softly lit; and one soft ring goes out from the touch (two at Prikkelrijk, none at
// Prikkelarm; with reduced motion the ring fades in and out where it is). The light under every touch is main.js's.
//
// Layers: `base` (the felt, the frame's rails and cords, the bars, drawn once per size), `over` (one light per bar: a
// sprite drawn once, only faded), `fx` (the rings, drawn only while there are any), `top` (a soft vignette).
import { layoutBars, barAt, slideStep, toneOf, TONES, glowAt, barColours } from '../core/klank.js';
import { onScreen } from './stage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RING_LIFE = 1.9; // s
const MAX_RINGS = 10;
const HELD = 0.32; // how lit a bar stays under a resting hand (of its full light)

const RING_GAP = 0.3; // s: one hand sends at most one ring in this time (a slide or a tremor is never a shower)
const LET_GO = 0.6; // s: a bar's light under a hand that lifts fades over about this time (never off at once)

const LOOK = {
  normaal: { felt: ['#2B313A', '#1B2027', '#14181D'], rail: 'rgba(58,44,36,0.75)', cord: 'rgba(206,194,172,0.22)', peg: 'rgba(24,20,18,0.55)', edge: null, light: [255, 241, 210], vig: 0.34 },
  hoog: { felt: ['#1C2128', '#12161B', '#0C0F13'], rail: 'rgba(50,38,30,0.9)', cord: 'rgba(220,210,190,0.3)', peg: 'rgba(12,10,8,0.7)', edge: 'rgba(255,248,232,0.85)', light: [255, 247, 226], vig: 0.3 },
};

export function createKlank() {
  let W = 0;
  let H = 0;
  let land = true;
  let k = 1; // the scale of things on this screen
  let look = LOOK.normaal;
  let bars = [];
  let zones = [];
  let lights = []; // per bar: its sprite
  const struck = []; // per bar: the time of its last strike (the scene's clock), -Infinity before
  const rings = []; // { x, y, age, bar, s, out, delay }
  let fxc = null;
  let fk = 1;
  let ringsOn = false;
  let tone = 'gewoon';
  let faint = false;
  let clock = 0;
  let strikes = 0; // how many tones the bars gave (tests)
  let last = -1; // the last bar struck (tests)
  let held = new Set(); // bars a hand rests on
  const freed = []; // per bar: when the last hand on it lifted (its resting light fades from then)
  let reducedNow = false;
  let slide = 40; // the profile's touch slide (px): how far a tremor goes (gate.js)
  let cols = [];

  const colourOf = (i, n, dl = 0) => {
    const c = cols[i] || { h: 0, s: 0, l: 50 };
    return `hsl(${c.h} ${c.s}% ${clamp(c.l + dl, 0, 100).toFixed(1)}%)`;
  };

  function resize(w, h, opts) {
    W = w;
    H = h;
    land = w >= h;
    k = clamp(Math.min(w, h) / 800, 0.6, 1.4);
    look = LOOK[opts.contrast === 'hoog' ? 'hoog' : 'normaal'];
    bars = layoutBars(w, h, opts.busy);
    cols = barColours(bars.length, opts.contrast);
    zones = bars.map((b) => onScreen({ x: b.cx, y: b.cy, r: Math.max(64, Math.min(130 * k, Math.min(b.area.w, b.area.h) * 0.46)) }, w, h));
    struck.length = 0;
    freed.length = 0;
    for (let i = 0; i < bars.length; i++) {
      struck.push(-Infinity);
      freed.push(-Infinity);
    }
    rings.length = 0;
    held = new Set();
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    const dpr = Math.min(1, opts.spriteScale); // a soft light needs no device pixels (and costs the compositor less)
    lights = bars.map((b) => lightSprite(opts.over, b, dpr));
    fxc = opts.fx;
    fk = opts.fxScale;
    ringsOn = false;
    const fx = fxc.getContext('2d');
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, fxc.width, fxc.height);
    drawBase(opts.base.getContext('2d'), opts.baseScale);
    drawTop(opts.top.getContext('2d'), opts.baseScale);
  }

  // ---------- still layers ----------

  /** A rounded rectangle path. */
  function rr(ctx, x, y, w, h, r) {
    const q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  /** Where a bar rests on the frame's cords: two points along its length (a fifth in from each end). */
  const nodes = (b) =>
    land
      ? [{ x: b.bar.x + b.bar.w / 2, y: b.bar.y + b.bar.h * 0.2 }, { x: b.bar.x + b.bar.w / 2, y: b.bar.y + b.bar.h * 0.8 }]
      : [{ x: b.bar.x + b.bar.w * 0.2, y: b.bar.y + b.bar.h / 2 }, { x: b.bar.x + b.bar.w * 0.8, y: b.bar.y + b.bar.h / 2 }];

  function drawBase(ctx, ks) {
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // the felt: dark slate, a little lighter where the evening light falls
    const g = ctx.createRadialGradient(W * 0.45, H * 0.36, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
    g.addColorStop(0, look.felt[0]);
    g.addColorStop(0.6, look.felt[1]);
    g.addColorStop(1, look.felt[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // the frame: two wooden rails under the bars' nodes, and the cords the bars rest on
    for (const end of [0, 1]) {
      const pts = bars.map((b) => nodes(b)[end]);
      const pad = 40 * k;
      const first = pts[0];
      const lastP = pts[pts.length - 1];
      const ext = land ? [{ x: first.x - pad * 2, y: first.y }, ...pts, { x: lastP.x + pad * 2, y: lastP.y }] : [{ x: first.x, y: first.y + pad * 2 }, ...pts, { x: lastP.x, y: lastP.y - pad * 2 }];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = look.rail;
      ctx.lineWidth = 22 * k;
      ctx.beginPath();
      ext.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = look.cord;
      ctx.lineWidth = Math.max(1.5, 2.2 * k);
      ctx.beginPath();
      ext.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
    // the bars: matte, lit from the top left, a soft shadow on the felt
    bars.forEach((b, i) => {
      const { x, y, w, h } = b.bar;
      const r = Math.min(w, h) * 0.22;
      ctx.save();
      ctx.shadowColor = 'rgba(6,8,10,0.55)';
      ctx.shadowBlur = 18 * k * ks;
      ctx.shadowOffsetX = 5 * k * ks;
      ctx.shadowOffsetY = 8 * k * ks;
      rr(ctx, x, y, w, h, r);
      ctx.fillStyle = colourOf(i, bars.length);
      ctx.fill();
      ctx.restore();
      const across = land ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
      across.addColorStop(0, colourOf(i, bars.length, 9));
      across.addColorStop(0.35, colourOf(i, bars.length, 3));
      across.addColorStop(1, colourOf(i, bars.length, -7));
      rr(ctx, x, y, w, h, r);
      ctx.fillStyle = across;
      ctx.fill();
      if (look.edge) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = look.edge;
        ctx.stroke();
      }
      // the two pins where the bar rests on its cords
      for (const p of nodes(b)) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(3, Math.min(w, h) * 0.07), 0, Math.PI * 2);
        ctx.fillStyle = look.peg;
        ctx.fill();
      }
    });
  }

  function drawTop(ctx, ks) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // a soft dusk at the two ends of the bars only (never over a bar's middle: the bars' steps of light must hold, in
    // grey too; tests/e2e/klank.spec.mjs measures them on screen)
    const d = (land ? H : W) * 0.16;
    const a = `rgba(8,10,14,${look.vig})`;
    const z = 'rgba(8,10,14,0)';
    for (const end of [0, 1]) {
      const g = land ? ctx.createLinearGradient(0, end ? H : 0, 0, end ? H - d : d) : ctx.createLinearGradient(end ? W : 0, 0, end ? W - d : d, 0);
      g.addColorStop(0, a);
      g.addColorStop(1, z);
      ctx.fillStyle = g;
      if (land) ctx.fillRect(0, end ? H - d : 0, W, d);
      else ctx.fillRect(end ? W - d : 0, 0, d, H);
    }
  }

  // ---------- the bars' lights ----------

  /** A bar's light: the bar's shape lit warm from within, with a soft glow round it. Drawn once; only its opacity moves. */
  function lightSprite(layer, b, dpr) {
    const pad = 34 * k;
    const sw = Math.ceil(b.bar.w + pad * 2);
    const sh = Math.ceil(b.bar.h + pad * 2);
    const c = document.createElement('canvas');
    c.width = Math.ceil(sw * dpr);
    c.height = Math.ceil(sh * dpr);
    c.style.width = `${sw}px`;
    c.style.height = `${sh}px`;
    c.className = 'sprite';
    c.setAttribute('aria-hidden', 'true');
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const [R, G, B] = look.light;
    const r = Math.min(b.bar.w, b.bar.h) * 0.22;
    x.shadowColor = `rgba(${R},${G - 8},${B - 24},0.6)`;
    x.shadowBlur = 26 * k * dpr;
    rr(x, pad, pad, b.bar.w, b.bar.h, r);
    x.fillStyle = `rgba(${R},${G},${B},0.5)`;
    x.fill();
    x.shadowColor = 'transparent';
    // a brighter middle along the bar, soft to its ends
    const along = land ? x.createLinearGradient(0, pad, 0, pad + b.bar.h) : x.createLinearGradient(pad, 0, pad + b.bar.w, 0);
    along.addColorStop(0, `rgba(${R},${G},${B},0)`);
    along.addColorStop(0.5, `rgba(${R},${G},${B},0.4)`);
    along.addColorStop(1, `rgba(${R},${G},${B},0)`);
    rr(x, pad, pad, b.bar.w, b.bar.h, r);
    x.fillStyle = along;
    x.fill();
    c.style.transform = `translate3d(${(b.bar.x - pad).toFixed(1)}px,${(b.bar.y - pad).toFixed(1)}px,0)`;
    c.style.opacity = '0';
    layer.appendChild(c);
    return { el: c, op: '0' };
  }

  // ---------- input ----------

  /** Bar i struck at (x, y): its light and its ring now; the tone for main.js to play. */
  function strike(i, x, y, vol, hand = null) {
    const b = bars[i];
    if (!b) return null;
    struck[i] = clock;
    strikes++;
    last = i;
    const T = TONES[tone];
    if (!faint && T.rings > 0 && !(hand && clock - (hand.ringAt ?? -Infinity) < RING_GAP)) {
      if (hand) hand.ringAt = clock;
      // (with reduced motion one ring: a second would only lie on top of it)
      const n_ = reducedNow ? 1 : T.rings;
      for (let n = 0; n < n_; n++) rings.push({ x, y, age: 0, bar: i, s: n ? 0.6 : 1, out: 1, delay: n * 0.24 });
      const live = rings.filter((q) => !q.going);
      for (let n = 0; n < live.length - MAX_RINGS; n++) live[n].going = true;
    }
    return { klank: { f: b.f, bar: i, vol, tone } };
  }

  /** A hand's sliding state (core/klank.js slideStep): where and when it last played, and the bar it came from. */
  const startSlide = (hand) => {
    hand.bar = barAt(bars, hand.x, hand.y);
    hand.prev = -1;
    hand.dir = 0;
    hand.at = clock;
    hand.ax = hand.x;
    hand.ay = hand.y;
  };

  function down(hand) {
    startSlide(hand);
    return strike(hand.bar, hand.x, hand.y, hand.big ? 0.75 : 1, hand);
  }

  /**
   * A hand moves: once it is well into the next bar's area, that bar sounds (sliding over the bars plays them); a
   * tremor over a border plays one note, not a trill (slideStep: the profile's slide sets how far a tremor goes).
   */
  function move(hand) {
    const j = slideStep(bars, hand, hand.x, hand.y, clock, slide);
    if (j < 0) return null;
    return strike(j, hand.x, hand.y, hand.big ? 0.65 : 0.85, hand);
  }

  function up() {
    return null;
  }

  /** The same touch back on the glass (a tremor's bounce) or a hand's middle moved by its fingers: no new tone. */
  const settle = (hand) => startSlide(hand);

  function act(i) {
    const b = bars[i % bars.length];
    return strike(b.i, b.cx, b.cy, 1);
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    clock += dt;
    reducedNow = !!motion.reduced;
    const now = new Set(hands.map((h) => h.bar).filter((i) => i >= 0));
    for (const i of held) if (!now.has(i)) freed[i] = clock;
    held = now;
    const pace = motion.reduced ? 1 : Math.max(0.5, motion.speed || 0.6);
    for (const q of rings) {
      if (q.delay > 0) q.delay -= dt;
      else q.age += dt * pace;
      if (q.going) q.out = Math.max(0, q.out - dt / 0.4);
    }
    for (let i = rings.length - 1; i >= 0; i--) if (rings[i].age >= RING_LIFE || rings[i].out <= 0) rings.splice(i, 1);
    const lit = struck.some((t) => clock - t < 5) || freed.some((t) => clock - t < LET_GO * 6);
    return lit || rings.length > 0 || ringsOn || held.size > 0;
  }

  /** How lit bar i is now (0..1). */
  function lightOf(i) {
    const T = TONES[tone];
    const g = glowAt(clock - struck[i], T.rise) * T.glow;
    // a resting hand keeps its bar softly lit; when it lifts, that light fades (never off at once)
    const h = HELD * T.glow * (held.has(i) ? 1 : Math.exp(-Math.max(0, clock - freed[i]) / (LET_GO / 3)));
    return Math.max(g, h) * (faint ? 0.35 : 1);
  }

  function drawRings() {
    if (!rings.length && !ringsOn) return;
    const ctx = fxc.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fxc.width, fxc.height);
    ringsOn = rings.length > 0;
    ctx.setTransform(fk, 0, 0, fk, 0, 0);
    const [R, G, B] = look.light;
    ctx.strokeStyle = `rgb(${R},${G},${B})`;
    for (const q of rings) {
      if (q.delay > 0) continue;
      const t = q.age / RING_LIFE;
      const a = 0.42 * q.s * q.out * (1 - t) * (1 - t) * clamp(q.age / 0.25, 0, 1); // a soft start, never a flash
      const r = reducedNow ? 70 * k : (26 + q.age * 120) * k;
      ctx.globalAlpha = a;
      ctx.lineWidth = Math.max(1.5, 3 * k * (1 - t * 0.5));
      ctx.beginPath();
      ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    drawRings();
    lights.forEach((l, i) => {
      const o = lightOf(i).toFixed(2);
      if (o !== l.op) {
        l.el.style.opacity = o;
        l.op = o;
      }
    });
  }

  return {
    name: 'klank',
    resize,
    configure: (c) => {
      tone = toneOf(c);
      slide = Number(c.slide) || 40;
    },
    down,
    move,
    up,
    resume: settle,
    shifted: settle,
    act,
    step,
    draw,
    zones: () => zones,
    quiet: (v) => (faint = !!v),
    state: () => ({
      bars: bars.length,
      notes: bars.map((b) => b.f),
      tone,
      strikes,
      last,
      rings: rings.length,
      ringR: rings.filter((q) => q.delay <= 0).map((q) => Math.round(reducedNow ? 70 * k : (26 + q.age * 120) * k)),
      lit: bars.map((b, i) => Math.round(lightOf(i) * 100) / 100),
      areas: bars.map((b) => ({ x: Math.round(b.area.x), y: Math.round(b.area.y), w: Math.round(b.area.w), h: Math.round(b.area.h) })),
    }),
  };
}
