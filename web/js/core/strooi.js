// Strooien: the model of Luwte's second Bazibo activity. Its idea comes from Bazibo's Rusttafel "Strooien"
// (MWest2020/bazibo, MIT, same maker; web/games/rusttafel/sand.js: a grid of cells, each empty or a grain; every step,
// from the bottom row up, a grain falls into the empty cell under it, else slides down to one side; a finger pours
// grains round it; "Weer rustig" lets the sand run out at the bottom). The code is Luwte's own; see NOTICE.
//
// Soft sand poured from the hands, seen from the side, on a dark ledge in the evening. Every hand pours its own stream;
// each new touch pours the next colour, and a long pour turns slowly to the next one, so the sand lies in soft layers.
// A grain that lands slides off a steep side gently (not at once: a heap settles over a moment). Nothing is scored and
// nothing fails: the tray never fills up, because while the heap's peak stands at CAP the whole sand sinks a row at a
// time as one body (`shift`, the scene glides it), and a touch on the heap itself pours on top of it there. With reduced
// motion a grain does not fall: it is laid at once where it would come to rest (`land`; at the cap the heap grows
// wider, and only a full width sinks). Pure; tests/unit/strooi.test.mjs.

export const EMPTY = 0;
/**
 * Mixing (0.7, Mark: "zandstrooien ook kunnen mixen"): a cell's value is a pure colour (1 .. SLOTS) or, from MIXED on,
 * a blend: one colour tinted by another (`mixOf(own, other)`). Where a grain comes to rest on a grain of another colour
 * it may take the blend of the two (chance `t.mix`, from the tone), and the grain under it now and then too, so the line
 * between two layers is a soft seam of in-between grains. A blend never blends again, and a seam does not creep up a
 * layer (a grain on a blend of its own colour copies it only rarely), so layers stay layers. Nothing is scored and
 * nothing can go wrong: it is only how the grains look.
 */
export const MIXED = 16;
/** A cell is about this many CSS px (square), and there are never more than CELLS of them (a large screen: larger). */
export const CELL = 5;
export const CELLS = 48000;
/** The highest the heap's peak may stand (a share of the tray's height): there the whole sand sinks as one body. */
export const CAP = 0.58;
/** (Reduced motion, `sink`: a full width at the cap sinks a row.) */
export const FILL = 0.55;
/** How often a grain on a ridge runs two across and one down (so a heap lies at about 35 degrees, not 45). */
export const SPREAD = 0.4;
/** s: a long pour turns to the next colour after this long (so one hand held still makes layers too). */
export const TURN = 4;

/** A small seeded random: deterministic in tests. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The tray's grid for a screen of w x h CSS px: square cells of about CELL px, at most `cells` of them. */
export function gridFor(w, h, cells = CELLS) {
  const size = Math.max(CELL, Math.sqrt(Math.max(1, w * h) / cells));
  return { cols: Math.max(24, Math.round(w / size)), rows: Math.max(24, Math.round(h / size)), size };
}

/** A new, empty tray. `g`: the colour of each cell (0 empty), `tex`: each grain's own small shade (its texture). */
export function createTray(cols, rows, seed = 7) {
  return {
    cols,
    rows,
    g: new Uint8Array(cols * rows),
    tex: new Uint8Array(cols * rows),
    mv: new Uint8Array(cols * rows), // per grain: steps until it counts as lying still (0: still; MOVED: it just moved)
    rand: rng(seed),
    grains: 0,
    moving: 0,
    frame: 0,
    drained: 0,
    mix: 0, // the chance a grain that comes to rest on another colour blends with it (the scene sets it; 0: none)
    mixed: 0, // grains blended so far (tests)
    // the cells that changed since the last draw: rows lo..hi, columns xl..xh (inclusive); lo > hi: none
    lo: 0,
    hi: rows - 1,
    xl: 0,
    xh: cols - 1,
  };
}

