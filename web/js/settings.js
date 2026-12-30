// The carer's settings, kept on this device only (localStorage; nothing leaves the device). Two levels:
// - the device: which profile is in use, the optional 4-digit pincode for the carer screen (one pincode for the
//   device, not per profile: the mockups' open point) and whether a scene was ever chosen on it (until then the app
//   opens on the picture chooser, so a carer sees every scene);
// - per profile (four anonymous profiles, a symbol each, no names): every sensory and access setting and the scene, the
//   touch sensitivity (v4: how long a touch must stay, repeats ignored, how far a touch may slide while it waits, large
//   contacts ignored) and the sequence (v4: up to five steps, a scene and a length each).
//   These hold for every scene ("Alle scènes"); a scene may have its own value for some of them (`own`, set on the
//   carer screen under "Alleen <scène>"), which then wins for that scene only.
// Every value read back is checked and clamped, so a damaged or old store never breaks the play screen. Pure apart
// from the `storage` passed in; tests/unit/logic.test.mjs.
import { clampScan, SCAN_DEFAULT } from './scan.js';
import { LENGTHS, FADES } from './session.js';

export const KEY = 'luwte.v1';
export const PROFILES = Object.freeze(['maan', 'blad', 'golf', 'steen']);
export const SCENES = Object.freeze(['water', 'zand', 'licht', 'wind', 'klank', 'strooien', 'geluiden']);
/**
 * The scenes that are activities (from Bazibo's games, in Luwte's style): Klank (tone bars to play), Strooien (soft sand
 * poured from the hands), Geluiden (animals that call when touched).
 */
export const ACTIVITIES = Object.freeze(['klank', 'strooien', 'geluiden']);
/** What the app opens with: straight into the profile's scene, or the picture chooser first (the player picks). */
export const STARTS = Object.freeze(['scene', 'kiezen']);
export const ACCESS = Object.freeze(['geen', 'schakelaar', 'twee', 'toetsenbord']);
export const CONTRASTS = Object.freeze(['normaal', 'hoog']);
export const MOTIONS = Object.freeze(['stil', 'langzaam', 'normaal']);
export const BUSY = Object.freeze(['weinig', 'meer']);
export const BRIGHT_MIN = 0.5;
/** The scene's colours (v4): grey (black and white), muted, the scene's own, or richer. Never flashes in any of them. */
export const PALETTES = Object.freeze(['grijs', 'gedempt', 'kleur', 'rijk']);
/** The carer screen's language (the play screen has no words): '' follows the device. */
export const LANGS = Object.freeze(['nl', 'en']);
/** How Zand answers a finger: each finger draws its own groove, or each touch rakes a few parallel lines. */
export const ZAND_TOOLS = Object.freeze(['vingers', 'hark']);
/** The settings a scene may have its own value for (the rest, such as the switch keys, hold for every scene). */
export const SCENE_KEYS = Object.freeze(['sound', 'volume', 'brightness', 'contrast', 'palette', 'motion', 'busy', 'access', 'scanSeconds', 'accept', 'debounce', 'session', 'fade']);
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
  palette: 'kleur',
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
  tapMin: 0,
  repeatGap: 0.25,
  slide: 40,
  ignoreBig: false,
  seq: { on: false, strip: true, steps: [] },
  preset: '', // the preset the carer chose last for this profile ('' never: the profile began at Gewoon)
});

// ---------- touch sensitivity (v4) ----------
// What a touch screen can tell: how long a contact stays, how soon it comes again, how far it slides and (on tablets
// that report it, mostly Android; an iPad reports 1) how large it is. Not how hard it presses: a finger gives no real
// pressure. So "too hard" becomes a large or long contact, "not hard enough" a contact too short.
/** s: a touch answers only once it has stayed this long (lifted sooner: nothing); then it answers where it is now. */
export const TAP_MINS = Object.freeze([0, 0.1, 0.2, 0.35, 0.6]);
/** s: a touch that comes back within this time, near where one lifted, is the same touch (no new answer). */
export const REPEAT_GAPS = Object.freeze([0.25, 0.5, 1, 1.5]);
/** CSS px: how near a touch must come back to where one lifted to be that touch again (a repeat, not a new one). */
export const SLIDES = Object.freeze([40, 60, 80, 100, 120]);
/**
 * The one slider: five steps from "every touch counts" to "only a calm, deliberate touch counts". Ignoring large
 * contacts is a switch of its own (a player who plays with a flat hand must never be silenced by the slider).
 */
