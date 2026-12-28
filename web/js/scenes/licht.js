// Licht: soft warm lights over a dark far shore and still water at dusk (docs/design/mockups-v0/03-kiezen.html, the
// chooser's third picture; design-v0 section 5), a dark reed bed close by in the corners. A hand on the screen draws
// the few lights nearest it, slowly (every hand some, the newest input at once); they settle round it and glow a little warmer, stay a moment after the hand lifts (a short
// tap draws them too), and then drift back over the shore and rest. Each light over the shore lies on the water as a
// soft streak that starts at the shore line and fades downwards; a light that came down over the water has a short
// glow under it. A switch press draws the lights to the scanned place for a few seconds.
//
// v3 (more to see for every touch): where a hand comes down a small mote of light rises slowly and fades, and a hand
// that moves leaves one now and then along its way; a touch on the water sends one slow, flat ring over it; and the
// lights breathe a little all the time, each in its own slow rhythm (not with reduced motion: then a mote only fades
// in and out where it is, the ring stands still and fades).
//
// Layers: `base` (sky, shore and water, drawn once per size), `under` (the reflections) and `over` (the lights and the
// motes): small sprites drawn once and only moved and faded by the compositor; `fx` (the rings on the water, drawn
// only while there are any); `top` (the reeds and a soft vignette).
import { createLights, lightsStep, gathered, meanGlow } from '../core/lights.js';
import { rng } from '../core/pond.js';
import { stageFor, onScreen } from './stage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PULL = 5; // s a switch press holds the lights at its place
const LINGER = 2.5; // s the lights stay where a hand lifted (a short tap still draws them)
const MOTES = 10; // motes of light in the air at most
const MOTE_LIFE = 3.4; // s
const MOTE_WALK = 150; // CSS px a hand moves for its next mote
const MOTE_GAP = 0.3; // s between two motes of the whole scene: never a shower
const RIPPLE_LIFE = 3.6; // s: a ring on the water
const MAX_RIPPLES = 5;

// The layouts in design units (stage.js): the shore line's height, the lights' homes [x, y, size] in loose groups (the
// first seven are "weinig"; the rest fill in for "meer"; x is spread over the part of the design the screen shows), the
// scan zones [x, y, r], the shore's seed and the reed beds [x, y, side, scale].
const L = {
  land: {
    shore: 470,
    homes: [[190, 436, 1.15], [258, 414, 0.7], [560, 444, 0.95], [668, 410, 1.25], [742, 440, 0.75], [1010, 426, 1], [1130, 446, 0.8], [318, 450, 0.6], [870, 448, 0.65], [470, 402, 0.6], [1200, 416, 0.65]],
    zones: [[250, 640, 125], [540, 250, 125], [820, 630, 125], [1080, 250, 125]],
    seed: 9,
    reeds: [[-10, 812, 1, 0.9], [1290, 812, -1, 0.8]],
  },
  port: {
    shore: 430,
    homes: [[58, 402, 1], [110, 382, 0.7], [212, 408, 1.15], [258, 384, 0.75], [332, 404, 0.9], [160, 414, 0.6], [300, 378, 0.6], [30, 386, 0.55], [370, 392, 0.6], [236, 416, 0.55], [84, 416, 0.55]],
    zones: [[110, 220, 95], [285, 270, 95], [110, 580, 95], [280, 640, 95]],
    seed: 9,
    reeds: [[-8, 856, 1, 0.75], [398, 856, -1, 0.7]],
  },
};

