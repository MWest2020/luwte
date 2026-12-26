// Licht's model: a few soft lights over a far shore at dusk. A hand held on the screen draws the few lights nearest it
// (the nearest four, five with "meer"; at least two for every hand, also when several hands are down) slowly to it,
// where they settle in a loose cluster round it and glow a little warmer; let go, and they stay a moment and then
// drift slowly back to their own place over the shore and rest there (the scene sleeps). A switch press draws them
// to the scanned place for a while. The idea (lights that gather to a held hand) comes from Bazibo's Rusttafel
// "Lichtjes" (MWest2020/bazibo, MIT, same maker); this is Luwte's own code: fewer, larger, slower lights that go home
// instead of scattering. Pure: no DOM, no clock; tests/unit/models.test.mjs.
//
// Reduced motion (the device's setting or Beweging "Stil"), and after the session's end: nothing travels; the lights
// near a hand only glow warmer where they are.

export const LIGHTS = Object.freeze({ weinig: 7, meer: 11 });
export const COME = Object.freeze({ weinig: 4, meer: 5 }); // how many lights come to one hand
export const FLOOR = 2; // every hand gets at least this many (with many fingers down: as many as there are, at least one each)
/** How many lights every hand gets at least, with `hands` hands down and `n` lights: FLOOR, fewer when fingers crowd. */
export const floorFor = (n, hands) => Math.max(1, Math.min(FLOOR, Math.floor(n / Math.max(1, hands))));
export const MAX_SPEED = 200; // CSS px a second at speed 1: no light ever rushes
export const STAY = 50; // CSS px a hand may tremble or drift and keep its lights
export const GATHER = 0.55; // per second at speed 1: how fast a light closes on its place by a hand (a few seconds)
export const HOME = 0.3; // per second at speed 1: the slower way back
export const HOME_MIN_SPEED = 0.5; // the way home keeps this pace while the session fades (no light left half-way)
export const RAMP = 0.6; // s: a light sets off gently, its pace growing from nothing over this time
export const GLOW_UP = 0.6; // glow per second (0..1): never a flash
export const GLOW_DOWN = 0.3;
export const FAINT_GLOW = 0.45; // after the end: a hand still warms the lights near it, a little
const REST = 0.3; // CSS px: a light this close to its place has arrived

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * New lights at `homes` ([x, y, size] in CSS px, the first LIGHTS[busy] of them). `reach`: how far (CSS px) from a hand
 * a light still comes to it; `spread`: the gap between two lights in a cluster (CSS px).
 */
export function createLights(homes, busy = 'weinig', reach = Infinity, spread = 26) {
  const n = LIGHTS[busy] || LIGHTS.weinig;
  const lights = homes.slice(0, n).map(([x, y, s]) => ({ x, y, home: { x, y }, s, glow: 0, owner: null, place: -1, go: 1, at: { x: 0, y: 0 } }));
  return { lights, t: 0, reach, spread, come: COME[busy] || COME.weinig, faint: false };
}

/**
 * Which hand each light follows: a light comes to a hand when it is among that hand's `come` nearest lights (by where
 * the lights live, so the choice holds still while the hands do) and no other such hand is nearer; then every hand with
 * fewer than FLOOR lights takes its nearest free lights, or else from the hand with the most. Returns light -> hand.
 */
