// Water: a dusk pond seen from above (docs/design/mockups-v0/01-water.html). Every touch sends out a ring: a thin crest
// that tapers to nothing at both ends, bright on the side towards the evening light; lily pads rock as a ring passes
// and lie above the rings; a few fish, only slow dark shadows (no eyes, no colours), drift towards a resting hand and
// turn away again. A switch press sends a ring from the scanned zone and draws the fish to it for a while.
//
// Layers: `base` (the water, drawn once per size), `under` and `over` (the fish and the pads: small sprites, drawn once
// and only moved), `fx` (the rings, the only thing drawn every frame) and `top` (the banks, stones and reeds, drawn
// once: a ring that starts on the bank comes out from under it).
import { createPond, pondTouch, pondStep, ringLife, RING_SPEED, NOTE_GAP } from '../core/pond.js';
import { stageFor, onScreen, stone, unitPx } from './stage.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The layouts in design units (stage.js): pads [x, y, r, turn], fish homes [x, y], zones [x, y, r], stones, reeds.
const L = {
  land: {
    pads: [[884, 176, 62, 3.58], [300, 580, 68, -0.7], [980, 262, 38, 1.4], [700, 690, 48, 2.2], [150, 420, 40, 0.4]],
    fish: [[600, 450], [880, 520], [420, 300], [740, 330]],
    zones: [[560, 190, 120], [300, 360, 120], [660, 450, 130], [980, 470, 125], [560, 660, 120]],
    banks: [
      ['M0,0L430,0C400,70 330,96 250,150C160,210 110,300 0,340Z', 'M0,0L360,0C330,52 270,74 200,120C130,166 90,240 0,272Z'],
      ['M1280,800L1280,500C1200,548 1160,632 1070,690C990,740 930,760 890,800Z', 'M1280,800L1280,560C1220,600 1190,668 1110,722C1050,762 1000,780 975,800Z'],
    ],
    stones: [[168, 229, 46, 34, 0.15, 3], [1104, 664, 57, 42, -0.2, 5], [968, 750, 30, 26, 0.5, 8]],
    reeds: [[318, 62, 0.62, 1], [1238, 560, 3.82, 1]],
    light: [920, 160],
  },
  port: {
    pads: [[286, 188, 44, 3.58], [84, 610, 48, -0.7], [332, 268, 26, 1.4], [250, 420, 32, 2.2], [60, 330, 28, 0.4]],
    fish: [[200, 450], [280, 560], [120, 330], [260, 320]],
    zones: [[200, 300, 95], [110, 470, 95], [290, 470, 90], [200, 640, 95]],
    banks: [
      ['M0,0L220,0C200,48 150,66 106,100C60,134 44,186 0,206Z', 'M0,0L176,0C158,34 120,50 84,76C50,100 36,140 0,158Z'],
      ['M390,844L390,628C344,660 316,716 272,760C244,790 222,822 204,844Z', 'M390,844L390,676C356,704 334,748 300,784C280,806 262,828 250,844Z'],
    ],
    stones: [[60, 147, 30, 23, 0.15, 3], [324, 744, 37, 28, -0.2, 5], [258, 809, 19, 17, 0.5, 8]],
    reeds: [[150, 30, 0.62, 0.6], [384, 676, 3.82, 0.6]],
    light: [290, 170],
  },
};