const mark = (t, y, x) => {
  if (y < t.lo) t.lo = y;
  if (y > t.hi) t.hi = y;
  if (x < t.xl) t.xl = x;
  if (x > t.xh) t.xh = x;
};
/** Everything changed (a new size, a new palette, a sink). */
export function markAll(t) {
  t.lo = 0;
  t.hi = t.rows - 1;
  t.xl = 0;
  t.xh = t.cols - 1;
}
/** The cells that changed since the last call, [x0, y0, x1, y1] inclusive, or null; and forget them. */
export function takeDirty(t) {
  if (t.hi < t.lo) return null;
  const out = [Math.max(0, t.xl), Math.max(0, t.lo), Math.min(t.cols - 1, t.xh), Math.min(t.rows - 1, t.hi)];
  t.lo = Infinity;
  t.hi = -1;
  t.xl = Infinity;
  t.xh = -1;
  return out;
}

function put(t, i, v, rest = false) {
  t.g[i] = v;
  t.tex[i] = (t.rand() * 256) | 0;
  t.mv[i] = rest ? 0 : MOVED; // (laid at rest: lies still at once)
  t.grains++;
}

/** The blend of colour `own` tinted by `other` (both pure, 1 .. SLOTS, not the same): a value from MIXED on. */
export function mixOf(own, other) {
  return MIXED + (own - 1) * (SLOTS - 1) + (other < own ? other - 1 : other - 2);
}

/** A value's two colours: [own, other] for a blend, [v, v] for a pure colour. */
export function partsOf(v) {
  if (v < MIXED) return [v, v];
  const k = v - MIXED;
  const own = Math.floor(k / (SLOTS - 1)) + 1;
  let other = (k % (SLOTS - 1)) + 1;
  if (other >= own) other++;
  return [own, other];
}

/** How much of `other` a blend carries: half, and less between Prikkelarm's three quiet tones (a muted seam). */
export const mixWeight = (own, other) => (own <= SLOT.gewoon && other <= SLOT.gewoon ? 0.3 : 0.5);

/**
 * The grain in cell i has just come to rest: on a grain of another colour (the cell under it) it may blend with it.
 * Returns whether it did. Uses t.mix (0: never).
 */
export function blend(t, i) {
  const chance = t.mix || 0;
  if (!chance) return false;
  const { cols, g, rand } = t;
  const j = i + cols;
  if (j >= g.length) return false;
  const a = g[i];
  const b = g[j];
  if (!a || !b || a === b || a >= MIXED) return false;
  let v = 0;
  if (b < MIXED) {
    if (rand() < chance) {
      v = mixOf(a, b);
      // the grain it lies on (lying still, pure) takes the other side's blend now and then: the seam is two grains soft
      if (t.mv[j] === 0 && rand() < chance * 0.4) {
        g[j] = mixOf(b, a);
        const y = ((j / cols) | 0);
        mark(t, y, j - y * cols);
      }
    }
  } else {
    const [p, q] = partsOf(b);
    // on a blend of its own colour: rarely the same blend (the seam stays thin); on another blend: tinted by its colour
    if (a === p || a === q) {
      if (rand() < chance * 0.35) v = mixOf(a, a === p ? q : p);
    } else if (rand() < chance) v = mixOf(a, p);
  }
  if (!v) return false;
  g[i] = v;
  const y = (i / cols) | 0;
  mark(t, y, i - y * cols);
  t.mixed++;
  return true;
}

/** Whether the grain in cell i lies still (has not moved for a few steps): part of a heap, not falling. */
export const still = (t, i) => t.mv[i] === 0;
/** A grain that moves is not part of the heap until it has lain still MOVED - 1 steps (and it falls faster next step). */
const MOVED = 5;

/**
 * The row of the heap's top in column x (the highest grain of the unbroken stack from the floor up), or rows when the
 * column is empty. Lower numbers are higher up the screen. `settled`: only grains that lie still (a stream that
 * reaches down to the heap is not part of it).
 */
export function topOf(t, x, settled = false) {
  const { cols, rows, g } = t;
  let y = rows - 1;
  while (y >= 0 && g[y * cols + x] && (!settled || still(t, y * cols + x))) y--;
  return y + 1;
}

/** How high the highest heap stands (its grains lying still), 0 (empty) .. 1 (to the top of the tray). */
export function height(t) {
  let top = t.rows;
  for (let x = 0; x < t.cols; x++) top = Math.min(top, topOf(t, x, true));
  return (t.rows - top) / t.rows;
}

