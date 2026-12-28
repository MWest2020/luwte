// The carer's settings, kept on this device only (localStorage; nothing leaves the device). Two levels:
// - the device: which profile is in use, the optional 4-digit pincode for the carer screen (one pincode for the
//   device, not per profile: the mockups' open point) and whether a scene was ever chosen on it (until then the app
//   opens on the picture chooser, so a carer sees every scene);
// - per profile (four anonymous profiles, a symbol each, no names): every sensory and access setting and the scene.
//   These hold for every scene ("Alle scènes"); a scene may have its own value for some of them (`own`, set on the
//   carer screen under "Alleen <scène>"), which then wins for that scene only.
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
/** How Zand answers a finger: each finger draws its own groove, or each touch rakes a few parallel lines. */
export const ZAND_TOOLS = Object.freeze(['vingers', 'hark']);
/** The settings a scene may have its own value for (the rest, such as the switch keys, hold for every scene). */
export const SCENE_KEYS = Object.freeze(['sound', 'volume', 'brightness', 'contrast', 'motion', 'busy', 'access', 'scanSeconds', 'accept', 'debounce', 'session', 'fade']);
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
  zandTool: 'vingers',
});
/** A second press of the same switch within this time (s) is a bounce or a tremor, not a press. */
export const DEBOUNCES = Object.freeze([0.25, 0.5, 1]);
/** How long a switch must stay down before the press counts (s): for a tremor or an accidental brush. */
export const ACCEPTS = Object.freeze([0, 0.3, 0.6]);

const pick = (v, list, d) => (list.includes(v) ? v : d);
const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Number(v))) : d);
const keyOk = (k, d) => (k && typeof k.code === 'string' && k.code && !RESERVED_KEYS.includes(k.code) ? { code: k.code, label: String(k.label || k.code).slice(0, 24) } : { ...d });

/** A profile's settings, every field checked (unknown fields dropped); `own`: each scene's own values, checked too. */
export function cleanProfile(p = {}) {
  const base = cleanFields(p);
  const own = {};
  for (const sc of SCENES) {
    const o = p.own?.[sc];
    if (!o || typeof o !== 'object') continue;
    const keys = SCENE_KEYS.filter((k) => k in o && VALID[k](o[k])); // a damaged value is dropped, never a default
    if (!keys.length) continue;
    const full = cleanFields({ ...base, ...pickKeys(o, keys) });
    own[sc] = pickKeys(full, keys);
  }
  return { ...base, own };
}

const isNum = (v) => v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
/** Whether a scene's own value is a real one (else the scene follows every scene for that setting). */
const VALID = {
  sound: (v) => typeof v === 'boolean',
  volume: isNum,
  brightness: isNum,
  contrast: (v) => CONTRASTS.includes(v),
  motion: (v) => MOTIONS.includes(v),
  busy: (v) => BUSY.includes(v),
  access: (v) => ACCESS.includes(v),
  scanSeconds: isNum,
  accept: (v) => isNum(v) && ACCEPTS.includes(Number(v)),
  debounce: (v) => isNum(v) && DEBOUNCES.includes(Number(v)),
  session: (v) => isNum(v) && LENGTHS.includes(Number(v)),
  fade: (v) => isNum(v) && FADES.includes(Number(v)),
};

const pickKeys = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));

