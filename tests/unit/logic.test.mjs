import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../web/js/settings.js';
import { createSession, sessionLevel, extend, finishNow, minutesLeft, MIN_FADE } from '../../web/js/session.js';
import { createScan, scanTick, scanMove, scanActed, clampScan, SCAN_MIN, SCAN_MAX } from '../../web/js/scan.js';
import { placeTouch, handRadius, centre, FINGER_GAP, MAX_TOUCHES } from '../../web/js/touch.js';
import { ratio, over } from '../../web/js/contrast.js';

const mem = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('settings: defaults are the calm end, contrast starts normal', () => {
  const st = S.load(mem());
  const c = S.current(st);
  assert.equal(c.contrast, 'normaal');
  assert.equal(c.motion, 'langzaam');
  assert.equal(c.busy, 'weinig');
  assert.ok(c.volume <= 0.5);
  assert.equal(c.access, 'geen');
  assert.equal(st.device.pin, '');
});

test('settings: saved on the device and read back; damaged values are clamped', () => {
  const store = mem();
  let st = S.load(store);
  st = S.update(st, { volume: 3, scanSeconds: 0.2, scene: 'maan', motion: 'normaal', session: 7, brightness: 0 });
  S.save(store, st);
  const c = S.current(S.load(store));
  assert.equal(c.volume, 1);
  assert.equal(c.scanSeconds, SCAN_MIN);
  assert.equal(c.scene, 'water');
  assert.equal(c.motion, 'normaal');
  assert.equal(c.session, 20);
  assert.equal(c.brightness, S.BRIGHT_MIN);
  store.setItem(S.KEY, '{not json');
  assert.equal(S.current(S.load(store)).scene, 'water');
});

test('settings: profiles are separate, the pincode belongs to the device', () => {
  let st = S.load(mem());
  st = S.update(st, { scene: 'zand' });
  st = S.setPin(st, '1234');
  st = S.useProfile(st, 'golf');
  assert.equal(S.current(st).scene, 'water');
  assert.equal(st.device.pin, '1234');
  assert.ok(S.pinMatches(st, '1234'));
  assert.ok(!S.pinMatches(st, '4321'));
  assert.equal(S.setPin(st, '12a4').device.pin, '');
  assert.ok(S.pinMatches(S.setPin(st, ''), ''));
});

test('settings: a switch cannot use Escape or Tab', () => {
  const st = S.update(S.load(mem()), { key1: { code: 'Escape', label: 'Esc' } });
  assert.equal(S.current(st).key1.code, 'Space');
});

test('settings: motion levels', () => {
  assert.deepEqual(S.motionOf('stil'), { reduced: true, speed: 0 });
  assert.equal(S.motionOf('normaal', true).reduced, true, 'the device setting wins');
  assert.ok(S.motionOf('langzaam').speed < S.motionOf('normaal').speed);
});

test('session: plays, fades slowly without a step, then ends; the fade is at least 30 s', () => {
  const s = createSession(10, 0, 0);
  assert.equal(s.fade, MIN_FADE * 1000);
  assert.equal(sessionLevel(s, 0).phase, 'play');
  const end = 10 * 60000;
  assert.equal(sessionLevel(s, end - 1).level, 1);
  let prev = 1;
  for (let t = end; t <= end + s.fade; t += 500) {
    const l = sessionLevel(s, t).level;
    assert.ok(l <= prev + 1e-12 && prev - l < 0.05, `no jump at ${t}`);
    prev = l;
  }
  assert.equal(sessionLevel(s, end + s.fade).phase, 'ended');
});

test('session: open sessions never end by themselves; extend and finish', () => {
  const open = createSession(0, 60, 0);
  assert.equal(sessionLevel(open, 1e12).phase, 'play');
  assert.equal(minutesLeft(open, 0), null);
  const s = createSession(10, 60, 0);
  assert.equal(minutesLeft(extend(s, 0), 0), 20);
  const ended = 10 * 60000 + 70000;
  assert.equal(minutesLeft(extend(s, ended), ended), 10);
  const f = finishNow(open, 5000);
  assert.equal(sessionLevel(f, 5000 + 1000).phase, 'fading');
});