export const TOUCH_LEVELS = Object.freeze([
  { tapMin: 0, repeatGap: 0.25, slide: 40 },
  { tapMin: 0.1, repeatGap: 0.5, slide: 60 },
  { tapMin: 0.2, repeatGap: 0.5, slide: 80 },
  { tapMin: 0.35, repeatGap: 1, slide: 100 },
  { tapMin: 0.6, repeatGap: 1.5, slide: 120 },
].map(Object.freeze));
export const TOUCH_KEYS = Object.freeze(['tapMin', 'repeatGap', 'slide']);
/** The slider's step for these values, or -1 when the carer set them apart ("Uitgebreid"). */
export const touchLevel = (c) => TOUCH_LEVELS.findIndex((l) => TOUCH_KEYS.every((k) => l[k] === c[k]));

// ---------- the sequence (v4) ----------
/** A sequence has at most this many steps. */
export const SEQ_MAX = 5;
/** Minutes a step may last. */
export const SEQ_MINUTES = Object.freeze([2, 5, 10, 15, 20]);

/** A sequence, checked: { on, strip (the picture strip shown to the player), steps: [{ scene, min }] }. */
export function cleanSeq(q) {
  const steps = (Array.isArray(q?.steps) ? q.steps : [])
    .filter((x) => x && SCENES.includes(x.scene))
    .slice(0, SEQ_MAX)
    .map((x) => ({ scene: x.scene, min: pick(Number(x.min), SEQ_MINUTES, 5) }));
  return { on: q?.on === true && steps.length > 0, strip: q?.strip !== false, steps };
}

// ---------- presets (v4) ----------
/** One tap on the carer screen: few stimuli, Luwte's own calm start, or more. Contrast (a matter of sight) is kept. */
export const PRESETS = Object.freeze({
  arm: Object.freeze({ sound: true, volume: 0.2, brightness: 0.7, palette: 'grijs', motion: 'stil', busy: 'weinig' }),
  gewoon: Object.freeze({ sound: true, volume: DEFAULTS.volume, brightness: DEFAULTS.brightness, palette: 'kleur', motion: DEFAULTS.motion, busy: DEFAULTS.busy }),
  rijk: Object.freeze({ sound: true, volume: 0.65, brightness: 1, palette: 'rijk', motion: 'normaal', busy: 'meer' }),
});
export const PRESET_KEYS = Object.freeze(Object.keys(PRESETS.arm));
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
  palette: (v) => PALETTES.includes(v),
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
    palette: pick(p.palette, PALETTES, d.palette),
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
    tapMin: pick(Number(p.tapMin), TAP_MINS, d.tapMin),
    repeatGap: pick(Number(p.repeatGap), REPEAT_GAPS, d.repeatGap),
    slide: pick(Number(p.slide), SLIDES, d.slide),
    ignoreBig: p.ignoreBig === true,
    seq: cleanSeq(p.seq),
    preset: typeof p.preset === 'string' && Object.hasOwn(PRESETS, p.preset) ? p.preset : '',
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
  // lang: the carer screen's language ('' follows the device); setup: the three-step setup was done or skipped
  return {
    device: { profile: pick(d.profile, PROFILES, PROFILES[0]), pin: pinOk(d.pin), started: d.started === true, hinted: d.hinted === true, hold: d.hold === 3 ? 3 : 1, lang: pick(d.lang, LANGS, ''), setup: d.setup === true },
    profiles,
  };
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