const LOOK = {
  normaal: {
    sky: ['#1A2431', '#2B3547', '#4C4A57', '#77625C'],
    glow: 'rgba(214,172,130,0.22)',
    cloud: 'rgba(150,128,122,0.07)',
    moon: 'rgba(232,222,198,0.6)', moonGlow: 'rgba(220,210,190,0.06)',
    shore: '#161D26',
    mist: 'rgba(150,138,136,0.13)',
    water: ['#2A3242', '#202836', '#18202B'],
    reeds: '#131A20',
    core: [255, 242, 212], mid: [236, 206, 150], halo: [205, 168, 110],
    rest: 0.6, refl: 0.5,
  },
  // High contrast: a darker sky overhead and darker water, a brighter band of evening light low behind the black shore
  // (it sets the shore off without a drawn line), brighter lights with a firmer core.
  hoog: {
    sky: ['#0F1620', '#1A2230', '#3A3842', '#7A6660'],
    glow: 'rgba(222,180,136,0.3)',
    cloud: 'rgba(150,128,122,0.05)',
    moon: 'rgba(244,236,214,0.9)', moonGlow: 'rgba(220,210,190,0.05)',
    shore: '#05080C',
    mist: 'rgba(150,138,136,0.08)',
    water: ['#151C28', '#111823', '#0C121A'],
    reeds: '#04070A',
    core: [255, 249, 230], mid: [250, 222, 164], halo: [222, 184, 120],
    rest: 0.7, refl: 0.6,
  },
};