test('scan: moves by itself at the set pace, wraps, waits after an action', () => {
  const s = createScan(4, 3);
  assert.equal(scanTick(s, 2.9), false);
  assert.equal(scanTick(s, 0.2), true);
  assert.equal(s.i, 1);
  scanActed(s);
  assert.equal(scanTick(s, 2.9), false);
  scanMove(s, -2);
  assert.equal(s.i, 3);
  const two = createScan(4, 3, false);
  assert.equal(scanTick(two, 100), false, 'two switches: no auto scan');
  assert.equal(clampScan(9), SCAN_MAX);
  assert.equal(clampScan(1.74), SCAN_MIN);
  assert.equal(clampScan('x'), 3);
});

const held = (id, pts, big = false) => ({ id, big, x: pts[0][0], y: pts[0][1], pts: new Map(pts.map(([x, y], i) => [id * 100 + i, { x, y }])) });

test('touch: every finger is its own touch, a palm or a fist is one hand', () => {
  const R = handRadius(1280, 800);
  assert.ok(R >= 90 && R <= 170);
  const opts = { radius: R, max: MAX_TOUCHES.weinig };
  // nothing held: a new touch
  assert.deepEqual(placeTouch([], 300, 300, false, opts), { join: null, absorb: [], silent: false });
  // a second finger beside the first (fingertips side by side are further apart than FINGER_GAP): its own touch
  const one = [held(1, [[300, 300]])];
  assert.equal(placeTouch(one, 300 + 80, 300, false, opts).join, null);
  assert.equal(placeTouch(one, 300 + FINGER_GAP + 1, 300, false, opts).join, null);
  // closer than a fingertip: the same contact
  assert.equal(placeTouch(one, 300 + FINGER_GAP - 4, 300, false, opts).join, 1);
  // a resting palm takes every touch within its reach (one gentle touch), not one further away
  const palm = [held(1, [[300, 300]], true)];
  assert.equal(placeTouch(palm, 300 + R - 5, 300, false, opts).join, 1);
  assert.equal(placeTouch(palm, 300 + R + 30, 300, false, opts).join, null);
  // a palm landing over fingers already down: a hand of its own that takes them in; a finger far away goes on
  const fingers = [held(1, [[300, 300]]), held(2, [[390, 300]]), held(3, [[1000, 500]])];
  assert.deepEqual(placeTouch(fingers, 340, 330, true, opts), { join: null, absorb: [1, 2], silent: false });
  // a palm far from every finger: a hand of its own
  assert.deepEqual(placeTouch(fingers, 640, 700, true, opts), { join: null, absorb: [], silent: false });
  // a palm landing by a resting palm: part of it, and the fingers round it come along
  const rest = [held(1, [[300, 300]], true), held(2, [[400, 360]])];
  assert.deepEqual(placeTouch(rest, 350, 330, true, opts), { join: 1, absorb: [2], silent: false });
  // Drukte: at most MAX_TOUCHES answer at once; one more far away is silent (it moves nothing)
  const five = [0, 1, 2, 3, 4].map((i) => held(i + 1, [[100 + i * 200, 300]]));
  assert.equal(placeTouch(five, 520, 600, false, opts).silent, true);
  assert.equal(placeTouch(five, 520, 600, false, { radius: R, max: MAX_TOUCHES.meer }).silent, false);
  // Zand's rake (one answer per hand, v1): a touch within reach is part of that hand
  assert.equal(placeTouch(one, 380, 300, false, { ...opts, oneHand: true }).join, 1);
  assert.equal(placeTouch(one, 700, 300, false, { ...opts, oneHand: true }).join, null);
  assert.deepEqual(centre([{ x: 0, y: 0 }, { x: 10, y: 20 }]), { x: 5, y: 10 });
});