/** Whether the app opens on the picture chooser: on a new device, or when the profile asks for it (not with a sequence: then every start is its first step). */
export const opensChooser = (state) => !base(state).seq.on && (!state.device.started || current(state).start === 'kiezen');

/** The carer screen's language: the device's choice, else the browser's ('nl' for Dutch, English otherwise). */
export const langOf = (state, nav = 'nl') => state.device.lang || (/^nl\b/i.test(String(nav)) ? 'nl' : 'en');

export function setLang(state, lang) {
  return { ...state, device: { ...state.device, lang: pick(lang, LANGS, '') } };
}

/** The three-step setup was done (or skipped) on this device. */
export function setSetup(state) {
  return { ...state, device: { ...state.device, setup: true } };
}

/** The slider's step: all four touch values at once (for every scene of the active profile). */
export function setTouchLevel(state, i) {
  const l = TOUCH_LEVELS[Math.max(0, Math.min(TOUCH_LEVELS.length - 1, Math.round(Number(i) || 0)))];
  return update(state, { ...l });
}

/** The active profile's sequence, changed (checked). */
export function setSeq(state, q) {
  return update(state, { seq: { ...base(state).seq, ...q } });
}

/**
 * A preset (PRESETS) for every scene of the active profile: its values hold everywhere, so the scenes' own values for
 * those settings go (no scene stays bright under Prikkelarm).
 */
export function applyPreset(state, name) {
  const pr = PRESETS[name];
  if (!pr) return state;
  const id = state.device.profile;
  const p = state.profiles[id];
  const own = {};
  for (const [sc, o] of Object.entries(p.own || {})) own[sc] = Object.fromEntries(Object.entries(o).filter(([k]) => !PRESET_KEYS.includes(k)));
  return { ...state, profiles: { ...state.profiles, [id]: cleanProfile({ ...p, ...pr, own, preset: name }) } };
}

/**
 * The preset "Instellingen terug" goes back to: the one the carer chose last for this profile, else the one it is at
 * now, else Gewoon (where every profile begins).
 */
export function presetTarget(state) {
  const p = state.profiles[state.device.profile];
  return p.preset || presetOf(state) || nearestPreset(p);
}

/**
 * The preset a profile lies nearest to (a profile from before 0.7 does not know which one the carer chose): the one
 * with the most of its stimuli values; a tie goes to the calmer one (Prikkelarm, then Gewoon), never up.
 */
export function nearestPreset(p) {
  let best = 'gewoon';
  let most = -1;
  for (const name of ['arm', 'gewoon', 'rijk']) {
    const n = PRESET_KEYS.filter((k) => p[k] === PRESETS[name][k]).length;
    if (n > most) (most = n), (best = name);
  }
  return best;
}

/**
 * "Instellingen terug naar <preset>" (behind a second tap): the profile's stimuli back to its preset (presetTarget),
 * in every scene (a scene's own values for those settings go, as with the preset's own button). What is about the
 * person and not about stimuli stays, also where a scene has its own: contrast (sight), the way they play (touch,
 * switches, keys, the scan's pace), the sequence, the start, the session's length and fade, the language, the pincode.
 */
export function resetToPreset(state) {
  return applyPreset(state, presetTarget(state));
}

/** Which preset the active profile is at now (every scene, no scene's own value for a preset's settings), or ''. */
export function presetOf(state) {
  const p = state.profiles[state.device.profile];
  if (Object.values(p.own || {}).some((o) => PRESET_KEYS.some((k) => k in o))) return '';
  return Object.keys(PRESETS).find((n) => PRESET_KEYS.every((k) => p[k] === PRESETS[n][k])) || '';
}

export const pinMatches = (state, typed) => !state.device.pin || state.device.pin === String(typed);

/** Beweging as numbers for the scenes: reduced (nothing travels) and a speed factor. */
export function motionOf(motion, prefersReduced = false) {
  if (prefersReduced || motion === 'stil') return { reduced: true, speed: 0 };
  return { reduced: false, speed: motion === 'normaal' ? 1 : 0.6 };
}
