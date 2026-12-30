// Strooien: soft sand poured from the hands, seen from the side, on a dark ledge in the evening: Luwte's second Bazibo
// activity (the idea of Bazibo's Rusttafel "Strooien"; core/strooi.js). Every hand pours its own stream where it is;
// each new touch pours the next colour, and a long pour turns slowly to the next, so the sand lies in soft layers. The
// grains fall, heap up and slide gently off a steep side; where two colours land on each other they blend into a soft
// seam (0.7; fainter at Prikkelarm). Nothing is scored, nothing fails, nothing runs full: at the
// cap a stream onto the high heap runs thinner and the whole sand sinks slowly as one body under the ledge. A touch on
// the heap pours on top of it there.
//
// Reduced motion (or Beweging Stil, so Prikkelarm): no grain falls or flows across the screen; each is laid at once
// where it would come to rest, so the heap grows quietly under the hand (wider at the cap; a full width sinks a row).
//
// The sound is one soft, steady hiss of sand while anything pours (audio.js `pour`, read every frame from `hum`), a
// little fuller for more hands, never a burst. Layers: `base` (the wall, drawn once per size), `fx` (the sand: three
// pixels per cell, drawn smooth, only round the cells that changed), `top` (the ledge and the dusk).
import * as P from '../core/strooi.js';
import { onScreen } from './stage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PX = 3; // canvas pixels per cell side
const AUTO = 1.4; // s: a switch press pours this long from its spout
const FAINT = 0.25; // after the session's end: a quarter of the stream, silent
const MAX_STEPS = 4; // model steps in one frame at most (a long pause is not a burst)

const LOOK = {
  normaal: { wall: ['#3A3530', '#28241F', '#1C1A17'], lamp: 'rgba(255,236,204,0.07)', ledge: ['#2A1F18', '#1A130E'], lip: 'rgba(214,186,150,0.26)', dusk: 0.3 },
  hoog: { wall: ['#2A2622', '#1A1714', '#100E0C'], lamp: 'rgba(255,240,214,0.05)', ledge: ['#1E1610', '#0E0A07'], lip: 'rgba(240,222,190,0.6)', dusk: 0.26 },
};

const abgr = (r, g, b, a = 255) => ((a << 24) | (clamp(b | 0, 0, 255) << 16) | (clamp(g | 0, 0, 255) << 8) | clamp(r | 0, 0, 255)) >>> 0;

