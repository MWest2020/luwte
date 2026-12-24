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
export function onScreen(z, w, h, margin = 12) {
  const r = z.r;
  const x = Math.min(Math.max(z.x, r + margin), Math.max(r + margin, w - r - margin));
  const y = Math.min(Math.max(z.y, r + margin), Math.max(r + margin, h - r - margin));
  return { ...z, x, y };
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

/** A matte stone seen from above, lit from the top left, with a soft shadow that sits it in the ground. */
export function stone(ctx, cx, cy, rx, ry, rot, seed, tones, hc = false) {
  // the shadow: soft, short, towards the bottom right
  const g = ctx.createRadialGradient(cx + rx * 0.12, cy + ry * 0.2, Math.min(rx, ry) * 0.6, cx + rx * 0.12, cy + ry * 0.2, Math.max(rx, ry) * 1.28);
  g.addColorStop(0, tones.shadow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.12, cy + ry * 0.2, rx * 1.3, ry * 1.3, rot, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  blob(ctx, cx, cy, rx, ry, rot, seed);
  const body = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  body.addColorStop(0, tones.light);
  body.addColorStop(1, tones.dark);
  ctx.fillStyle = body;
  ctx.fill();
  if (hc) {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = tones.edge;
    ctx.stroke();
  }
  // a soft top: lighter towards the top left
  ctx.beginPath();
  blob(ctx, cx - rx * 0.12, cy - ry * 0.14, rx * 0.7, ry * 0.66, rot, seed + 3);
  ctx.fillStyle = tones.top;
  ctx.fill();
}
