// Fingers and hands. Every finger on the glass answers by itself (in Zand each draws its own groove, in Water each
// makes its own ring), and several fingers at once answer each on their own. A palm or a fist is still one hand: one
// soft answer, never ten touches and never nothing. What tells them apart:
// - a contact this large (PointerEvent width/height, CSS px) is a palm or a fist by itself (PALM);
// - two contacts closer than a fingertip (FINGER_GAP) are one finger split in two; a hand of three such contacts is
//   taken for a fist;
// - a contact that grows to palm size while it rests becomes a palm then (contacts are smallest when they land);
// - while a palm (or a fist) rests, every touch within the hand's reach is part of it, and a palm landing over fingers
//   already down takes them in (they stop drawing: one gentle touch);
// - past Drukte's number of touches, one more touch is silent (it moves nothing).
// Limits: a device that reports no contact size (width/height 1) never shows a palm, so a palm's separate contacts
// (often 70-130 px apart) then answer as fingers; knuckles of a fist dragged over the glass are about 20 mm apart and
// answer as fingers too (in Zand a few lines, as a rake would).
// Pure; tests/unit/logic.test.mjs.

/** How close (CSS px) a touch must be to a resting palm to be part of it, for a screen of w x h. */
export const handRadius = (w, h) => Math.max(125, Math.min(170, Math.min(w, h) * 0.16)); // a hand is a hand on a phone too

/** A touch point this large (CSS px, from PointerEvent width/height) is a palm or a fist by itself. */
export const PALM = 60;

/** CSS px (about 7 mm): two fingertips side by side are further apart than this; two parts of one contact are not. */
export const FINGER_GAP = 44;

/** How many touches answer at once at Drukte Weinig / Meer (one more is silent until there is room again). */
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
 * Where a new contact at (x, y) goes. `big`: the contact itself is palm-sized. Returns { join, absorb, silent }: join
 * an id to be part of that held hand (no new answer), null for a hand of its own; `absorb`: held hands that become part
 * of the new one (a palm landing over fingers: they end); `silent`: past the number of touches, nothing at all. `hands`: Map or array of { id, x, y, big, pts: Map(-> {x, y}) }.
 */
export function placeTouch(hands, x, y, big, { radius, gap = FINGER_GAP, max = Infinity, oneHand = false }) {
  const list = each(hands);
  const { hand, d } = nearest(list, x, y);
  if (!hand) return { join: null, absorb: [], silent: false };
  // a palm or a fist rests: a touch within its reach is part of it (a palm landing there also takes in the fingers)
  const palm = nearest(list.filter((h) => h.big), x, y);
  if (palm.hand && palm.d <= radius) return { join: palm.hand.id, absorb: big ? within(list, x, y, radius, palm.hand.id) : [], silent: false };
  // a palm comes down: a hand of its own that takes in the fingers under and round it (the same hand arriving); one
  // more than Drukte allows with nothing to take in is silent
  if (big) {
    const absorb = within(list, x, y, radius);
    return { join: null, absorb, silent: !absorb.length && list.length >= max };
  }
  // one answer per hand (Zand's rake: a hand holds one rake, as in v1): every touch within reach is that hand
  if (oneHand && d <= radius) return { join: hand.id, absorb: [], silent: false };
  // closer than two fingertips can be: the same contact
  if (d < gap) return { join: hand.id, absorb: [], silent: false };
  // as many touches answer as Drukte allows; another one is silent
  if (list.length >= max) return { join: null, absorb: [], silent: true };
  return { join: null, absorb: [], silent: false };
}

/** The held hands with a contact within `radius` of (x, y) (a palm takes them in), by id; `except` left out. */
export function within(hands, x, y, radius, except = null) {
  return each(hands)
    .filter((h) => h.id !== except && nearest([h], x, y).d <= radius)
    .map((h) => h.id);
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

/** CSS px a hand may tremble or drift and still be resting (the same room the carer corner gives a held finger). */
export const REST_RADIUS = 40;
const PACE_SPAN = 0.25; // s: a hand's pace is how far it got in this time, not how far it travelled

/**
 * A hand's rest and pace, once a frame (dt s): `hand.rest` is how long (s) it has stayed within REST_RADIUS of where it
 * settled (`hand.anchor`, the slowly moving middle of where it has been), `hand.pace` how fast (CSS px a second) it really goes: the straight distance it covered over the last quarter
 * second. A tremor goes back and forth and gets nowhere: it is a resting hand with no pace, so what waits for a still
 * hand (fish coming up, the dragonfly) comes to a trembling one too, and what flees a fast hand does not flee it.
 */
export function handPace(hand, dt) {
  hand.clock = (hand.clock || 0) + dt;
  if (!hand.anchor || Math.hypot(hand.x - hand.anchor.x, hand.y - hand.anchor.y) > REST_RADIUS) {
    hand.anchor = { x: hand.x, y: hand.y };
    hand.rest = 0;
  } else {
    hand.rest = (hand.rest || 0) + dt;
    // the place it rests at is the middle of where it has been (a finger that lands at the far end of a tremor's
    // swing is resting all the same)
    const k = Math.min(1, dt * 1.2); // slowly: a hand that draws, however slowly, leaves it behind
    hand.anchor.x += (hand.x - hand.anchor.x) * k;
    hand.anchor.y += (hand.y - hand.anchor.y) * k;
  }
  const trail = hand.trail || (hand.trail = []);
  trail.push({ t: hand.clock, x: hand.x, y: hand.y });
  while (trail.length > 2 && hand.clock - trail[1].t >= PACE_SPAN) trail.shift();
  const from = trail[0];
  hand.was = { x: from.x, y: from.y }; // where it was a quarter of a second ago (a fast hand has passed all between)
  const span = hand.clock - from.t;
  hand.pace = span > 0.05 ? Math.hypot(hand.x - from.x, hand.y - from.y) / Math.max(span, PACE_SPAN) : 0;
  return hand;
}
