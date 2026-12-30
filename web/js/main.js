// Luwte's play screen: the scene, the hands, the switch scanning, the carer corner, the session and its gentle end.
// The carer screen's controls are in carer.js, the picture chooser in chooser.js; the models are pure (settings,
// session, scan, touch, core/*).
import * as S from './settings.js';
import { createSession, sessionLevel, finishNow } from './session.js';
import { createScan, scanTick, scanMove, scanActed } from './scan.js';
import { placeTouch, within, handRadius, centre, PALM, MAX_TOUCHES } from './touch.js';
import * as audio from './audio.js';
import { createWater } from './scenes/water.js';
import { createZand } from './scenes/zand.js';
import { createLicht } from './scenes/licht.js';
import { createWind } from './scenes/wind.js';
import { createKlank } from './scenes/klank.js';
import { createStrooien } from './scenes/strooien.js';
import { createGeluiden } from './scenes/geluiden.js';
import { createCarer, sceneName as nameOf } from './carer.js';
import { createChooser } from './chooser.js';
import { t, setLang, applyDom } from './i18n.js';
import { gateOf, onDown, onWaitMove, repeatOf, isLarge } from './gate.js';
import { createRun, tickRun, stopRun, nextStep, extendStep, fractionAt, reshapeRun, seqSig } from './seq.js';

const $ = (s) => document.querySelector(s);
const TEST = new URLSearchParams(location.search).has('test');
// The carer's hold on the corner (and on Escape). One second since v3 (Mark, 28 Dec 2026: "1 seconde indrukken is
// voldoende"); what keeps a player from leaving by accident is in docs/prototype-v3.md (the corner hold).
// A carer can set three seconds for a device whose player opens the carer screen by accident (Dit apparaat).
const holdMs = () => (state.device.hold === 3 ? 3000 : 1000);
const holdWords = () => t(state.device.hold === 3 ? 'hold.3' : 'hold.1');
const holdHintFrom = () => (state.device.hold === 3 ? 1400 : 650); // ms: a corner press let go after this long (and before the hold's time) is someone looking for the way in
const SCENE_PIXELS = 440000; // the moving layer's canvas pixels at most (a cheap tablet keeps its frames)
const PIN_IDLE = 30000; // ms: the pincode screen goes back to play by itself

const store = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();
let state = S.load(store);
setLang(S.langOf(state, navigator.language));
applyDom();
// v4: a sequence run (seq.js), when the profile has a sequence: it decides the scene that plays
let run = null;
/** The scene that plays: the sequence's step (its last one through the end), else the profile's. */
const sceneName = () => (run ? run.steps[run.i].scene : S.base(state).scene);
// the settings in use: the scene's (every scene's, with its own values); over the picture chooser every scene's
const cur = () => (chooser?.isOpen() ? S.base(state) : { ...S.effective(state, sceneName()), scene: sceneName() });
const prefersReduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const play = $('#play');
const stage = $('#stage');
const base = $('#base');
const fx = $('#fx');
const top = $('#top');
const under = $('#under');
const over = $('#over');
const above = $('#above');
const glow = $('#glow');
const scanEl = $('#scan');
const dim = $('#dim');
const veil = $('#veil');
const corner = $('#corner');

const scenes = { water: createWater(), zand: createZand(), licht: createLicht(), wind: createWind(), klank: createKlank(), strooien: createStrooien(), geluiden: createGeluiden() };
const label = (sc) => t(`aria.${S.SCENES.includes(sc) ? sc : 'water'}`);
let scene = null;
// eslint-disable-next-line prefer-const
let chooser = null;
chooser = createChooser({
  pick,
  say: (w) => ($('#say').textContent = w),
  gate: () => gateOf(S.base(state)),
  paused: () => !carerShut() || document.visibilityState === 'hidden',
  // a touch on the chooser arms the back-button guard and the sound, as a touch on a scene does
  touched: () => {
    audio.unlock();
    guardBack();
  },
});
let size = { w: 0, h: 0, dpr: 1 };
let clockSkip = 0; // test hook: time jumps forward
const now = () => performance.now() + clockSkip;
let session = null;
/** A new session: the profile's length, or open while a sequence runs (its last step's end starts the fade). */
const newSession = () => createSession(run && !run.done ? 0 : cur().session, cur().fade, now());
let shown = 1; // the level on screen, easing to the session's (no jumps, also when the carer adds time)
let scan = null;
const lastSwitch = { key1: -Infinity, key2: -Infinity, kb: -Infinity }; // per switch: a bounce of one never eats the other
let sceneSig = ''; // what the scene was built with: a carer visit that changes none of it keeps the player's sand
let audioLevel = -1;
let cornerLift = 1;
const CARER_IDLE = 5 * 60000; // ms: a carer screen left open goes back to play (its buttons are within a player's reach)
let carerIdle = 0;
const hands = new Map(); // hand id -> { id, x, y, big, t, pts: Map(pointerId -> {x, y}) }: a finger, or a palm or fist
const pointerHand = new Map(); // pointerId -> hand id (null: a silent touch past Drukte's number)
let handSeq = 0; // hand ids: a browser may give a released pointer's id to a new one
const lifted = []; // fingers just lifted that answered: { x, y, t, hand } (a tremor's bounce comes back to the same place)
// v4, the profile's touch sensitivity (gate.js): a touch that must stay a while first waits (WAIT), and one the carer's
// rules leave out (a large contact, a brush that slid) never answers (OFF). A finger back on the glass within the
// repeat time, near where one lifted, is the same touch (at least 250 ms and 40 px, as before v4).
const WAIT = 'wait';
const OFF = 'off';
const TURN = 'turn'; // a touch during the change between two steps: only its light, until the new scene comes up
const waiting = new Map(); // pointerId -> { x0, y0, x, y, big, timer }
const gate = () => gateOf(S.base(state));
let raf = 0;
let lastT = 0;
let wasEnded = false;
const frames = [];
const costs = [];

// ---------- applying the settings ----------

function motion() {
  const m = S.motionOf(cur().motion, prefersReduced());
  if (m.reduced) return m;
  // the gentle end: everything slows with the fade, and is still once it has ended
  if (sessionLevel(session, now()).phase === 'ended' && shown < 0.02) return { reduced: true, speed: 0 };
  // (`fade`: how much of that is the session's end, for what must not crawl at the carer's Langzaam but must slow at the end)
  return { reduced: false, speed: m.speed * Math.max(0.1, shown), fade: Math.max(0.1, shown) };
}

function applyLook() {
  const c = cur();
  document.body.classList.toggle('hc', c.contrast === 'hoog');
  document.body.dataset.palette = c.palette; // the scene's colours (app.css: a filter over the stage, never a flash)
  document.body.classList.toggle('still', S.motionOf(c.motion, prefersReduced()).reduced); // the chooser's glides too
  dim.style.opacity = String(Math.round((1 - c.brightness) * 100) / 100);
  // the scan ring lies above the dimming (its contrast must hold at every brightness) but its light dims with it
  cornerLift = 0.6 + 0.4 * ((c.brightness - S.BRIGHT_MIN) / (1 - S.BRIGHT_MIN));
  corner.style.opacity = String(Math.round((0.45 + 0.55 * shown) * cornerLift * 100) / 100);
  scanEl.style.setProperty('--lift', String(Math.round((0.55 + 0.45 * ((c.brightness - S.BRIGHT_MIN) / (1 - S.BRIGHT_MIN))) * 100) / 100));
  play.dataset.scene = c.scene;
  // the corner's hold: its time in the words for the carer, and the pace at which the bracket grows
  corner.style.setProperty('--hold', `${Math.round(holdMs() * 0.95)}ms`);
  $('.k-hint').textContent = t('k.hint', { h: holdWords() });
  scene?.configure?.(c);
  // the chooser dims with the carer's brightness too (its ring stays light)
  $('#kiezen').style.setProperty('--dim', String(Math.round((1 - c.brightness) * 100) / 100));
  stage.setAttribute('aria-label', label(c.scene));
}

function soundLevel() {
  const c = cur();
  return c.sound && carerShut() ? c.volume * shown * turnGain : 0; // softer while one step turns into the next
}

/** The sound's level, passed on only when it changed (not 60 automation events a second). */
function setAudio() {
  const v = Math.round(soundLevel() * 200) / 200;
  if (v !== audioLevel) {
    audioLevel = v;
    audio.setLevel(v);
  }
}

