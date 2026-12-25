// Licht's model: a few soft lights over a far shore at dusk. A hand held on the screen draws the lights near it slowly
// to it, where they settle in a loose cluster round it and glow a little warmer; let go, and they drift slowly back to
// their own place over the shore. A switch press draws them to the scanned place for a while. The idea (lights that
// gather to a held hand) comes from Bazibo's Rusttafel "Lichtjes" (MWest2020/bazibo, MIT, same maker); this is Luwte's
// own code: fewer, larger, slower lights that go home instead of scattering. Pure: no DOM, no clock;
// tests/unit/models.test.mjs.
//
// Reduced motion (the device's setting or Beweging "Stil"), and after the session's end: nothing travels; the lights
// near a hand only glow warmer where they are.

export const LIGHTS = Object.freeze({ weinig: 7, meer: 11 });
export const GATHER = 0.55; // per second at speed 1: how fast a light closes on its place by a hand (a few seconds)
export const HOME = 0.3; // per second at speed 1: the slower way back
export const GLOW_UP = 0.6; // glow per second (0..1): never a flash
export const GLOW_DOWN = 0.3;
export const FAINT_GLOW = 0.45; // after the end: a hand still warms the lights near it, a little

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * New lights at `homes` ([x, y, size] in CSS px, the first LIGHTS[busy] of them). `reach`: how far (CSS px) from a hand
 * a light still comes to it; `spread`: the gap between two lights in a cluster (CSS px).
 */
export function createLights(homes, busy = 'weinig', reach = 300, spread = 26) {
  const n = LIGHTS[busy] || LIGHTS.weinig;
  const lights = homes.slice(0, n).map(([x, y, s], k) => ({ x, y, home: { x, y }, s, glow: 0, owner: null, ph: k * 1.7 }));
  return { lights, t: 0, reach, spread, faint: false };
}

/**
 * One step. `hands`: [{ id, x, y }] (held hands and switch pulls); `motion`: { reduced, speed }. Each light follows the
 * hand it already follows while that hand stays, else the nearest hand within `reach`. Returns whether anything still
 * changes (a light on its way, a glow rising or falling, or the slow drift at home).
 */
export function lightsStep(l, dt, hands, motion = { reduced: false, speed: 1 }) {
  const still = motion.reduced || l.faint;
  const sp = still ? 0 : motion.speed;
  l.t += dt * sp;
  const byId = new Map(hands.map((h) => [h.id, h]));
  const count = new Map();
  let busy = false;
  for (const p of l.lights) {
    let h = p.owner !== null ? byId.get(p.owner) : null;
    if (!h) {
      h = null;
      let best = l.reach;
      for (const q of hands) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < best) {
          best = d;
          h = q;
        }
      }
    }
    p.owner = h ? h.id : null;
    const want = h ? (l.faint ? FAINT_GLOW : 1) : 0;
    const g0 = p.glow;
    p.glow = want > p.glow ? Math.min(want, p.glow + GLOW_UP * dt) : Math.max(want, p.glow - GLOW_DOWN * dt);
    if (p.glow !== g0) busy = true;
    if (still) continue;
    let tx;
    let ty;
    let rate;
    if (h) {
      // a loose cluster round the hand: each light its own place on a slow spiral, a finger's width apart
      const n = count.get(h.id) || 0;
      count.set(h.id, n + 1);
      const a = n * 2.4 + l.t * 0.06;
      const r = l.spread * (1.3 + Math.sqrt(n) * 1.1);
      tx = h.x + Math.cos(a) * r;
      ty = h.y + Math.sin(a) * r;
      rate = GATHER;
    } else {
      // at home: a very slow drift of a few px (no twinkle, nothing faster than one change in several seconds)
      tx = p.home.x + Math.sin(l.t * 0.11 + p.ph) * 3;
      ty = p.home.y + Math.sin(l.t * 0.17 + p.ph * 1.3) * 4;
      rate = HOME;
    }
    const k = ease(rate * sp, dt);
    p.x += (tx - p.x) * k;
    p.y += (ty - p.y) * k;
    busy = true;
  }
  return busy;
}

/** How many lights follow a hand or a pull right now (tests, and the scene's state). */
export const gathered = (l) => l.lights.filter((p) => p.owner !== null).length;

/** The lights' mean glow, 0..1 (tests). */
export const meanGlow = (l) => (l.lights.length ? l.lights.reduce((a, p) => a + p.glow, 0) / l.lights.length : 0);