export function assign(l, hands) {
  const owner = new Map();
  if (!hands.length) return owner;
  const dist = (p, h) => Math.hypot(h.x - p.home.x, h.y - p.home.y);
  const near = hands.map((h) =>
    l.lights
      .filter((p) => dist(p, h) < l.reach)
      .sort((a, b) => dist(a, h) - dist(b, h))
      .slice(0, l.come),
  );
  for (const p of l.lights) {
    let best = null;
    hands.forEach((h, i) => {
      if (near[i].includes(p) && (!best || dist(p, h) < dist(p, best))) best = h;
    });
    // a trembling hand on the border of two sets: a light stays with the hand it follows while that hand stays near
    // where the light joined it (it would else start again and again and never arrive); the FLOOR pass below still
    // has the last word, so a second hand close by always gets its share
    const cur = p.owner !== null ? hands.find((h) => h.id === p.owner) : null;
    if (cur && Math.hypot(cur.x - p.at.x, cur.y - p.at.y) < STAY) best = cur;
    if (best) owner.set(p, best);
  }
  const floor = floorFor(l.lights.length, hands.length);
  for (const h of hands) {
    const mine = () => l.lights.filter((p) => owner.get(p) === h).length;
    const byNear = [...l.lights].filter((p) => dist(p, h) < l.reach).sort((a, b) => dist(a, h) - dist(b, h));
    for (const p of byNear) {
      if (mine() >= floor) break;
      if (!owner.has(p)) owner.set(p, h);
    }
    for (const p of byNear) {
      if (mine() >= floor) break;
      const other = owner.get(p);
      if (other === h) continue;
      if (l.lights.filter((q) => owner.get(q) === other).length > floor) owner.set(p, h);
    }
  }
  return owner;
}

/**
 * One step. `hands`: [{ id, x, y }] (held hands and lingering touches or switch pulls); `motion`: { reduced, speed }.
 * Each light keeps its place round its hand while it stays with it (a light joining or leaving never shuffles the
 * others). Returns whether anything still changes.
 */
export function lightsStep(l, dt, hands, motion = { reduced: false, speed: 1 }) {
  const still = motion.reduced || l.faint;
  const sp = still ? 0 : motion.speed;
  l.t += dt * sp;
  const byId = new Map(hands.map((h) => [h.id, h]));
  let busy = false;
  const owners = assign(l, hands);
  for (const p of l.lights) {
    const h = owners.get(p);
    const id = h ? h.id : null;
    if (h && id !== p.owner) p.at = { x: h.x, y: h.y };
    if (id !== p.owner) {
      p.owner = id;
      p.place = -1;
      p.go = 0; // a new way to go: set off gently
    }
  }
  // a fixed place round its hand for each light that has none yet: the lowest place free there
  for (const p of l.lights) {
    if (p.owner === null || p.place >= 0) continue;
    let k = 0;
    while (l.lights.some((q) => q !== p && q.owner === p.owner && q.place === k)) k++;
    p.place = k;
  }
  for (const p of l.lights) {
    const h = p.owner !== null ? byId.get(p.owner) : null;
    const want = h ? (l.faint ? FAINT_GLOW : 1) : 0;
    const g0 = p.glow;
    p.glow = want > p.glow ? Math.min(want, p.glow + GLOW_UP * dt) : Math.max(want, p.glow - GLOW_DOWN * dt);
    if (p.glow !== g0) busy = true;
    if (still) continue;
    let tx = p.home.x;
    let ty = p.home.y;
    let rate = HOME * Math.max(sp, HOME_MIN_SPEED);
    if (h) {
      // a loose cluster round the hand: each light its own place on a slow spiral, a finger's width apart
      const a = p.place * 2.4;
      const r = l.spread * (1.3 + Math.sqrt(p.place) * 1.1);
      tx = h.x + Math.cos(a) * r;
      ty = h.y + Math.sin(a) * r;
      rate = GATHER * sp;
    }
    if (Math.hypot(tx - p.x, ty - p.y) < REST) {
      p.x = tx;
      p.y = ty;
      continue;
    }
    p.go = Math.min(1, p.go + dt / RAMP);
    const k = ease(rate * p.go * p.go, dt);
    let mx = (tx - p.x) * k;
    let my = (ty - p.y) * k;
    const cap = MAX_SPEED * Math.max(sp, HOME_MIN_SPEED) * dt;
    const m = Math.hypot(mx, my);
    if (m > cap) {
      mx *= cap / m;
      my *= cap / m;
    }
    p.x += mx;
    p.y += my;
    busy = true;
  }
  return busy;
}

/** How many lights follow a hand or a pull right now (tests, and the scene's state). */
export const gathered = (l) => l.lights.filter((p) => p.owner !== null).length;

/** The lights' mean glow, 0..1 (tests). */
export const meanGlow = (l) => (l.lights.length ? l.lights.reduce((a, p) => a + p.glow, 0) / l.lights.length : 0);