/** Show a scene. A new one (another scene, contrast, busyness or profile) starts fresh; else the player's sand stays. */
function useScene(name, fresh = true) {
  const c = cur();
  // (Zand has no busyness, and Strooien keeps its sand through it: only new pours take the new colours; a scene may add
  // what else makes it new: Geluiden's set of animals follows the preset)
  const sig = [name, c.contrast, name === 'zand' || name === 'strooien' ? '' : c.busy, state.device.profile, scenes[name]?.sigOf?.(c) ?? ''].join('|');
  if (!fresh && sig === sceneSig && scene) {
    newScan();
    applyLook();
    return;
  }
  sceneSig = sig;
  scene = scenes[name] || scenes.water;
  scene.reset?.(); // (a scene that keeps what the player made across a resize starts empty here: Strooien's sand)
  scene.configure?.(c);
  scene.quiet?.(ended());
  wasEnded = ended();
  layout(true);
}

function newScan() {
  const c = cur();
  const same = scan && c.access !== 'geen' && scan.auto === (c.access === 'schakelaar') && scan.step === c.scanSeconds && scan.n === scene.zones().length;
  if (!same) scan = c.access === 'geen' ? null : createScan(scene.zones().length, c.scanSeconds, c.access === 'schakelaar');
  placeScan(true);
}

function layout(force = false) {
  const r = stage.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const same = Math.abs(r.width - size.w) < 1 && Math.abs(r.height - size.h) < 1 && dpr === size.dpr;
  if (same && !force) return;
  size = { w: r.width, h: r.height, dpr };
  letGo();
  clearHalos();
  above.replaceChildren(); // whatever the scene before laid over the banks (Water's reeds, Wind's dragonfly)
  const c = cur();
  // the still layers and the moving one at most one canvas pixel per CSS pixel (soft scenes need no more, and a cheap
  // tablet composites three layers every frame: measured with tools/luwte-fps.py, device pixels halved the frame rate)
  const ks = Math.min(1, dpr);
  for (const cv of [base, top]) {
    cv.width = Math.round(r.width * ks);
    cv.height = Math.round(r.height * ks);
  }
  const k = Math.min(dpr, Math.sqrt(SCENE_PIXELS / Math.max(1, r.width * r.height)));
  fx.style.top = ''; // a scene may lay its moving layer over part of the screen only (Wind: the grass band)
  fx.style.transform = ''; // or glide it (Strooien: its sand sinking as one body)
  fx.style.height = '';
  if (!scene.pixelGrid) {
    fx.width = Math.round(r.width * k);
    fx.height = Math.round(r.height * k);
  }
  scene.resize(r.width, r.height, {
    busy: c.busy, contrast: c.contrast, base, fx, top, under, over, above, baseScale: ks, fxScale: k, spriteScale: dpr,
    // (a scene whose zone is known only later, Geluiden's picture once loaded: the ring goes round it at once)
    zonesChanged: (i) => scan && scan.i === i && placeScan(true),
  });
  scan = null;
  newScan();
  scene.draw(fx.getContext('2d'), motion());
  schedule();
}

// ---------- the scan ring ----------

function placeScan(jump = false) {
  if (!scan) {
    scanEl.hidden = true;
    return;
  }
  const z = scene.zones()[scan.i];
  scanEl.hidden = false;
  // the glide takes at most a quarter of a step, so the ring is never between two places when a press comes
  scanEl.style.transitionDuration = `${Math.min(0.9, scan.step * 0.25).toFixed(2)}s`;
  scanEl.classList.toggle('resting', !!scan.resting);
  const still = jump || motion().reduced;
  scanEl.classList.toggle('still', still);
  if (still) {
    // nothing travels: the ring fades in at its new place
    scanEl.style.animation = 'none';
    void scanEl.offsetWidth;
    scanEl.style.animation = '';
  }
  stripLook();
  scanEl.style.width = `${2 * z.r}px`;
  scanEl.style.height = `${2 * z.r}px`;
  scanEl.style.transform = `translate(${Math.round(z.x - z.r)}px, ${Math.round(z.y - z.r)}px)`;
}

function sound(ev) {
  if (!ev) return;
  // Klank: a tone bar, its own voice (every finger its own note: no gap between two, a cap on the voices, audio.js)
  if (ev.klank) return void audio.klankNote(ev.klank.f, ev.klank);
  // Geluiden: an animal's recorded call (one voice per animal, at most three at once, audio.js)
  if (ev.call) return void audio.call(ev.call.name, ev.call);
  // the sand's breath (or the wind's) first, the note a moment later (two sounds at the same instant: the calm limiter
  // drops one)
  if (ev.shh) audio.shh(ev.shh);
  if (ev.breeze) audio.breeze(ev.breeze);
  if (ev.note !== undefined) {
    const note = () => audio.calmNote(ev.note, ev.vol ?? 0.5, ev.dur);
    if (ev.shh || ev.breeze) setTimeout(note, 90);
    else note();
  }
}

// ---------- hands ----------

const ended = () => sessionLevel(session, now()).phase === 'ended' && shown < 0.05;