/**
 * Pour `n` grains of colour v round cell (x, y), within `radius` cells. A grain that would come into sand goes up its
 * column to the first empty cell above (a touch on the heap pours on top of it there). Returns how many it poured.
 */

/** The row of column x's surface: from the top down, its first grain that is not falling (rows when it is empty). */
export function surfaceOf(t, x) {
  const { cols, rows, g, mv } = t;
  for (let y = 0; y < rows; y++) if (g[y * cols + x] && mv[y * cols + x] !== MOVED) return y;
  return rows;
}

/**
 * The column nearest to x (within `reach`) whose heap stands lower than row `limit`, or -1. `settled`: by its grains
 * lying still (true), or by its surface (false: its first grain from the top that is not falling).
 */
export function lowerNear(t, x, limit, reach = t.cols, settled = true) {
  for (let d = 0; d <= reach; d++) {
    for (const c of d ? [x - d, x + d] : [x]) {
      if (c < 0 || c >= t.cols) continue;
      if ((settled ? topOf(t, c, true) : surfaceOf(t, c)) > limit) return c;
    }
  }
  return -1;
}

export function pour(t, x, y, v, n, radius) {
  const { cols, rows, g, rand } = t;
  let done = 0;
  for (let k = 0; k < n; k++) {
    let gx = Math.round(x + (rand() * 2 - 1) * radius);
    let gy = Math.round(y + (rand() * 2 - 1) * radius * 0.6);
    if (gx < 0 || gx >= cols) continue;
    gy = Math.max(0, Math.min(rows - 1, gy));
    while (gy >= 0 && g[gy * cols + gx]) gy--;
    if (gy < 0) continue;
    put(t, gy * cols + gx, v);
    mark(t, gy, gx);
    done++;
  }
  if (done) t.moving = 1;
  return done;
}

/**
 * Reduced motion: lay `n` grains of colour v round column x (within `radius`) at once where each would come to rest:
 * down its column onto the heap, then down the heap's side as a falling grain would roll, never in the air. The heap
 * grows quietly under the hand; nothing falls or flows across the screen.
 */
export function land(t, x, v, n, radius) {
  const { cols, rows, g, rand } = t;
  const limit = Math.floor(rows * (1 - CAP));
  let done = 0;
  for (let k = 0; k < n; k++) {
    let gx = Math.round(x + (rand() * 2 - 1) * radius);
    if (gx < 0 || gx >= cols) continue;
    // at the cap: the nearest lower column along the heap (it grows wider, never higher); none at all: the tray is full
    // (the scene sinks it soon), and until it has, the grain is still laid under the hand, up to three rows over the cap
    if (topOf(t, gx) <= limit + 1) {
      const c = lowerNear(t, gx, limit + 1, cols, false);
      if (c < 0) {
        t.full = true;
        if (topOf(t, gx) <= limit - 2) continue;
      } else gx = c;
    }
    let gy = topOf(t, gx) - 1;
    if (gy < 0) continue;
    // roll down the side while the cell beside and below is free (as `step` would let it slide), at most a tray's width
    for (let r = 0; r < cols; r++) {
      if (gy + 1 >= rows) break;
      const side = rand() < 0.5 ? -1 : 1;
      let moved = false;
      for (const s of [side, -side]) {
        const nx = gx + s;
        if (nx < 0 || nx >= cols) continue;
        if (!g[(gy + 1) * cols + nx] && !g[gy * cols + nx]) {
          gx = nx;
          gy = topOf(t, nx) - 1;
          moved = true;
          break;
        }
      }
      if (!moved && rand() < SPREAD) {
        // as `step`: now and then two across and one down, so a laid heap lies as low as a poured one
        for (const s of [side, -side]) {
          const nx = gx + 2 * s;
          if (nx < 0 || nx >= cols) continue;
          if (!g[gy * cols + gx + s] && !g[gy * cols + nx] && !g[(gy + 1) * cols + nx]) {
            gx = nx;
            gy = topOf(t, nx) - 1;
            moved = true;
            break;
          }
        }
      }
      if (!moved || gy < 0) break;
    }
    if (gy < 0) continue;
    put(t, gy * cols + gx, v, true);
    mark(t, gy, gx);
    blend(t, gy * cols + gx);
    done++;
  }
  return done;
}

