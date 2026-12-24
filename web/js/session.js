// A session: the carer sets a length (10, 20, 30 min or open) and the length of the fade (30 s, 1 or 2 min). At the end
// the scene fades slowly to a still picture and silence. The fade cannot be switched off: the shortest is 30 s. Pure;
// tests/unit/logic.test.mjs. Times are in ms.

export const LENGTHS = Object.freeze([10, 20, 30, 0]); // minutes; 0 = open (no end unless the carer ends it)
export const FADES = Object.freeze([30, 60, 120]); // seconds
export const MIN_FADE = 30;

const MIN = 60000;

export function createSession(minutes, fadeSeconds, now) {
  return { start: now, end: minutes > 0 ? now + minutes * MIN : Infinity, fade: Math.max(MIN_FADE, Number(fadeSeconds) || MIN_FADE) * 1000 };
}

/**
 * Where a session is at `now`: { phase: 'play' | 'fading' | 'ended', level } with level 1 while playing, easing to 0
 * over the fade (a slow cosine: no step anywhere), 0 when ended. The fade starts at `end`.
 */
export function sessionLevel(s, now) {
  if (now < s.end) return { phase: 'play', level: 1 };
  const k = (now - s.end) / s.fade;
  if (k >= 1) return { phase: 'ended', level: 0 };
  return { phase: 'fading', level: 0.5 + 0.5 * Math.cos(Math.PI * k) };
}

/** "Nog 10 minuten": ten more minutes from now (or from the planned end, if that is later). */
export function extend(s, now, minutes = 10) {
  if (s.end === Infinity) return s; // an open session has no end to move
  const from = Number.isFinite(s.end) && s.end > now ? s.end : now;
  return { ...s, end: from + minutes * MIN };
}

/** "Nu afronden": the fade starts now (never a cut). */
export function finishNow(s, now) {
  return { ...s, end: Math.min(s.end, now) };
}

/** Minutes left before the fade starts (rounded up), or null for an open session. */
export function minutesLeft(s, now) {
  if (!Number.isFinite(s.end)) return null;
  return Math.max(0, Math.ceil((s.end - now) / MIN));
}