function pointOf(e) {
  const r = stage.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function letGo() {
  audio.pour(0); // (Strooien: the hands that poured are let go, so is their hiss)
  for (const h of hands.values()) haloEnd(h);
  hands.clear();
  pointerHand.clear();
  for (const w of waiting.values()) clearTimeout(w.timer);
  waiting.clear();
}
/** A light under a touch that is not (yet) a hand: one that waits for the carer's touch time, or one during a change. */
const touchLight = (pointerId, x, y, strength) => haloFor(x, y, false, `p${pointerId}`, strength);
const lightOf = (pointerId) => halos.find((q) => q.hand === `p${pointerId}`);
const lightEnd = (pointerId) => haloEnd({ id: `p${pointerId}` });

// ---------- the light under a touch ----------
//
// Every touch that answers gets a soft pool of light where it is, in every scene: it fades in (never a flash), follows
// the hand, and fades out slowly once the hand lifts; a switch press gets one at its zone. It is larger than a
// fingertip, so it shows round the finger. Only opacity changes (the compositor's work): it is there with reduced
// motion too, and much fainter after the session's end.
const HALO = { finger: 190, palm: 300, max: 24, on: 380, near: 26 };
const halos = []; // { el, hand (id or null), t (when it came), off (when it was let go), x, y }
function haloSize(h, big) {
  const d = (big ? HALO.palm : HALO.finger) * Math.max(0.8, Math.min(1.3, Math.min(size.w, size.h) / 800));
  if (h.d === d) return;
  h.d = d;
  h.half = d / 2;
  h.el.style.width = `${d}px`;
  h.el.style.height = `${d}px`;
}
function haloFor(x, y, big, id, strength = 1) {
  // a touch where a light is still fading (steady tapping, a tremor's bounce) takes that light up again: it swells
  // back from where it is, so a tapping hand makes one light that breathes, not a row of lights blinking on
  let h = halos.find((q) => q.hand === null && Math.hypot(q.x - x, q.y - y) < HALO.near && now() - q.off < 1600);
  const again = !!h;
  if (!h) h = halos.find((q) => q.hand === null && now() - q.off > 1700);
  // every light in use and fading: the one fading longest goes to the new touch (a touch is never left without)
  if (!h && halos.length >= HALO.max) h = halos.filter((q) => q.hand === null).sort((a, b) => a.off - b.off)[0];
  if (!h) {
    if (halos.length >= HALO.max) return null;
    const el = document.createElement('i');
    el.className = 'halo';
    glow.appendChild(el);
    h = { el, hand: null, t: 0, off: -Infinity, x: 0, y: 0 };
    halos.push(h);
  }
  clearTimeout(h.timer);
  haloSize(h, big);
  h.hand = id;
  h.t = now();
  haloMove(h, x, y);
  if (!again) {
    // on an element used before, somewhere else: the fade-in starts from nothing (also when that light was still
    // fading: it is put out without a transition first, it never jumps lit to a new place)
    h.el.style.transition = 'none';
    h.el.classList.remove('on');
    void h.el.offsetWidth;
    h.el.style.transition = '';
    void h.el.offsetWidth;
  }
  h.el.style.setProperty('--halo', String(strength));
  h.el.classList.add('on');
  return h;
}
function haloMove(h, x, y) {
  h.x = x;
  h.y = y;
  h.el.style.transform = `translate3d(${(x - h.half).toFixed(1)}px,${(y - h.half).toFixed(1)}px,0)`;
}
/** The hand's light goes: it has been there for at least HALO.on ms (the shortest tap still shows its light). */
function haloEnd(hand) {
  for (const h of halos) {
    if (h.hand !== hand.id) continue;
    h.hand = null;
    h.off = now();
    const wait = Math.max(0, HALO.on - (now() - h.t));
    h.off += wait;
    clearTimeout(h.timer);
    h.timer = setTimeout(() => h.hand === null && h.el.classList.remove('on'), wait);
  }
}
/** A switch press: the light comes at its zone and goes again by itself. */
function haloPulse(x, y, strength) {
  const h = haloFor(x, y, true, `pulse${now()}`, strength);
  if (!h) return;
  const id = h.hand;
  setTimeout(() => haloEnd({ id }), 900);
}
function clearHalos() {
  for (const h of halos) {
    clearTimeout(h.timer);
    h.el.remove();
  }
  halos.length = 0;
}
/** A hand's middle moved without a move of its own (fingers joined or left it, it became a palm): the scene is told. */
function shifted(hand) {
  haloFollow(hand);
  scene.shifted?.(hand);
}
/** A hand's middle or size changed without a move (fingers joined it, it became a palm): its light goes along. */
function haloFollow(hand) {
  const h = haloOf(hand);
  if (!h) return;
  haloSize(h, hand.big);
  haloMove(h, hand.x, hand.y);
}
const haloOf = (hand) => halos.find((q) => q.hand === hand.id);
const haloStrength = () => (ended() ? 0.55 : 1); // (under the dusk veil of the end it is fainter still)

stage.addEventListener('pointerdown', (e) => handDown(e));

/** A touch on the scene (also one on the carer corner: the corner is never a dead patch for a player). */
function handDown(e) {
  e.preventDefault();
  if (chooser.isOpen()) return; // the corner over the chooser: the hidden scene does not answer
  audio.unlock();
  setAudio();
  if (!ended()) wakeLock();
  guardBack();
  const p = pointOf(e);
  const big = isLarge(e.width, e.height);
  // while one step turns into the next, a touch gets its light (above the dusk) and plays once the new scene is up
  // (a contact the carer's rules leave out stays out)
  if (turning && turnEl.dataset.phase !== 'out') {
    if (big && gate().big) return void pointerHand.set(e.pointerId, OFF);
    pointerHand.set(e.pointerId, TURN);
    touchLight(e.pointerId, p.x, p.y, haloStrength());
    return;
  }
  // the carer's touch sensitivity first: a large contact left out, a touch that must stay a while waits for it
  const g = gate();
  const v = onDown(g, { big, repeat: !big && !!repeatOf(lifted, p.x, p.y, now(), g) });
  if (v === 'big') return void pointerHand.set(e.pointerId, OFF);
  if (v === 'wait') {
    const id = e.pointerId;
    const w = { x0: p.x, y0: p.y, x: p.x, y: p.y, big, timer: 0 };
    w.timer = setTimeout(() => {
      if (waiting.get(id) !== w) return;
      waiting.delete(id);
      pointerHand.delete(id);
      lightEnd(id); // (the hand's own light takes it up where it is: it swells, it does not blink)
      if (!chooser.isOpen() && carerShut()) place(id, { x: w.x, y: w.y }, w.big);
    }, g.hold);
    waiting.set(id, w);
    pointerHand.set(id, WAIT);
    // a faint light at once, so the touch is seen while it waits; it grows when the touch counts, fades if not
    touchLight(id, p.x, p.y, 0.3 * haloStrength());
    return;
  }
  place(e.pointerId, p, big);
}

/** A touch that counts, at p: it joins a hand, is a hand of its own, or is the touch that just lifted coming back. */
function place(pointerId, p, big) {
  // every finger answers on its own; a palm or a fist is one hand (touch.js)
  const c = cur();
  const g = gate();
  const at = placeTouch(hands, p.x, p.y, big, { radius: handRadius(size.w, size.h), max: MAX_TOUCHES[c.busy] || MAX_TOUCHES.weinig, oneHand: scene.name === 'zand' && c.zandTool === 'hark' });
  if (at.silent) {
    pointerHand.set(pointerId, null); // past Drukte's number of touches: this one moves nothing
    return;
  }
  if (at.join !== null) {
    // part of a hand already down: no new answer
    const h = hands.get(at.join);
    h.pts.set(pointerId, p);
    pointerHand.set(pointerId, h.id);
    absorb(h, at.absorb);
    if (big || h.pts.size >= 3) h.big = true; // a palm, or three contacts closer than fingertips: a fist
    // the hand's middle moves to its new contacts without drawing a line there
    const m = centre([...h.pts.values()]);
    h.x = m.x;
    h.y = m.y;
    shifted(h);
    schedule();
    return;
  }
  const h = { id: ++handSeq, x: p.x, y: p.y, big, t: now(), pts: new Map([[pointerId, p]]) };
  absorb(h, at.absorb);
  hands.set(h.id, h);
  pointerHand.set(pointerId, h.id);
  // a finger that bounced off the glass and came back (a tremor) goes on as the same touch: no new answer
  const back = repeatOf(lifted, p.x, p.y, now(), g);
  // (the lift stays listed for its whole window, as on the carer's test pad: a third tap of a tremor is a repeat too)
  if (back && !big && !at.absorb.length && !hands.has(back.hand.id)) {
    // it goes on as the lifted touch, with its id and its state (its last ring, its walk), so it answers as it moves
    hands.delete(h.id);
    h.id = back.hand.id;
    hands.set(h.id, h);
    pointerHand.set(pointerId, h.id);
    for (const [k, v] of Object.entries(back.hand)) if (!(k in h)) h[k] = v;
    scene.resume?.(h);
    // further or later than a tremor's bounce (the carer's wider repeat rule): the same touch, but nothing drawn across
    if (now() - back.t >= 250 || Math.hypot(back.x - p.x, back.y - p.y) >= 40) scene.shifted?.(h);
    haloFor(h.x, h.y, h.big, h.id, haloStrength());
    h.bounced = true; // its own lift starts no new window: steady tapping always answers
    schedule();
    return;
  }
  // after the end the scene still answers, very faintly and without a sound: nothing is ever dead to the touch
  scene.quiet?.(ended());
  const ev = scene.down(h);
  haloFor(h.x, h.y, h.big, h.id, haloStrength());
  if (!ended()) sound(ev);
  schedule();
}

/** Hands `ids` become part of hand h (a palm over fingers): they end (scene.up) and their contacts move to h. */
function absorb(h, ids) {
  for (const id of ids) {
    const o = hands.get(id);
    if (!o || o === h) continue;
    for (const [pid, q] of o.pts) {
      h.pts.set(pid, q);
      pointerHand.set(pid, h.id);
    }
    hands.delete(id);
    scene.up(o);
    haloEnd(o);
    h.big = true;
  }
  // the hand's middle moves to all its contacts without drawing a line there
  const m = centre([...h.pts.values()]);
  h.x = m.x;
  h.y = m.y;
}

window.addEventListener('pointermove', (e) => {
  const id = pointerHand.get(e.pointerId);
  if (id === undefined || id === OFF) return;
  if (id === WAIT) return waitMove(e);
  if (id === TURN) {
    if (isLarge(e.width, e.height) && gate().big) {
      pointerHand.set(e.pointerId, OFF);
      lightEnd(e.pointerId);
      return;
    }
    const l = lightOf(e.pointerId);
    const p = pointOf(e);
    if (l) haloMove(l, p.x, p.y);
    return;
  }
  if (id === null) return wakeSilent(e);
  const h = hands.get(id);
  if (!h) return;
  const p = pointOf(e);
  h.pts.set(e.pointerId, p);
  if (!h.big && isLarge(e.width, e.height) && gate().big) {
    // a contact grown to a palm or an arm, where the carer has large contacts left out: this hand ends here
    hands.delete(h.id);
    scene.up(h);
    haloEnd(h);
    for (const pid of h.pts.keys()) pointerHand.set(pid, OFF);
    schedule();
    return;
  }
  if (!h.big && (e.width >= PALM || e.height >= PALM)) {
    // a contact grows as it rests: a palm now, which takes in the fingers round it; its middle moves there without
    // drawing a line
    h.big = true;
    absorb(h, within(hands, p.x, p.y, handRadius(size.w, size.h), h.id));
    const m = centre([...h.pts.values()]);
    h.x = m.x;
    h.y = m.y;
    shifted(h);
    schedule();
    return;
  }
  const c = centre([...h.pts.values()]);
  const dx = c.x - h.x;
  const dy = c.y - h.y;
  if (Math.abs(dx) + Math.abs(dy) < 1) return;
  h.x = c.x;
  h.y = c.y;
  h.t = now();
  const halo = haloOf(h);
  if (halo) haloMove(halo, h.x, h.y);
  const ev = scene.move(h, dx, dy);
  if (!ended()) sound(ev);
  schedule();
});

/** A waiting touch moves: it follows, unless it slid too far or grew too large for the carer's rules (then it is off). */
function waitMove(e) {
  const w = waiting.get(e.pointerId);
  if (!w) return;
  const p = pointOf(e);
  const big = isLarge(e.width, e.height);
  w.x = p.x;
  w.y = p.y;
  w.big = w.big || big;
  const l = lightOf(e.pointerId);
  if (l) haloMove(l, p.x, p.y);
  if (onWaitMove(gate(), w.x0, w.y0, p.x, p.y, big)) {
    clearTimeout(w.timer);
    waiting.delete(e.pointerId);
    pointerHand.set(e.pointerId, OFF);
    lightEnd(e.pointerId);
  }
}

/** A silent touch (past Drukte's number) answers once there is room again: placed as a new touch would be. */
function wakeSilent(e) {
  const c = cur();
  const max = MAX_TOUCHES[c.busy] || MAX_TOUCHES.weinig;
  if (chooser.isOpen() || hands.size >= max) return;
  const p = pointOf(e);
  const big = e.width >= PALM || e.height >= PALM;
  if (big && gate().big) return void pointerHand.set(e.pointerId, OFF);
  const at = placeTouch(hands, p.x, p.y, big, { radius: handRadius(size.w, size.h), max, oneHand: scene.name === 'zand' && c.zandTool === 'hark' });
  if (at.silent) return;
  if (at.join !== null) {
    const h = hands.get(at.join);
    h.pts.set(e.pointerId, p);
    pointerHand.set(e.pointerId, h.id);
    absorb(h, at.absorb);
    shifted(h);
    return;
  }
  const h = { id: ++handSeq, x: p.x, y: p.y, big, t: now(), pts: new Map([[e.pointerId, p]]) };
  absorb(h, at.absorb);
  hands.set(h.id, h);
  pointerHand.set(e.pointerId, h.id);
  scene.quiet?.(ended());
  const ev = scene.down(h);
  haloFor(h.x, h.y, h.big, h.id, haloStrength());
  if (!ended()) sound(ev);
  schedule();
}

function pointerGone(e) {
  const id = pointerHand.get(e.pointerId);
  if (id === undefined) return;
  pointerHand.delete(e.pointerId);
  if (id === WAIT || id === TURN) {
    // lifted before it had stayed long enough (too short, nothing answers), or during a change: its light fades
    clearTimeout(waiting.get(e.pointerId)?.timer);
    waiting.delete(e.pointerId);
    lightEnd(e.pointerId);
    return;
  }
  const h = hands.get(id);
  if (!h) return;
  h.pts.delete(e.pointerId);
  if (!h.pts.size) {
    hands.delete(id);
    scene.up(h);
    haloEnd(h);
    if (!h.big && !h.bounced) {
      lifted.push({ x: h.x, y: h.y, t: now(), hand: h });
      while (lifted.length > 10) lifted.shift();
    }
  } else {
    const c = centre([...h.pts.values()]);
    h.x = c.x;
    h.y = c.y;
    shifted(h);
  }
}
window.addEventListener('pointerup', pointerGone);
window.addEventListener('pointercancel', pointerGone);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- switches and keys ----------

/** The ring that switches and keys move now: the chooser's while it is open, else the scene's. */
const activeScan = () => (chooser.isOpen() ? chooser.scan() : scan);

/** A switch press acts on zone i (the zone the ring was on when the press began). */
function switchAct(i = scan?.i) {
  if (chooser.isOpen()) return chooser.act(i);
  if (turning) return; // a press during the change between two steps waits for the new scene's ring
  if (!scan) return;
  audio.unlock();
  setAudio();
  guardBack();
  wakeLock();
  if (ended()) {
    // after the end a press still answers, very faintly and silently, where the ring last was (as a touch does)
    scene.quiet?.(true);
    scene.act(i, motion());
    pulseZone(i, 0.35);
    schedule();
    return;
  }
  scene.quiet?.(false);
  const wasResting = scan.resting;
  scanActed(scan);
  if (wasResting) placeScan();
  sound(scene.act(i, motion()));
  pulseZone(i, 1);
  say();
  schedule();
}

function pulseZone(i, strength) {
  const zs = scene.zones();
  const z = zs[i % zs.length];
  if (z) haloPulse(z.x, z.y, strength);
}

function switchMove(d) {
  if (chooser.isOpen()) return chooser.move(d);
  if (turning) return;
  if (!scan) return;
  if (ended()) return switchAct(scan.i); // after the end: the same faint answer as any press
  wakeLock();
  scanMove(scan, d);
  placeScan();
  say();
  schedule();
}

let escAt = 0;
let escTimer = 0;
let escOpen = 0;
const accepting = new Map(); // key code -> timer: a press counts once held for the carer's acceptance time
/** Drop switch presses still waiting for their acceptance time (the ring they held moves on again). */
function dropPresses() {
  for (const t of accepting.values()) clearTimeout(t);
  accepting.clear();
  for (const r of [scan, chooser.scan()]) if (r) r.held = false;
}
window.addEventListener('blur', () => {
  clearTimeout(escTimer);
  clearTimeout(escOpen);
  dropPresses();
});
window.addEventListener('keydown', (e) => {
  if (!carerEl.hidden && e.key === 'Escape' && !e.repeat && !e.defaultPrevented) {
    e.preventDefault();
    return backToPlay();
  }
  if (!carerShut()) return;
  if (e.key === 'Escape' || e.code === 'Escape') {
    guardBack();
    // the carer's way in from a keyboard: hold Escape for a second (never leaves full screen)
    e.preventDefault();
    if (!e.repeat) {
      escAt = e.timeStamp;
      clearTimeout(escTimer);
      clearTimeout(escOpen);
      // (one breath before it opens, and the release judged by its own time: as the corner, for a stalled page)
      escTimer = setTimeout(() => (escOpen = setTimeout(openLock, 40)), holdMs());
    }
    return;
  }
  const c = cur();
  const ring = activeScan();
  if (c.access === 'geen' || !ring) return;
  let which = null;
  if (c.access === 'schakelaar') which = S.isKey(e, c.key1) ? 'key1' : null;
  else if (c.access === 'twee') which = S.isKey(e, c.key1) ? 'key1' : S.isKey(e, c.key2) ? 'key2' : null;
  else if (c.access === 'toetsenbord') {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') which = 'next';
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') which = 'prev';
    else if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') which = 'kb';
  }
  if (!which) return;
  e.preventDefault();
  if (e.repeat) return; // a held switch is one press
  guardBack();
  if (which === 'next' || which === 'prev') return switchMove(which === 'next' ? 1 : -1);
  const zone = ring.i; // the zone the player pressed on, even if the ring moves on while the press is accepted
  const run = () => {
    ring.held = false;
    const t = now();
    if (t - lastSwitch[which] < c.debounce * 1000) return; // a bounce or a tremor
    lastSwitch[which] = t;
    if (c.access === 'twee' && which === 'key1') switchMove(1);
    else switchAct(zone);
  };
  const ms = (c.access === 'toetsenbord' ? 0 : c.accept) * 1000;
  if (!ms) return run();
  ring.held = true; // the ring waits while the switch is down
  clearTimeout(accepting.get(e.code || e.key));
  accepting.set(
    e.code || e.key,
    setTimeout(() => {
      accepting.delete(e.code || e.key);
      run();
    }, ms),
  );
});
window.addEventListener('keyup', (e) => {
  if ((e.key === 'Escape' || e.code === 'Escape') && e.timeStamp - escAt < holdMs()) {
    clearTimeout(escTimer);
    clearTimeout(escOpen);
  }
  // let go before the acceptance time: not a press
  const t = accepting.get(e.code || e.key);
  if (t) {
    clearTimeout(t);
    accepting.delete(e.code || e.key);
    const ring = activeScan();
    if (ring) ring.held = false;
  }
});

/** For a screen reader: where the ring is (the play area has no words on screen). */
function say() {
  if (!scan) return;
  $('#say').textContent = t('say.place', { i: scan.i + 1, n: scan.n });
}

// ---------- the carer corner ----------

const CORNER_NEAR = 250; // px: a hand this close to the corner (a palm across it) stops a hold; one further away does not
let holdFrom = { x: 0, y: 0 };
// Every contact on the glass, whatever it is on (the scene, the chooser, a touch past Drukte's number): pointerId ->
// { x, y, big }. The corner's rules look at these, not at the scene's hands: over the chooser there are no hands, and
// a contact is smallest when it lands, so a palm is often only a palm a moment later.
const downs = new Map();
const isBig = (e) => e.width >= PALM || e.height >= PALM;
window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    downs.set(e.pointerId, { x: e.clientX, y: e.clientY, big: isBig(e) });
  },
  true,
);
window.addEventListener(
  'pointermove',
  (e) => {
    const d = downs.get(e.pointerId);
    if (!d) return;
    d.x = e.clientX;
    d.y = e.clientY;
    d.big = d.big || isBig(e);
    // while the corner is held: the holding touch grown to a palm, or wandered off (a drag that starts in the corner
    // is play), or any other contact that has come near the corner, ends the hold
    if (holding === null) return;
    if (e.pointerId === holding ? d.big || Math.hypot(d.x - holdFrom.x, d.y - holdFrom.y) > 40 : handNearCorner(holding)) holdReset();
  },
  true,
);
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => downs.delete(e.pointerId), true);
const forget = () => {
  downs.clear(); // (a tablet that sleeps or switches apps may never say that a finger lifted)
  if (holding !== null) holdReset();
  letGo(); // no hand stays down in the scene, no light stays on
};
window.addEventListener('blur', forget);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && forget());
/** Whether any contact but `pointerId` is on or near the corner (a player's hand: a palm across it, fingers by it). */
function handNearCorner(pointerId) {
  const r = play.getBoundingClientRect();
  const cx = r.right - 56;
  const cy = r.top + 56;
  for (const [id, d] of downs) if (id !== pointerId && Math.hypot(d.x - cx, d.y - cy) < CORNER_NEAR) return true;
  return false;
}
let holdTimers = [];
const HOLD_HINT_GAP = 10 * 60000; // "Houd 1 seconde vast" at most once in ten minutes (the play screen has no words)
let holdHintAt = -Infinity;
let holding = null;
let holdAt = 0;
let holdStamp = 0; // the hold's first event's own time (a stalled page handles events late; their stamps stay true)
function holdStart(e) {
  e.preventDefault();
  e.stopPropagation();
  handDown(e); // the player's touch here answers like anywhere else
  if (holding !== null) return holdReset(); // a second contact in the corner: a hand, not a carer's one finger
  // a resting palm is not a carer's finger: the corner takes one small touch, with no other hand near it
  if (isBig(e) || handNearCorner(e.pointerId)) return;
  holding = e.pointerId;
  holdFrom = { x: e.clientX, y: e.clientY };
  holdAt = performance.now();
  holdStamp = e.timeStamp;
  guardBack();
  corner.setPointerCapture?.(e.pointerId);
  // the bracket grows along both edges for as long as the hold takes (app.css: one even glide)
  corner.dataset.step = '1';
  // when the time is up, one breath more before it opens: on a stalled page the timer may come before a release
  // that is already waiting, and that release then ends the hold first
  holdTimers = [setTimeout(() => holdTimers.push(setTimeout(holdDone, 40)), holdMs())];
}
function holdDone(released = false) {
  // once more, now that the time is up: still one small touch, nothing else near
  const d = downs.get(holding);
  if ((!d && !released) || d?.big || handNearCorner(holding)) return holdReset();
  // the finger is often still on the glass when the screen opens: its release must not press what is now under it
  guardPointer = holding;
  guardAt.x = holdFrom.x;
  guardAt.y = holdFrom.y;
  holdReset();
  openLock();
}
let guardPointer = null;
let guardUntil = 0;
const guardAt = { x: 0, y: 0 };
window.addEventListener(
  'click',
  (e) => {
    const near = Math.hypot(e.clientX - guardAt.x, e.clientY - guardAt.y) < 80;
    if (near && (guardPointer !== null || performance.now() < guardUntil)) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);
const unguard = (e) => {
  if (guardPointer === null || e.pointerId !== guardPointer) return;
  guardPointer = null;
  guardAt.x = e.clientX;
  guardAt.y = e.clientY;
  guardUntil = performance.now() + 400;
};
window.addEventListener('pointerup', unguard, true);
window.addEventListener('pointercancel', unguard, true);
function holdReset() {
  holdTimers.forEach(clearTimeout);
  holdTimers = [];
  holding = null;
  corner.dataset.step = '0';
}
/** Let go: before the hold's time nothing happens; at or after (a busy page may run its timers late) it opens. */
function holdEnd(e) {
  if (holding === null || (e && e.pointerId !== holding)) return;
  if ((e ? e.timeStamp - holdStamp : performance.now() - holdAt) >= holdMs()) {
    // the finger is already up: guard this release's click here (the capturing listener has already run)
    holdDone(true);
    guardPointer = null;
    guardAt.x = e ? e.clientX : guardAt.x;
    guardAt.y = e ? e.clientY : guardAt.y;
    guardUntil = performance.now() + 400;
  } else {
    // let go after a longer press: someone is looking for the way in
    if ((e ? e.timeStamp - holdStamp : performance.now() - holdAt) >= holdHintFrom() && performance.now() - holdHintAt > HOLD_HINT_GAP) {
      holdHintAt = performance.now();
      showBackHint(holdText(), 4000);
    }
    holdReset();
  }
}
corner.addEventListener('pointerdown', holdStart);
// a hand coming down while the corner is held (on the scene or on the chooser): it was not a carer, stop
window.addEventListener('pointerdown', (e) => holding !== null && e.pointerId !== holding && handNearCorner(holding) && holdReset(), true);
corner.addEventListener('pointerup', holdEnd);
// a touch the system took away (a gesture, the screen going off) never opens anything
corner.addEventListener('pointercancel', (e) => holding === e.pointerId && holdReset());
corner.addEventListener('lostpointercapture', (e) => holding === e.pointerId && holdReset());
corner.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- the pincode and the carer screen ----------

const lock = $('#lock');
const carerEl = $('#carer');
const carerShut = () => lock.hidden && carerEl.hidden;
let typed = '';
let pinIdle = 0;
let wrong = 0;
let waitUntil = 0; // after three wrong codes, a short wait (no lockout)

function openLock() {
  if (!carerShut()) return;
  hideBackHint(true);
  dropPresses(); // a switch held at that moment does not act behind the sheet
  letGo();
  if (!state.device.pin) return openCarer('play');
  typed = '';
  showDots();
  endTurn(false); // a change between two steps is done at once behind the sheet
  lock.hidden = false;
  setAudio(); // (after the sheet is shown: the scene is silent behind it)
  play.inert = true;
  syncHeld();
  if (performance.now() < waitUntil) $('#lock-note').textContent = t('lock.wait');
  (lock.querySelector('[data-d="1"]:not(:disabled)') || $('#lock-cancel')).focus();
  armPinIdle();
}

function armPinIdle() {
  clearTimeout(pinIdle);
  pinIdle = setTimeout(backToPlay, PIN_IDLE);
}

function showDots() {
  lock.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i < typed.length));
  $('#lock-count').textContent = typed.length ? t('lock.count', { n: typed.length }) : '';
}