/**
 * One step: from the bottom row up, each grain falls into the empty cell under it, else, with chance `flow`, slides
 * down to one side (the side at random, the order of the row turned every step, so heaps grow evenly). `flow` under 1 is
 * what makes a heap settle gently rather than at once (a side steeper than 45 degrees slides at once). Never full is the
 * caller's: while `peak` stands at CAP it moves everything down a row with `shift`. Returns how many grains moved.
 */
export function step(t, flow = 0.55) {
  const { cols, rows, g, tex, rand } = t;
  t.frame++;
  let moved = 0;
  const flip = t.frame & 1;
  let waiting = 0; // grains that could slide but waited this step (the heap is not settled yet)
  let settling = 0; // grains at rest that do not yet count as lying still
  for (let y = rows - 2; y >= 0; y--) {
    const row = y * cols;
    for (let n = 0; n < cols; n++) {
      const x = flip ? n : cols - 1 - n;
      const i = row + x;
      const v = g[i];
      if (!v) continue;
      const d = i + cols;
      let to = -1;
      if (!g[d]) {
        // a grain that fell last step too has gathered speed: two cells, if both are free (a stream thins as it falls)
        to = d;
        if (y + 2 < rows && !g[d + cols] && t.mv[i] === MOVED) to = d + cols;
      } else {
        const s = rand() < 0.5 ? -1 : 1;
        // (a grain beside it that is only falling past does not hold it: a stream cannot prop up a spire)
        const side = (j) => !g[j] || t.mv[j] === MOVED;
        if (x + s >= 0 && x + s < cols && !g[d + s] && side(i + s)) to = d + s;
        else if (x - s >= 0 && x - s < cols && !g[d - s] && side(i - s)) to = d - s;
        else if (rand() < SPREAD) {
          // a grain on a ridge sometimes runs a little further: two across and one down (so heaps lie lower than 45
          // degrees, as dry sand does)
          if (x + 2 * s >= 0 && x + 2 * s < cols && !g[i + s] && !g[i + 2 * s] && !g[d + 2 * s]) to = d + 2 * s;
          else if (x - 2 * s >= 0 && x - 2 * s < cols && !g[i - s] && !g[i - 2 * s] && !g[d - 2 * s]) to = d - 2 * s;
        }
        // steeper than 45 degrees (the next column's surface, its first grain not falling, two or more cells lower):
        // it slides now, never waits, so the next grain cannot bury a steep side into a spire
        let steep = false;
        if (to === d + 1 || to === d - 1) {
          const nx = to - d + x;
          let nt = y + 1;
          while (nt < rows && (!g[nt * cols + nx] || t.mv[nt * cols + nx] === MOVED)) nt++;
          steep = nt - y >= 3; // (the cell it slides to has its surface two cells further down: steeper than 45)
        }
        if (to >= 0 && !steep && rand() >= flow) {
          to = -1;
          waiting++;
        }
      }
      if (to < 0) {
        // one step more at rest; once it lies still it is drawn as part of the heap: draw it again (and where it lies on
        // another colour, it may blend with it)
        if (t.mv[i] > 0 && --t.mv[i] === 0) {
          mark(t, y, x);
          blend(t, i);
        }
        if (t.mv[i] > 0) settling++;
        continue;
      }
      g[to] = v;
      tex[to] = tex[i];
      t.mv[to] = MOVED;
      g[i] = 0;
      moved++;
      if (y < t.lo) t.lo = y;
      const ty = (to / cols) | 0;
      const tx = to - ty * cols;
      if (ty > t.hi) t.hi = ty;
      if (Math.min(x, tx) - 1 < t.xl) t.xl = Math.min(x, tx) - 1;
      if (Math.max(x, tx) + 1 > t.xh) t.xh = Math.max(x, tx) + 1;
      // (moved along the row the way the row is read: not read again in this step, so it never races across the top)
      if (to === i + (flip ? 1 : -1)) n++;
    }
  }
  // the floor row (the loop above starts above it): its grains count down to lying still too
  for (let i = (rows - 1) * cols; i < rows * cols; i++) {
    if (g[i] && t.mv[i] > 0 && --t.mv[i] === 0) mark(t, rows - 1, i - (rows - 1) * cols);
    if (g[i] && t.mv[i] > 0) settling++;
  }
  t.moving = moved + waiting + settling;
  return moved;
}


