// Geluiden: animals at the edge of a meadow in the evening; a touch on one and it calls (its real recording) and lifts
// its head a little while it calls. Luwte's third Bazibo activity (the idea of Bazibo's Boerderijgeluiden, without the
// quiz; core/geluiden.js). The whole screen answers: every animal has its own area. Nothing is asked, nothing scored,
// nothing fails, nothing moves by itself.
//
// What a touch shows: a soft warm light comes up behind the animal and fades when its call is over; the animal lifts a
// little (turns up from its feet by a few degrees and settles: never a bounce or a shake); a hand that rests on it keeps
// its light softly on. With reduced motion (and at Prikkelarm) the animal stays still: only its light, opacity only.
// The light under every touch is main.js's.
//
// The pictures (web/img/dieren/) are flat, adult, in profile, no faces to speak of; each gets a soft rim against the
// meadow, light round a dark animal and dark round a light one, so it stands clear also in grey. Layers: `base` (sky,
// hills, meadow and the animals' ground shadows, drawn once per size), `under` (one light per animal, a sprite only
// faded), `over` (the animals, sprites only turned and faded).
import { CALLS, SIZES, SOUND_BASE, SETS, LOOKS, toneOf, setOf, animalsFor, layoutAnimals, animalAt, poseAt, glowAt } from '../core/geluiden.js';
import { preloadCalls } from '../audio.js';
import { onScreen } from './stage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HELD = 0.35; // how lit an animal stays under a resting hand (of its full light)
const LET_GO = 0.6; // s: that light fades over about this long when the hand lifts
const IMG = 'img/dieren/';

const LOOK = {
  normaal: { sky: ['#1E2733', '#4A4955', '#7E6A60'], hills: '#33373D', meadow: ['#38412F', '#2B3425', '#20271B'], shadow: 'rgba(14,18,12,0.42)', light: [255, 236, 200], rimLight: 'rgba(250,238,214,0.62)', rimDark: 'rgba(16,20,14,0.7)', edge: null },
  hoog: { sky: ['#141B24', '#33333D', '#5E4F48'], hills: '#24272C', meadow: ['#2A3324', '#1F271A', '#161C12'], shadow: 'rgba(8,10,6,0.55)', light: [255, 244, 220], rimLight: 'rgba(255,248,232,0.9)', rimDark: 'rgba(8,10,6,0.85)', edge: true },
};

// the pictures, loaded once for the page (decoded images, shared by every layout)
const pics = new Map(); // name -> HTMLImageElement (complete or loading)
function picOf(name, onload) {
  let im = pics.get(name);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.src = `${IMG}${name}.png`;
    pics.set(name, im);
  }
  if (!im.complete) im.addEventListener('load', onload, { once: true });
  return im;
}

/** The mean luminance of a picture's opaque pixels (0..1): whether its rim must be light or dark. */
function lumOf(im) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data;
  let s = 0;
  let n = 0;
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
    n++;
  }
  return n ? s / n : 0.2;
}

