// A sequence run (v4, the "pictolijn" of Het Gielsbos's mail): the carer sets up to five steps, a scene and a length
// each; the player sees a strip of the steps' pictures and, under the step that plays, an area that slowly shrinks with
// the time it has left (no digits). Between steps a gentle change; after the last step the session's gentle end.
// The step's time stands still while the carer pauses it, and while nobody can play (the carer screen or the pincode
// is open, the page is hidden): it is play time. Pure; tests/unit/seq.test.mjs. Times in ms.

const MIN = 60000;
/** "+5 min" on the carer screen. */
export const EXTEND_MIN = 5;

/** A run of `steps` ([{ scene, min }], at least one), starting at its first step at `now`. */
export function createRun(steps, now) {
  const list = steps.map((s) => ({ scene: s.scene, ms: s.min * MIN }));
  return { steps: list, i: 0, total: list[0].ms, left: list[0].ms, since: now, paused: false, held: false, done: false };
}

const running = (r) => !r.paused && !r.held && !r.done;

/** ms the step that plays has left at `now`. */
export function leftAt(r, now) {
  return running(r) ? Math.max(0, r.left - (now - r.since)) : r.left;
}

/** How much of the step that plays is left (1 at its start, 0 at its end; a done run 0). */
export function fractionAt(r, now) {
  if (r.done) return 0;
  return r.total > 0 ? Math.min(1, leftAt(r, now) / r.total) : 0;
}

/** The time stops (or goes on) at `now`: `why` is 'paused' (the carer's Pauze) or 'held' (nobody can play). */
export function stopRun(r, now, why, stopped) {
  if (r[why] === stopped) return r;
  const left = leftAt(r, now);
  return { ...r, left, since: now, [why]: stopped };
}

/** The next step at `now` (Volgende stap, or the step's time is up); after the last one the run is done. A pause
 * belongs to the step it was set on: the next step runs. */
export function nextStep(r, now) {
  if (r.i >= r.steps.length - 1) return { ...r, left: 0, since: now, done: true, paused: false };
  const i = r.i + 1;
  return { ...r, i, total: r.steps[i].ms, left: r.steps[i].ms, since: now, paused: false };
}

/**
 * The carer changed the steps while the run plays: when the step that plays is still there with the same scene, the
 * run goes on with the new steps from that step (its time played so far kept, its length as now set); else null (the
 * run starts again from step 1).
 */
export function reshapeRun(r, steps, now) {
  if (r.done || r.i >= steps.length || steps[r.i].scene !== r.steps[r.i].scene) return null;
  const list = steps.map((s) => ({ scene: s.scene, ms: s.min * MIN }));
  const played = r.total - leftAt(r, now);
  const total = Math.max(list[r.i].ms, r.total - r.steps[r.i].ms + list[r.i].ms); // a +5 min given stays given
  return { ...r, steps: list, total, left: Math.max(0, total - played), since: now };
}

/** "+5 min": the step that plays gets more time (its area grows back by as much). A done run starts nothing. */
export function extendStep(r, now, minutes = EXTEND_MIN) {
  if (r.done) return r;
  const left = leftAt(r, now) + minutes * MIN;
  return { ...r, left, total: Math.max(r.total, left), since: now };
}

/**
 * Once in a while (main.js: every second): the run at `now`, and whether its step changed (`turned`) or it is done now
 * (`ended`). A long gap (a sleeping tablet that kept running) moves on one step at a time, never past the last.
 */
export function tickRun(r, now) {
  if (!running(r) || leftAt(r, now) > 0) return { run: r, turned: false, ended: false };
  const n = nextStep(r, now);
  return { run: n, turned: !n.done, ended: n.done };
}

/** Minutes left of the step that plays (rounded up), for the carer screen only: the player sees no digits. */
export const minutesOf = (r, now) => Math.ceil(leftAt(r, now) / MIN);

/** What the run is built from: a change of steps on the carer screen starts the run again from its first step. */
export const seqSig = (q) => (q.on ? q.steps.map((s) => `${s.scene}:${s.min}`).join(',') : '');