function cleanFields(p = {}) {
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
    zandTool: pick(p.zandTool, ZAND_TOOLS, d.zandTool),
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
  const d = s.device || {};
  // hinted: the one line on how to come back (after the first scene on this device) has been shown
  // hold: how many seconds the carer corner is held (1, or 3 where a player's hand often rests in that corner)
  return { device: { profile: pick(d.profile, PROFILES, PROFILES[0]), pin: pinOk(d.pin), started: d.started === true, hinted: d.hinted === true, hold: d.hold === 3 ? 3 : 1 }, profiles };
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

/** The active profile's settings for every scene ("Alle scènes"), without any scene's own values. */
export function base(state) {
  const { own, ...b } = state.profiles[state.device.profile];
  return b;
}

/** The settings that hold in `scene` (default: the profile's scene): the profile's, with that scene's own values. */
export function effective(state, scene) {
  const p = state.profiles[state.device.profile];
  const { own, ...b } = p;
  return { ...b, ...(own?.[scene ?? p.scene] || {}) };
}

/** The settings in use: the active profile's, in its scene. */
export const current = (state) => effective(state);

/** Which settings `scene` has its own value for (in SCENE_KEYS order). */
export const ownKeys = (state, scene) => SCENE_KEYS.filter((k) => k in (state.profiles[state.device.profile].own?.[scene] || {}));

/**
 * Change the active profile's settings (a new state; the patch is checked). `scope`: 'all' (every scene) or a scene's
 * name: then the patch's SCENE_KEYS become that scene's own values (the rest still holds for every scene).
 */
export function update(state, patch, scope = 'all') {
  const id = state.device.profile;
  const p = state.profiles[id];
  let next;
  // a change for every scene never touches a scene's own values (a slider dragged past one must not end it)
  if (scope === 'all' || !SCENES.includes(scope)) next = { ...p, ...patch, own: p.own };
  else {
    const mine = {};
    const rest = {};
    for (const [k, v] of Object.entries(patch)) (SCENE_KEYS.includes(k) ? mine : rest)[k] = v;
    const o = { ...(p.own?.[scope] || {}), ...mine };
    // set back to every scene's value: the scene follows every scene again for that setting (no stuck mark)
    const b = cleanFields({ ...p, ...rest });
    const c = cleanFields({ ...p, ...rest, ...o });
    for (const k of Object.keys(mine)) if (JSON.stringify(c[k]) === JSON.stringify(b[k])) delete o[k];
    next = { ...p, ...rest, own: { ...p.own, [scope]: o } };
  }
  return { ...state, profiles: { ...state.profiles, [id]: cleanProfile(next) } };
}

/** Alles stil: no sound and no motion, for every scene and in every scene's own values (what plays now is still). */
export function allStill(state) {
  const id = state.device.profile;
  const p = state.profiles[id];
  const own = {};
  for (const [sc, o] of Object.entries(p.own || {})) {
    // a scene's own sound and motion go: every scene is silent and still now (no marks left saying so)
    const { sound, motion, ...rest } = o;
    own[sc] = rest;
  }
  return { ...state, profiles: { ...state.profiles, [id]: cleanProfile({ ...p, sound: false, motion: 'stil', own }) } };
}

/** Sound and motion as they are now, every scene's and each scene's own (for Alles stil's undo). */
export function stillOf(state) {
  const p = state.profiles[state.device.profile];
  const own = {};
  for (const [sc, o] of Object.entries(p.own || {})) own[sc] = pickKeys(o, ['sound', 'motion'].filter((k) => k in o));
  return { sound: p.sound, motion: p.motion, own };
}

/** Put back sound and motion from `still` (stillOf); every other setting stays as it is now. */
export function restoreStill(state, still) {
  const id = state.device.profile;
  const p = state.profiles[id];
  const own = {};
  for (const sc of SCENES) {
    const o = { ...(p.own?.[sc] || {}) };
    delete o.sound;
    delete o.motion;
    own[sc] = { ...o, ...(still.own?.[sc] || {}) };
  }
  return { ...state, profiles: { ...state.profiles, [id]: cleanProfile({ ...p, sound: still.sound, motion: still.motion, own }) } };
}

/** `scene` follows every scene's settings again (or only for `keys`). */
export function clearOwn(state, scene, keys = null) {
  const id = state.device.profile;
  const p = state.profiles[id];
  const o = { ...(p.own?.[scene] || {}) };
  for (const k of keys || Object.keys(o)) delete o[k];
  return { ...state, profiles: { ...state.profiles, [id]: cleanProfile({ ...p, own: { ...p.own, [scene]: o } }) } };
}

export function useProfile(state, id) {
  return PROFILES.includes(id) ? { ...state, device: { ...state.device, profile: id } } : state;
}

/** The device's pincode: four digits, or '' for none. */
export function setPin(state, pin) {
  return { ...state, device: { ...state.device, pin: pinOk(pin) } };
}

/** How long the carer corner is held on this device: 1 s, or 3 s. */
export function setHold(state, seconds) {
  return { ...state, device: { ...state.device, hold: seconds === 3 ? 3 : 1 } };
}

/** A scene was chosen on this device (the first-run chooser is done). */
export function setStarted(state) {
  return { ...state, device: { ...state.device, started: true } };
}

/** The one line on how to come back has been shown on this device. */
export function setHinted(state) {
  return { ...state, device: { ...state.device, hinted: true } };
}

/** Whether the app opens on the picture chooser: on a new device, or when the profile asks for it. */
export const opensChooser = (state) => !state.device.started || current(state).start === 'kiezen';

export const pinMatches = (state, typed) => !state.device.pin || state.device.pin === String(typed);

/** Beweging as numbers for the scenes: reduced (nothing travels) and a speed factor. */
export function motionOf(motion, prefersReduced = false) {
  if (prefersReduced || motion === 'stil') return { reduced: true, speed: 0 };
  return { reduced: false, speed: motion === 'normaal' ? 1 : 0.6 };
}