lock.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  armPinIdle();
  if (b.id === 'lock-cancel') return backToPlay();
  if (performance.now() < waitUntil) return;
  if (b.id === 'lock-del') typed = typed.slice(0, -1);
  else if (b.dataset.d && typed.length < 4) typed += b.dataset.d;
  showDots();
  if (typed.length === 4) {
    if (S.pinMatches(state, typed)) {
      wrong = 0;
      lock.hidden = true;
      clearTimeout(pinIdle);
      openCarer('lock');
    } else {
      typed = '';
      const box = lock.querySelector('.lock-box');
      box.classList.remove('wrong');
      void box.offsetWidth;
      box.classList.add('wrong');
      wrong++;
      if (wrong % 3 === 0) {
        waitUntil = performance.now() + 10000;
        $('#lock-note').textContent = t('lock.wrong3');
        lock.querySelectorAll('[data-d], #lock-del').forEach((d) => (d.disabled = true));
        setTimeout(() => {
          lock.querySelectorAll('[data-d], #lock-del').forEach((d) => (d.disabled = false));
          if (!lock.hidden) {
            $('#lock-note').textContent = t('lock.again');
            lock.querySelector('[data-d="1"]').focus();
          }
        }, 10000);
      } else $('#lock-note').textContent = t('lock.wrong');
      setTimeout(showDots, 300);
    }
  }
});
window.addEventListener('keydown', (e) => {
  if (lock.hidden) return;
  if (e.repeat) return; // the Escape held to open this must not close it again
  if (/^\d$/.test(e.key)) lock.querySelector(`[data-d="${e.key}"]`)?.click();
  else if (e.key === 'Backspace') $('#lock-del').click();
  else if (e.key === 'Escape') backToPlay();
});

