// Strooien: the model of Luwte's second Bazibo activity. Its idea comes from Bazibo's Rusttafel "Strooien"
// (MWest2020/bazibo, MIT, same maker; web/games/rusttafel/sand.js: a grid of cells, each empty or a grain; every step,
// from the bottom row up, a grain falls into the empty cell under it, else slides down to one side; a finger pours
// grains round it; "Weer rustig" lets the sand run out at the bottom). The code is Luwte's own; see NOTICE.
//
// Soft sand poured from the hands, seen from the side, on a dark ledge in the evening. Every hand pours its own stream;
// each new touch pours the next colour, and a long pour turns slowly to the next one, so the sand lies in soft layers.
// A grain that lands slides off a steep side gently (not at once: a heap settles over a moment). Nothing is scored and
// nothing fails: the tray never fills up, because once the heap rises past FILL the sand runs out slowly at the bottom
// (the whole heap sinks), and a touch on the heap itself pours on top of it there. With reduced motion a grain does
// not fall: it is laid at once where it would come to rest (`land`). Pure; tests/unit/strooi.test.mjs.

export const EMPTY = 0;
/** A cell is about this many CSS px (square), and there are never more than CELLS of them (a large screen: larger). */
export const CELL = 5;
export const CELLS = 48000;
/** The highest a heap may stand (a share of the tray's height): above it the sand runs out at the bottom. */
export const FILL = 0.55;
/**
 * The highest a heap is ever let grow (a share of the height): a grain that would land on sand standing higher is laid
 * in the nearest column that is lower (within REACH cells of the hand), so heavy pouring can never fill the screen
 * while the sand above FILL runs out.
 */
export const CAP = 0.6;
export const REACH = 14;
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
/**
 * A grain on a flat top at the cap, at (x, y): which way the heap is lower (-1, 1), towards the nearer side, or 0
 * when both sides stand at the cap the whole way to the tray's walls.
 */
export function edgeDir(t, x, y, cap) {
  const { cols } = t;
  for (let d = 1; d < cols; d++) {
    const l = x - d;
    const r = x + d;
    const lo = l >= 0 && topOf(t, l) > cap;
    const ro = r < cols && topOf(t, r) > cap;
    if (lo && ro) return t.rand() < 0.5 ? -1 : 1;
    if (lo) return -1;
    if (ro) return 1;
    if (l < 0 && r >= cols) break;
  }
  return 0;
}