export function createLicht() {
  let st = null;
  let lay = L.land;
  let look = LOOK.normaal;
  let lights = null;
  let zones = [];
  let shoreY = 0;
  let lightEls = [];
  let reflEls = [];
  const pulls = []; // a switch press, or a hand just lifted, holds the lights at its place for a while: [{ id, x, y, left }]
  let pullN = 0;
  let touches = 0; // how many answers the lights gave (tests)
  let moteEls = [];
  const motes = []; // { x, y, age, s, ph }
  const ripples = []; // { x, y, age }
  let moteAt = -Infinity;
  let fxc = null; // the rings' canvas
  let fk = 1;
  let ripplesOn = false;
  let reducedNow = false;

  function resize(w, h, opts) {
    st = stageFor(w, h);
    lay = st.portrait ? L.port : L.land;
    look = LOOK[opts.contrast === 'hoog' ? 'hoog' : 'normaal'];
    shoreY = st.to(0, lay.shore).y;
    // spread the homes over the part of the design this screen shows (a 4:3 screen cuts the sides off)
    const x0 = Math.max(0, st.from(0, 0).x);
    const x1 = Math.min(st.W, st.from(w, 0).x);
    const homes = lay.homes.map(([x, y, s]) => {
      const p = st.to(x0 + (x / st.W) * (x1 - x0), y);
      return [p.x, p.y, s];
    });
    // any light can come to a hand: a touch anywhere on the screen always draws its nearest few
    lights = createLights(homes, opts.busy, Infinity, 34 * clamp(st.s, 0.7, 1.4));
    zones = lay.zones.map(([x, y, r]) => onScreen({ ...st.to(x, y), r: Math.max(64, r * st.s) }, w, h));
    pulls.length = 0;
    moteAt = -Infinity;
    landAt = -Infinity;
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    const dpr = opts.spriteScale;
    const unit = clamp(st.s, 0.75, 1.5) * (st.portrait ? 1 : 1.3);
    lightEls = lights.lights.map((p) => sprite(opts.over, 150 * p.s * unit, 150 * p.s * unit, dpr, lightSprite));
    reflEls = lights.lights.map((p) => sprite(opts.under, 46 * p.s * unit, 260 * p.s * unit, dpr, reflSprite, '50% 0'));
    moteEls = Array.from({ length: MOTES + 4 }, () => sprite(opts.over, 76 * unit, 76 * unit, dpr, moteSprite));
    for (const m of moteEls) place(m, 0, 0, 1, 1, 0);
    motes.length = 0;
    ripples.length = 0;
    fxc = opts.fx;
    fk = opts.fxScale;
    ripplesOn = false;
    const fx = opts.fx.getContext('2d');
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, opts.fx.width, opts.fx.height);
    drawBase(opts.base.getContext('2d'), opts.baseScale);
    drawTop(opts.top.getContext('2d'), opts.baseScale);
  }

  // ---------- still layers ----------

  const clear = (c) => c.replace(/[\d.]+\)$/, '0)');

  /** A soft flat glow: an ellipse rx x ry round (x, y) in `colour`, fading to nothing. */
  function haze(ctx, x, y, rx, ry, colour) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, colour);
    g.addColorStop(1, clear(colour));
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  /** The far shore's top edge as points [x, y] in design units: low uneven land with a few rounded clumps of trees. */
  function shoreLine() {
    const r = rng(lay.seed);
    const pts = [];
    const y0 = lay.shore;
    let x = -40;
    pts.push([x, y0 - 14]);
    while (x < st.W + 40) {
      if (r() < 0.3) {
        // a clump of trees: three to six crowns of different sizes, overlapping, highest somewhere in the middle
        const n = 3 + Math.floor(r() * 4);
        let cx = x;
        for (let k = 0; k < n; k++) {
          const cw = 24 + r() * 20;
          const mid = 1 - Math.abs(k - (n - 1) / 2) / n;
          const top = (16 + r() * 14) * (0.6 + 0.4 * mid);
          pts.push([cx + cw * 0.5, y0 - top]);
          pts.push([cx + cw, y0 - top * (0.72 + r() * 0.1)]);
          cx += cw;
        }
        x = cx;
      } else {
        // low land, now and then a long gentle rise
        x += 50 + r() * 110;
        pts.push([x, y0 - 8 - r() * (r() < 0.35 ? 26 : 12)]);
      }
    }
    return pts;
  }

  function linePath(ctx, pts) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [xa, ya] = pts[i - 1];
      const [xb, yb] = pts[i];
      ctx.quadraticCurveTo(xa, ya, (xa + xb) / 2, (ya + yb) / 2);
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }

  function drawBase(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // the sky: deep blue overhead, a little warmth left low over the shore, two long thin clouds lit from below
    const sky = ctx.createLinearGradient(0, 0, 0, shoreY);
    sky.addColorStop(0, look.sky[0]);
    sky.addColorStop(0.5, look.sky[1]);
    sky.addColorStop(0.85, look.sky[2]);
    sky.addColorStop(1, look.sky[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, shoreY + 2);
    haze(ctx, w * 0.32, shoreY, w * 0.6, w * 0.19, look.glow);
    // a thin new moon high on the right, low in contrast: one quiet real thing in the sky
    const mx = st.portrait ? w * 0.3 : Math.min(w * 0.8, w - 170); // (in portrait on the left: clear of the carer corner, top right)
    const my = shoreY * 0.24;
    const mr = 15 * clamp(st.s, 0.8, 1.4);
    haze(ctx, mx, my, mr * 5, mr * 5, look.moonGlow);
    // the crescent on its own small canvas: the disc, with the dark part cut away (no hairline round the dark side)
    const ms = ctx.getTransform().a;
    const mc = document.createElement('canvas');
    mc.width = mc.height = Math.ceil(mr * 2.4 * ms);
    const m2 = mc.getContext('2d');
    m2.scale(ms, ms);
    m2.translate(mr * 1.2, mr * 1.2);
    m2.fillStyle = look.moon;
    m2.beginPath();
    m2.arc(0, 0, mr, 0, Math.PI * 2);
    m2.fill();
    m2.globalCompositeOperation = 'destination-out';
    m2.fillStyle = '#000'; // opaque: the dark side is cut away completely
    m2.beginPath();
    m2.arc(-mr * 0.42, -mr * 0.18, mr * 1.02, 0, Math.PI * 2);
    m2.fill();
    ctx.drawImage(mc, mx - mr * 1.2, my - mr * 1.2, mr * 2.4, mr * 2.4);
    haze(ctx, w * 0.62, shoreY * 0.56, w * 0.34, 28 * st.s, look.cloud);
    haze(ctx, w * 0.5, shoreY * 0.6, w * 0.22, 20 * st.s, look.cloud);
    haze(ctx, w * 0.22, shoreY * 0.76, w * 0.26, 22 * st.s, look.cloud);
    // the water: the sky's last light just under the shore, darker towards the viewer
    const water = ctx.createLinearGradient(0, shoreY, 0, h);
    water.addColorStop(0, look.water[0]);
    water.addColorStop(0.35, look.water[1]);
    water.addColorStop(1, look.water[2]);
    ctx.fillStyle = water;
    ctx.fillRect(0, shoreY, w, h - shoreY);
    haze(ctx, w * 0.32, shoreY + 6, w * 0.55, 30 * st.s, look.glow.replace(/[\d.]+\)$/, '0.08)'));
    // the far shore, one dark tone (no detail to read)
    ctx.setTransform(ks * st.s, 0, 0, ks * st.s, ks * st.ox, ks * st.oy);
    const pts = shoreLine();
    ctx.beginPath();
    linePath(ctx, pts);
    ctx.lineTo(st.W + 40, lay.shore + 3);
    ctx.lineTo(-40, lay.shore + 3);
    ctx.closePath();
    ctx.fillStyle = look.shore;
    ctx.fill();
    // a thin mist where shore and water meet: no hard line
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const m = ctx.createLinearGradient(0, shoreY - 8 * st.s, 0, shoreY + 22 * st.s);
    m.addColorStop(0, clear(look.mist));
    m.addColorStop(0.35, look.mist);
    m.addColorStop(1, clear(look.mist));
    ctx.fillStyle = m;
    ctx.fillRect(0, shoreY - 8 * st.s, w, 30 * st.s);
  }

  // A reed bed close by: upright, slender stems from several roots, gently bowed, two with a seed head
  // [lean, length, width, curve, seed head].
  const REEDS = [[0.04, 250, 9, 0.06, 0], [0.12, 320, 10, 0.1, 1], [0.2, 220, 8, 0.14, 0], [-0.04, 190, 8, 0.05, 0], [0.28, 170, 8, 0.18, 0], [0.08, 360, 10, 0.08, 1], [0.16, 140, 7, 0.2, 0], [0.24, 280, 9, 0.12, 0]];

  function drawTop(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ks * st.s, 0, 0, ks * st.s, ks * st.ox, ks * st.oy);
    ctx.fillStyle = look.reeds;
    for (const [x, y, side, sc] of lay.reeds) {
      ctx.beginPath();
      REEDS.forEach(([lean, len, wd, curve, head], i) => {
        const bx = x + side * (i * 17 + (i % 3) * 5) * sc;
        const a = side * lean;
        const L2 = len * sc;
        const ta = a + side * curve;
        const tx = bx + Math.sin(ta) * L2;
        const ty = y - Math.cos(ta) * L2;
        const cx = bx + Math.sin(a) * L2 * 0.55;
        const cy = y - Math.cos(a) * L2 * 0.55;
        const nx = Math.cos(a) * wd * sc * 0.5;
        const ny = Math.sin(a) * wd * sc * 0.5;
        ctx.moveTo(bx - nx, y - ny);
        ctx.quadraticCurveTo(cx - nx * 0.6, cy - ny * 0.6, tx, ty);
        ctx.quadraticCurveTo(cx + nx * 0.6, cy + ny * 0.6, bx + nx, y + ny);
        ctx.closePath();
        if (head) {
          // a seed head: a slim spindle a little below the tip, along the stem there
          const t = 0.82;
          const hx = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * cx + t * t * tx;
          const hy = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ty;
          const ha = Math.atan2(ty - cy, tx - cx);
          const rx = L2 * 0.07;
          ctx.moveTo(hx + Math.cos(ha) * rx, hy + Math.sin(ha) * rx);
          ctx.ellipse(hx, hy, rx, wd * sc * 0.55, ha, 0, Math.PI * 2);
        }
      });
      ctx.fill();
    }
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const v = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.45, w / 2, h * 0.55, Math.hypot(w, h) * 0.62);
    v.addColorStop(0, 'rgba(8,12,18,0)');
    v.addColorStop(1, 'rgba(8,12,18,0.4)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }

  // ---------- sprites ----------

  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  /** A light: a small warm core in a wide soft halo, no rays and no hard edge. */
  function lightSprite(x, sw) {
    const r = sw / 2;
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(look.core, 1));
    g.addColorStop(0.07, rgba(look.core, 0.95));
    g.addColorStop(0.16, rgba(look.mid, 0.62));
    g.addColorStop(0.4, rgba(look.halo, 0.22));
    g.addColorStop(0.7, rgba(look.halo, 0.07));
    g.addColorStop(1, rgba(look.halo, 0));
    x.fillStyle = g;
    x.fillRect(-r, -r, sw, sw);
  }

  /** A mote: a small soft warm glow, no core to stare at. */
  function moteSprite(x, sw) {
    const r = sw / 2;
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(look.core, 0.85));
    g.addColorStop(0.18, rgba(look.mid, 0.5));
    g.addColorStop(0.5, rgba(look.halo, 0.14));
    g.addColorStop(1, rgba(look.halo, 0));
    x.fillStyle = g;
    x.fillRect(-r, -r, sw, sw);
  }

  /** Its reflection: a narrow streak, brightest near its top (at the shore line) and fading downwards and to the sides. */
  function reflSprite(x, sw, sh) {
    const v = x.createLinearGradient(0, -sh / 2, 0, sh / 2);
    v.addColorStop(0, rgba(look.mid, 0));
    v.addColorStop(0.1, rgba(look.mid, 0.75));
    v.addColorStop(0.35, rgba(look.halo, 0.32));
    v.addColorStop(1, rgba(look.halo, 0));
    x.fillStyle = v;
    x.fillRect(-sw / 2, -sh / 2, sw, sh);
    x.globalCompositeOperation = 'destination-in';
    const hz = x.createLinearGradient(-sw / 2, 0, sw / 2, 0);
    hz.addColorStop(0, 'rgba(0,0,0,0)');
    hz.addColorStop(0.5, 'rgba(0,0,0,1)');
    hz.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = hz;
    x.fillRect(-sw / 2, -sh / 2, sw, sh);
  }

  /** A sprite: a small canvas element in `layer`, sw x sh CSS px, drawn once at device pixels by draw(x, sw, sh). */
  function sprite(layer, sw, sh, dpr, draw, origin = '') {
    const c = document.createElement('canvas');
    const W = Math.ceil(sw);
    const H = Math.ceil(sh);
    c.width = Math.ceil(W * dpr);
    c.height = Math.ceil(H * dpr);
    c.style.width = `${W}px`;
    c.style.height = `${H}px`;
    if (origin) c.style.transformOrigin = origin;
    c.className = 'sprite';
    c.setAttribute('aria-hidden', 'true');
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(W / 2, H / 2);
    draw(x, W, H);
    layer.appendChild(c);
    return { el: c, hw: W / 2, hh: H / 2, last: '', op: '' };
  }

  /** Move a sprite: its top left at (x - hw, top), scaled (sx, sy) round its transform origin, at `opacity`. */
  function place(sp, x, top, sx, sy, opacity) {
    const v = `translate3d(${(x - sp.hw).toFixed(1)}px,${top.toFixed(1)}px,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    if (v !== sp.last) {
      sp.el.style.transform = v;
      sp.last = v;
    }
    const o = opacity.toFixed(2);
    if (o !== sp.op) {
      sp.el.style.opacity = o;
      sp.op = o;
    }
  }

  // ---------- input ----------

  let faint = false;
  /** A soft note for a hand: higher to the right, from the upper half of the calm scale. */
  const noteAt = (x) => 4 + Math.round(clamp(x / st.w, 0, 1) * 4);

  function hold(id, x, y, left) {
    for (let i = pulls.length - 1; i >= 0; i--) if (pulls[i].id === id) pulls.splice(i, 1);
    pulls.push({ id, x, y, left });
    while (pulls.length > 3) pulls.shift();
  }

  /** A mote of light at (x, y); on the water also a slow ring. Never more than one in MOTE_GAP s. */
  function spark(x, y, landed = false) {
    // a touch that lands always gets its mote, unless another landed in the same moment (fingers landing together:
    // one mote; each has its own light under it); along a moving hand never more than one in MOTE_GAP s
    if (clock - (landed ? landAt : moteAt) < (landed ? CHORD : MOTE_GAP)) return;
    moteAt = clock;
    if (landed) landAt = clock;
    // its sprite: the lowest one free, kept all its life (a mote never changes picture or waits for one)
    let slot = 0;
    while (motes.some((m) => m.slot === slot)) slot++;
    // (no sprite free cannot happen at this pace: MOTES live ones and the few still fading; the ring comes anyway)
    if (slot < moteEls.length) motes.push({ slot, x, y, age: 0, s: faint ? 0.5 : 1, ph: (motes.length * 2.4 + x) % 6.28, out: 1 });
    // more than there is room for: the oldest fades out quickly (never vanishes at once)
    const live = motes.filter((m) => !m.going);
    for (let i = 0; i < live.length - MOTES; i++) live[i].going = true;
    if (y > shoreY + 14 * st.s) {
      ripples.push({ x, y, age: 0, s: faint ? 0.4 : 1, out: 1 });
      const rl = ripples.filter((r) => !r.going);
      for (let i = 0; i < rl.length - MAX_RIPPLES; i++) rl[i].going = true;
    }
  }
  const CHORD = 0.3; // s: touches landing closer together than this share one mote (at most three a second)
  let landAt = -Infinity;
  let clock = 0; // the scene's own real time (s)
  let breath = 0; // 0..1: how much the lights breathe now (it eases in and out, never stops at a step)
  let breathT = 0; // the breathing's clock (it slows with Beweging and with the session's end)

  function down(hand) {
    // the newest input answers at once: lights still lingering where a hand lifted (or at a switch press) let go
    pulls.length = 0;
    hand.moteAt = { x: hand.x, y: hand.y };
    spark(hand.x, hand.y, true);
    touches++;
    return { note: noteAt(hand.x), vol: 0.4, dur: 3 };
  }

  /** A hand moves: a mote now and then along its way (the lights follow it slowly, as before). */
  function move(hand, dx, dy) {
    // (how far it got from its last mote, not how far it travelled: a tremor leaves no stream of them)
    if (!hand.moteAt || Math.hypot(hand.x - hand.moteAt.x, hand.y - hand.moteAt.y) > MOTE_WALK) {
      hand.moteAt = { x: hand.x, y: hand.y };
      spark(hand.x, hand.y);
    }
    return null;
  }

  /** A hand lifted: the lights stay at its place a moment (the same id, so each keeps its place round it). */
  function up(hand) {
    hold(hand.id, hand.x, hand.y, faint ? 1 : LINGER);
    return null;
  }

  /** A finger back on the glass after a tremor's bounce: the same touch goes on, its lights follow it again. */
  function resume(hand) {
    for (let i = pulls.length - 1; i >= 0; i--) if (pulls[i].id === hand.id) pulls.splice(i, 1);
  }

  function act(i) {
    const z = zones[i % zones.length];
    pulls.length = 0; // the newest press answers at once
    hold(`pull${pullN++}`, z.x, z.y, faint ? 1.5 : PULL);
    spark(z.x, z.y, true);
    touches++;
    return { note: noteAt(z.x), vol: 0.45, dur: 3 };
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    for (const p of pulls) p.left -= dt;
    for (let i = pulls.length - 1; i >= 0; i--) if (pulls[i].left <= 0) pulls.splice(i, 1);
    lights.faint = faint;
    reducedNow = !!motion.reduced;
    clock += dt;
    const sp = motion.reduced ? 0 : Math.max(0.2, motion.speed);
    const pace = motion.reduced ? 1 : Math.max(0.4, motion.speed); // how fast a mote or a ring lives (slower with Langzaam)
    breathT += dt * sp;
    const wantBreath = motion.reduced || faint ? 0 : 1;
    breath += Math.max(-dt * 0.5, Math.min(dt * 0.5, wantBreath - breath));
    for (const m of motes) {
      m.age += dt * pace;
      if (m.going) m.out = Math.max(0, m.out - dt / 0.5);
      // it rises slowly, swaying a trace
      m.y -= 13 * st.s * sp * dt;
      m.x += Math.sin(m.age * 1.1 + m.ph) * 5 * st.s * sp * dt;
    }
    for (let i = motes.length - 1; i >= 0; i--) if (motes[i].age >= MOTE_LIFE || motes[i].out <= 0) motes.splice(i, 1);
    for (const r of ripples) {
      r.age += dt * pace;
      if (r.going) r.out = Math.max(0, r.out - dt / 0.5);
    }
    for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].age >= RIPPLE_LIFE || ripples[i].out <= 0) ripples.splice(i, 1);
    const busy = lightsStep(lights, dt, pulls.length ? [...hands, ...pulls] : hands, motion);
    // the lights breathe all the time (not with reduced motion, and not after the end: then the scene may sleep)
    return busy || pulls.length > 0 || motes.length > 0 || ripples.length > 0 || ripplesOn || breath > 0 || wantBreath > 0;
  }

  /** The rings on the water: flat (seen low over the water), thin, warm, slow; drawn only while there are any. */
  function drawRipples() {
    if (!ripples.length && !ripplesOn) return;
    const ctx = fxc.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fxc.width, fxc.height);
    ripplesOn = ripples.length > 0;
    ctx.setTransform(fk, 0, 0, fk, 0, 0);
    ctx.strokeStyle = rgba(look.mid, 1);
    for (const r of ripples) {
      const t = r.age / RIPPLE_LIFE;
      const a = 0.5 * r.s * r.out * (1 - t) * (1 - t) * clamp(r.age / 0.3, 0, 1); // a soft start, never a flash
      for (let j = 0; j < 2; j++) {
        const rr = reducedNow ? (30 + j * 26) * st.s : (12 + r.age * 46 - j * 26) * st.s;
        if (rr < 6) continue;
        // further from the viewer (nearer the shore) the water is seen flatter
        const flat = 0.2 + 0.16 * clamp((r.y - shoreY) / Math.max(1, st.h - shoreY), 0, 1);
        ctx.globalAlpha = a * (1 - j * 0.4);
        ctx.lineWidth = Math.max(1.5, 3.2 * st.s * (1 - t * 0.5));
        ctx.beginPath();
        ctx.ellipse(r.x, Math.max(r.y, shoreY + rr * flat + 2), rr, rr * flat, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    drawRipples();
    moteEls.forEach((el, i) => {
      const m = motes.find((q) => q.slot === i);
      if (!m) return place(el, 0, 0, 1, 1, 0);
      const t = m.age / MOTE_LIFE;
      const sc = reducedNow ? 1 : 0.7 + 0.5 * t; // (with reduced motion it only fades in and out)
      place(el, m.x, m.y - el.hh, sc, sc, 0.9 * m.s * m.out * clamp(m.age / 0.3, 0, 1) * (1 - t) * (1 - t));
    });
    const reach = 40 * st.s; // over this height above the shore a light's streak is at full length
    lights.lights.forEach((p, i) => {
      // each light breathes a little in its own slow rhythm (six to nine seconds), a trace brighter and larger
      const b = breath * Math.sin(breathT * (0.7 + (i % 4) * 0.09) + i * 2.1);
      const lit = Math.min(1, (look.rest + (1 - look.rest) * p.glow) * (1 + 0.07 * b));
      const ls = (0.85 + 0.3 * p.glow) * (1 + 0.025 * b);
      place(lightEls[i], p.x, p.y - lightEls[i].hh, ls, ls, lit);
      // the reflection: from the shore line down while the light is over the shore (its brightest point mirrored in
      // the shore line); a light over the water: a short glow just under it. Both meet without a jump at the shore.
      const d = p.y - shoreY;
      const above = clamp(-d / reach, 0, 1);
      const below = clamp(d / reach, 0, 1);
      // over the water the glow under a light widens and flattens into a soft shimmer, never a hanging drip
      const sx = 1 + 1.2 * below;
      const sy = 0.25 + 0.75 * above - 0.15 * below;
      const peak = d < 0 ? shoreY - d * 0.9 : p.y + 12 * st.s * below;
      const r = reflEls[i];
      const top = peak - r.hh * 2 * 0.1 * sy;
      place(r, p.x, top, sx, sy, look.refl * (0.6 + 0.4 * above - 0.2 * below) * (0.65 + 0.35 * p.glow));
    });
  }

  return {
    name: 'licht',
    resize,
    down,
    move,
    up,
    resume,
    act,
    step,
    draw,
    zones: () => zones,
    quiet: (v) => (faint = !!v),
    state: () => ({
      lights: lights.lights.length,
      gathered: gathered(lights),
      owners: [...new Set(lights.lights.map((p) => p.owner).filter((o) => o !== null))].length, // how many hands lights follow
      glow: meanGlow(lights),
      touches,
      motes: motes.length,
      ripples: ripples.length,
      at: lights.lights.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })),
      homes: lights.lights.map((p) => ({ x: Math.round(p.home.x), y: Math.round(p.home.y) })),
    }),
  };
}