/** The colours: normal and high contrast. */
const LOOK = {
  normaal: {
    water: ['#27404E', '#34525F', '#2C4754'],
    crest: '246,238,220', crestA: 0.86, crestW: 3.8, shade: '10,20,26', shadeA: 0.3,
    padA: '#4E5F47', padB: '#5E6F53', vein: 'rgba(150,162,130,0.3)', padEdge: null, padShadow: 'rgba(8,17,22,0.5)',
    fish: 'rgba(8,17,22,0.34)',
    bank: ['#2F3D30', '#3A4937'], shore: null,
    stone: { light: '#9A9D94', mid: '#868980', dark: '#5C605A', top: 'rgba(164,167,158,0.4)', shadow: 'rgba(7,14,18,0.5)', contact: 'rgba(7,14,18,0.6)', edge: null },
  },
  // High contrast: darker water, lighter things, and one quiet light line round everything that lies on it.
  hoog: {
    water: ['#1B303B', '#24404C', '#1E3541'],
    crest: '255,250,236', crestA: 1, crestW: 5, shade: '4,9,12', shadeA: 0.5,
    padA: '#5E7353', padB: '#74896A', vein: 'rgba(214,224,196,0.5)', padEdge: '#DCE3CB', padShadow: 'rgba(3,8,11,0.6)',
    fish: 'rgba(2,7,10,0.5)',
    bank: ['#33442F', '#42543B'], shore: '#DCE3CB',
    stone: { light: '#B4B6AC', mid: '#A6A89E', dark: '#85887F', top: 'rgba(196,198,188,0.35)', shadow: 'rgba(3,8,11,0.6)', contact: 'rgba(3,8,11,0.7)', edge: '#EEEADB' },
  },
};