const carer = createCarer({
  get: () => state,
  set: (next, what) => {
    state = next;
    S.save(store, state);
    applied(what);
  },
  session: () => session,
  // `keep`: the carer chose this session's end (Nu afronden, Nog 10 minuten): leaving the chooser keeps it
  setSession: (s, keep = false) => {
    session = s;
    if (keep) sessionSet = true;
  },
  now,
  resume: () => backToPlay(),
  choose: () => {
    backToPlay();
    showChooser('speler');
  },
  startOver: () => startOver(),
  playing: sceneName,
  run: () => run,
  reduced: prefersReduced,
  // the carer's hands on the sequence that runs (seq.js); the scene follows when play resumes
  stale: () => runStale(),
  runCtl: {
    pause: (on) => run && (run = stopRun(run, now(), 'paused', on)),
    next: () => {
      if (!run) return false;
      run = nextStep(run, now());
      if (run.done) session = finishNow(session, now()); // past the last step: the gentle end, and back to play (carer.js)
      sessionSet = true;
      return run.done;
    },
    more: () => run && (run = extendStep(run, now())),
    restart: () => {
      startRun();
      session = newSession();
      shown = 1;
      sessionSet = true;
    },
    finish: () => run && !run.done && (run = { ...run, left: 0, done: true }),
  },
});

