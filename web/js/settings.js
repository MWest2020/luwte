// The carer's settings, kept on this device only (localStorage; nothing leaves the device). Two levels:
// - the device: which profile is in use, the optional 4-digit pincode for the carer screen (one pincode for the
//   device, not per profile: the mockups' open point) and whether a scene was ever chosen on it (until then the app
//   opens on the picture chooser, so a carer sees every scene);
// - per profile (four anonymous profiles, a symbol each, no names): every sensory and access setting and the scene.
// Every value read back is checked and clamped, so a damaged or old store never breaks the play screen. Pure apart
// from the `storage` passed in; tests/unit/logic.test.mjs.
import { clampScan, SCAN_DEFAULT } from './scan.js';
import { LENGTHS, FADES } from './session.js';

export const KEY = 'luwte.v1';
export const PROFILES = Object.freeze(['maan', 'blad', 'golf', 'steen']);
export const SCENES = Object.freeze(['water', 'zand', 'licht', 'wind']);
/** What the app opens with: straight into the profile's scene, or the picture chooser first (the player picks). */
export const STARTS = Object.freeze(['scene', 'kiezen']);
export const ACCESS = Object.freeze(['geen', 'schakelaar', 'twee', 'toetsenbord']);
export const CONTRASTS = Object.freeze(['normaal', 'hoog']);
export const MOTIONS = Object.freeze(['stil', 'langzaam', 'normaal']);
export const BUSY = Object.freeze(['weinig', 'meer']);
export const BRIGHT_MIN = 0.5;
/** Keys a switch may not use: the carer's Escape hold, and Tab (focus). */
export const RESERVED_KEYS = Object.freeze(['Escape', 'Tab']);
/** Keys that are never a switch on their own (a modifier is pressed with something else). */
export const MODIFIER_KEYS = Object.freeze(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Fn']);

/** The calm end: soft, dimmed, slow, few things; contrast starts at normal (low vision; design-v0 principle 6). */
export const DEFAULTS = Object.freeze({
  scene: 'water',
  start: 'scene',
  sound: true,
  volume: 0.4,
  brightness: 0.85,
  contrast: 'normaal',
  motion: 'langzaam',
  busy: 'weinig',
  access: 'geen',
  scanSeconds: SCAN_DEFAULT,
  key1: { code: 'Space', label: 'Spatie' },
  key2: { code: 'Enter', label: 'Enter' },
  session: 20,
  fade: 60,
  accept: 0,
  debounce: 0.25,
});
/** A second press of the same switch within this time (s) is a bounce or a tremor, not a press. */
export const DEBOUNCES = Object.freeze([0.25, 0.5, 1]);
/** How long a switch must stay down before the press counts (s): for a tremor or an accidental brush. */
export const ACCEPTS = Object.freeze([0, 0.3, 0.6]);

const pick = (v, list, d) => (list.includes(v) ? v : d);
const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Number(v))) : d);
const keyOk = (k, d) => (k && typeof k.code === 'string' && k.code && !RESERVED_KEYS.includes(k.code) ? { code: k.code, label: String(k.label || k.code).slice(0, 24) } : { ...d });

/** A profile's settings, every field checked (unknown fields dropped). */
export function cleanProfile(p = {}) {
  const d = DEFAULTS;
  return {
    scene: pick(p.scene, SCENES, d.scene),
    start: pick(p.start, STARTS, d.start),
    sound: typeof p.sound === 'boolean' ? p.sound : d.sound,
    volume: num(p.volume, 0, 1, d.volume),
    brightness: num(p.brightness, BRIGHT_MIN, 1, d.brightness),
    contrast: pick(p.contrast, CONTRASTS, d.contrast),
    motion: pick(p.motion, MOTIONS, d.motion),
    busy: pick(p.busy, BUSY, d.busy),
    access: pick(p.access, ACCESS, d.access),
    scanSeconds: p.scanSeconds === undefined ? d.scanSeconds : clampScan(p.scanSeconds),
    ...keysOk(keyOk(p.key1, d.key1), keyOk(p.key2, d.key2)),
    session: pick(Number(p.session), LENGTHS, d.session),
    fade: pick(Number(p.fade), FADES, d.fade),
    accept: pick(Number(p.accept), ACCEPTS, d.accept),
    debounce: pick(Number(p.debounce), DEBOUNCES, d.debounce),
  };
}

/** Two switches never share a key (else the second could never be reached): switch 2 falls back to the other default. */
function keysOk(key1, key2) {
  if (key1.code !== key2.code) return { key1, key2 };
  const alt = [DEFAULTS.key2, DEFAULTS.key1].find((k) => k.code !== key1.code);
  return { key1, key2: { ...alt } };
}

/** Whether a key event is this switch key (Android switch interfaces may send key ' ' with an empty code). */
export function isKey(e, k) {
  if (e.code && e.code === k.code) return true;
  if (e.key === k.code) return true;
  if (k.code === 'Space' && e.key === ' ') return true;
  if ((k.code === 'Enter' || k.code === 'NumpadEnter') && e.key === 'Enter') return true;
  return false;
}

const pinOk = (p) => (typeof p === 'string' && /^\d{4}$/.test(p) ? p : '');

/** The whole store: { device: { profile, pin, started }, profiles: { maan: {...}, ... } }. */
export function cleanState(s = {}) {
  const profiles = {};
  for (const id of PROFILES) profiles[id] = cleanProfile(s.profiles?.[id]);
  return { device: { profile: pick(s.device?.profile, PROFILES, PROFILES[0]), pin: pinOk(s.device?.pin), started: s.device?.started === true }, profiles };
}

export function load(storage) {
  try {
    const raw = storage?.getItem(KEY);
    const data = raw ? JSON.parse(raw) : {};
    // a store from before the chooser (no `started`) belongs to a device a carer already set up: not a new device
    if (data && typeof data.device === 'object' && data.device && !('started' in data.device)) data.device.started = true;
    return cleanState(data);
  } catch {
    return cleanState({});
  }
}

export function save(storage, state) {
  try {
    storage?.setItem(KEY, JSON.stringify(cleanState(state)));
    return true;
  } catch {
    return false; // private mode or full: the settings still hold for this visit
  }
}

/** The settings in use: the active profile's. */
export const current = (state) => state.profiles[state.device.profile];

/** Change the active profile's settings (a new state; the patch is checked). */
export function update(state, patch) {
  const id = state.device.profile;
  return { ...state, profiles: { ...state.profiles, [id]: cleanProfile({ ...state.profiles[id], ...patch }) } };
}

export function useProfile(state, id) {
  return PROFILES.includes(id) ? { ...state, device: { ...state.device, profile: id } } : state;
}

/** The device's pincode: four digits, or '' for none. */
export function setPin(state, pin) {
  return { ...state, device: { ...state.device, pin: pinOk(pin) } };
}

/** A scene was chosen on this device (the first-run chooser is done). */
export function setStarted(state) {
  return { ...state, device: { ...state.device, started: true } };
}

/** Whether the app opens on the picture chooser: on a new device, or when the profile asks for it. */
export const opensChooser = (state) => !state.device.started || current(state).start === 'kiezen';

export const pinMatches = (state, typed) => !state.device.pin || state.device.pin === String(typed);

/** Beweging as numbers for the scenes: reduced (nothing travels) and a speed factor. */
export function motionOf(motion, prefersReduced = false) {
  if (prefersReduced || motion === 'stil') return { reduced: true, speed: 0 };
  return { reduced: false, speed: motion === 'normaal' ? 1 : 0.6 };
}
