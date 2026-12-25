// Calm sound, synthesised with the Web Audio API (no sound files). Adapted from Bazibo (MWest2020/bazibo, MIT, same
// maker), web/js/audio.js at commit d647dbeb: `unlock`, the soft clipper, `makeLimiter`, the envelope, `calmRoom`,
// `calmNote` and `shh`; see NOTICE. Changes for Luwte: one master level (the carer's volume ceiling times the session
// fade, smoothed so it never jumps), lower and softer notes; `breeze` (Wind's gust) is Luwte's own.
//
// One calm scale (C major pentatonic, low), so any order of notes sounds fine; a slow attack (never a click), a long soft
// tail; at most CALM_VOICES at once and at least CALM_GAP between two, so many hands on one tablet stay a soft hum.

let ac = null;
let master = null;
let noise = null;
let level = 0;

export const CALM_SCALE = Object.freeze([196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25]);
export const CALM_VOICES = 6;
const CALM_GAP = 0.07;

/** The master level, 0..1 (sound off = 0). Moves smoothly over about a quarter second. */
export function setLevel(v) {
  level = Math.max(0, Math.min(1, Number(v) || 0));
  if (master) master.gain.setTargetAtTime(level * 0.9, ac.currentTime, 0.08);
}

export function unlock() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient';
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = level * 0.9;
      const pre = ac.createGain();
      pre.gain.value = 1 / 3;
      const clip = ac.createWaveShaper();
      clip.curve = softClipCurve();
      clip.oversample = '2x';
      master.connect(pre).connect(clip).connect(ac.destination);
      noise = ac.createBuffer(1, Math.floor(ac.sampleRate), ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch?.(() => {});
  } catch {
    ac = null;
  }
}

const on = () => ac && level > 0.001;

/** tanh over the shaper's [-1, 1] input, which `pre` maps from [-3, 3]. */
export function softClipCurve(n = 2048) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = Math.tanh(((i / (n - 1)) * 2 - 1) * 3);
  return c;
}

/** A sound is let through only when at least `gap` s passed since the last one let through. Pure. */
export function makeLimiter() {
  let last = -Infinity;
  return (now, gap) => {
    if (now - last < gap) return false;
    last = now;
    return true;
  };
}

/** Whether one more calm sound may start at `now`: fewer than `cap` still sounding. Pure. */
export function calmRoom(ends, now, cap = CALM_VOICES) {
  return ends.filter((e) => e > now).length < cap;
}

const TAIL = 1.5;
function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.setTargetAtTime(0.0001, t + attack, decay / 4);
}

function tone(type, f, t, dur, peak, attack) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  env(g, t, peak, attack, dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + attack + dur * TAIL + 0.02);
}

function hiss(t, dur, peak, f0, f1, q, attack = 0.04) {
  const src = ac.createBufferSource();
  src.buffer = noise;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  env(g, t, peak, attack, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5, dur * TAIL + 0.02);
}

const gate = makeLimiter();
let ends = [];
function room(now, dur) {
  ends = ends.filter((e) => e > now);
  if (!calmRoom(ends, now) || !gate(now, CALM_GAP)) return false;
  ends.push(now + dur);
  return true;
}

const noteOf = (step) => {
  const k = Number.isFinite(Number(step)) ? Math.round(Number(step)) : 0;
  return CALM_SCALE[((k % CALM_SCALE.length) + CALM_SCALE.length) % CALM_SCALE.length];
};

/** A soft note of the calm scale (step 0-9, wrapped), `vol` 0..1. */
export function calmNote(step = 0, vol = 1, dur = 2) {
  if (!on()) return;
  const f = noteOf(step);
  const t = ac.currentTime + 0.01;
  if (!room(t, dur)) return;
  tone('sine', f, t, dur, 0.12 * vol, 0.09);
  tone('sine', f * 2, t, dur * 0.35, 0.012 * vol, 0.08);
}

/** The sand's soft "shhh": a short breath of filtered noise, low. */
export function shh(vol = 1) {
  if (!on()) return;
  const t = ac.currentTime + 0.01;
  if (!room(t, 0.5)) return;
  hiss(t, 0.5, 0.05 * vol, 1500, 900, 0.6);
}

/** The wind in the grass: a slow, low swell of filtered noise that comes in over a third of a second and dies away. */
export function breeze(vol = 1) {
  if (!on()) return;
  const t = ac.currentTime + 0.01;
  if (!room(t, 1.4)) return;
  hiss(t, 1.4, 0.06 * vol, 520, 260, 0.7, 0.35);
}
