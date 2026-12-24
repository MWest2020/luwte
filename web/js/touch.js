// Hands, not fingers: a resting palm, a fist or a whole hand lands as several touch points close together. Luwte treats
// them as one hand (one ring, one note), never as ten touches and never as nothing. Pure; tests/unit/touch.test.mjs.

/** How close (CSS px) a new touch must be to a held one to count as the same hand, for a screen of w x h. */
export const handRadius = (w, h) => Math.max(90, Math.min(170, Math.min(w, h) * 0.16));

/** A touch point this large (CSS px, from PointerEvent width/height) is a palm or a fist by itself. */
export const PALM = 60;

/**
 * Which held hand a new touch at (x, y) belongs to: the id of the nearest hand within `radius`, or null for a new
 * hand. `hands`: Map or array of { id, x, y }.
 */
export function handFor(hands, x, y, radius) {
  let best = null;
  let bestD = Infinity;
  for (const h of hands.values ? hands.values() : hands) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (d <= radius && d < bestD) {
      best = h.id;
      bestD = d;
    }
  }
  return best;
}

/** The middle of a hand's touch points: [{x, y}] -> {x, y}. */
export function centre(points) {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
  }
  const n = Math.max(1, points.length);
  return { x: x / n, y: y / n };
}
