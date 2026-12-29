// Touch sensitivity per profile (v4): which touches count. One model for the play screen (main.js), the picture
// chooser (chooser.js) and the carer's test pad (carer.js), so the pad shows exactly what play will do. The rules:
// - a large contact (a palm, a forearm: PointerEvent width or height of PALM px or more) is ignored, if the carer asks
//   for that. Only on tablets that report the size of a contact (mostly Android; an iPad reports 1 for every finger);
// - a touch counts once it has stayed `tapMin` s, from wherever it is then (so a deliberate swipe in Wind or a line in
//   Zand still answers, a moment later); lifted sooner, it was too short: a brush, a sweep of the arm, a jerk (the
//   test pad calls a short touch that also slid far "geschoven");
// - a touch that comes down within `repeatGap` s of one that lifted, within `slide` px of it, is that touch again (a
//   double tap, a bounce, a tremor): no new answer. At the least 0.25 s and 40 px, as in every version before v4.
// Pressure is not measured: a finger on a tablet gives no real pressure. Pure; tests/unit/gate.test.mjs.
import { PALM } from './touch.js';

/** The rules in ms and px from a profile's settings (settings.js tapMin, repeatGap, slide, ignoreBig). */
export function gateOf(c) {
  return {
    hold: Math.max(0, (Number(c.tapMin) || 0) * 1000),
    repeat: Math.max(250, (Number(c.repeatGap) || 0) * 1000),
    slide: Math.max(40, Number(c.slide) || 40),
    big: c.ignoreBig === true,
  };
}

/** Whether a contact of this size (CSS px; 1 or 0 when the device does not say) is large. */
export const isLarge = (w, h) => w >= PALM || h >= PALM;

/** The lifted touch (from `lifted`: [{ x, y, t }]) that a new one at (x, y) at t comes back to, or null. */
export function repeatOf(lifted, x, y, t, g) {
  let best = null;
  for (const u of lifted) if (t - u.t < g.repeat && Math.hypot(u.x - x, u.y - y) < g.slide && (!best || u.t > best.t)) best = u;
  return best;
}

/**
 * A touch coming down: 'big' (ignored, large), 'repeat' (the same touch again), 'wait' (it counts after g.hold ms if it
 * stays) or 'now'.
 */
export function onDown(g, { big, repeat }) {
  if (g.big && big) return 'big';
  if (repeat) return 'repeat';
  return g.hold > 0 ? 'wait' : 'now';
}

/** A waiting touch moved, its contact large or not: 'big' (it grew to a palm where those are left out) or null. */
export function onWaitMove(g, x0, y0, x, y, big) {
  return g.big && big ? 'big' : null;
}

/**
 * The carer's test pad: every contact on it judged as play would judge it. `down`, `move`, `up` and `tick` return the
 * verdicts that are due: { id, x, y, verdict } with verdict 'counts', 'repeat', 'short', 'slid' or 'big'. `sized`: a
 * contact with a real size was seen (the device reports sizes, so "ignore large contacts" can work here).
 */
export function createPad(getG) {
  const waiting = new Map(); // id -> { x0, y0, x, y, t0 }
  const live = new Map(); // id -> 'counts' | 'repeat', still down (a repeat's own lift starts no new window, as in play)
  const lifted = []; // { x, y, t }
  // the device reports real contact sizes: a contact of 20 px or more seen, or two different sizes (a device that
  // reports one fixed size for every contact does not count)
  let sized = false;
  const sizes = new Set();
  const seen = (w, h) => {
    const m = Math.max(w || 0, h || 0);
    if (m <= 1) return;
    sizes.add(Math.round(m));
    if (m >= 20 || sizes.size > 1) sized = true;
  };
  return {
    get sized() {
      return sized;
    },
    down(id, x, y, w, h, t) {
      seen(w, h);
      const g = getG();
      const v = onDown(g, { big: isLarge(w, h), repeat: repeatOf(lifted, x, y, t, g) });
      if (v === 'big') return [{ id, x, y, verdict: 'big' }];
      if (isLarge(w, h)) {
        // a palm counts as one touch but, as in play, is never a repeat of itself (its lift opens no window)
        live.set(id, 'palm');
        return [{ id, x, y, verdict: 'counts' }];
      }
      if (v === 'repeat') {
        live.set(id, 'repeat');
        return [{ id, x, y, verdict: 'repeat' }];
      }
      if (v === 'wait') {
        waiting.set(id, { x0: x, y0: y, x, y, t0: t });
        return [];
      }
      live.set(id, 'counts');
      return [{ id, x, y, verdict: 'counts' }];
    },
    move(id, x, y, w, h, t) {
      seen(w, h);
      const q = waiting.get(id);
      if (!q) return [];
      q.x = x;
      q.y = y;
      const v = onWaitMove(getG(), q.x0, q.y0, x, y, isLarge(w, h));
      if (v) {
        waiting.delete(id);
        return [{ id, x, y, verdict: v }];
      }
      return this.tick(t);
    },
    up(id, x, y, t) {
      const out = this.tick(t);
      const q = waiting.get(id);
      if (q) {
        waiting.delete(id);
        out.push({ id, x: q.x, y: q.y, verdict: Math.hypot(q.x - q.x0, q.y - q.y0) > getG().slide ? 'slid' : 'short' });
      } else if (live.get(id) === 'counts') {
        live.delete(id);
        lifted.push({ x, y, t });
        while (lifted.length > 10) lifted.shift();
      } else live.delete(id);
      return out;
    },
    /** Waiting touches that have stayed long enough count now. */
    tick(t) {
      const g = getG();
      const out = [];
      for (const [id, q] of waiting) {
        if (t - q.t0 < g.hold) continue;
        waiting.delete(id);
        live.set(id, 'counts');
        out.push({ id, x: q.x, y: q.y, verdict: 'counts' });
      }
      return out;
    },
    cancel(id) {
      waiting.delete(id);
      live.delete(id);
    },
  };
}
