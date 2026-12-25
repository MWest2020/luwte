// Licht: soft warm lights over a dark far shore and still water at dusk (docs/design/mockups-v0/03-kiezen.html, the
// chooser's third picture; design-v0 section 5). A hand held on the screen gathers the lights near it, slowly; they
// settle round it and glow a little warmer, and when the hand lifts they drift back over the shore. Each light lies on
// the water as a long soft reflection while it is over the shore. A switch press draws the lights to the scanned
// place for a few seconds.
//
// Layers: `base` (sky, shore and water, drawn once per size), `under` (the reflections) and `over` (the lights): small
// sprites drawn once and only moved and faded by the compositor; `top` (a soft vignette). Nothing is drawn per frame.
import { createLights, lightsStep, gathered, meanGlow } from '../core/lights.js';
import { stageFor, onScreen } from './stage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PULL = 5; // s a switch press holds the lights at its place

// The layouts in design units (stage.js): the shore line's height, the lights' homes [x, y, size] (the first seven are
// "weinig", spread evenly; the rest fill in for "meer"), and the scan zones [x, y, r].
const L = {
  land: {
    shore: 470,
    homes: [[150, 432, 1], [338, 412, 0.85], [520, 440, 1.15], [700, 404, 0.9], [872, 436, 1.2], [1040, 410, 0.9], [1190, 438, 1], [246, 382, 0.7], [610, 372, 0.75], [960, 368, 0.7], [1110, 384, 0.75]],
    zones: [[250, 640, 125], [540, 250, 125], [820, 630, 125], [1080, 250, 125]],
    hills: [[0, 0], [120, -18], [260, -8], [400, -30], [560, -14], [700, -22], [860, -6], [1000, -26], [1150, -12], [1280, -20]],
  },
  port: {
    shore: 430,
    homes: [[46, 396, 0.9], [138, 378, 0.8], [228, 402, 1], [326, 380, 0.85], [92, 346, 0.7], [276, 342, 0.7], [182, 336, 0.65], [360, 404, 0.7], [20, 360, 0.6], [240, 360, 0.6], [110, 410, 0.6]],
    zones: [[110, 220, 95], [285, 270, 95], [110, 640, 95], [280, 700, 95]],
    hills: [[0, 0], [70, -14], [150, -6], [230, -22], [310, -10], [390, -16]],
  },
};