function armCarerIdle() {
  clearTimeout(carerIdle);
  carerIdle = setTimeout(() => !carerEl.hidden && backToPlay(), CARER_IDLE);
}
['pointerdown', 'keydown', 'input'].forEach((ev) => carerEl.addEventListener(ev, () => !carerEl.hidden && armCarerIdle(), true));

let sessionSet = false; // the carer changed the session on this visit (Nu afronden, Nog 10 minuten, the fade)
function openCarer(from = 'play') {
  sessionSet = false;
  const first = !state.device.hinted; // the first visit on this device: the three-step setup opens
  if (!state.device.hinted) {
    // the way in is found: the line on how to come back is not shown again on this device
    state = S.setHinted(state);
    S.save(store, state);
  }
  guardBack();
  armCarerIdle();
  carerEl.dataset.from = from;
  stopLoop();
  letGo();
  endTurn(false);
  carer.open(first);
  carerEl.hidden = false;
  setAudio(); // (after the sheet is shown: the scene is silent behind it)
  play.inert = true;
  syncHeld();
  (carer.wizardOn() ? $('#wiz-title') : $('#carer-title')).focus();
}

/** After a change on the carer screen: what has to follow it now. */
function applied(what) {
  if (what === 'lang') {
    setLang(S.langOf(state, navigator.language));
    applyDom();
  }
  if (what === 'profile') profileRun(); // another profile: its own sequence (where it was, or from its first step)
  if (what === 'seq') {
    seqEdited();
    paintStrip(true);
  }
  applyLook();
  if (what === 'profile' || what === 'session') {
    // the scene's length (also when the carer screen lies over the chooser: the scene picked there comes with it)
    session = newSession();
    if (run?.done) session = finishNow(session, now()); // a profile whose sequence had ended: its gentle end stays
    sessionSet = true;
  }
}

function backToPlay() {
  clearTimeout(pinIdle);
  clearTimeout(carerIdle);
  // from the carer screen over the chooser: the carer has chosen, play starts (a fresh session, unless the carer just
  // set one: Nu afronden, Nog 10 minuten). From the pincode's Terug the chooser stays.
  const fromCarer = !carerEl.hidden;
  // the sequence changed on this visit so that the run cannot go on (turned on or off, the playing step changed): it
  // starts again from its first step
  if (fromCarer && runStale()) {
    startRun();
    session = newSession();
    shown = 1;
    sessionSet = true;
    if (run && chooser.isOpen()) {
      chooser.close();
      state = S.setStarted(state);
      S.save(store, state);
    }
  }
  if (fromCarer && chooser.isOpen()) {
    chooser.close();
    state = S.setStarted(state);
    S.save(store, state);
    if (!sessionSet) {
      session = newSession();
      shown = 1;
    }
  }
  lock.hidden = true;
  carerEl.hidden = true;
  play.inert = false;
  $('#lock-note').textContent = t('lock.note');
  applyLook();
  useScene(cur().scene, false);
  setAudio();
  syncHeld();
  paintStrip(true);
  if (chooser.isOpen()) chooser.focus(); // back on the chooser (the pincode's Terug): focus where it belongs
  else maybeHint();
  schedule();
}

/**
 * Opnieuw beginnen (0.7, the carer's easy reset): what plays ends, and the profile starts as when the app opens. With a
 * sequence: its step 1. Else "Eerst kiezen": the pictures. Else its scene, empty and calm (the sand smooth, no
 * ripples). Always a new session from now (also after the gentle end), the carer screen and the pincode closed. No
 * setting changes (Alles stil stays as the carer set it); nothing to confirm.
 */
function startOver() {
  clearTimeout(pinIdle);
  clearTimeout(carerIdle);
  lock.hidden = true;
  carerEl.hidden = true;
  play.inert = false;
  $('#lock-note').textContent = t('lock.note');
  letGo();
  dropPresses();
  hideBackHint(true);
  if (chooser.isOpen()) chooser.close(false);
  runs.delete(state.device.profile); // (this profile's run is thrown away; another profile's is kept)
  if (S.base(state).seq.on) {
    state = S.setStarted(state);
    S.save(store, state);
  }
  startRun(); // the sequence from step 1, or no run
  session = newSession();
  shown = 1;
  sessionSet = false;
  applyLook();
  useScene(cur().scene, true);
  setAudio();
  syncHeld();
  paintStrip(true);
  if (S.opensChooser(state)) showChooser(state.device.started ? 'speler' : 'eerst');
  else if (cur().access !== 'geen') wakeLock(); // (as a picked scene: a switch player may not touch for a while)
  $('#say').textContent = t('c.over.say');
  overs++;
  schedule();
}
let overs = 0; // how often Opnieuw beginnen was pressed (tests)

// ---------- the loop ----------

const visible = () => document.visibilityState !== 'hidden';
const running = () => carerShut() && visible() && !chooser.isOpen();

function stopLoop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  audio.pour(0); // a steady sound needs the loop to hold it: no loop (a sheet, the chooser, a hidden page), no hiss
}

function schedule() {
  if (raf || !running()) return;
  lastT = performance.now();
  raf = requestAnimationFrame(frame);
}