export function createWater() {
  let st = null;
  let pond = null;
  let look = LOOK.normaal;
  let hc = false;
  let lay = L.land;
  let zones = [];
  let lightAt = { x: 0, y: 0 };
  const pulls = []; // a switch press draws the fish to its zone for a while: [{ x, y, left }]
  let fishEls = [];
  let padEls = [];
  let ringsOn = true; // the rings' canvas has something on it
  let k = 1; // fx canvas px per CSS px
  let crestFill = '';
  let shadeFill = '';

  function resize(w, h, opts) {
    st = stageFor(w, h);
    lay = st.portrait ? L.port : L.land;
    hc = opts.contrast === 'hoog';
    look = LOOK[hc ? 'hoog' : 'normaal'];
    crestFill = `rgb(${look.crest})`;
    shadeFill = `rgb(${look.shade})`;
    k = opts.fxScale;
    busy = opts.busy === 'meer' ? 'meer' : 'weinig';
    pond = createPond(w, h, opts.busy, 7, lay, (x, y) => st.to(x, y), (r) => r * st.s);
    zones = lay.zones.map(([x, y, r]) => onScreen({ ...st.to(x, y), r: Math.max(64, r * st.s) }, w, h));
    lightAt = st.to(lay.light[0], lay.light[1]);
    pulls.length = 0;
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    const dpr = opts.spriteScale;
    fishEls = pond.fish.map((f) => sprite(opts.under, 140 * f.s, dpr, (x) => fishSprite(f, x)));
    padEls = pond.pads.map((pad) => sprite(opts.over, pad.r * 2.7, dpr, (x) => padSprite(pad, x)));
    ringsOn = true;
    drawBase(opts.base.getContext('2d'), opts.baseScale);
    drawTop(opts.top.getContext('2d'), opts.baseScale);
  }

  // ---------- still layers ----------

  function drawBase(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, look.water[0]);
    g.addColorStop(0.55, look.water[1]);
    g.addColorStop(1, look.water[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const m = Math.max(w, h);
    // deeper and lighter water, very soft
    for (const [fx, fy, fr, c] of [[0.33, 0.65, 0.3, 'rgba(29,49,59,0.55)'], [0.77, 0.37, 0.26, 'rgba(33,54,64,0.4)'], [0.55, 0.22, 0.22, 'rgba(95,127,135,0.13)'], [0.6, 0.8, 0.22, 'rgba(95,127,135,0.09)']]) {
      const rg = ctx.createRadialGradient(fx * w, fy * h, 0, fx * w, fy * h, fr * m);
      rg.addColorStop(0, c);
      rg.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
    // the evening light on the water
    const d = ctx.createRadialGradient(lightAt.x, lightAt.y, 0, lightAt.x, lightAt.y, 0.7 * m);
    d.addColorStop(0, 'rgba(214,172,130,0.36)');
    d.addColorStop(0.45, 'rgba(176,141,120,0.13)');
    d.addColorStop(1, 'rgba(176,141,120,0)');
    ctx.fillStyle = d;
    ctx.fillRect(0, 0, w, h);
  }

  function drawTop(ctx, ks) {
    const { w, h } = st;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ks * st.s, 0, 0, ks * st.s, ks * st.ox, ks * st.oy);
    for (const [outer, inner] of lay.banks) {
      const po = new Path2D(outer);
      ctx.save();
      ctx.translate(5, 8);
      ctx.fillStyle = 'rgba(15,26,32,0.28)';
      ctx.fill(po);
      ctx.restore();
      ctx.fillStyle = look.bank[0];
      ctx.fill(po);
      ctx.fillStyle = look.bank[1];
      ctx.fill(new Path2D(inner));
      if (look.shore) {
        // the water's edge only (not the screen's edges)
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.strokeStyle = look.shore;
        ctx.stroke(new Path2D(outer.replace(/^M[^L]*L/, 'M').replace(/Z$/, '')));
      }
    }
    for (const [x, y, rx, ry, rot, seed] of lay.stones) stone(ctx, x, y, rx, ry, rot, seed, look.stone, hc);
    for (const [x, y, a, sc] of lay.reeds) reeds(ctx, x, y, a, sc);
    // a soft vignette, so the eye rests in the middle
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    v.addColorStop(0, 'rgba(11,19,24,0)');
    v.addColorStop(1, 'rgba(11,19,24,0.36)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }

  // A small clump of reeds: a few broad blades, each [where it leaves the ground (across and along the clump), its lean,
  // length, bend, width, colour, seed head (0 or its length)]. Few and thick on purpose: thin stems read as scribbles
  // from above. They start apart, bend both ways and differ in length: a clump, not a fan.
  const STEMS = [
    [-17, 6, -0.36, 118, 0.12, 8, '#36432F', 0],
    [15, -2, 0.27, 146, -0.1, 9, '#3D4B35', 0],
    [-6, 0, 0.03, 204, 0.05, 9.5, '#46553E', 30],
    [7, 5, -0.12, 166, -0.05, 8.5, '#53633F', 26],
    [0, 9, 0.44, 100, 0.15, 7, '#7E8658', 0],
  ];

  /** A clump of reeds from (x, y), leaning along angle a: once as a soft shadow on the water, once as itself. */
  function reeds(ctx, x, y, a, sc) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.lineJoin = 'round';
    for (const pass of [0, 1]) {
      ctx.save();
      if (pass === 0) ctx.translate(6, 9);
      ctx.rotate(a);
      for (const [off, x0, lean, len, bend, wd, c, head] of STEMS) {
        // from the ground (0, off) to the tip, bowed sideways: a blade, broadest a third up, that thins to a point
        const tx = x0 + Math.cos(lean) * len;
        const ty = off + Math.sin(lean) * len;
        const mx = (x0 + tx) / 2 - Math.sin(lean) * bend * len;
        const my = (off + ty) / 2 + Math.cos(lean) * bend * len;
        const nx = -Math.sin(lean) * wd * 0.5;
        const ny = Math.cos(lean) * wd * 0.5;
        ctx.beginPath();
        ctx.moveTo(x0 - nx * 0.7, off - ny * 0.7);
        ctx.quadraticCurveTo(mx - nx * 1.15, my - ny * 1.15, tx, ty);
        ctx.quadraticCurveTo(mx + nx * 1.15, my + ny * 1.15, x0 + nx * 0.7, off + ny * 0.7);
        ctx.closePath();
        if (pass === 1 && hc) {
          // high contrast: a dark seam round each blade, so the light shoreline passes cleanly behind it
          ctx.strokeStyle = 'rgba(6,13,17,0.7)';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.fillStyle = pass === 0 ? 'rgba(12,22,28,0.22)' : c;
        ctx.fill();
        if (!head) continue;
        // a seed head: a short brown spindle a little below the tip, along the stem there
        const t = 0.84;
        const hx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * tx;
        const hy = (1 - t) * (1 - t) * off + 2 * (1 - t) * t * my + t * t * ty;
        const dir = Math.atan2(ty - my, tx - mx);
        ctx.fillStyle = pass === 0 ? 'rgba(12,22,28,0.22)' : '#6F553C';
        ctx.beginPath();
        ctx.ellipse(hx, hy, head / 2, 5.2, dir, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- sprites ----------

  /**
   * A lily pad, drawn once into its own small canvas (a DOM layer the compositor turns: no redraw per frame). Its turn
   * is drawn in, so its shadow falls to the bottom right like every other shadow; the layer only rocks it.
   */
  function padSprite(pad, x) {
    const r = pad.r;
    const kk = unitPx(x);
    const notch = 0.12; // a slit, not a wedge
    const leaf = (rr) => {
      x.beginPath();
      x.moveTo(r * 0.28, 0);
      x.arc(0, 0, rr, notch, TAU - notch);
      x.closePath();
    };
    x.rotate(pad.rot);
    // the rim, and with it a soft short shadow on the water
    x.save();
    x.shadowColor = look.padShadow;
    x.shadowBlur = r * 0.22 * kk;
    x.shadowOffsetX = r * 0.07 * kk;
    x.shadowOffsetY = r * 0.11 * kk;
    leaf(r);
    x.fillStyle = look.padA;
    x.fill();
    x.restore();
    leaf(r * 0.85);
    x.fillStyle = look.padB;
    x.fill();
    x.strokeStyle = look.vein;
    x.lineCap = 'round';
    x.lineWidth = Math.max(1, r / 46);
    x.beginPath();
    for (const a of [0.8, 1.75, 2.7, 3.6, 4.5, 5.45]) {
      x.moveTo(Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1);
      x.lineTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
    }
    x.stroke();
    if (look.padEdge) {
      leaf(r);
      x.lineJoin = 'round';
      x.lineWidth = 2;
      x.strokeStyle = look.padEdge;
      x.stroke();
    }
  }

  /**
   * A fish: only its shadow under the surface, slim, soft-edged and without detail (no eye, no colour, no fins to
   * read as a drawing). The shape itself is drawn off the canvas; what shows is its blurred canvas shadow.
   */
  function fishSprite(f, x) {
    x.scale(f.s, f.s);
    const kk = unitPx(x);
    const OFF = 4000;
    x.shadowColor = look.fish;
    x.shadowBlur = 5 * kk;
    x.shadowOffsetX = OFF;
    x.translate(-OFF / kk, 0);
    x.fillStyle = '#000';
    x.beginPath();
    x.moveTo(40, 0);
    x.bezierCurveTo(36, -11, 14, -13, -2, -8.5);
    x.bezierCurveTo(-12, -5.6, -20, -3.4, -28, -2.6);
    x.quadraticCurveTo(-38, -5, -50, -13);
    x.quadraticCurveTo(-44, 0, -50, 13);
    x.quadraticCurveTo(-38, 5, -28, 2.6);
    x.bezierCurveTo(-20, 3.4, -12, 5.6, -2, 8.5);
    x.bezierCurveTo(14, 13, 36, 11, 40, 0);
    x.fill();
  }

  /** A sprite: a small canvas element in `layer`, `size` CSS px square, drawn once at device pixels by draw(x). */
  function sprite(layer, size, dpr, draw) {
    const c = document.createElement('canvas');
    const S = Math.ceil(size);
    c.width = Math.ceil(S * dpr);
    c.height = Math.ceil(S * dpr);
    c.style.width = `${S}px`;
    c.style.height = `${S}px`;
    c.className = 'sprite';
    c.setAttribute('aria-hidden', 'true');
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(S / 2, S / 2);
    draw(x);
    layer.appendChild(c);
    return { el: c, half: S / 2, last: '' };
  }

  /** Move a sprite (only when it moved: no style change for nothing). */
  function place(sp, x, y, a) {
    const v = `translate3d(${(x - sp.half).toFixed(1)}px,${(y - sp.half).toFixed(1)}px,0) rotate(${a.toFixed(3)}rad)`;
    if (v !== sp.last) {
      sp.el.style.transform = v;
      sp.last = v;
    }
  }

  // ---------- input ----------

  /** A new hand at (x, y): a ring. Returns the note to play. */
  let faint = false; // after the session's end: a touch still answers, very faintly
  function touchAt(x, y, big) {
    const n = pondTouch(pond, x, y, big);
    pond.rings[pond.rings.length - 1].faint = faint;
    return n;
  }

  // Many fingers stay calm: fingers landing together (within CHORD ms) give one note; moving fingers together make at
  // most MOVE_RINGS rings a second (Drukte Weinig, more with Meer) and one note per NOTE_GAP for the whole pond.
  const CHORD = 120;
  const MOVE_RINGS = { weinig: 4, meer: 6 };
  let lastNote = -Infinity;
  let lastMoveRing = -Infinity;
  let busy = 'weinig';
  function note(t, n, vol) {
    if (t - lastNote < CHORD) return { vol };
    lastNote = t;
    return { note: n, vol };
  }

  function down(hand) {
    hand.walked = 0;
    hand.lastRing = hand.t;
    const n = touchAt(hand.x, hand.y, hand.big);
    return note(hand.t, n, hand.big ? 0.7 : 0.55);
  }

  /** A hand moved: another ring every so often (never more than 3 a second for a hand, MOVE_RINGS for the pond). */
  function move(hand, dx, dy) {
    hand.walked = (hand.walked || 0) + Math.hypot(dx, dy);
    if (hand.walked > 140 && hand.t - hand.lastRing > NOTE_GAP * 1000 && hand.t - lastMoveRing > 1000 / (MOVE_RINGS[busy] || 4)) {
      hand.walked = 0;
      hand.lastRing = hand.t;
      lastMoveRing = hand.t;
      const n = touchAt(hand.x, hand.y, hand.big);
      return hand.t - lastNote > NOTE_GAP * 1000 ? note(hand.t, n, 0.4) : null;
    }
    return null;
  }

  function act(i) {
    const z = zones[i % zones.length];
    pulls.push({ x: z.x, y: z.y, left: 3 });
    return { note: touchAt(z.x, z.y, true), vol: 0.6 };
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    for (const p of pulls) p.left -= dt;
    for (let i = pulls.length - 1; i >= 0; i--) if (pulls[i].left <= 0) pulls.splice(i, 1);
    pondStep(pond, dt, pulls.length ? [...hands, ...pulls] : hands, motion);
    return !motion.reduced || pond.rings.length > 0;
  }

  /**
   * One crest of a ring of radius rr: a sickle, widest (`width`) towards `toward` and thinning evenly to nothing round
   * both sides, so it has no ends and never reads as a drawn "C". It is the sliver between two circles, one a little
   * smaller and pushed away from `toward`: one fill, no stroke (strokes are what a cheap tablet pays for,
   * tools/luwte-fps.py). `reach` (0-1) is how far round it goes: 0.3 is a little past half way, 0.45 nearly all round.
   */
  function sickle(ctx, x, y, rr, width, toward, reach) {
    const A = width * reach; // the two circles' difference in radius
    const B = width - A; // and how far the smaller one is pushed away
    if (rr <= width + 1) return;
    const half = Math.acos(clamp((A * A - 2 * rr * A - B * B) / (2 * rr * B), -1, 1));
    const ux = Math.cos(toward);
    const uy = Math.sin(toward);
    const ix = x - ux * B;
    const iy = y - uy * B;
    // where the two circles meet, seen from the smaller one's centre
    const px = x + rr * Math.cos(toward + half) - ix;
    const py = y + rr * Math.sin(toward + half) - iy;
    const inner = Math.acos(clamp((px * ux + py * uy) / (rr - A), -1, 1));
    ctx.beginPath();
    ctx.arc(x, y, rr, toward - half, toward + half);
    ctx.arc(ix, iy, rr - A, toward + inner, toward - inner, true);
    ctx.closePath();
    ctx.fill();
  }

  /** A crest: its bright side towards the evening light, with a wider, fainter sickle under it for softness. */
  function crest(ctx, x, y, rr, alpha, width) {
    const toward = Math.atan2(lightAt.y - y, lightAt.x - x);
    ctx.fillStyle = crestFill;
    ctx.globalAlpha = clamp(alpha * 0.3, 0, 1);
    sickle(ctx, x, y, rr + width * 0.7, width * 2.4, toward, 0.42);
    ctx.globalAlpha = clamp(alpha, 0, 1);
    sickle(ctx, x, y, rr, width, toward, 0.34);
  }

  /** The far side of a young ring: the water's own shade, a sickle the other way round. */
  function trough(ctx, x, y, rr, alpha, width) {
    const toward = Math.atan2(lightAt.y - y, lightAt.x - x) + Math.PI;
    ctx.fillStyle = shadeFill;
    ctx.globalAlpha = clamp(alpha, 0, 1);
    sickle(ctx, x, y, rr, width, toward, 0.3);
  }

  function draw(ctx, motion) {
    // fish under the surface and pads above the rings: DOM layers, only moved
    pond.fish.forEach((f, i) => place(fishEls[i], f.x, f.y, f.a + Math.sin(pond.t * 1.6 + f.wob) * 0.05 * clamp(f.v / 20, 0, 1)));
    pond.pads.forEach((pad, i) => place(padEls[i], pad.x, pad.y, pad.rock));
    // the rings: the only thing drawn every frame, and only while there are any
    if (!pond.rings.length && !ringsOn) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ringsOn = pond.rings.length > 0;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const life = ringLife(motion.reduced ? 1 : motion.speed);
    const wd = look.crestW;
    for (const r of pond.rings) {
      const t = r.age / life;
      const fade = (1 - t) * (1 - t);
      const appear = clamp(r.age / 0.25, 0, 1); // a soft start, never a flash
      const a = look.crestA * fade * appear * (r.faint ? 0.35 : 1) * (r.out ?? 1);
      if (motion.reduced) {
        // nothing travels: three still crests that fade where they are
        for (const [rr, o] of [[24, 1], [44, 0.7], [66, 0.45]]) crest(ctx, r.x, r.y, rr * (r.big ? 1.3 : 1), a * o, wd * 0.9);
        continue;
      }
      const front = r.age * RING_SPEED * (motion.speed || 1) + 10;
      // the shaded far side of the first crest: there while the ring is young, gone (smoothly) by 60 % of its life
      if (t < 0.6) trough(ctx, r.x, r.y, front + 1, look.shadeA * appear * (1 - t / 0.6) * (r.out ?? 1), wd * 1.5);
      for (let j = 0; j < (r.big ? 3 : 2); j++) {
        const rr = front - j * 30;
        if (rr < 8) continue;
        // a crest starts thin and fills out over its first 30 px
        crest(ctx, r.x, r.y, rr, a * (1 - j * 0.3), wd * (1 - j * 0.22) * clamp(rr / 30, 0.4, 1));
      }
    }
    ctx.globalAlpha = 1;
  }

  return {
    name: 'water',
    resize,
    down,
    move,
    up: () => null,
    act,
    step,
    draw,
    zones: () => zones,
    quiet: (v) => (faint = !!v),
    state: () => ({ rings: pond.rings.length, ringsAt: pond.rings.map((r) => ({ x: Math.round(r.x), y: Math.round(r.y) })), fish: pond.fish.map((f) => ({ x: f.x, y: f.y })), pads: pond.pads.length }),
  };
}
