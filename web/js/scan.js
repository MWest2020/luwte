// Single-switch scanning: a soft ring moves by itself from zone to zone at the carer's pace; a switch press makes the
// scene answer in that zone. Two switches: one moves the ring, the other acts. Keyboard: arrows move, Space or Enter
// acts. Pure; tests/unit/logic.test.mjs.

export const SCAN_MIN = 1.5; // s per step
export const SCAN_MAX = 8; // slow motor starts need more than the design's 5 s
export const SCAN_DEFAULT = 3;
export const SCAN_STEP = 0.5;
/** Rounds without a press before the ring rests where it is (it does not travel all session long). */
export const IDLE_ROUNDS = 2;

export const clampScan = (s) => {
  const v = Number(s);
  if (!Number.isFinite(v)) return SCAN_DEFAULT;
  return Math.min(SCAN_MAX, Math.max(SCAN_MIN, Math.round(v / SCAN_STEP) * SCAN_STEP));
};

/** A scan over n zones, `seconds` per step; `auto`: moves by itself (one switch), else only on scanMove. */
export function createScan(n, seconds = SCAN_DEFAULT, auto = true) {
  return { i: 0, n: Math.max(1, n), step: clampScan(seconds), t: 0, auto, idle: 0, resting: false };
}

/** Time passes (dt s). Returns true when the ring moved to the next zone. */
export function scanTick(s, dt) {
  if (!s.auto || s.n < 2 || s.resting) return false;
  s.t += dt;
  if (s.t < s.step) return false;
  s.t %= s.step;
  s.i = (s.i + 1) % s.n;
  s.idle++;
  // two full rounds and nobody pressed: the ring rests, faintly, until the next press
  if (s.idle >= IDLE_ROUNDS * s.n) s.resting = true;
  return true;
}

/** Move the ring by d zones (wraps); the pause restarts so the player has a full step to press. */
export function scanMove(s, d = 1) {
  s.i = (((s.i + d) % s.n) + s.n) % s.n;
  s.t = 0;
  s.idle = 0;
  s.resting = false;
  return s.i;
}

/** After an action the ring stays a full step on the zone it acted on. */
export function scanActed(s) {
  s.t = 0;
  s.idle = 0;
  s.resting = false;
}
