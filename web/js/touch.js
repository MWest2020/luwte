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

/** CSS px a hand may tremble round the middle of where it is and still be resting (the room the carer corner gives too). */
export const REST_RADIUS = 40;
/** CSS px a hand gets in one direction within half a second, going straight, and it is drawing (16 px a second and more). */
export const SET_OFF = 8;
const PACE_SPAN = 0.25; // s: a hand's pace is how far it got in this time, not how far it travelled
const MIDDLE_SPAN = 0.5; // s: the middle of where a hand is: the mean of where it was in this time

/**
 * A hand's rest and pace, once a frame (dt s). `hand.anchor` is the middle of where it has been in the last half
 * second; `hand.rest` how long (s) it has been resting: within REST_RADIUS of that middle and not drawing; `hand.pace`
 * how fast (CSS px a second) the hand really goes: the straight distance it covered over the last quarter second;
 * `hand.was` where it was then.
 * A tremor goes to and fro round one place and gets nowhere: it is a resting hand with no pace, wherever in its swing
 * the finger landed, so what waits for a still hand (fish coming up, the dragonfly, Zand's hollow) comes to a
 * trembling one too, and what flees a fast hand does not flee it. A hand that draws is not resting, from its first
 * moment and however slowly (down to 16 px a second): it goes one way, and a tremor comes back. That is told by how
 * straight the last half second's way was: how far the hand got against how far it travelled.
 */
export function handPace(hand, dt) {
  hand.clock = (hand.clock || 0) + dt;
  const now = hand.clock;
  const trail = hand.trail || (hand.trail = []);
  trail.push({ t: now, x: hand.x, y: hand.y });
  while (trail.length > 2 && now - trail[1].t >= MIDDLE_SPAN) trail.shift();
  let mx = 0;
  let my = 0;
  let mn = 0;
  let from = trail[trail.length - 1];
  let first = from; // the oldest place of the last half second
  let path = 0; // and how far the hand travelled since
  for (let k = trail.length - 1; k >= 0; k--) {
    const q = trail[k];
    if (now - q.t > MIDDLE_SPAN) break;
    if (now - q.t <= PACE_SPAN) from = q;
    mx += q.x;
    my += q.y;
    mn++;
    path += Math.hypot(first.x - q.x, first.y - q.y);
    first = q;
  }
  hand.anchor = { x: mx / mn, y: my / mn };
  const jumped = Math.hypot(hand.x - hand.anchor.x, hand.y - hand.anchor.y) > REST_RADIUS;
  // going one way: it got somewhere (SET_OFF) and nearly all of its way led there
  const got = Math.hypot(hand.x - first.x, hand.y - first.y);
  const drawing = got > SET_OFF && got > path * 0.7;
  hand.rest = jumped || drawing ? 0 : (hand.rest || 0) + dt;
  hand.was = { x: from.x, y: from.y }; // where it was a quarter of a second ago (a fast hand has passed all between)
  const span = now - from.t;
  hand.pace = span > 0.05 ? Math.hypot(hand.x - from.x, hand.y - from.y) / Math.max(span, PACE_SPAN) : 0;
  return hand;
}