/**
 * Reduced motion (and the tests): while the highest heap stands above FILL, the whole tray moves down one row (the bottom row
 * goes): a quiet sink of one cell, no grain flowing. Returns whether it sank.
 */
export function sink(t, fill = FILL) {
  if (height(t) <= fill) return false;
  t.full = false;
  shift(t);
  markAll(t);
  return true;
}

/**
 * Everything in the tray one row down at once, the bottom row out (under the ledge): the heap sinks as one body, no
 * grain moving against another. The caller redraws (or moves its picture of the sand down a row).
 */
export function shift(t) {
  const { cols, g, tex, mv } = t;
  for (let i = g.length - cols; i < g.length; i++) if (g[i]) t.grains--, t.drained++;
  g.copyWithin(cols, 0, g.length - cols);
  tex.copyWithin(cols, 0, g.length - cols);
  mv.copyWithin(cols, 0, g.length - cols);
  g.fill(0, 0, cols);
  mv.fill(0, 0, cols);
}

/** How high the heap's peak stands, 0 .. 1: the highest surface (each column's first grain from the top that is not
 * falling; a stream in the air is not the heap). */
export function peak(t) {
  let top = t.rows;
  for (let x = 0; x < t.cols; x++) top = Math.min(top, surfaceOf(t, x));
  return (t.rows - top) / t.rows;
}

/**
 * Every grain in the air comes down at once onto what is under it in its column, lying still (reduced motion begins
 * while grains are still falling: none may hang in the air while nothing moves).
 */
export function settleAir(t) {
  const { cols, rows, g, mv } = t;
  // (each grain in the air, from the lowest up, taken out and laid again as `land` lays one: down its column, then down
  // the heap's side; so a stream becomes a heap, never a needle)
  const air = [];
  for (let y = rows - 2; y >= 0; y--) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (g[i] && !g[i + cols]) {
        air.push([x, g[i]]);
        g[i] = 0;
        t.grains--;
      }
    }
  }
  for (const [x, v] of air) land(t, x, v, 1, 0);
  for (let i = 0; i < g.length; i++) if (g[i]) mv[i] = 0;
  markAll(t);
  t.moving = 0;
}

/** The highest top of the sand (every grain of the unbroken stacks from the floor), 0 .. 1. */
export function plainHeight(t) {
  let top = t.rows;
  for (let x = 0; x < t.cols; x++) top = Math.min(top, topOf(t, x));
  return (t.rows - top) / t.rows;
}

/** The same sand in a tray of another size (the screen turned): each cell takes the nearest grain of the old one. */
export function resize(from, cols, rows, seed = 7) {
  const to = createTray(cols, rows, seed);
  // keep the heap standing on the floor: the old tray scaled to the new width, its bottom on the new bottom
  const k = from.cols / cols;
  for (let y = rows - 1; y >= 0; y--) {
    const sy = from.rows - 1 - Math.floor((rows - 1 - y) * k);
    if (sy < 0) break;
    for (let x = 0; x < cols; x++) {
      const sx = Math.min(from.cols - 1, Math.floor((x + 0.5) * k));
      const v = from.g[sy * from.cols + sx];
      if (!v) continue;
      to.g[y * cols + x] = v;
      to.tex[y * cols + x] = from.tex[sy * from.cols + sx];
      to.mv[y * cols + x] = from.mv[sy * from.cols + sx]; // (lying still stays still, falling stays falling)
      to.grains++;
    }
  }
  to.moving = 1;
  return to;
}

// ---------- the presets ----------

/**
 * How Strooien pours and shows, from the profile's settings (the presets set these): 'rijk' at Drukte Meer (Prikkelrijk:
 * seven colours, a fuller stream), 'zacht' when the scene is grey and still (Prikkelarm: three quiet sand tones, a soft
 * dark sound), else 'gewoon'. (Alles stil stops motion and sound but keeps the colours: it keeps Gewoon's five.) Whether
 * grains fall is reduced motion's (the scene's `step`), not the tone's.
 */
export function toneOf(c = {}) {
  if (c.busy === 'meer') return 'rijk';
  if (c.motion === 'stil' && c.palette === 'grijs') return 'zacht';
  return 'gewoon';
}

