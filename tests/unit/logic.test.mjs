import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../web/js/settings.js';
import { createSession, sessionLevel, extend, finishNow, minutesLeft, MIN_FADE } from '../../web/js/session.js';
import { createScan, scanTick, scanMove, scanActed, clampScan, SCAN_MIN, SCAN_MAX } from '../../web/js/scan.js';
import { handFor, handRadius, centre } from '../../web/js/touch.js';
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

test('touch: fingers close together are one hand', () => {
  const R = handRadius(1280, 800);
  assert.ok(R >= 90 && R <= 170);
  const hands = new Map([[1, { id: 1, x: 300, y: 300 }]]);
  assert.equal(handFor(hands, 340, 330, R), 1);
  assert.equal(handFor(hands, 800, 300, R), null);
  assert.deepEqual(centre([{ x: 0, y: 0 }, { x: 10, y: 20 }]), { x: 5, y: 10 });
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

test('settings: four scenes; what the app opens with; a new device opens on the chooser until a scene is chosen', () => {
  assert.deepEqual([...S.SCENES], ['water', 'zand', 'licht', 'wind']);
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