/** The column nearest to x (within `reach`) whose heap stands lower than row `limit` (settled grains only), or -1. */
export function lowerNear(t, x, limit, reach = REACH, settled = true) {
  for (let d = 0; d <= reach; d++) {
    for (const c of d ? [x - d, x + d] : [x]) {
      if (c < 0 || c >= t.cols) continue;
      if (topOf(t, c, settled) > limit) return c;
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
    // (the whole width at its cap: the tray is full, nothing more until it has sunk a row)
    if (t.full) continue;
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
    if (topOf(t, gx) <= limit + 1) {
      gx = lowerNear(t, gx, limit + 1, cols, false);
      if (gx < 0) {
        t.full = true;
        continue;
      }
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
    done++;
  }
  return done;
}

/**
 * One step: from the bottom row up, each grain falls into the empty cell under it, else, with chance `flow`, slides
 * down to one side (the side at random, the order of the row turned every step, so heaps grow evenly). `flow` under 1 is
 * what makes a heap settle gently rather than at once. Then, while the highest heap stands above FILL, a few grains of
 * the bottom row run out (the heap sinks). Returns how many grains moved.
 */
export function step(t, flow = 0.55, fill = FILL) {
  const { cols, rows, g, tex, rand } = t;
  t.frame++;
  let moved = 0;
  // draining starts once the heap (its grains lying still) stands above `fill`, and goes on, gently, until its plain top
  // is clearly under it again (a draining heap is all in motion, so "lying still" alone would stop it at once)
  if (!t.draining && fill < 1 && height(t) > fill) t.draining = true;
  if (t.draining) {
    let top = rows;
    for (let x = 0; x < cols; x++) top = Math.min(top, topOf(t, x));
    if ((rows - top) / rows < fill - 0.03) t.draining = false;
    else moved += drain(t);
  }
  const flip = t.frame & 1;
  const cap = Math.floor(rows * (1 - CAP));
  let waiting = 0; // grains that could slide but waited this step (the heap is not settled yet)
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
        if (x + s >= 0 && x + s < cols && !g[d + s] && !g[i + s]) to = d + s;
        else if (x - s >= 0 && x - s < cols && !g[d - s] && !g[i - s]) to = d - s;
        else if (rand() < SPREAD) {
          // a grain on a ridge sometimes runs a little further: two across and one down (so heaps lie lower than 45
          // degrees, as dry sand does)
          if (x + 2 * s >= 0 && x + 2 * s < cols && !g[i + s] && !g[i + 2 * s] && !g[d + 2 * s]) to = d + 2 * s;
          else if (x - 2 * s >= 0 && x - 2 * s < cols && !g[i - s] && !g[i - 2 * s] && !g[d - 2 * s]) to = d - 2 * s;
        }
        if (to < 0 && y <= cap && (y === 0 || !g[i - cols])) {
          // on the flat top at the cap: it runs along the top towards the nearer edge where the heap is lower (the heap
          // grows wider, never higher); the whole width at the cap: the tray is full (the scene sinks it)
          const dir = edgeDir(t, x, y, cap);
          if (dir && x + dir >= 0 && x + dir < cols && !g[i + dir]) to = i + dir;
          else if (!dir) t.full = true;
        }
        if (to < 0 && (y === 0 || !g[i - cols] || t.mv[i - cols] === MOVED)) {
          // on top of its column and still stuck: a grain beside it may only be falling past, so look at the next
          // column's heap itself (its unbroken stack from the floor); two or more cells lower, it slides onto it (no
          // side steeper than 45 degrees: a dense stream builds a heap, never a spire or a pillar)
          for (const q of [s, -s]) {
            const nx = x + q;
            if (nx < 0 || nx >= cols) continue;
            // (the next column's surface: from this row down, the first grain that is not falling, or the floor)
            let nt = y + 1;
            while (nt < rows && (!g[nt * cols + nx] || t.mv[nt * cols + nx] === MOVED)) nt++;
            if (nt - y >= 2 && !g[(nt - 1) * cols + nx]) {
              to = (nt - 1) * cols + nx;
              break;
            }
          }
        }
        if (to >= 0 && rand() >= flow) {
          to = -1;
          waiting++;
        }
      }
      if (to < 0) {
        if (y < cap && g[d] && t.mv[d] === 0) {
          // come to rest above the cap, on sand that lies still (it was in the air when the heap got there; a grain on
          // a falling grain is not at rest): to the nearest lower column within reach, on its top; none: it runs out
          const c = lowerNear(t, x, cap, REACH, false); // (by its plain top: never the same column over and over)
          g[i] = 0;
          mark(t, y, x);
          const ty = c < 0 ? -1 : topOf(t, c) - 1; // (-1: that column's stack, a stream on it, reaches the top)
          if (ty < 0) {
            t.grains--;
            t.drained++;
            continue;
          }
          const j = ty * cols + c;
          g[j] = v;
          tex[j] = tex[i];
          t.mv[j] = MOVED;
          mark(t, ty, c);
          moved++;
          continue;
        }
        // one step more at rest; once it lies still it is drawn as part of the heap: draw it again
        if (t.mv[i] > 0 && --t.mv[i] === 0) mark(t, y, x);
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
    }
  }
  // the floor row (the loop above starts above it): its grains count down to lying still too
  for (let i = (rows - 1) * cols; i < rows * cols; i++) if (g[i] && t.mv[i] > 0 && --t.mv[i] === 0) mark(t, rows - 1, i - (rows - 1) * cols);
  t.moving = moved + waiting;
  return moved;
}

/**
 * The bottom row runs out a little: about one cell in fourteen of it a step (more than any five hands pour), spread along the row (never one hole), so a
 * tall heap sinks evenly by about a cell every few steps. Returns how many ran out.
 */
export function drain(t) {
  const { cols, rows, g } = t;
  const row = (rows - 1) * cols;
  const most = Math.max(1, Math.ceil(cols / 14));
  let out = 0;
  for (let k = 0; k < cols && out < most; k++) {
    const x = (k * 7 + t.frame * 13) % cols;
    if (g[row + x]) {
      g[row + x] = 0;
      t.grains--;
      out++;
    }
  }
  if (out) {
    t.drained += out;
    mark(t, rows - 1, 0);
    mark(t, rows - 1, cols - 1);
  }
  return out;
}

/**
 * Reduced motion: while the highest heap stands above FILL, the whole tray moves down one row at once (the bottom row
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
      to.mv[y * cols + x] = 0; // lying still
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
 * The three ways to pour: `rate` grains a hand pours a step (a palm half again), `radius` of the stream in cells (a palm
 * twice), `flow` how readily a grain slides off a heap's side (lower: a slower, softer settling), `colours` how many,
 * `hiss` the pouring sound's level (relative) and `dark` its low-pass (Hz).
 */
export const POURS = Object.freeze({
  zacht: Object.freeze({ rate: 3, radius: 1.2, flow: 0.45, colours: 3, hiss: 0.9, dark: 1100 }),
  gewoon: Object.freeze({ rate: 2, radius: 1.3, flow: 0.55, colours: 5, hiss: 1, dark: 2200 }),
  rijk: Object.freeze({ rate: 2.5, radius: 1.5, flow: 0.6, colours: 7, hiss: 0.85, dark: 3000 }),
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