/**
 * The three ways to pour: `rate` grains a hand pours a step (a palm 1.2 times), `radius` of the stream in cells (a palm
 * 1.3 times), `flow` how readily a grain slides off a heap's side (lower: a slower, softer settling), `colours` how many,
 * `hiss` the pouring sound's level (relative) and `dark` its low-pass (Hz), `mix` the chance a grain that comes to rest
 * on another colour blends with it (`blend`; Prikkelarm: less often, and a fainter blend, `mixWeight`).
 */
export const POURS = Object.freeze({
  zacht: Object.freeze({ rate: 3, radius: 1.2, flow: 0.45, colours: 3, hiss: 0.9, dark: 1100, mix: 0.45 }),
  gewoon: Object.freeze({ rate: 2, radius: 1.3, flow: 0.55, colours: 5, hiss: 1, dark: 2200, mix: 0.7 }),
  rijk: Object.freeze({ rate: 2.5, radius: 1.5, flow: 0.6, colours: 7, hiss: 0.85, dark: 3000, mix: 0.8 }),
});

// ---------- the colours ----------
// Sand in calm, earthy tones: pale sand, terracotta, sage, ochre, slate blue (seven: with a clay brown and heather). Each made as light as its place asks
// in what the eye sees (luminance), also in grey (Kleuren: Grijs is a grayscale filter): the colours one after another
// alternate light and dark, so two layers that lie on each other always differ clearly, in colour and in grey.
const HUES = { 3: [40, 26, 34], 5: [40, 14, 96, 30, 206], 7: [40, 14, 96, 30, 206, 22, 276] };
const SATS = { 3: [26, 22, 14], 5: [34, 30, 20, 34, 22], 7: [36, 32, 24, 34, 26, 28, 22] };
/** The grey value (luminance) each colour is made to: their order is the order they are poured in. */
const YS = { 3: [0.62, 0.3, 0.46], 5: [0.56, 0.18, 0.42, 0.26, 0.34], 7: [0.58, 0.17, 0.44, 0.25, 0.52, 0.3, 0.4] };
const HC_LIFT = 1.12; // high contrast: the sand a little lighter on a darker wall

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** [r, g, b] 0..255 of hsl(h, s%, l%). */
export function hslRgb(h, s, l) {
  const S = s / 100;
  const L = l / 100;
  const a = S * Math.min(L, 1 - L);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}
/** The luminance of a colour once Grijs (CSS grayscale(1)) has made it grey. */
export const GREY = ([r, g, b]) => lin((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);

/**
 * Where each tone's colours lie in a grain's value: Prikkelarm's three are 1-3, Gewoon's five 4-8, Prikkelrijk's seven
 * 9-15. So a preset that changes the colours never changes the sand already poured (it keeps its own colours; only new
 * pours take the new tone's).
 */
export const SLOT = Object.freeze({ zacht: 0, gewoon: 3, rijk: 8 });
export const SLOTS = 15;
/** Every value a cell can hold: empty, the pure colours, and the blends of each colour with each other one. */
export const VALUES = MIXED + SLOTS * (SLOTS - 1);

/** A blend's colour: `own` [r, g, b] tinted by `other`, w its share (0.5: half way). */
export const mixRgb = (own, other, w = 0.5) => own.map((c, k) => Math.round(c * (1 - w) + other[k] * w));

/** The sand colours for a tone ('zacht', 'gewoon', 'rijk') and contrast: [[r, g, b]], in the order they are poured. */
export function sandColours(tone = 'gewoon', contrast = 'normaal') {
  const n = (POURS[tone] || POURS.gewoon).colours;
  return HUES[n].map((h, i) => {
    const want = Math.min(0.7, YS[n][i] * (contrast === 'hoog' ? HC_LIFT : 1));
    let lo = 0;
    let hi = 100;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      if (GREY(hslRgb(h, SATS[n][i], mid)) < want) lo = mid;
      else hi = mid;
    }
    return hslRgb(h, SATS[n][i], (lo + hi) / 2);
  });
}

/** The wall behind the sand at its lightest (luminance), so every colour stands clear of it (tests). */
export const WALL_Y = Object.freeze({ normaal: 0.032, hoog: 0.018 });
