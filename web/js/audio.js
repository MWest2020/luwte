// Calm sound, synthesised with the Web Audio API (no sound files). Adapted from Bazibo (MWest2020/bazibo, MIT, same
// maker), web/js/audio.js at commit d647dbeb: `unlock`, the soft clipper, `makeLimiter`, the envelope, `calmRoom`,
// `calmNote` and `shh`; see NOTICE. Changes for Luwte: one master level (the carer's volume ceiling times the session
// fade, smoothed so it never jumps), lower and softer notes; `breeze` (Wind's gust) is Luwte's own.
//
// One calm scale (C major pentatonic, low), so any order of notes sounds fine; a slow attack (never a click), a long soft
// tail; at most CALM_VOICES at once and at least CALM_GAP between two, so many hands on one tablet stay a soft hum.
//
// Klank (`klankNote`) has its own path: every finger is its own note (no gap between two, so two hands together both
// sound), one voice per bar (a new strike of a bar fades its tail first) and at most KLANK_VOICES at once, each new
// one softer the more ring on (core/klank.js), through a limiter (a compressor with headroom) before the soft clipper.
// The idea follows Bazibo's Drums (web/games/drums/sound.js, MIT, same maker); see NOTICE.
import { CALM_SCALE } from './core/scale.js';
import { TONES, KLANK_VOICES, planVoice, klankPeak } from './core/klank.js';

let ac = null;
let master = null;
let noise = null;
let level = 0;

export { CALM_SCALE };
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

// what Klank played (the tests read it; nothing is kept about the player beyond this page's life)
const heard = { klank: 0, peak: 0, most: 0, choked: 0 };
/** Klank's count of notes, its loudest single peak and the most voices that rang at once (tests). */
export const stats = () => ({ ...heard });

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

function tone(type, f, t, dur, peak, attack, ctx = ac, dest = master) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  env(g, t, peak, attack, dur);
  o.connect(g).connect(dest);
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
  calmVoice(ac, master, f, vol, dur, t);
}

/** calmNote's sound in `ctx` into `dest` (also for measuring it against Klank's in an OfflineAudioContext). */
export function calmVoice(ctx, dest, f, vol, dur, t) {
  tone('sine', f, t, dur, 0.12 * vol, 0.09, ctx, dest);
  tone('sine', f * 2, t, dur * 0.35, 0.012 * vol, 0.08, ctx, dest);
}

// ---------- Klank ----------
//
// No compressor: Web Audio's DynamicsCompressorNode adds its own make-up gain (quiet notes came out about 9 dB louder
// than set). The level is held by the voices themselves (klankPeak: each softer the more ring, at most KLANK_VOICES)
// and by the soft clipper of the master path, so what is set is what is heard.

let kpath = null;
const kvoices = []; // { bar, until, out, choked }

/** Klank's path into `dest`: { bus, room } (room: one soft echo a third of a second later, darker and fading). */
export function klankPath(ctx, dest) {
  const bus = ctx.createGain();
  bus.connect(dest);
  const room = ctx.createGain();
  const d = ctx.createDelay(1);
  d.delayTime.value = 0.31;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  const fb = ctx.createGain();
  fb.gain.value = 0.28;
  room.connect(d).connect(lp).connect(fb).connect(d);
  lp.connect(bus);
  return { bus, room };
}

/**
 * One struck bar in `ctx` on `path` (klankPath): `f` Hz, tone T (core/klank.js TONES), `peak` shared by its partials,
 * from time t. Returns { out (its gain, to fade it), end (when its last partial stops) }.
 */
export function klankVoice(ctx, path, f, T, peak, t) {
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(path.bus);
  if (T.room > 0) {
    const send = ctx.createGain();
    send.gain.value = T.room;
    out.connect(send).connect(path.room);
  }
  const share = T.partials.reduce((a, p) => a + p[1], 0); // the partials share the peak
  let end = t;
  for (const [ratio, lv, df] of T.partials) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * ratio, t);
    const p = (peak * lv) / share;
    const dec = T.decay * df;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, p), t + T.attack); // (linear: an even rise, never a click)
    g.gain.setTargetAtTime(0.0001, t + T.attack, dec);
    o.connect(g).connect(out);
    o.start(t);
    const stop = t + T.attack + dec * 7;
    o.stop(stop);
    end = Math.max(end, stop);
  }
  return { out, end };
}

/**
 * A tone bar struck: `f` Hz, `bar` its index, `vol` 0..1, `tone` 'zacht', 'gewoon' or 'rijk' (core/klank.js TONES).
 * Returns whether it sounded.
 */
export function klankNote(f, { bar = 0, vol = 1, tone = 'gewoon' } = {}) {
  if (!on() || !(f > 0)) return false;
  if (!kpath) kpath = klankPath(ac, master);
  const T = TONES[tone] || TONES.gewoon;
  const t = ac.currentTime + 0.005;
  const plan = planVoice(kvoices, bar, t, KLANK_VOICES);
  for (const k of plan.choke) {
    const v = kvoices[k];
    v.choked = true;
    v.out.gain.cancelScheduledValues(t);
    v.out.gain.setValueAtTime(v.out.gain.value, t);
    v.out.gain.setTargetAtTime(0.0001, t, 0.03); // about 0.1 s: a hand on the bar, never a click
    heard.choked++;
  }
  for (let k = kvoices.length - 1; k >= 0; k--) if (kvoices[k].until <= t || kvoices[k].choked) kvoices.splice(k, 1);
  const peak = klankPeak(plan.ringing, vol, tone);
  const { out, end } = klankVoice(ac, kpath, f, T, peak, t);
  // it counts as ringing (for the cap and the next strike's level) while it is louder than about -26 dB
  kvoices.push({ bar, until: Math.min(end, t + T.attack + T.decay * 3), out, choked: false });
  heard.klank++;
  heard.peak = Math.max(heard.peak, peak);
  heard.most = Math.max(heard.most, kvoices.filter((v) => v.until > t && !v.choked).length);
  return true;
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