test('settings: every scene by default, a scene may have its own values', () => {
  let st = S.load(mem());
  st = S.update(st, { contrast: 'hoog', motion: 'normaal' });
  for (const sc of S.SCENES) assert.equal(S.effective(st, sc).contrast, 'hoog', `${sc} follows every scene`);
  // Zand's own contrast: only Zand, and only that setting
  st = S.update(st, { contrast: 'normaal' }, 'zand');
  assert.equal(S.effective(st, 'zand').contrast, 'normaal');
  assert.equal(S.effective(st, 'zand').motion, 'normaal');
  assert.equal(S.effective(st, 'water').contrast, 'hoog');
  assert.deepEqual(S.ownKeys(st, 'zand'), ['contrast']);
  assert.equal(S.base(st).contrast, 'hoog');
  // a change for every scene does not touch Zand's own value; the current scene's values are the ones in use
  st = S.update(st, { contrast: 'hoog', brightness: 0.6 });
  assert.equal(S.effective(st, 'zand').contrast, 'normaal');
  assert.equal(S.effective(st, 'zand').brightness, 0.6);
  st = S.update(st, { scene: 'zand' });
  assert.equal(S.current(st).contrast, 'normaal');
  // a setting that holds for every scene (the switch key, the scene itself) is never a scene's own
  st = S.update(st, { key1: { code: 'KeyJ', label: 'J' }, start: 'kiezen' }, 'zand');
  assert.deepEqual(S.ownKeys(st, 'zand'), ['contrast']);
  assert.equal(S.base(st).key1.code, 'KeyJ');
  // values are checked; Zand back to every scene's settings
  st = S.update(st, { volume: 7, session: 3, fade: 120 }, 'zand');
  assert.equal(S.effective(st, 'zand').volume, 1);
  assert.equal(S.effective(st, 'zand').session, S.DEFAULTS.session, 'a damaged value is dropped: every scene\'s');
  assert.deepEqual(S.ownKeys(st, 'zand'), ['volume', 'contrast', 'fade']);
  // set back to every scene's value: Zand follows every scene again for it
  st = S.update(st, { fade: S.base(st).fade }, 'zand');
  assert.deepEqual(S.ownKeys(st, 'zand'), ['volume', 'contrast']);
  st = S.clearOwn(st, 'zand', ['volume']);
  assert.deepEqual(S.ownKeys(st, 'zand'), ['contrast']);
  st = S.clearOwn(st, 'zand');
  assert.deepEqual(S.ownKeys(st, 'zand'), []);
  assert.equal(S.current(st).contrast, 'hoog');
  // saved and loaded; a damaged store keeps what it can
  const store = mem();
  S.save(store, S.update(st, { motion: 'stil' }, 'licht'));
  assert.equal(S.effective(S.load(store), 'licht').motion, 'stil');
  const bad = mem();
  bad.setItem(S.KEY, JSON.stringify({ device: { profile: 'maan', started: true }, profiles: { maan: { own: { zand: { contrast: 'paars', motion: 'stil', nonsense: 1 }, maan: { x: 1 }, wind: 'x' } } } }));
  const b = S.load(bad);
  assert.deepEqual(S.ownKeys(b, 'zand'), ['motion'], 'a damaged own value is dropped, not replaced by a default');
  assert.equal(S.effective(b, 'zand').contrast, 'normaal');
  assert.equal(S.effective(b, 'zand').motion, 'stil');
  assert.deepEqual(Object.keys(b.profiles.maan.own), ['zand']);
  // Zand's tool: fingers by default, the rake only when the carer picks it
  assert.equal(S.current(b).zandTool, 'vingers');
  assert.equal(S.current(S.update(b, { zandTool: 'hark' })).zandTool, 'hark');
  assert.equal(S.current(S.update(b, { zandTool: 'schep' })).zandTool, 'vingers');
  // dragging a slider for every scene past a scene's own value leaves that value alone
  let v = S.update(S.update(S.load(mem()), { volume: 0.8 }), { volume: 0.3 }, 'zand');
  for (const x of [0.6, 0.45, 0.3, 0.15, 0.1, 0.9]) v = S.update(v, { volume: x });
  assert.equal(S.effective(v, 'zand').volume, 0.3);
  assert.deepEqual(S.ownKeys(v, 'zand'), ['volume']);
  // Alles stil: silent and still in every scene, also where a scene has its own sound or motion
  let q = S.update(S.update(S.load(mem()), { sound: true, motion: 'normaal', scene: 'zand' }), { sound: true, motion: 'normaal', volume: 0.9 }, 'zand');
  q = S.update(q, { motion: 'langzaam' }, 'water');
  const still = S.allStill(q);
  for (const sc of S.SCENES) {
    assert.equal(S.effective(still, sc).sound, false, sc);
    assert.equal(S.effective(still, sc).motion, 'stil', sc);
  }
  assert.equal(S.effective(still, 'zand').volume, 0.9, 'the rest stays');
  // undo: sound and motion as they were, everywhere; a change made in between stays
  const back = S.restoreStill(S.update(still, { brightness: 0.6, scene: 'licht' }), S.stillOf(q));
  assert.equal(S.effective(back, 'zand').motion, 'normaal');
  assert.equal(S.effective(back, 'water').motion, 'langzaam');
  assert.equal(S.base(back).sound, true);
  assert.equal(S.base(back).brightness, 0.6);
  assert.equal(S.base(back).scene, 'licht');
});

