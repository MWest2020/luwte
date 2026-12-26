// Fingers and hands. Every finger on the glass answers by itself (in Zand each draws its own groove, in Water each
// makes its own ring), and several fingers at once answer each on their own. A palm or a fist is still one hand: one
// soft answer, never ten touches and never nothing. What tells them apart:
// - a contact this large (PointerEvent width/height, CSS px) is a palm or a fist by itself (PALM);
// - two contacts closer than a fingertip (FINGER_GAP) are one finger split in two, or the knuckles of a fist;
// - while a palm (or a fist) rests, every touch within the hand's reach is part of it, and a palm landing over fingers
//   already down takes them in (they stop drawing: one gentle touch).
// Pure; tests/unit/logic.test.mjs.

/** How close (CSS px) a touch must be to a resting palm to be part of it, for a screen of w x h. */
export const handRadius = (w, h) => Math.max(90, Math.min(170, Math.min(w, h) * 0.16));

/** A touch point this large (CSS px, from PointerEvent width/height) is a palm or a fist by itself. */
export const PALM = 60;

/** CSS px (about 7 mm): two fingertips side by side are further apart than this; two parts of one contact are not. */
export const FINGER_GAP = 44;

/** How many touches answer at once at Drukte Weinig / Meer (more fingers than that join the nearest one). */
export const MAX_TOUCHES = Object.freeze({ weinig: 5, meer: 10 });

const each = (hands) => (hands.values ? [...hands.values()] : [...hands]);

/** The nearest held contact to (x, y): { hand, d } (hand null when nothing is held). Hands: { id, x, y, pts? }. */
function nearest(list, x, y) {
  let hand = null;
  let d = Infinity;
  for (const h of list) {
    const pts = h.pts && h.pts.size ? h.pts.values() : [h];
    for (const q of pts) {
      const e = Math.hypot(q.x - x, q.y - y);
      if (e < d) {
        d = e;
        hand = h;
      }
    }
  }
  return { hand, d };
}

/**
 * Where a new contact at (x, y) goes. `big`: the contact itself is palm-sized. Returns { join: id | null, absorb: [ids] }:
 * join an id to be part of that held hand (no new answer), null for a hand of its own; `absorb`: held hands that become
 * part of the joined one (a palm landing over fingers). `hands`: Map or array of { id, x, y, big, pts: Map(-> {x, y}) }.
 */
export function placeTouch(hands, x, y, big, { radius, gap = FINGER_GAP, max = Infinity }) {
  const list = each(hands);
  const { hand, d } = nearest(list, x, y);
  if (!hand) return { join: null, absorb: [] };
  // a palm or a fist rests: a touch within its reach is part of it
  const palm = nearest(list.filter((h) => h.big), x, y);
  if (palm.hand && palm.d <= radius) return { join: palm.hand.id, absorb: [] };
  if (big) {
    // a palm comes down: it takes in the fingers under and round it (they were the same hand arriving)
    if (d > radius) return { join: null, absorb: [] };
    const absorb = list.filter((h) => h !== hand && nearest([h], x, y).d <= radius).map((h) => h.id);
    return { join: hand.id, absorb };
  }
  // closer than two fingertips can be: the same contact
  if (d < gap) return { join: hand.id, absorb: [] };
  // as many touches answer as Drukte allows; another one is part of the nearest
  if (list.length >= max) return { join: hand.id, absorb: [] };
  return { join: null, absorb: [] };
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
