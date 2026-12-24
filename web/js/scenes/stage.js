// Both scenes are drawn in design coordinates (the mockups' 1280 x 800 for landscape, 390 x 844 for portrait) and laid
// over the screen the way CSS "cover" does: scaled to fill, centred, the overflow cut off evenly. Pure.

export const LANDSCAPE = { W: 1280, H: 800 };
export const PORTRAIT = { W: 390, H: 844 };

/** The stage for a screen of w x h CSS px: which design, its scale and offset, and the two maps. */
export function stageFor(w, h) {
  const d = w >= h ? LANDSCAPE : PORTRAIT;
  const s = Math.max(w / d.W, h / d.H);
  const ox = (w - d.W * s) / 2;
  const oy = (h - d.H * s) / 2;
  return {
    portrait: d === PORTRAIT,
    W: d.W,
    H: d.H,
    s,
    ox,
    oy,
    w,
    h,
    /** design -> screen */
    to: (x, y) => ({ x: ox + x * s, y: oy + y * s }),
    /** screen -> design */
    from: (x, y) => ({ x: (x - ox) / s, y: (y - oy) / s }),
  };
}

/** Keep a zone fully on screen (its centre at least r + margin from every edge, as far as the screen allows). */
export function onScreen(z, w, h, margin = 12, min = 64) {
  // keep the centre on its thing (the ring stays round its stone): shrink the ring to fit, move it only if it must
  const fit = Math.min(z.x - margin, w - z.x - margin, z.y - margin, h - z.y - margin);
  const r = Math.max(min, Math.min(z.r, fit));
  const x = Math.min(Math.max(z.x, r + margin), Math.max(r + margin, w - r - margin));
  const y = Math.min(Math.max(z.y, r + margin), Math.max(r + margin, h - r - margin));
  return { ...z, x, y, r };
}

/** A smooth closed blob (a stone) round (cx, cy): radii rx, ry, turned by rot, a little irregular by seed. */
export function blob(ctx, cx, cy, rx, ry, rot = 0, seed = 1, n = 9) {
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const j = 0.9 + rand() * 0.16;
    const x = Math.cos(a) * rx * j;
    const y = Math.sin(a) * ry * j;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  ctx.moveTo(m0[0], m0[1]);
  for (let k = 0; k < n; k++) {
    const p = pts[k];
    const m = mid(p, pts[(k + 1) % n]);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}

/** How many canvas pixels one unit of the context's current transform is (canvas shadows ignore the transform). */
export const unitPx = (ctx) => {
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b);
};

/**
 * A matte stone seen from above, lit from the top left. It sits in the ground: a short soft shadow that falls to the
 * bottom right only (never a dark ring all round it) and a tight darker line where stone and ground meet. Drawn once
 * into a still layer (it uses canvas shadows: not for anything drawn every frame).
 */
export function stone(ctx, cx, cy, rx, ry, rot, seed, tones, hc = false) {
  const k = unitPx(ctx);
  const m = Math.min(rx, ry);
  const R = Math.max(rx, ry);
  ctx.save();
  ctx.beginPath();
  blob(ctx, cx, cy, rx, ry, rot, seed);
  ctx.fillStyle = tones.dark;
  // the cast shadow
  ctx.shadowColor = tones.shadow;
  ctx.shadowBlur = m * 0.42 * k;
  ctx.shadowOffsetX = m * 0.17 * k;
  ctx.shadowOffsetY = m * 0.25 * k;
  ctx.fill();
  // where it touches the ground
  ctx.shadowColor = tones.contact || tones.shadow;
  ctx.shadowBlur = m * 0.1 * k;
  ctx.shadowOffsetX = m * 0.035 * k;
  ctx.shadowOffsetY = m * 0.06 * k;
  ctx.fill();
  ctx.restore();
  // the body: one quiet tone that turns a little darker away from the light, no shine and no speckles
  ctx.save();
  ctx.beginPath();
  blob(ctx, cx, cy, rx, ry, rot, seed);
  ctx.clip();
  const lx = cx - rx * 0.3;
  const ly = cy - ry * 0.38;
  const body = ctx.createRadialGradient(lx, ly, R * 0.15, lx, ly, R * 1.55);
  body.addColorStop(0, tones.light);
  body.addColorStop(0.55, tones.mid || tones.light);
  body.addColorStop(1, tones.dark);
  ctx.fillStyle = body;
  ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
  // a broad, soft top face
  const tx = cx - rx * 0.14;
  const ty = cy - ry * 0.18;
  const top = ctx.createRadialGradient(tx, ty, 0, tx, ty, R * 0.8);
  top.addColorStop(0, tones.top);
  top.addColorStop(0.55, tones.top);
  top.addColorStop(1, tones.top.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = top;
  ctx.beginPath();
  blob(ctx, tx, ty, rx * 0.8, ry * 0.76, rot, seed + 3);
  ctx.fill();
  ctx.restore();
  if (hc) {
    ctx.beginPath();
    blob(ctx, cx, cy, rx, ry, rot, seed);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = tones.edge;
    ctx.stroke();
  }
}