export function createStrooien() {
  let W = 0;
  let H = 0;
  let land = true;
  let k = 1;
  let tray = null;
  let cell = 6; // CSS px per cell
  let fx = null;
  let img = null;
  let pix = null;
  let field = null; // the soft field of sand round each cell (paint)
  let sg = null; // the grains that lie still (paint)
  const trickles = new Map(); // reduced motion: hand id -> a faint line from the hand down to the heap
  let overLayer = null;
  let look = LOOK.normaal;
  let contrast = 'normaal';
  let tone = 'gewoon';
  let pal = new Uint32Array(0); // per colour 16 shades: 8 grain shades, and the same lighter for a grain on the surface
  let ncol = 5;
  let next = 0; // the next colour a new pour takes
  let zones = [];
  const autos = []; // switch pours: { x, y, until, col }
  let clock = 0;
  let acc = 0;
  let faint = false;
  let reduced = false;
  let fresh = true; // the next resize starts an empty tray (a new scene, contrast or profile), else keeps the sand
  let pours = 0; // how many pours began (tests)
  let steps = 0;
  let laid = 0; // grains laid at once (reduced motion; tests)
  let streams = 0; // hands and switch pours pouring now
  let live = []; // reduced motion: the hands pouring now (their trickle lines)
  let sankAt = -Infinity;
  let sinking = false; // the heap sinks as one body (never full)
  let sinkOff = 0; // how far (in cells) the sand layer has glided down towards the next whole row
  let shownOff = '';
  let over = 0; // how far (a share of the height) the peak stands over the cap
  let atCap = false; // the peak at the cap: the streams onto it run thinner
  let thinNow = 0.25; // how thin they run then
  let wasReduced = false;
  let shifts = 0; // rows the sand has sunk (tests)
  let autoSeq = 0;
  let pourSince = -1; // when the pouring began without a pause (a long pour's hiss eases down)

  const toCell = (x, y) => ({ x: (x / W) * tray.cols, y: (y / H) * tray.rows });

  /**
   * Every tone's colours, each in its own slots (core/strooi.js SLOT): a preset never recolours the sand poured. Then
   * every blend of two of them (core/strooi.js mixOf): where two colours lay on each other, the grains in between.
   */
  function palette() {
    ncol = P.POURS[tone].colours;
    pal = new Uint32Array(P.VALUES * 16);
    const pure = [];
    const shades = (v, [r, g, b]) => {
      const at = v * 16;
      for (let s = 0; s < 8; s++) {
        const m = 0.9 + s * 0.028; // a grain's own shade: 0.90 .. 1.10
        pal[at + s] = abgr(r * m, g * m, b * m);
        const u = m * 1.08 + 0.02; // on the surface: lit from above
        pal[at + 8 + s] = abgr(r * u + 6, g * u + 5, b * u + 3);
      }
    };
    for (const t of Object.keys(P.SLOT)) {
      P.sandColours(t, contrast).forEach((rgb, c) => {
        pure[P.SLOT[t] + c + 1] = rgb;
        shades(P.SLOT[t] + c + 1, rgb);
      });
    }
    for (let a = 1; a <= P.SLOTS; a++) {
      for (let b = 1; b <= P.SLOTS; b++) if (a !== b) shades(P.mixOf(a, b), P.mixRgb(pure[a], pure[b], P.mixWeight(a, b)));
    }
  }

  function resize(w, h, opts) {
    W = w;
    H = h;
    land = w >= h;
    k = clamp(Math.min(w, h) / 800, 0.6, 1.4);
    contrast = opts.contrast === 'hoog' ? 'hoog' : 'normaal';
    look = LOOK[contrast];
    const g = P.gridFor(w, h);
    cell = g.size;
    if (fresh || !tray) tray = P.createTray(g.cols, g.rows);
    else if (tray.cols !== g.cols || tray.rows !== g.rows) tray = P.resize(tray, g.cols, g.rows);
    fresh = false;
    palette();
    fx = opts.fx;
    fx.width = tray.cols * PX;
    fx.height = tray.rows * PX;
    const ctx = fx.getContext('2d');
    img = ctx.createImageData(fx.width, fx.height);
    pix = new Uint32Array(img.data.buffer);
    P.markAll(tray);
    sinking = false;
    sinkOff = 0;
    shownOff = '';
    fx.style.transform = '';
    // the spouts a switch pours from: along the upper part, where the heap never reaches
    const n = land ? 5 : 3;
    const gap = w / n;
    zones = Array.from({ length: n }, (_, i) => onScreen({ x: gap * (i + 0.5), y: h * 0.22, r: Math.max(64, Math.min(110 * k, gap * 0.42)) }, w, h));
    autos.length = 0;
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    overLayer = opts.over;
    trickles.clear();
    drawBase(opts.base.getContext('2d'), opts.baseScale);
    drawTop(opts.top.getContext('2d'), opts.baseScale);
    paint();
  }

  // ---------- still layers ----------

  function drawBase(ctx, ks) {
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // a warm dark wall, a little lighter high up where a lamp falls on it
    const g = ctx.createRadialGradient(W * 0.5, H * 0.18, 0, W * 0.5, H * 0.45, Math.hypot(W, H) * 0.66);
    g.addColorStop(0, look.wall[0]);
    g.addColorStop(0.55, look.wall[1]);
    g.addColorStop(1, look.wall[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const lamp = ctx.createRadialGradient(W * 0.5, -H * 0.1, 0, W * 0.5, -H * 0.1, H * 0.7);
    lamp.addColorStop(0, look.lamp);
    lamp.addColorStop(1, 'rgba(255,236,204,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, W, H);
  }

  function drawTop(ctx, ks) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // the ledge the sand stands on: a dark wooden board along the foot, its upper edge catching a little light
    const lh = Math.max(8, cell * 1.6);
    const lg = ctx.createLinearGradient(0, H - lh, 0, H);
    lg.addColorStop(0, look.ledge[0]);
    lg.addColorStop(1, look.ledge[1]);
    ctx.fillStyle = lg;
    ctx.fillRect(0, H - lh, W, lh);
    ctx.fillStyle = look.lip;
    ctx.fillRect(0, H - lh, W, Math.max(1.5, 2 * k));
    // a soft dusk at the two sides (never over the sand's middle)
    const d = W * 0.12;
    for (const end of [0, 1]) {
      const s = ctx.createLinearGradient(end ? W : 0, 0, end ? W - d : d, 0);
      s.addColorStop(0, `rgba(10,9,8,${look.dusk})`);
      s.addColorStop(1, 'rgba(10,9,8,0)');
      ctx.fillStyle = s;
      ctx.fillRect(end ? W - d : 0, 0, d, H);
    }
  }

  // ---------- the sand ----------

  /**
   * Draw the cells that changed into the sand layer, smooth. First a soft field of the sand round each cell (the cell
   * five parts, its four neighbours one part each, of nine), then each canvas pixel takes that field between the four
   * cells round it and is sand where it is half or more (an anti-aliased edge near half), in the colour of the nearest
   * grain. So a heap's side is a soft slope, not a stair, and a falling grain a small round grain. Every pixel its own
   * small shade: sand, not tiles; a grain on the surface a little lighter.
   */
  function paint() {
    const box = P.takeDirty(tray);
    if (!box || !pix) return;
    const { cols, rows, g, tex } = tray;
    const pw = cols * PX;
    if (!field || field.length !== g.length) {
      field = new Uint8Array(g.length);
      sg = new Uint8Array(g.length);
    }
    // the field, one cell round the changed ones (the pixels there read it)
    const fx0 = Math.max(0, box[0] - 2);
    const fx1 = Math.min(cols - 1, box[2] + 2);
    const fy0 = Math.max(0, box[1] - 2);
    const fy1 = Math.min(rows - 1, box[3] + 2);
    // (the heap's smooth body: every grain lying still, on the floor, or resting on a grain that lies still; a grain in
    // the air or on a falling one is drawn as a small grain, below: a stream stays grains, never a rod)
    const sx0 = Math.max(0, fx0 - 1);
    const sx1 = Math.min(cols - 1, fx1 + 1);
    for (let y = Math.max(0, fy0 - 1); y <= Math.min(rows - 1, fy1 + 1); y++) {
      for (let x = sx0; x <= sx1; x++) {
        const i = y * cols + x;
        sg[i] = g[i] && (y === rows - 1 || P.still(tray, i) || (g[i + cols] && P.still(tray, i + cols))) ? g[i] : 0;
      }
    }
    for (let y = fy0; y <= fy1; y++) {
      for (let x = fx0; x <= fx1; x++) {
        const i = y * cols + x;
        field[i] = (sg[i] ? 5 : 0) + (x > 0 && sg[i - 1] ? 1 : 0) + (x < cols - 1 && sg[i + 1] ? 1 : 0) + (y > 0 && sg[i - cols] ? 1 : 0) + (y < rows - 1 && sg[i + cols] ? 1 : 0);
      }
    }
    const x0 = Math.max(0, (box[0] - 1) * PX);
    const y0 = Math.max(0, (box[1] - 1) * PX);
    const x1 = Math.min(pw - 1, (box[2] + 2) * PX - 1);
    const y1 = Math.min(rows * PX - 1, (box[3] + 2) * PX - 1);
    for (let py = y0; py <= y1; py++) {
      const fy = (py + 0.5) / PX - 0.5;
      const cy0 = clamp(Math.floor(fy), 0, rows - 1);
      const cy1 = Math.min(rows - 1, cy0 + 1);
      const ty = clamp(fy - cy0, 0, 1);
      const row = py * pw;
      for (let px = x0; px <= x1; px++) {
        const fxp = (px + 0.5) / PX - 0.5;
        const cx0 = clamp(Math.floor(fxp), 0, cols - 1);
        const cx1 = Math.min(cols - 1, cx0 + 1);
        const tx = clamp(fxp - cx0, 0, 1);
        const a = cy0 * cols + cx0;
        const b = cy0 * cols + cx1;
        const c = cy1 * cols + cx0;
        const d = cy1 * cols + cx1;
        const wa = (1 - tx) * (1 - ty);
        const wb = tx * (1 - ty);
        const wc = (1 - tx) * ty;
        const wd = tx * ty;
        const o = (field[a] * wa + field[b] * wb + field[c] * wc + field[d] * wd) / 9;
        if (o < 0.36) {
          pix[row + px] = 0;
          continue;
        }
        // the colour that weighs most among the four cells (so the line between two layers is smooth too), from the
        // nearest grain of it; else a grain beside them
        let k = -1;
        let best = -1;
        const ga = sg[a];
        const gb = sg[b];
        const gc = sg[c];
        const gd = sg[d];
        if (ga) {
          const w = wa + (gb === ga ? wb : 0) + (gc === ga ? wc : 0) + (gd === ga ? wd : 0);
          if (w > best) (best = w), (k = a);
        }
        if (gb && gb !== ga) {
          const w = wb + (gc === gb ? wc : 0) + (gd === gb ? wd : 0);
          if (w > best) (best = w), (k = b);
        }
        if (gc && gc !== ga && gc !== gb) {
          const w = wc + (gd === gc ? wd : 0);
          if (w > best) (best = w), (k = c);
        }
        if (gd && gd !== ga && gd !== gb && gd !== gc && wd > best) (best = wd), (k = d);
        if (k < 0) {
          const n = tx < 0.5 ? a : b;
          for (const j of [n - cols, n + cols, n - 1, n + 1]) if (j >= 0 && j < g.length && sg[j]) k = j;
          if (k < 0) {
            pix[row + px] = 0;
            continue;
          }
        }
        const top = k < cols || !sg[k - cols] ? 8 : 0;
        // (a hash of the pixel, turned by the grain's own value: a fine grain that moves with the grain, no pattern)
        let hh = (Math.imul(px, 73856093) ^ Math.imul(py, 19349663) ^ Math.imul(tex[k], 83492791)) | 0;
        hh = Math.imul(hh ^ (hh >>> 13), 0x5bd1e995);
        const sh = (hh ^ (hh >>> 15)) >>> 29;
        const col = pal[sg[k] * 16 + top + sh];
        const alpha = o >= 0.5 ? 255 : Math.round(((o - 0.36) / 0.14) * 255);
        pix[row + px] = alpha === 255 ? col : ((col & 0x00ffffff) | (alpha << 24)) >>> 0;
      }
    }
    // a falling (or sliding) grain: a small grain at its cell's middle, its own colour (a fine stream, not blobs)
    for (let y = Math.max(0, box[1] - 1); y <= Math.min(rows - 1, box[3] + 1); y++) {
      for (let x = Math.max(0, box[0] - 1); x <= Math.min(cols - 1, box[2] + 1); x++) {
        const i = y * cols + x;
        if (!g[i] || sg[i]) continue;
        // (two by two pixels, about 3 CSS px: a grain, round enough once the GPU smooths it)
        const q = (y * PX + 1) * pw + x * PX + ((tex[i] >> 3) & 1);
        const col = pal[g[i] * 16 + 8 + (tex[i] & 7)];
        pix[q] = col;
        pix[q + 1] = col;
        pix[q + pw] = col;
        pix[q + pw + 1] = col;
      }
    }
    fx.getContext('2d').putImageData(img, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  }

  // ---------- input ----------

  const nextColour = () => {
    const c = P.SLOT[tone] + (next % ncol) + 1;
    next++;
    return c;
  };

  function down(hand) {
    hand.col = nextColour();
    hand.since = clock;
    pours++;
    return null; // the sound is the steady hiss (`hum`), not a note per touch
  }

  const move = () => null;
  const up = () => null;
  // (a bounce of the same finger, or a hand whose middle moved: it goes on pouring its own colour)
  const settle = (hand) => {
    if (!hand.col) down(hand);
  };

  function act(i) {
    const z = zones[i % zones.length];
    if (!z) return null;
    autos.push({ id: `a${++autoSeq}`, x: z.x, y: z.y, until: clock + AUTO, col: nextColour() });
    while (autos.length > zones.length) autos.shift();
    pours++;
    return null;
  }

  // ---------- the loop ----------

  /**
   * One stream poured for one model step (or, with reduced motion, laid at once). `src` (a hand or a switch pour) keeps
   * the part of a grain not poured yet, so a thin or faint stream pours its true share (a quarter is a quarter).
   */
  function pourAt(src, x, y, col, big) {
    const T = P.POURS[tone];
    // (a palm pours a little more and a little wider, never a solid block: a stream denser than about three grains a
    // step lands faster than any heap can spread, and stacks into a pillar)
    // (at the cap a stream onto the high heap runs thinner; one onto a low part of it pours as ever)
    const c0 = toCell(x, y);
    const high = atCap && P.surfaceOf(tray, clamp(Math.round(c0.x), 0, tray.cols - 1)) <= tray.rows * (1 - P.CAP) + 6;
    src.carry = (src.carry || 0) + T.rate * (big ? 1.2 : 1) * (faint ? FAINT : 1) * (high ? thinNow : 1);
    const n = Math.floor(src.carry);
    if (n < 1) return;
    src.carry -= n;
    const r = T.radius * (big ? 1.3 : 1);
    const c = toCell(x, y);
    if (reduced) laid += P.land(tray, c.x, col, n, r);
    else P.pour(tray, c.x, c.y, col, n, r);
  }

  function step(dt, hands, motion) {
    clock += dt;
    reduced = !!motion.reduced;
    // reduced motion begins: what was still falling comes down at once (nothing hangs in the air while nothing moves)
    if (reduced && !wasReduced && tray) P.settleAir(tray);
    wasReduced = reduced;
    for (let q = autos.length - 1; q >= 0; q--) if (autos[q].until <= clock) autos.splice(q, 1);
    // a long pour turns slowly to the next colour
    for (const h of hands) {
      if (!h.col) down(h);
      if (clock - h.since > P.TURN) {
        h.col = nextColour();
        h.since = clock;
      }
    }
    streams = hands.length + autos.length;
    if (!streams) pourSince = -1;
    else if (pourSince < 0) pourSince = clock;
    // Never full: while the heap's peak (its first grain from the top that is not falling) stands at the cap, every
    // stream runs thinner and the whole sand sinks as one body in one slow, even glide (the layer moves a part of a
    // cell, then the model a whole row, the bottom row out under the ledge): 0.6 to 1.2 rows a second (3 to 6 px/s),
    // never in jerks or pauses. With reduced motion the heap grows wider at the cap instead (core/strooi.js land) and
    // only a full width sinks, a row in a second, at most every second. (First, before this frame's steps: the picture
    // and the model move together.)
    over = P.peak(tray) - P.CAP;
    // (on at the cap, off only once the peak is clearly under it: the streams never flick between thick and thin)
    atCap = !reduced && (atCap ? over >= -0.03 : over >= -0.005);
    if (sinkOff === 0) sinking = reduced ? !!tray.full && clock - sankAt >= 1 : over >= 0;
    if (sinking) {
      sinkOff += dt * (reduced ? 1 : clamp(0.6 + over * tray.rows * 0.4, 0.6, 1.2));
      if (sinkOff >= 1) {
        shiftLayer();
        shifts++;
        tray.full = false;
        sankAt = clock;
        sinkOff = 0;
        sinking = reduced ? false : P.peak(tray) - P.CAP >= 0; // (still at the cap: the glide goes on, no pause)
      }
    }
    const T = P.POURS[tone];
    tray.mix = T.mix; // (where two colours lie on each other they blend: less, and fainter, at Prikkelarm)
    // the model's clock: slower at Langzaam and as the session ends (motion.speed follows the fade)
    const rate = 22 + 24 * clamp(Number.isFinite(motion.speed) ? motion.speed : 0.6, 0.1, 1);
    // at the cap the streams onto the high heap run thinner, smoothly: together never more than the slow glide carries
    // away (about a row a second of the tray's width), however many hands; thinner again the further the peak is over
    thinNow = Math.min(0.25, (0.85 * tray.cols) / (Math.max(1, streams) * T.rate * rate)) * clamp(1 - over * 10, 0.4, 1);
    acc = Math.min(MAX_STEPS, acc + dt * rate);
    while (acc >= 1) {
      acc -= 1;
      steps++;
      for (const h of hands) pourAt(h, h.x, h.y, h.col, h.big);
      for (const a of autos) pourAt(a, a.x, a.y, a.col, false);
      if (reduced) tray.moving = 0;
      else P.step(tray, streams ? T.flow : 0.9); // (no hands: the heap settles quickly, it does not slump for long)
    }
    live = reduced ? [...hands, ...autos] : [];
    // (with reduced motion nothing drains by itself: only a full width sinks, so a high heap alone keeps nothing awake)
    return tray.moving > 0 || streams > 0 || sinking || !!tray.full;
  }

  /**
   * Reduced motion: no grain falls, so a faint, still line of the hand's colour runs from the hand down to the heap
   * while it pours (cause and effect stay together; it moves only with the hand).
   */
  function drawTrickles() {
    const seen = new Set();
    for (const h of live) {
      seen.add(h.id);
      let el = trickles.get(h.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'trickle';
        el.setAttribute('aria-hidden', 'true');
        overLayer.appendChild(el);
        trickles.set(h.id, el);
      }
      const cx = Math.max(0, Math.min(tray.cols - 1, Math.round((h.x / W) * tray.cols)));
      const top = (P.topOf(tray, cx) / tray.rows) * H;
      const len = Math.max(0, top - h.y);
      const rgb = pal[(h.col || 1) * 16 + 12];
      const c = `${rgb & 255},${(rgb >>> 8) & 255},${(rgb >>> 16) & 255}`;
      const key = `${Math.round(h.x)}|${Math.round(h.y)}|${Math.round(len)}|${c}`;
      if (el.dataset.k === key) continue;
      el.dataset.k = key;
      const wd = Math.max(3, 4 * k);
      el.style.transform = `translate3d(${(h.x - wd / 2).toFixed(1)}px,${h.y.toFixed(1)}px,0)`;
      el.style.width = `${wd.toFixed(1)}px`;
      el.style.height = `${len.toFixed(0)}px`;
      el.style.background = `linear-gradient(rgba(${c},0.35), rgba(${c},0.75))`;
    }
    for (const [id, el] of trickles) {
      if (seen.has(id)) continue;
      el.remove();
      trickles.delete(id);
    }
  }

  /** The model moved everything down a row: the picture too (its pixels moved, the new top row clear), no redraw. */
  function shiftLayer() {
    P.shift(tray);
    if (!pix) return;
    const pw = tray.cols * PX;
    pix.copyWithin(pw * PX, 0, pix.length - pw * PX);
    pix.fill(0, 0, pw * PX);
    fx.getContext('2d').putImageData(img, 0, 0);
  }

  function draw() {
    paint();
    const off = sinkOff > 0 ? `translate3d(0,${((sinkOff * H) / tray.rows).toFixed(1)}px,0)` : '';
    if (off !== shownOff) {
      fx.style.transform = off;
      shownOff = off;
    }
    if (overLayer && (live.length || trickles.size)) drawTrickles();
  }

  return {
    name: 'strooien',
    pixelGrid: true, // sizes its own moving layer (a pixel per half cell)
    resize,
    reset: () => {
      fresh = true;
      next = 0;
    },
    configure: (c) => {
      const t = P.toneOf(c);
      if (t !== tone) {
        tone = t;
        if (tray) {
          palette();
          P.markAll(tray);
        }
      }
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
    /** The pouring sound now: how many streams pour, the tone, and whether it has poured 20 s on (audio.js `pour`). */
    hum: () => ({ n: faint ? 0 : streams, tone, ease: pourSince >= 0 && clock - pourSince > 20 }),
    state: () => ({
      tone,
      colours: ncol,
      grains: tray ? tray.grains : 0,
      height: tray ? Math.round(P.height(tray) * 1000) / 1000 : 0,
      drained: tray ? tray.drained : 0,
      moving: tray ? tray.moving : 0,
      streams,
      pours,
      steps,
      laid,
      cols: tray ? tray.cols : 0,
      rows: tray ? tray.rows : 0,
      cell: Math.round(cell * 10) / 10,
      next: (next % ncol) + 1,
      trickles: trickles.size,
      sink: Math.round(sinkOff * 1000) / 1000,
      shifts,
      atCap,
      mixed: tray ? tray.mixed : 0,
      blends: tray ? tray.g.reduce((n, v) => n + (v >= P.MIXED ? 1 : 0), 0) : 0,
      rowPx: tray ? H / tray.rows : 0,
      air: tray ? tray.g.reduce((n, v, i) => n + (v && i < tray.g.length - tray.cols && !tray.g[i + tray.cols] ? 1 : 0), 0) : 0,
    }),
  };
}