function frame(t) {
  raf = 0;
  if (!running()) return;
  const t0 = performance.now();
  const real = Math.max(0, (t - lastT) / 1000);
  const dt = Math.min(0.1, real); // the scene's step: a long pause is not a jump
  lastT = t;
  // the session: ease the shown level to the session's (a slow cosine fade, never a jump)
  const lv = sessionLevel(session, now()).level;
  shown += (lv - shown) * Math.min(1, dt * (lv > shown ? 0.6 : 3));
  if (Math.abs(lv - shown) < 0.001) shown = lv;
  // dusk over the scene: light sand needs a little more of it to read as evening
  veil.style.opacity = String(Math.round((1 - shown) * (scene.name === 'zand' ? 0.74 : 0.62) * 1000) / 1000);
  scanEl.style.opacity = turning ? '0' : String(Math.round(shown * 100) / 100); // the ring fades with the session and is gone at the end (and waits out a change)
  stripLook();
  play.classList.toggle('dusk', shown < 0.5); // the corner turns light on the dark end picture, so a carer finds it
  corner.style.opacity = String(Math.round((0.45 + 0.55 * shown) * cornerLift * 100) / 100); // still findable at the end
  if (ended() && shown === 0 && lock_) {
    // the end: let the device sleep again
    lock_.release().catch(() => {});
    lock_ = null;
  }
  setAudio();
  const m = motion();
  // the scene knows whether the session has ended every frame, not only at the next touch (a carer adds time: the
  // breeze comes back by itself; a hand held across the end: its light dims)
  const over_ = ended();
  if (over_ !== wasEnded) {
    wasEnded = over_;
    scene.quiet?.(over_);
    for (const h of halos) if (h.hand !== null) h.el.style.setProperty('--halo', String(haloStrength()));
  }
  let more = scene.step(dt, [...hands.values()], m);
  scene.draw(fx.getContext('2d'), m);
  // Strooien: the steady hiss of pouring sand, as many streams as pour now (none after the end, none in another scene)
  const hum = !over_ && scene.hum ? scene.hum() : null;
  audio.pour(hum ? hum.n : 0, hum ? hum.tone : 'gewoon', !!hum?.ease);
  // a scene's answer that comes later than its touch (Geluiden: a hand that stayed long enough on the next animal)
  // (always taken, so none waits through the end to sound all at once when the carer adds time)
  if (scene.later) for (const ev of scene.later()) if (!over_) sound(ev);
  if (scan && scan.auto && !scan.held && !turning && !ended() && scanTick(scan, Math.min(1, real))) {
    placeScan();
    say();
  }
  costs.push([t, performance.now() - t0]);
  while (costs.length && t - costs[0][0] > 2000) costs.shift();
  frames.push(t);
  while (frames.length && t - frames[0] > 2000) frames.shift();
  const fin = ended() && shown === 0;
  more = more || hands.size > 0 || (!fin && ((scan && scan.auto && !scan.resting) || shown !== lv || lv < 1));
  if (more) raf = requestAnimationFrame(frame);
}

// A still scene sleeps; the session's end must still come: look once a second whether the fade has begun. And the
// sequence: whether its step is over, and its strip.
setInterval(() => {
  seqTick();
  if (!carerEl.hidden) carer.renderRun();
  if (!running() || raf) return;
  const lv = sessionLevel(session, now()).level;
  if (lv !== shown) schedule();
}, 1000);

function stats() {
  const span = frames.length > 1 ? frames[frames.length - 1] - frames[0] : 0;
  const gaps = frames.slice(1).map((x, k) => x - frames[k]).sort((a, b) => a - b);
  const sorted = costs.map((c) => c[1]).sort((a, b) => a - b);
  const q = (a, p) => (a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0);
  return {
    fps: span ? ((frames.length - 1) * 1000) / span : 0,
    frames: frames.length,
    gapP95: q(gaps, 0.95),
    gapMax: gaps.length ? gaps[gaps.length - 1] : 0,
    costAvg: sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0,
    costP95: q(sorted, 0.95),
    costMax: sorted.length ? sorted[sorted.length - 1] : 0,
  };
}

// ---------- the sequence (v4) ----------
//
// The carer's steps, one after another (seq.js): the scene of the step that plays fills the screen; a strip at the
// bottom edge shows every step's picture, and under the one that plays an area that slowly shrinks with its time (no
// digits); done steps go quiet. Between two steps a gentle change: dusk falls (1.2 s), the next step's picture shows
// in the middle (2.2 s), the new scene comes up (1.6 s). Only opacity changes, also with reduced motion; the sound is
// softer meanwhile. The step's time stands still while the carer screen or the pincode is open and while the page is
// hidden. After the last step, the session's gentle end. The strip never takes a touch: the scene answers under it.
const strip = $('#strip');
const turnEl = $('#turn');
let turning = false;
let turnTimers = [];
let stripSig = '';

/** A new run of the profile's sequence (from its first step), or none. */
function startRun() {
  const q = S.base(state).seq;
  run = q.on && q.steps.length ? { ...createRun(q.steps, now()), sig: seqSig(q) } : null;
  runOf = state.device.profile;
  endTurn();
  stripSig = '';
  syncHeld();
  paintStrip(true);
}
// Each profile keeps its own run while the app is open: a carer who looks at another resident's settings and comes
// back takes nothing from the one who plays (a run whose steps changed starts again).
const runs = new Map();
let runOf = '';
function profileRun() {
  if (runOf) runs.set(runOf, run);
  const q = S.base(state).seq;
  const kept = runs.get(state.device.profile);
  if (kept && q.on && kept.sig === seqSig(q)) {
    run = kept;
    runOf = state.device.profile;
    endTurn();
    stripSig = '';
    syncHeld();
    paintStrip(true);
  } else startRun();
}
/** The steps changed on the carer screen: the run goes on from the step that plays when it can (seq.js reshapeRun). */
function seqEdited() {
  const q = S.base(state).seq;
  if (!run || !q.on) return;
  const r = reshapeRun(run, q.steps, now());
  if (r) {
    run = { ...r, sig: seqSig(q) };
    stripSig = '';
  }
}
/** Whether the run is not the profile's sequence as it is now (then play starts it again from step 1). */
const runStale = () => {
  const q = S.base(state).seq;
  return q.on ? !run || run.sig !== seqSig(q) : !!run;
};

/** The step's time runs only while someone can play. */
function syncHeld() {
  if (!run) return;
  run = stopRun(run, now(), 'held', !carerShut() || !visible() || chooser.isOpen());
}

function seqTick() {
  if (!run) return;
  syncHeld();
  const r = tickRun(run, now());
  run = r.run;
  if (r.turned) return turnTo(); // (the strip follows when the next step's picture shows)
  if (r.ended) {
    session = finishNow(session, now()); // after the last step: the gentle end
    schedule();
  }
  if (!turning || turnEl.dataset.phase !== 'in') paintStrip();
}

/** The gentle change to the step that plays now. The light under a touch stays above the dusk all through. */
let turnGain = 1; // the sound's share while a change goes on and as it comes back
function turnTo() {
  endTurn(false);
  turnTimers.forEach(clearTimeout); // (the sound's way back of a change cut short included)
  const sc = sceneName();
  const i = run.i;
  turning = true;
  turnGain = 0.25;
  setAudio();
  scanEl.style.opacity = '0';
  turnEl.querySelector('img').src = `img/${sc}.jpg`;
  turnEl.dataset.to = sc;
  turnEl.dataset.phase = 'in';
  turnTimers = [
    setTimeout(() => {
      // the hands still down keep their light and play on in the new scene once it is up
      // (only touches that played or waited: one the carer's rules left out stays out)
      const still = [...pointerHand].filter(([, id]) => id !== OFF && id !== null).map(([pid]) => pid);
      useScene(sc);
      applyLook();
      for (const pid of still) {
        const d = downs.get(pid);
        if (!d) continue;
        const p = toStage(d);
        pointerHand.set(pid, TURN);
        touchLight(pid, p.x, p.y, haloStrength());
      }
      turnEl.dataset.phase = 'pic';
      paintStrip();
      $('#say').textContent = t('say.step', { i: i + 1, n: run.steps.length, name: nameOf(sc) });
    }, 1200),
    setTimeout(() => {
      turnEl.dataset.phase = 'out';
      wakeTurned();
    }, 3400),
    setTimeout(endTurn, 6000),
  ];
}
const toStage = (d) => {
  const r = stage.getBoundingClientRect();
  return { x: d.x - r.left, y: d.y - r.top };
};
/** The touches held through a change become hands of the new scene (each its own, as if it came down now). */
function wakeTurned() {
  for (const [pid, id] of [...pointerHand]) {
    if (id !== TURN) continue;
    pointerHand.delete(pid);
    lightEnd(pid);
    const d = downs.get(pid);
    if (d && d.big && gate().big) {
      pointerHand.set(pid, OFF); // grown to a palm meanwhile, where those are left out
      continue;
    }
    if (d && carerShut() && !chooser.isOpen()) place(pid, toStage(d), d.big);
  }
  schedule();
}
function endTurn(soft = true) {
  turnTimers.forEach(clearTimeout);
  turnTimers = [];
  const cut = turnEl.dataset.phase !== 'off';
  if (cut && run && sceneName() !== scene?.name) {
    // a change cut short (the carer skipped on): the scene of the step that plays is the one shown
    useScene(sceneName());
    applyLook();
  }
  turnEl.dataset.phase = 'off';
  if (!turning) {
    // (a change's sound still on its way back when this is called: full at once, never left too quiet)
    turnGain = 1;
    setAudio();
    return;
  }
  turning = false;
  wakeTurned();
  scanEl.style.opacity = String(Math.round(shown * 100) / 100);
  // the sound comes back over about a second and a half, not at once
  const steps = soft ? [0.45, 0.65, 0.85, 1] : [1];
  steps.forEach((g, k) => turnTimers.push(setTimeout(() => {
    turnGain = g;
    setAudio();
  }, k * 400)));
}

