// Water: a dusk pond seen from above (docs/design/mockups-v0/01-water.html). Every touch sends out a ring: a thin crest
// that tapers to nothing at both ends, bright on the side towards the evening light; lily pads rock as a ring passes
// and lie above the rings; a few fish, only slow dark shadows (no eyes, no colours), drift towards a resting hand and
// turn away again. A switch press sends a ring from the scanned zone and draws the fish to it for a while.
//
// Three layers: `base` (the water, drawn once per size), `fx` (fish, rings and pads, every frame) and `top` (the banks,
// stones and reeds, drawn once: a ring that starts on the bank comes out from under it).
import { createPond, pondTouch, pondStep, ringLife, RING_SPEED, NOTE_GAP } from '../core/pond.js';
import { stageFor, onScreen, stone } from './stage.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The layouts in design units (stage.js): pads [x, y, r, turn], fish homes [x, y], zones [x, y, r], stones, reeds.
const L = {
  land: {
    pads: [[884, 176, 62, 3.58], [300, 580, 68, -0.7], [980, 262, 38, 1.4], [700, 690, 48, 2.2], [150, 420, 40, 0.4]],
    fish: [[600, 450], [880, 520], [420, 300], [740, 330]],
    zones: [[560, 190, 120], [320, 420, 130], [660, 450, 130], [980, 470, 125], [560, 660, 120]],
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
  normaal: { crest: '246,238,220', crestA: 0.82, shade: '12,23,29', padA: '#4E5F47', padB: '#5E6F53', vein: 'rgba(139,152,122,0.3)', padEdge: null, fish: 'rgba(9,18,23,0.34)' },
  hoog: { crest: '255,250,236', crestA: 1, shade: '6,12,16', padA: '#53664a', padB: '#687c5b', vein: 'rgba(170,185,150,0.45)', padEdge: '#dfe6cf', fish: 'rgba(5,12,16,0.5)' },
};
const STONE = { light: '#8b8e86', dark: '#6c706a', top: 'rgba(150,153,145,0.55)', shadow: 'rgba(12,22,28,0.5)', edge: '#e8e2d2' };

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

  function resize(w, h, opts) {
    st = stageFor(w, h);
    lay = st.portrait ? L.port : L.land;
    hc = opts.contrast === 'hoog';
    look = LOOK[hc ? 'hoog' : 'normaal'];
    k = opts.fxScale;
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
    g.addColorStop(0, hc ? '#213845' : '#27404E');
    g.addColorStop(0.55, hc ? '#2d4b58' : '#34525F');
    g.addColorStop(1, hc ? '#253f4c' : '#2C4754');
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
      ctx.fillStyle = '#2F3D30';
      ctx.fill(po);
      ctx.fillStyle = '#3A4937';
      ctx.fill(new Path2D(inner));
      if (hc) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(232,226,210,0.75)';
        ctx.stroke(po);
      }
    }
    for (const [x, y, rx, ry, rot, seed] of lay.stones) stone(ctx, x, y, rx, ry, rot, seed, STONE, hc);
    for (const [x, y, a, sc] of lay.reeds) reeds(ctx, x, y, a, sc);
    // a soft vignette, so the eye rests in the middle
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    v.addColorStop(0, 'rgba(11,19,24,0)');
    v.addColorStop(1, 'rgba(11,19,24,0.36)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }

  /** A clump of reeds from (x, y), leaning along angle a. */
  function reeds(ctx, x, y, a, sc) {
    const stems = [[0, 190, 3.6, '#3F4D39'], [-0.22, 150, 3, '#74805C'], [0.12, 210, 3.2, '#3F4D39'], [-0.05, 160, 2.2, '#878861'], [-0.42, 120, 2.8, '#878861'], [0.3, 175, 2.6, '#65754F'], [-0.6, 190, 2.4, '#4B5A41']];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.lineCap = 'round';
    for (const pass of [0, 1]) {
      for (const [da, len, lw, c] of stems) {
        const an = a + da;
        const ex = Math.cos(an) * len;
        const ey = Math.sin(an) * len;
        const cx = Math.cos(an - 0.35) * len * 0.55;
        const cy = Math.sin(an - 0.35) * len * 0.55;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        if (pass === 0) {
          ctx.save();
          ctx.translate(6, 9);
          ctx.strokeStyle = 'rgba(15,26,32,0.22)';
          ctx.lineWidth = lw + 1.5;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.strokeStyle = c;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
      }
    }
    // two seed heads
    ctx.strokeStyle = 'rgba(102,81,59,0.9)';
    ctx.lineWidth = 7;
    for (const [da, len] of [[0, 190], [0.12, 210]]) {
      const an = a + da;
      ctx.beginPath();
      ctx.moveTo(Math.cos(an) * (len - 20), Math.sin(an) * (len - 20));
      ctx.lineTo(Math.cos(an) * len, Math.sin(an) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- sprites ----------

  /** A lily pad, drawn once into its own small canvas (a DOM layer the compositor turns: no redraw per frame). */
  function padSprite(pad, x) {
    const r = pad.r;
    // a soft shadow on the water
    const sh = x.createRadialGradient(r * 0.1, r * 0.16, r * 0.7, r * 0.1, r * 0.16, r * 1.22);
    sh.addColorStop(0, 'rgba(10,20,26,0.42)');
    sh.addColorStop(1, 'rgba(10,20,26,0)');
    x.fillStyle = sh;
    x.beginPath();
    x.arc(r * 0.1, r * 0.16, r * 1.22, 0, TAU);
    x.fill();
    const notch = 0.2;
    x.beginPath();
    x.moveTo(r * 0.3, 0);
    x.arc(0, 0, r, notch, TAU - notch);
    x.closePath();
    x.fillStyle = look.padA;
    x.fill();
    if (look.padEdge) {
      x.lineWidth = 2;
      x.strokeStyle = look.padEdge;
      x.stroke();
    }
    x.beginPath();
    x.moveTo(r * 0.3, 0);
    x.arc(0, 0, r * 0.84, notch, TAU - notch);
    x.closePath();
    x.fillStyle = look.padB;
    x.fill();
    x.strokeStyle = look.vein;
    x.lineWidth = Math.max(1, r / 50);
    x.beginPath();
    for (const a of [0.8, 1.75, 2.7, 3.6, 4.5, 5.45]) {
      x.moveTo(0, 0);
      x.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    }
    x.stroke();
  }

  /** A fish: a long soft body and a forked tail, one dark translucent shadow under the surface. */
  function fishSprite(f, x) {
    x.scale(f.s, f.s);
    x.fillStyle = look.fish;
    x.shadowColor = look.fish;
    x.shadowBlur = 10 * f.s;
    x.beginPath();
    x.ellipse(6, 0, 34, 11, 0, 0, TAU);
    x.fill();
    x.beginPath();
    x.moveTo(-24, 0);
    x.quadraticCurveTo(-40, -4, -50, -14);
    x.quadraticCurveTo(-44, 0, -50, 14);
    x.quadraticCurveTo(-40, 4, -24, 0);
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
  function down(hand) {
    hand.walked = 0;
    hand.lastRing = hand.t;
    return { note: pondTouch(pond, hand.x, hand.y, hand.big), vol: hand.big ? 0.7 : 0.55 };
  }

  /** A hand moved: another ring every so often (never more than 3 a second). */
  function move(hand, dx, dy) {
    hand.walked = (hand.walked || 0) + Math.hypot(dx, dy);
    if (hand.walked > 110 && hand.t - hand.lastRing > NOTE_GAP * 1000) {
      hand.walked = 0;
      hand.lastRing = hand.t;
      return { note: pondTouch(pond, hand.x, hand.y, hand.big), vol: 0.4 };
    }
    return null;
  }

  function act(i) {
    const z = zones[i % zones.length];
    pulls.push({ x: z.x, y: z.y, left: 3 });
    return { note: pondTouch(pond, z.x, z.y, true), vol: 0.6 };
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    for (const p of pulls) p.left -= dt;
    for (let i = pulls.length - 1; i >= 0; i--) if (pulls[i].left <= 0) pulls.splice(i, 1);
    pondStep(pond, dt, pulls.length ? [...hands, ...pulls] : hands, motion);
    return !motion.reduced || pond.rings.length > 0;
  }

  /**
   * One crest: a ring of radius rr, brightest towards the evening light and thinning to nothing round the sides (a
   * tapering crest, never a drawn "C"): two strokes, a long thin one and a short full one, both with round ends.
   * Strokes are what a cheap tablet pays for (tools/luwte-fps.py): a busy pond stays under about 40 a frame.
   */
  function crest(ctx, x, y, rr, alpha, width, rgb) {
    const toward = Math.atan2(lightAt.y - y, lightAt.x - x);
    ctx.strokeStyle = `rgb(${rgb})`;
    for (const [span, wk, ak] of [[0.6, 0.45, 0.5], [0.3, 1, 0.75]]) {
      ctx.globalAlpha = clamp(alpha * ak, 0, 1);
      ctx.lineWidth = width * wk;
      ctx.beginPath();
      ctx.arc(x, y, rr, toward - Math.PI * span, toward + Math.PI * span);
      ctx.stroke();
    }
  }

  function draw(ctx, motion) {
    // fish under the surface and pads above the rings: DOM layers, only moved
    pond.fish.forEach((f, i) => place(fishEls[i], f.x, f.y, f.a + Math.sin(pond.t * 1.6 + f.wob) * 0.05 * clamp(f.v / 20, 0, 1)));
    pond.pads.forEach((pad, i) => place(padEls[i], pad.x, pad.y, pad.rot + pad.rock));
    // the rings: the only thing drawn every frame, and only while there are any
    if (!pond.rings.length && !ringsOn) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ringsOn = pond.rings.length > 0;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.lineCap = 'round';
    const life = ringLife(motion.reduced ? 1 : motion.speed);
    for (const r of pond.rings) {
      const t = r.age / life;
      const fade = (1 - t) * (1 - t);
      const appear = clamp(r.age / 0.25, 0, 1); // a soft start, never a flash
      const a = look.crestA * fade * appear;
      if (motion.reduced) {
        // nothing travels: three still crests that fade where they are
        for (const [rr, o] of [[24, 1], [44, 0.7], [66, 0.45]]) crest(ctx, r.x, r.y, rr * (r.big ? 1.3 : 1), a * o, hc ? 4 : 3, look.crest);
        continue;
      }
      const front = r.age * RING_SPEED * (motion.speed || 1) + 10;
      for (let j = 0; j < (r.big ? 3 : 2); j++) {
        const rr = front - j * 30;
        if (rr < 6) continue;
        const o = a * (1 - j * 0.32);
        // a soft dark trough under the first crest while it is young, then the crest
        if (j === 0 && t < 0.5) crest(ctx, r.x + 2, r.y + 3, rr + 2, o * 0.4, hc ? 6 : 5, look.shade);
        crest(ctx, r.x, r.y, rr, o, (hc ? 4.4 : 3.4) * (1 - j * 0.2), look.crest);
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
    state: () => ({ rings: pond.rings.length, ringsAt: pond.rings.map((r) => ({ x: Math.round(r.x), y: Math.round(r.y) })), fish: pond.fish.map((f) => ({ x: f.x, y: f.y })), pads: pond.pads.length }),
  };
}