test('contrast: the scan ring edge against the scenes, at every contrast and the lowest brightness', () => {
  const edge = '#3A2D19';
  const band = '#FFF3D6';
  const sand = [[214, 200, 171], [220, 205, 172]];
  const water = ['#27404E', '#34525F', '#213845'];
  for (const dimA of [0, 1 - S.BRIGHT_MIN]) {
    const k = (c) => over('#0b1216', c, dimA);
    for (const s of sand) assert.ok(ratio(k(edge), k(s)) >= 3, `edge on sand ${ratio(k(edge), k(s)).toFixed(2)}`);
    for (const w of water) assert.ok(ratio(k(band), k(w)) >= 3, `band on water ${ratio(k(band), k(w)).toFixed(2)}`);
  }
});

test('scan: after two quiet rounds the ring rests; a press wakes it', async () => {
  const { IDLE_ROUNDS } = await import('../../web/js/scan.js');
  const s = createScan(3, 1.5);
  for (let k = 0; k < IDLE_ROUNDS * 3; k++) scanTick(s, 1.5);
  assert.equal(s.resting, true);
  assert.equal(scanTick(s, 10), false, 'resting: no travel');
  scanActed(s);
  assert.equal(s.resting, false);
  assert.equal(scanTick(s, 1.5), true);
});

test('settings: the two switches never share a key; Android space and enter match', () => {
  const st = S.update(S.load(mem()), { key1: { code: 'KeyJ', label: 'J' }, key2: { code: 'KeyJ', label: 'J' } });
  const c = S.current(st);
  assert.notEqual(c.key1.code, c.key2.code);
  assert.ok(S.isKey({ code: '', key: ' ' }, { code: 'Space' }));
  assert.ok(S.isKey({ code: '', key: 'Enter' }, { code: 'Enter' }));
  assert.ok(!S.isKey({ code: 'KeyK', key: 'k' }, { code: 'KeyJ' }));
  assert.equal(S.current(S.update(st, { accept: 0.3 })).accept, 0.3);
  assert.equal(S.current(S.update(st, { accept: 5 })).accept, 0);
});

test('settings: four scenes and three activities; what the app opens with; a new device opens on the chooser until a scene is chosen', () => {
  assert.deepEqual([...S.SCENES], ['water', 'zand', 'licht', 'wind', 'klank', 'strooien', 'geluiden']);
  assert.deepEqual([...S.ACTIVITIES], ['klank', 'strooien', 'geluiden']);
  const fresh = S.cleanState({});
  assert.equal(fresh.device.started, false);
  assert.equal(S.opensChooser(fresh), true, 'a new device: the chooser, so every scene is seen');
  const started = S.setStarted(fresh);
  assert.equal(S.opensChooser(started), false, 'then straight into the scene');
  assert.equal(S.opensChooser(S.update(started, { start: 'kiezen' })), true, 'unless the profile asks for the chooser');
  assert.equal(S.cleanProfile({ start: 'menu' }).start, 'scene');
  assert.equal(S.cleanProfile({ scene: 'wind' }).scene, 'wind');
  assert.equal(S.cleanState({ device: { started: 'yes' } }).device.started, false, 'only a real true counts');
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  S.save(store, S.update(started, { scene: 'licht' }));
  const back = S.load(store);
  assert.equal(back.device.started, true);
  assert.equal(S.current(back).scene, 'licht');
});

test('settings: a store from before the chooser (no started) is a device already set up, not a new one', () => {
  const mem = new Map([[S.KEY, JSON.stringify({ device: { profile: 'blad', pin: '' }, profiles: { blad: { scene: 'zand' } } })]]);
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const st = S.load(store);
  assert.equal(st.device.started, true);
  assert.equal(S.opensChooser(st), false);
  assert.equal(S.current(st).scene, 'zand');
  const none = { getItem: () => null, setItem: () => {} };
  assert.equal(S.load(none).device.started, false, 'an empty store is a new device');
});