/** The strip's light: it fades with the session's end and dims with the carer's brightness, as the scan ring does;
 * where the scan ring lies over it, it steps back (the ring is what a switch player follows). */
function stripLook() {
  if (strip.hidden) return;
  let under = false;
  const z = scan && !scanEl.hidden ? scene.zones()[scan.i] : null;
  if (z) {
    // where the ring is going (its glide may not have arrived), from its zone
    const a = strip.getBoundingClientRect();
    const r = stage.getBoundingClientRect();
    const b = { left: r.left + z.x - z.r, right: r.left + z.x + z.r, top: r.top + z.y - z.r, bottom: r.top + z.y + z.r };
    under = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  }
  strip.style.opacity = String(Math.round(shown * cornerLift * (under ? 0.3 : 1) * 100) / 100);
}

/** The strip: built when the steps change, its states and the shrinking area once a second (`jump`: no glide). */
function paintStrip(jump = false) {
  const q = S.base(state).seq;
  const on = !!run && q.strip;
  strip.hidden = !on;
  if (!on) return;
  const sig = run.steps.map((x) => x.scene).join(',');
  if (sig !== stripSig) {
    stripSig = sig;
    strip.replaceChildren(
      ...run.steps.map((x) => {
        const tile = document.createElement('span');
        tile.className = 'st';
        tile.innerHTML = `<img src="img/${x.scene}.jpg" alt="" width="300" height="400"><i class="tm"><b></b></i>`;
        return tile;
      }),
    );
    jump = true;
  }
  const still = jump || S.motionOf(cur().motion, prefersReduced()).reduced;
  [...strip.children].forEach((tile, k) => {
    const st = run.done || k < run.i ? 'done' : k === run.i ? 'now' : 'next';
    tile.dataset.s = st;
    tile.classList.toggle('paused', k === run.i && run.paused);
    const bar = tile.querySelector('b');
    const f = st === 'done' ? 0 : st === 'next' ? 1 : fractionAt(run, now());
    bar.style.transition = still ? 'none' : '';
    bar.style.transform = `scaleX(${f.toFixed(4)})`;
  });
}

// ---------- the page ----------

let lock_ = null;
async function wakeLock() {
  try {
    if (!lock_ && navigator.wakeLock && visible()) {
      lock_ = await navigator.wakeLock.request('screen');
      lock_.addEventListener('release', () => (lock_ = null));
    }
  } catch {
    lock_ = null;
  }
}

window.addEventListener('resize', () => layout());
document.addEventListener('visibilitychange', () => {
  syncHeld();
  if (visible()) schedule();
  else stopLoop();
});
window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => {
  applyLook();
  layout(true);
  if (!carerEl.hidden) carer.render();
});
// The device's back button never leaves the play screen. The guard entry is pushed on the first touch or key (browsers
// skip entries pushed without a user gesture). Back on the carer screen or the pincode closes it; back on the play
// screen goes to the pincode when there is one, and otherwise stays (a player's stray edge swipe must not open the
// carer screen).
let guarded = false;
function guardBack() {
  if (guarded) return;
  guarded = true;
  history.pushState({ luwte: 1 }, '');
}
window.addEventListener('popstate', () => {
  history.pushState({ luwte: 1 }, '');
  if (!carerShut()) backToPlay();
  else if (state.device.pin) openLock();
});

if ('serviceWorker' in navigator && !TEST && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// In the Android app the carer screen has no links to the public pages: a page opened there and its "Luwte openen"
// would leave a history in which Back, before the first touch, leads out of the app to that page (MainActivity lets
// Back go to the WebView's history). The privacy page is the Play listing's privacy URL; on the web the links stay.
if (globalThis.Capacitor?.isNativePlatform?.()) $('#c-foot').hidden = true;

// ---------- the picture chooser ----------

/** Open the chooser: "eerst" (a new device, for the carer) or "speler" (pictures only). The scene behind sleeps. */
function showChooser(mode) {
  letGo();
  stopLoop();
  const c = S.base(state);
  chooser.open(mode, c.scene, c.access, c.scanSeconds);
  applyLook(); // the chooser shows every scene's look, not the last scene's own
}

/** A tile picked (a touch, a click, a switch): that scene fills the screen and a session starts. */
function pick(name) {
  if (!chooser.isOpen() || !carerShut()) return;
  audio.unlock();
  guardBack();
  dropPresses(); // a switch press still waiting on the chooser does not act in the scene
  chooser.close(!S.motionOf(cur().motion, prefersReduced()).reduced);
  state = S.setStarted(S.update(state, { scene: name }));
  S.save(store, state);
  if (S.base(state).seq.on) startRun();
  session = newSession();
  shown = 1;
  applyLook();
  useScene(cur().scene);
  setAudio();
  if (cur().access !== 'geen') wakeLock();
  $('#say').textContent = label(cur().scene).split(':')[0]; // a screen reader hears which scene came
  maybeHint();
  schedule();
}

/** A scene starts on a device whose carer screen was never opened: the one line on how to come back. */
function maybeHint() {
  if (state.device.hinted || chooser.isOpen() || !carerShut()) return;
  showBackHint();
}

// Once, after the first scene is chosen on a new device: one line for the carer on how to come back (the corner). It
// never takes a touch (the scene answers under it) and fades after a while; the play screen has no words otherwise.
const backHint = $('#back-hint');
const HINT_MS = 9000;
const backText = () => t('hint.back', { h: holdWords() });
const holdText = () => t('hint.hold', { h: holdWords() });
let hintTimer = 0;
function showBackHint(text = backText(), ms = HINT_MS) {
  clearTimeout(hintTimer);
  backHint.querySelector('span').textContent = text;
  backHint.classList.remove('going');
  backHint.hidden = false;
  setTimeout(() => ($('#say').textContent = text), 400); // for a screen reader, after what a pick said
  hintTimer = setTimeout(hideBackHint, ms);
}
function hideBackHint(now_ = false) {
  clearTimeout(hintTimer);
  if (backHint.hidden) return;
  if (now_ || S.motionOf(cur().motion, prefersReduced()).reduced) {
    backHint.hidden = true;
    return;
  }
  backHint.classList.add('going');
  hintTimer = setTimeout(() => {
    backHint.hidden = true;
    backHint.classList.remove('going');
  }, 1300);
}

// Start. Nothing here waits for a gesture, for sound or for storage; if a scene fails to draw, the still dusk picture
// stays and the carer gets a short note (index.html #boot-note), never a blank screen.
try {
  if (S.base(state).seq.on) {
    // a sequence: every start is its first step (the same start every time), also on a device's first start
    state = S.setStarted(state);
    S.save(store, state);
    startRun();
  }
  session = newSession();
  applyLook();
  useScene(cur().scene);
  if (S.opensChooser(state)) showChooser(state.device.started ? 'speler' : 'eerst');
  else maybeHint(); // a device set up before v2 sees the line once too
  document.documentElement.dataset.ready = '1';
} catch (err) {
  document.documentElement.dataset.boot = 'failed';
  console.error('Luwte did not start', err);
}

if (TEST) {
  window.__luwte = {
    stats,
    resetStats: () => {
      frames.length = 0;
      costs.length = 0;
    },
    state: () => ({
      scene: scene.name,
      hands: hands.size,
      scan: scan ? { i: scan.i, n: scan.n, auto: scan.auto, resting: scan.resting } : null,
      zones: scene.zones(),
      session: { ...sessionLevel(session, now()), shown },
      carer: !carerEl.hidden,
      lock: !lock.hidden,
      chooser: chooser.isOpen(),
      hint: !backHint.hidden,
      halos: halos.filter((q) => q.el.classList.contains('on')).length,
      scene_: scene.state(),
      settings: cur(),
      device: state.device,
      run: run ? { i: run.i, n: run.steps.length, scene: sceneName(), left: run.left, paused: run.paused, held: run.held, done: run.done, frac: fractionAt(run, now()) } : null,
      turn: turnEl.dataset.phase,
      strip: !strip.hidden,
      palette: document.body.dataset.palette,
      waiting: waiting.size,
      audio: audio.stats(),
      overs,
    }),
    skip: (ms) => {
      clockSkip += ms;
      schedule();
    },
    seqTick: () => seqTick(),
    settle: () => {
      shown = sessionLevel(session, now()).level;
      schedule();
    },
  };
}