const LOOK = {
  normaal: {
    sky: ['#1A2431', '#2B3547', '#4C4A57', '#77625C'],
    glow: 'rgba(214,172,130,0.22)',
    shore: '#161D26', shoreTop: '#1D2530', rim: null,
    water: ['#2A3242', '#202836', '#18202B'],
    sheen: 'rgba(160,140,130,0.14)',
    core: [255, 242, 212], mid: [236, 206, 150], halo: [205, 168, 110],
    rest: 0.62, refl: 0.42,
  },
  // High contrast: a darker sky and water, a light line along the shore, brighter lights with a firmer core.
  hoog: {
    sky: ['#0F1620', '#1A2230', '#2C2E3A', '#4A4248'],
    glow: 'rgba(214,172,130,0.16)',
    shore: '#080C11', shoreTop: '#0C1118', rim: '#A9B2BF',
    water: ['#151C28', '#111823', '#0C121A'],
    sheen: 'rgba(160,140,130,0.1)',
    core: [255, 249, 230], mid: [250, 222, 164], halo: [222, 184, 120],
    rest: 0.8, refl: 0.55,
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
  const pulls = []; // a switch press draws the lights to its zone for a while: [{ id, x, y, left }]
  let pullN = 0;
  let touches = 0; // how many answers the lights gave (tests)

  function resize(w, h, opts) {
    st = stageFor(w, h);
    lay = st.portrait ? L.port : L.land;
    look = LOOK[opts.contrast === 'hoog' ? 'hoog' : 'normaal'];
    shoreY = st.to(0, lay.shore).y;
    const homes = lay.homes.map(([x, y, s]) => {
      const p = st.to(x, y);
      return [p.x, p.y, s];
    });
    lights = createLights(homes, opts.busy, Math.max(w, h) * 0.34, 24 * clamp(st.s, 0.7, 1.4));
    zones = lay.zones.map(([x, y, r]) => onScreen({ ...st.to(x, y), r: Math.max(64, r * st.s) }, w, h));
    pulls.length = 0;
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    const dpr = opts.spriteScale;
    const unit = clamp(st.s, 0.75, 1.5) * (st.portrait ? 1 : 1.3);
    lightEls = lights.lights.map((p) => sprite(opts.over, 150 * p.s * unit, 150 * p.s * unit, dpr, (x, sw, sh) => lightSprite(x, sw, sh)));
    reflEls = lights.lights.map((p) => sprite(opts.under, 64 * p.s * unit, 300 * p.s * unit, dpr, (x, sw, sh) => reflSprite(x, sw, sh)));
    const fx = opts.fx.getContext('2d');
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, opts.fx.width, opts.fx.height);
    drawBase(opts.base.getContext('2d'), opts.baseScale);
    drawTop(opts.top.getContext('2d'), opts.baseScale);
  }

  // ---------- still layers ----------

  function drawBase(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // the sky: deep blue overhead, a little warmth left low over the shore
    const sky = ctx.createLinearGradient(0, 0, 0, shoreY);
    sky.addColorStop(0, look.sky[0]);
    sky.addColorStop(0.5, look.sky[1]);
    sky.addColorStop(0.85, look.sky[2]);
    sky.addColorStop(1, look.sky[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, shoreY + 2);
    const gx = w * 0.32;
    ctx.save();
    ctx.translate(gx, shoreY);
    ctx.scale(1, 0.32);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.6);
    g.addColorStop(0, look.glow);
    g.addColorStop(1, look.glow.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = g;
    ctx.fillRect(-w, -shoreY * 3.2, w * 2, shoreY * 3.2);
    ctx.restore();
    // the water: the sky's last light just under the shore, darker towards the viewer
    const water = ctx.createLinearGradient(0, shoreY, 0, h);
    water.addColorStop(0, look.water[0]);
    water.addColorStop(0.35, look.water[1]);
    water.addColorStop(1, look.water[2]);
    ctx.fillStyle = water;
    ctx.fillRect(0, shoreY, w, h - shoreY);
    ctx.save();
    ctx.translate(gx, shoreY + 6);
    ctx.scale(1, 0.12);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.55);
    sh.addColorStop(0, look.sheen);
    sh.addColorStop(1, look.sheen.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = sh;
    ctx.fillRect(-w, -h * 4, w * 2, h * 8);
    ctx.restore();
    // the far shore: low, soft hills and a few rounded tree crowns, one dark tone (no detail to read)
    ctx.setTransform(ks * st.s, 0, 0, ks * st.s, ks * st.ox, ks * st.oy);
    const y0 = lay.shore;
    const pts = lay.hills;
    ctx.beginPath();
    ctx.moveTo(-40, y0 + 4);
    ctx.lineTo(-40, y0 + pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, d1] = pts[i];
      const [x2, d2] = pts[i + 1];
      ctx.bezierCurveTo((x1 * 2 + x2) / 3, y0 + d1, (x1 + x2 * 2) / 3, y0 + d2, x2, y0 + d2);
    }
    ctx.lineTo(st.W + 40, y0 + pts[pts.length - 1][1]);
    ctx.lineTo(st.W + 40, y0 + 4);
    ctx.closePath();
    ctx.fillStyle = look.shore;
    ctx.fill();
    if (look.rim) {
      ctx.strokeStyle = look.rim;
      ctx.lineWidth = 2 / Math.max(0.5, st.s);
      ctx.beginPath();
      ctx.moveTo(-40, y0 + pts[0][1]);
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, d1] = pts[i];
        const [x2, d2] = pts[i + 1];
        ctx.bezierCurveTo((x1 * 2 + x2) / 3, y0 + d1, (x1 + x2 * 2) / 3, y0 + d2, x2, y0 + d2);
      }
      ctx.lineTo(st.W + 40, y0 + pts[pts.length - 1][1]);
      ctx.stroke();
    }
    // the shore's own band at the water line, a shade lighter, so the water starts at a clean edge
    ctx.fillStyle = look.shoreTop;
    ctx.fillRect(-40, y0 - 3, st.W + 80, 6);
  }

  function drawTop(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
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
    g.addColorStop(0.4, rgba(look.halo, 0.2));
    g.addColorStop(0.7, rgba(look.halo, 0.06));
    g.addColorStop(1, rgba(look.halo, 0));
    x.fillStyle = g;
    x.fillRect(-r, -r, sw, sw);
  }

  /** Its reflection on the water: a long, soft, vertical streak, faint at both ends. */
  function reflSprite(x, sw, sh) {
    x.save();
    x.scale(1, sh / sw);
    const r = sw / 2;
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(look.mid, 0.7));
    g.addColorStop(0.35, rgba(look.halo, 0.32));
    g.addColorStop(1, rgba(look.halo, 0));
    x.fillStyle = g;
    x.fillRect(-r, -r, sw, sw);
    x.restore();
  }

  /** A sprite: a small canvas element in `layer`, sw x sh CSS px, drawn once at device pixels by draw(x, sw, sh). */
  function sprite(layer, sw, sh, dpr, draw) {
    const c = document.createElement('canvas');
    const W = Math.ceil(sw);
    const H = Math.ceil(sh);
    c.width = Math.ceil(W * dpr);
    c.height = Math.ceil(H * dpr);
    c.style.width = `${W}px`;
    c.style.height = `${H}px`;
    c.className = 'sprite';
    c.setAttribute('aria-hidden', 'true');
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(W / 2, H / 2);
    draw(x, W, H);
    layer.appendChild(c);
    return { el: c, hw: W / 2, hh: H / 2, last: '', op: '' };
  }

  function place(sp, x, y, scale, opacity) {
    const v = `translate3d(${(x - sp.hw).toFixed(1)}px,${(y - sp.hh).toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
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

  function down(hand) {
    touches++;
    return { note: noteAt(hand.x), vol: 0.4, dur: 3 };
  }

  function act(i) {
    const z = zones[i % zones.length];
    if (!faint) pulls.push({ id: `pull${pullN++}`, x: z.x, y: z.y, left: PULL });
    else pulls.push({ id: `pull${pullN++}`, x: z.x, y: z.y, left: 1.5 });
    while (pulls.length > 2) pulls.shift();
    touches++;
    return { note: noteAt(z.x), vol: 0.45, dur: 3 };
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    for (const p of pulls) p.left -= dt;
    for (let i = pulls.length - 1; i >= 0; i--) if (pulls[i].left <= 0) pulls.splice(i, 1);
    lights.faint = faint;
    const busy = lightsStep(lights, dt, pulls.length ? [...hands, ...pulls] : hands, motion);
    return busy || pulls.length > 0;
  }

  function draw() {
    const reach = 40 * st.s; // how far over the shore a light may be and still lie on the water
    lights.lights.forEach((p, i) => {
      const lit = look.rest + (1 - look.rest) * p.glow;
      place(lightEls[i], p.x, p.y, 0.92 + 0.16 * p.glow, lit);
      // the reflection: mirrored in the shore line while the light is over the shore; a light that came down over the
      // water (to a hand) lies on it as a shorter, fainter streak just under it
      const d = p.y - shoreY;
      const above = clamp(-d / reach, 0, 1);
      const ry = (d < 0 ? shoreY - d * 0.9 : p.y + d * 0.12) + reflEls[i].hh * 0.62;
      place(reflEls[i], p.x, ry, d < 0 ? 1 : 0.7, look.refl * (0.5 + 0.5 * above) * (0.65 + 0.35 * p.glow));
    });
  }

  return {
    name: 'licht',
    resize,
    down,
    move: () => null,
    up: () => null,
    act,
    step,
    draw,
    zones: () => zones,
    quiet: (v) => (faint = !!v),
    state: () => ({
      lights: lights.lights.length,
      gathered: gathered(lights),
      glow: meanGlow(lights),
      touches,
      at: lights.lights.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })),
      homes: lights.lights.map((p) => ({ x: Math.round(p.home.x), y: Math.round(p.home.y) })),
    }),
  };
}