export function createGeluiden() {
  let W = 0;
  let H = 0;
  let k = 1;
  let land = true;
  let look = LOOK.normaal;
  let contrast = 'normaal';
  let tone = 'gewoon';
  let grey = false; // Kleuren: Grijs (the rims are drawn firmer, so every animal stands clear)
  const pending = []; // calls that come after their touch (a slide that stayed): main.js `later`
  let zonesChanged = () => {};
  let set = 'gewoon';
  const bumped = []; // per animal: when a touch came while it was still calling (its light comes back up, nothing more)
  let names = [];
  let animals = [];
  let zones = [];
  let sprites = []; // per animal: { el, glow, op, gop, tf, w, h }
  const touched = []; // per animal: when its call began (scene clock), -Infinity before
  const freed = [];
  let held = new Set();
  let clock = 0;
  let faint = false;
  let reduced = false;
  let calls = 0; // how many calls the touches asked for (tests)
  let last = -1;
  let slide = 40;
  let loaded = 0;

  function resize(w, h, opts) {
    W = w;
    H = h;
    land = w >= h;
    k = clamp(Math.min(w, h) / 800, 0.6, 1.4);
    contrast = opts.contrast === 'hoog' ? 'hoog' : 'normaal';
    look = LOOK[contrast];
    names = animalsFor(set, w, h);
    animals = layoutAnimals(names, w, h);
    preloadCalls(SOUND_BASE, SETS.rijk);
    zones = animals.map((a) => onScreen({ x: a.foot.x, y: a.foot.y - a.size * 0.45, r: Math.max(64, Math.min(a.size * 0.62, Math.min(a.area.w, a.area.h) * 0.46)) }, w, h));
    touched.length = 0;
    freed.length = 0;
    bumped.length = 0;
    for (let i = 0; i < animals.length; i++) {
      touched.push(-Infinity);
      freed.push(-Infinity);
      bumped.push(-Infinity);
    }
    held = new Set();
    pending.length = 0;
    zonesChanged = opts.zonesChanged || (() => {});
    for (const layer of [opts.under, opts.over]) layer.replaceChildren();
    sprites = animals.map((a) => makeSprite(a, opts));
    drawBase(opts.base.getContext('2d'), opts.baseScale);
    const top = opts.top.getContext('2d');
    top.setTransform(1, 0, 0, 1, 0, 0);
    top.clearRect(0, 0, top.canvas.width, top.canvas.height);
    const fx = opts.fx.getContext('2d');
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, opts.fx.width, opts.fx.height);
  }

  // ---------- still layer ----------

  function drawBase(ctx, ks) {
    ctx.setTransform(ks, 0, 0, ks, 0, 0);
    // the horizon above the back row's heads
    const backY = animals.length ? Math.min(...animals.filter((a) => a.area.y === animals[0].area.y).map((a) => a.foot.y - a.size)) : H * 0.3;
    const hz = clamp(backY - 10 * k, H * 0.08, H * 0.34);
    const sky = ctx.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, look.sky[0]);
    sky.addColorStop(0.62, look.sky[1]);
    sky.addColorStop(1, look.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, hz + 2);
    // far, low hills on the horizon
    ctx.fillStyle = look.hills;
    ctx.beginPath();
    ctx.moveTo(0, hz);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, hz - (6 + 7 * Math.sin(x / 97) + 5 * Math.sin(x / 41 + 1.3)) * k);
    ctx.lineTo(W, hz + 2);
    ctx.lineTo(0, hz + 2);
    ctx.fill();
    const mg = ctx.createLinearGradient(0, hz, 0, H);
    mg.addColorStop(0, look.meadow[0]);
    mg.addColorStop(0.5, look.meadow[1]);
    mg.addColorStop(1, look.meadow[2]);
    ctx.fillStyle = mg;
    ctx.fillRect(0, hz, W, H - hz);
    // a few long, faint strokes of grass in the meadow (still)
    ctx.strokeStyle = 'rgba(200,210,180,0.05)';
    ctx.lineWidth = Math.max(1, 1.5 * k);
    for (let n = 0; n < 26; n++) {
      const y = hz + ((n * 37) % 100) / 100 * (H - hz);
      const x = ((n * 211) % 1000) / 1000 * W;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 40 * k, y - 3 * k, x + 90 * k, y + 1 * k);
      ctx.stroke();
    }
    // each animal's soft shadow on the grass
    for (const a of animals) {
      ctx.save();
      ctx.translate(a.foot.x, a.foot.y);
      ctx.scale(1, 0.18);
      const r = a.size * 0.55;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, look.shadow);
      g.addColorStop(1, 'rgba(14,18,12,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---------- the animals and their lights ----------

  function makeSprite(a, opts) {
    const dpr = Math.min(2, opts.spriteScale || 1);
    const sp = { el: null, glow: null, op: '1', gop: '0', tf: '', w: 0, h: 0, a };
    // the light behind it: a soft warm pool, wider than tall, drawn once
    const gw = Math.ceil(a.size * 1.9);
    const gh = Math.ceil(a.size * 1.5); // (an ellipse gw x gh, its gradient at nothing before the canvas's edge)
    const g = document.createElement('canvas');
    const gd = Math.min(1, dpr);
    g.width = Math.ceil(gw * gd);
    g.height = Math.ceil(gh * gd);
    g.style.width = `${gw}px`;
    g.style.height = `${gh}px`;
    g.className = 'sprite';
    g.setAttribute('aria-hidden', 'true');
    const x = g.getContext('2d');
    x.scale(gd, gd);
    x.translate(gw / 2, gh / 2);
    x.scale(1, gh / gw);
    const [R, G, B] = look.light;
    const rg = x.createRadialGradient(0, 0, 0, 0, 0, gw / 2);
    rg.addColorStop(0, `rgba(${R},${G},${B},0.42)`);
    rg.addColorStop(0.45, `rgba(${R},${G},${B},0.16)`);
    rg.addColorStop(1, `rgba(${R},${G},${B},0)`);
    x.fillStyle = rg;
    x.beginPath();
    x.arc(0, 0, gw / 2, 0, Math.PI * 2);
    x.fill();
    g.style.transform = `translate3d(${(a.foot.x - gw / 2).toFixed(1)}px,${(a.foot.y - gh / 2 - a.size * 0.3).toFixed(1)}px,0)`;
    g.style.opacity = '0';
    opts.under.appendChild(g);
    sp.glow = g;
    // the animal: its picture with a soft rim, drawn once it has loaded
    const c = document.createElement('canvas');
    c.className = 'sprite';
    c.setAttribute('aria-hidden', 'true');
    opts.over.appendChild(c);
    sp.el = c;
    const im = picOf(a.name, () => {
      if (sprites.includes(sp)) paintSprite(sp, im, dpr);
    });
    if (im.complete && im.naturalWidth) paintSprite(sp, im, dpr);
    return sp;
  }

  function paintSprite(sp, im, dpr) {
    const { a } = sp;
    // as high as the layout asks, narrower than its area (a cow is wider than a cat)
    const asp = im.naturalWidth / im.naturalHeight;
    const rel = SIZES[a.name] || 1;
    const h = Math.min(a.size * rel, (a.area.w * 0.84 * a.depth * rel) / asp);
    const w = asp * h;
    const pad = Math.ceil(10 * k);
    const cw = Math.ceil(w + pad * 2);
    const ch = Math.ceil(h + pad * 2);
    const c = sp.el;
    c.width = Math.ceil(cw * dpr);
    c.height = Math.ceil(ch * dpr);
    c.style.width = `${cw}px`;
    c.style.height = `${ch}px`;
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the rim: light round a dark animal, dark round a light one (the picture's own luminance against the meadow)
    const light = lumOf(im) < 0.24; // (the horse, the hen, the duck: a light rim on the dark meadow)
    if (a.flip) {
      // half of them face the other way (a meadow, not a row)
      x.translate(cw, 0);
      x.scale(-1, 1);
    }
    x.shadowColor = light ? look.rimLight : look.rimDark;
    const firm = look.edge || grey; // high contrast, and grey: the rim twice as firm
    x.shadowBlur = (firm ? 5 : 7) * k * dpr;
    x.drawImage(im, pad, pad, w, h);
    if (firm) x.drawImage(im, pad, pad, w, h);
    x.shadowColor = 'transparent';
    // in grey a dark animal (the horse, the hen, the duck) a quarter lighter, so it stands clear of the meadow
    if (grey && light) x.filter = 'brightness(1.25)';
    x.drawImage(im, pad, pad, w, h);
    x.filter = 'none';
    sp.w = cw;
    sp.h = ch;
    sp.x = a.foot.x - cw / 2;
    sp.y = a.foot.y - h - pad;
    c.style.transformOrigin = `50% ${((h + pad) / ch) * 100}%`; // it turns up from its feet
    // the switch's ring round the whole animal (its picture as drawn), not round a guess made before it loaded
    zones[a.i] = onScreen({ x: a.foot.x, y: a.foot.y - h / 2, r: Math.max(64, Math.min(Math.hypot(w, h) / 2 + 8, Math.min(a.area.w, a.area.h) * 0.55)) }, W, H);
    zonesChanged(a.i);
    sp.tf = `translate3d(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px,0) rotate(0deg)`;
    c.style.transform = sp.tf;
    loaded++;
  }

  // ---------- input ----------

  /** Animal i is touched: its light and its lift; the call for main.js to play (audio.js keeps one voice per animal). */
  function call(i, vol) {
    const a = animals[i];
    if (!a) return null;
    const len = CALLS[a.name].len;
    // a touch while it calls already: its light comes back up a little; the call and the lift go on as they were (no
    // restart, no stutter, never a lift without its call)
    if (clock - touched[i] > len) touched[i] = clock;
    else bumped[i] = clock;
    calls++;
    last = i;
    return { call: { name: a.name, vol, tone } };
  }

  function down(hand) {
    hand.animal = animalAt(animals, hand.x, hand.y);
    hand.cand = -1;
    return call(hand.animal, hand.big ? 0.8 : 1);
  }

  /**
   * A hand that slides onto another animal's area calls it once it is well into it (at least 40 px, or the carer's
   * slide, from the border) and has stayed there 0.2 s; back to the animal this hand just called, within a second, it
   * calls nothing. So a tremor or a jerk on a border is never a stream of calls; a real slide calls each animal.
   */
  function move(hand) {
    const j = animalAt(animals, hand.x, hand.y);
    if (j < 0 || j === hand.animal) {
      hand.cand = -1;
      return null;
    }
    const ar = animals[j].area;
    const m = Math.min(Math.max(40, slide), Math.min(ar.w, ar.h) * 0.3);
    // (only the borders with other animals count: along the screen's own edge a hand is never near another animal)
    const into = Math.min(ar.x > 0 ? hand.x - ar.x : Infinity, ar.x + ar.w < W - 1 ? ar.x + ar.w - hand.x : Infinity, ar.y > 0 ? hand.y - ar.y : Infinity, ar.y + ar.h < H - 1 ? ar.y + ar.h - hand.y : Infinity);
    if (into < m) {
      hand.cand = -1;
      return null;
    }
    if (hand.cand !== j) {
      hand.cand = j;
      hand.candAt = clock;
    }
    return arrive(hand);
  }

  /** The hand has been well into animal hand.cand for 0.2 s: it is that animal's touch now (and calls it, unless it is
   * the one it just left). */
  function arrive(hand) {
    const j = hand.cand;
    if (j < 0 || j === undefined || clock - hand.candAt < 0.2) return null;
    hand.cand = -1;
    const back = j === hand.prev && clock - (hand.leftAt ?? -Infinity) < 1;
    hand.prev = hand.animal;
    hand.leftAt = clock;
    hand.animal = j;
    return back ? null : call(j, hand.big ? 0.7 : 0.9);
  }

  const up = () => null;
  const settle = (hand) => {
    hand.animal = animalAt(animals, hand.x, hand.y);
    hand.cand = -1;
  };

  function act(i) {
    return call(i % Math.max(1, animals.length), 1);
  }

  // ---------- the loop ----------

  function step(dt, hands, motion) {
    clock += dt;
    reduced = !!motion.reduced;
    // a hand that stopped well inside the next animal's area: its call comes now (main.js plays `later`)
    for (const h of hands) {
      const ev = h.cand >= 0 ? arrive(h) : null;
      if (ev) pending.push(ev);
    }
    const now = new Set(hands.map((h) => h.animal).filter((i) => i >= 0));
    for (const i of held) if (!now.has(i)) freed[i] = clock;
    held = now;
    if (hands.some((h) => h.cand >= 0)) return true;
    const busy = animals.some((a, i) => clock - touched[i] < CALLS[a.name].len + 3 || clock - bumped[i] < 3) || freed.some((t) => clock - t < LET_GO * 6);
    return busy || held.size > 0;
  }

  /** How lit animal i is now (0..1). */
  function lightOf(i) {
    const L = LOOKS[tone];
    const a = animals[i];
    const g = Math.max(glowAt(clock - touched[i], CALLS[a.name].len), 0.7 * Math.exp(-Math.max(0, clock - bumped[i]) / 0.5)) * L.glow;
    const h = HELD * L.glow * (held.has(i) ? 1 : Math.exp(-Math.max(0, clock - freed[i]) / (LET_GO / 3)));
    return Math.max(g, h) * (faint ? 0.35 : 1);
  }

  /** How far animal i is lifted now (deg; 0 with reduced motion). */
  function liftOf(i) {
    if (reduced) return 0;
    const a = animals[i];
    return poseAt(clock - touched[i], CALLS[a.name].len) * LOOKS[tone].sway * (faint ? 0.4 : 1);
  }

  function draw() {
    sprites.forEach((sp, i) => {
      const o = lightOf(i).toFixed(2);
      if (o !== sp.gop) {
        sp.glow.style.opacity = o;
        sp.gop = o;
      }
      if (!sp.w) return;
      const d = liftOf(i);
      // (it lifts its head: the front turns up, which is a turn the other way for one that faces left)
      const tf = `translate3d(${sp.x.toFixed(1)}px,${(sp.y - d * 0.9 * k).toFixed(1)}px,0) rotate(${(sp.a.flip ? d : -d).toFixed(2)}deg)`;
      if (tf !== sp.tf) {
        sp.el.style.transform = tf;
        sp.tf = tf;
      }
    });
  }

  return {
    name: 'geluiden',
    resize,
    configure: (c) => {
      tone = toneOf(c); // how they call and move (softer, still at Beweging Stil)
      grey = c.palette === 'grijs';
      set = setOf(c); // which animals (another set is a new scene: main.js lays it out again, `sigOf`)
      slide = Number(c.slide) || 40;
    },
    /** What makes Geluiden new beyond the scene's own settings: its set of animals. */
    sigOf: (c) => `${setOf(c)}${c.palette === 'grijs' ? '-g' : ''}`,
    later: () => pending.splice(0),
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
      tone,
      set,
      animals: [...names],
      calls,
      last,
      loaded,
      lit: animals.map((a, i) => Math.round(lightOf(i) * 100) / 100),
      lift: animals.map((a, i) => Math.round(liftOf(i) * 100) / 100),
      areas: animals.map((a) => ({ x: Math.round(a.area.x), y: Math.round(a.area.y), w: Math.round(a.area.w), h: Math.round(a.area.h) })),
      boxes: sprites.map((sp) => (sp.w ? { x: Math.round(sp.x), y: Math.round(sp.y), w: Math.round(sp.w), h: Math.round(sp.h) } : null)),
    }),
  };
}
