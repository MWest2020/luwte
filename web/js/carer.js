// The carer screen: every control is a native control (radio groups, range inputs, switches as buttons with
// role="switch"), labelled in Dutch, at least 44 px high. Changes are saved on this device at once.
// Prikkels, Bediening and Sessie hold for every scene ("Alle scènes", the default), or, under "Alleen <scène>", for the
// scene that plays now only (its own values, marked "eigen voor <scène>" on every setting it has one for).
import * as S from './settings.js';
import { extend, finishNow, minutesLeft, sessionLevel } from './session.js';
import { clampScan, SCAN_STEP, SCAN_MIN, SCAN_MAX } from './scan.js';

const $ = (s) => document.querySelector(s);
const KEY_NAMES = { Space: 'Spatie', Enter: 'Enter', NumpadEnter: 'Enter (cijfers)', ArrowRight: 'Pijl rechts', ArrowLeft: 'Pijl links', ArrowUp: 'Pijl omhoog', ArrowDown: 'Pijl omlaag' };
export const keyLabel = (e) => KEY_NAMES[e.code] || (e.key && e.key.length === 1 ? e.key.toUpperCase() : e.code || e.key);

const volumeWord = (v) => (v <= 0.001 ? 'uit' : v < 0.3 ? 'heel zacht' : v < 0.55 ? 'zacht' : v < 0.8 ? 'middel' : 'luid');
const brightWord = (v) => (v < 0.65 ? 'donker' : v < 0.9 ? 'gedempt' : 'helder');
export const SCENE_NAMES = { water: 'Water', zand: 'Zand', licht: 'Licht', wind: 'Wind' };
const KEY_WORDS = { sound: 'geluid', volume: 'volume', brightness: 'helderheid', contrast: 'contrast', motion: 'beweging', busy: 'drukte', access: 'bediening', scanSeconds: 'scantempo', accept: 'een druk telt na', debounce: 'tweede druk', session: 'duur', fade: 'uitdoven' };
/** Where each scene setting sits on the screen (its own-value mark goes into that row's label). */
const ROWS = {
  sound: () => $('#l-geluid').parentElement,
  volume: () => $('#l-geluid').parentElement,
  brightness: () => $('#brightness').closest('.row').querySelector('.rl'),
  scanSeconds: () => $('#l-scan'),
};
const rowLabel = (k) => (ROWS[k] ? ROWS[k]() : document.querySelector(`[data-key="${k}"]`)?.closest('fieldset')?.querySelector('legend'));
/** A setting's value in the carer screen's own words (the option's label). */
function valueWord(k, c) {
  if (k === 'sound' || k === 'volume') return c.sound ? volumeWord(c.volume) : 'uit';
  if (k === 'brightness') return brightWord(c.brightness);
  if (k === 'scanSeconds') return `${String(c.scanSeconds).replace('.', ',')} s`;
  const r = document.querySelector(`[data-key="${k}"] input[value="${c[k]}"]`);
  return (r?.nextElementSibling?.firstChild?.textContent || String(c[k])).trim().toLowerCase();
}
const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} en ${words[words.length - 1]}`);

export function createCarer({ get, set, session, setSession, now, resume, choose }) {
  const el = $('#carer');
  let beforeStill = null; // what "Alles stil" changed, to undo it
  let learning = null; // 'key1' | 'key2' while waiting for a switch press
  let scope = 'all'; // 'all': the settings for every scene; 'scene': the playing scene's own

  const sceneNow = () => S.base(get()).scene;
  /** The values the controls show: every scene's, or the playing scene's (its own where it has them). */
  const cur = () => (scope === 'all' ? S.base(get()) : S.current(get()));
  const patch = (p, what = 'setting') => set(S.update(get(), p, scope === 'all' ? 'all' : sceneNow()), what);
  // the fade in use may have changed (a change for every scene, or the scene's own): the running session follows it
  const syncFade = () => setSession({ ...session(), fade: S.current(get()).fade * 1000 });

  el.querySelector('#scope').addEventListener('change', (e) => {
    scope = e.target.value === 'scene' ? 'scene' : 'all';
    render();
  });
  // × beside a setting's mark: that setting follows every scene again (a slider's exact value is hard to hit back)
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.own-clear');
    if (!b) return;
    e.preventDefault();
    const was = S.current(get()).session;
    const row = b.closest('fieldset, .row, .step');
    set(S.clearOwn(get(), sceneNow(), b.dataset.keys.split(' ')), 'setting');
    if (S.current(get()).session !== was) set(get(), 'session');
    syncFade();
    render();
    // focus stays at the row (its control), not back at the top of the screen
    (row?.querySelector('input:checked, input:not([type=radio]), button:not(.own-clear)') || el.querySelector('#scope input:checked'))?.focus();
  });
  $('#scope-clear').addEventListener('click', () => {
    const was = S.current(get()).session;
    set(S.clearOwn(get(), sceneNow()), 'setting');
    if (S.current(get()).session !== was) set(get(), 'session'); // a new length counts from now
    syncFade();
    beforeStill = null;
    render();
    el.querySelector('#scope input:checked')?.focus();
  });

  // radio groups (segmented and option lists)
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.type === 'radio' && t.closest('[data-key]')) {
      const key = t.closest('[data-key]').dataset.key;
      const v = ['session', 'fade', 'accept', 'debounce'].includes(key) ? Number(t.value) : t.value;
      const before = S.current(get());
      if (key === 'fade') {
        patch({ fade: v });
        syncFade();
      } else if (key === 'session') {
        // a new length counts from now, if it is the length that plays (not when the scene has its own)
        const was = before.session;
        patch({ session: v }, 'setting');
        if (S.current(get()).session !== was) set(get(), 'session');
      } else patch({ [key]: v });
      if (key === 'scene') {
        // another scene: the scope goes back to every scene (never "Alleen Water" without the carer choosing it), and
        // its own fade and length apply (a new length counts from now)
        scope = 'all';
        syncFade();
        if (S.current(get()).session !== before.session) set(get(), 'session');
      }
      if (key === 'motion' || key === 'session') beforeStill = null;
      render();
    }
  });
  // the session length already chosen, chosen again (e.g. after the end): start it again from now
  el.addEventListener('click', (e) => {
    const t = e.target;
    if (t.type === 'radio' && t.name === 'session' && t.checked && Number(t.value) === cur().session && e.detail !== -1) {
      set(get(), 'session');
      render();
    }
  });
  $('#volume').addEventListener('input', (e) => {
    patch({ volume: Number(e.target.value) });
    render();
  });
  $('#brightness').addEventListener('input', (e) => {
    patch({ brightness: Number(e.target.value) });
    render();
  });
  $('#sound').addEventListener('click', () => {
    patch({ sound: !cur().sound });
    beforeStill = null;
    render();
  });
  // Alles stil is the carer's quick calm: it silences and stills what plays now, whatever the scope (every scene and
  // every scene's own sound and motion), and a second press puts back exactly what was there
  const isStill = () => {
    const c = S.current(get());
    return c.sound === false && c.motion === 'stil';
  };
  $('#all-still').addEventListener('click', () => {
    const st = get();
    if (isStill()) {
      // back: only sound and motion, as they were (every scene's and each scene's own); nothing else is touched
      if (beforeStill) set(S.restoreStill(st, beforeStill), 'setting');
      else set(S.update(S.clearOwn(st, sceneNow(), ['sound', 'motion']), { sound: true, motion: S.DEFAULTS.motion }), 'setting');
      beforeStill = null;
    } else {
      beforeStill = S.stillOf(st);
      set(S.allStill(st), 'setting');
    }
    render();
  });
  $('#resume').addEventListener('click', () => {
    stopLearning();
    resume();
  });
  // hand the tablet over on the picture chooser: the player picks the scene
  $('#choose-now').addEventListener('click', () => {
    stopLearning();
    choose();
  });
  el.querySelector('.profiles').addEventListener('click', (e) => {
    const b = e.target.closest('[data-profile]');
    if (!b) return;
    set(S.useProfile(get(), b.dataset.profile), 'profile');
    beforeStill = null;
    render();
  });
  // arrow keys move between the profiles (a radio group)
  el.querySelector('.profiles').addEventListener('keydown', (e) => {
    const list = [...el.querySelectorAll('[data-profile]')];
    const i = list.indexOf(document.activeElement);
    if (i < 0) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const b = list[(i + d + list.length) % list.length];
    b.click();
    b.focus();
  });
  $('#scan-less').addEventListener('click', () => {
    patch({ scanSeconds: clampScan(cur().scanSeconds - SCAN_STEP) });
    render();
  });
  $('#scan-more').addEventListener('click', () => {
    patch({ scanSeconds: clampScan(cur().scanSeconds + SCAN_STEP) });
    render();
  });

  // the switch key: the next key pressed becomes the switch (a USB switch interface sends a key). Pressing the button
  // again, or Escape, stops listening; the two switches never share a key.
  for (const which of ['key1', 'key2']) {
    $(`#${which}-learn`).addEventListener('click', () => {
      if (learning === which) {
        stopLearning();
        $('#learn-note').textContent = 'Niets veranderd.';
        return;
      }
      stopLearning();
      learning = which;
      $(`#${which}-learn`).classList.add('listening');
      $(`#${which}-learn`).textContent = 'Druk nu…';
      $(`#${which}-learn`).setAttribute('aria-label', `Schakelaar ${which === 'key1' ? 1 : 2}: druk nu op de toets, of nog eens om te stoppen`);
      $('#learn-note').textContent = 'Druk nu op de schakelaar of de toets. Escape: stoppen.';
    });
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!learning || el.hidden || e.repeat) return;
      if (e.key === 'Tab') return; // keyboard users can still move away
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        stopLearning();
        $('#learn-note').textContent = 'Niets veranderd. Escape is voor de begeleider.';
        return;
      }
      if (S.MODIFIER_KEYS.includes(e.key)) return; // wait for a real key
      if (S.RESERVED_KEYS.includes(e.code) || S.RESERVED_KEYS.includes(e.key)) {
        $('#learn-note').textContent = 'Die toets is voor de begeleider. Kies een andere.';
        return;
      }
      const which = learning;
      const other = cur()[which === 'key1' ? 'key2' : 'key1'];
      const key = { code: e.code || (e.key === ' ' ? 'Space' : e.key), label: keyLabel(e) };
      if (cur().access === 'twee' && S.isKey(e, other)) {
        $('#learn-note').textContent = `${key.label} is al schakelaar ${which === 'key1' ? 2 : 1}. Kies een andere.`;
        return;
      }
      patch({ [which]: key });
      stopLearning();
      $('#learn-note').textContent = `Bewaard: ${key.label}.`;
      $(`#${which}-learn`).focus();
      render();
    },
    true,
  );
  function stopLearning() {
    learning = null;
    for (const w of ['key1', 'key2']) {
      $(`#${w}-learn`).classList.remove('listening');
      $(`#${w}-learn`).textContent = 'Andere toets';
      $(`#${w}-learn`).setAttribute('aria-label', `Andere toets voor schakelaar ${w === 'key1' ? 1 : 2}`);
    }
  }

  // the device's pincode: the switch is on only when a code is saved (never "on" while nothing locks)
  let pinOpen = false;
  $('#pin-on').addEventListener('click', () => {
    if (get().device.pin !== '') {
      set(S.setPin(get(), ''), 'device');
      pinOpen = false;
      $('#pin-note').textContent = 'Geen pincode meer.';
    } else {
      pinOpen = !pinOpen;
      $('#pin-note').textContent = pinOpen ? 'Kies 4 cijfers en bewaar ze.' : '';
      if (pinOpen) setTimeout(() => $('#pin-input').focus(), 0);
    }
    render();
  });
  // how long the corner is held: one second, or three where a player opens this screen by accident
  $('#hold-long').addEventListener('click', () => {
    set(S.setHold(get(), get().device.hold === 3 ? 1 : 3), 'device');
    render();
  });
  const savePin = () => {
    const v = $('#pin-input').value.trim();
    if (!/^\d{4}$/.test(v)) {
      $('#pin-note').textContent = 'Kies precies 4 cijfers.';
      return;
    }
    set(S.setPin(get(), v), 'device');
    $('#pin-input').value = '';
    pinOpen = false;
    $('#pin-note').textContent = 'Pincode bewaard voor dit apparaat.';
    render();
  };
  $('#pin-save').addEventListener('click', savePin);
  $('#pin-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      savePin();
    }
  });

  // the session
  $('#more10').addEventListener('click', () => {
    setSession(extend(session(), now(), 10), true);
    render();
  });
  $('#finish').addEventListener('click', () => {
    setSession(finishNow(session(), now()), true);
    stopLearning();
    resume();
  });

  function render() {
    const st = get();
    const c = cur();
    // which scenes the settings hold for, and which ones the playing scene has its own value for
    const sc = sceneNow();
    const name = SCENE_NAMES[sc];
    const own = S.ownKeys(st, sc);
    for (const r of el.querySelectorAll('#scope input')) r.checked = r.value === scope;
    $('#scope-scene').textContent = `Alleen ${name}`;
    el.querySelector('.scope').classList.toggle('mine', scope === 'scene');
    const words = [...new Set(own.map((k) => KEY_WORDS[k]))];
    $('#scope-note').textContent =
      scope === 'all'
        ? own.length
          ? `${name} heeft een eigen ${list(words)}: daar geldt die van ${name}.`
          : `Elke scène, ook ${name}, gebruikt deze instellingen.`
        : own.length
          ? `Wat u nu kiest, geldt alleen in ${name}. Eigen voor ${name}: ${list(words)}.`
          : `Wat u nu kiest, geldt alleen in ${name}. Nu volgt ${name} nog alle scènes.`;
    $('#scope-clear').hidden = !own.length;
    $('#scope-clear').textContent = `${name} weer als alle scènes`;
    for (const t of el.querySelectorAll('.scope-tag')) {
      t.textContent = scope === 'all' ? 'alle scènes' : `alleen ${name}`;
      t.classList.toggle('mine', scope === 'scene');
    }
    const labs = new Map(); // a row's label -> the scene settings in that row
    for (const k of S.SCENE_KEYS) {
      const lab = rowLabel(k);
      if (lab) labs.set(lab, [...(labs.get(lab) || []), k]);
    }
    for (const [lab, keys] of labs) {
      // the mark and its × on a line of their own under the setting's name
      let box = lab.querySelector('.own-box');
      if (!box) {
        box = document.createElement('span');
        box.className = 'own-box';
        lab.append(' ', box); // with a space: a screen reader reads the label and the mark as two words
      }
      let tag = box.querySelector('.own-tag');
      if (!tag) {
        tag = document.createElement('span');
        tag.className = 'own-tag';
        box.append(tag);
      }
      const mine = keys.filter((k) => own.includes(k));
      // under every scene, say what the scene uses instead (the control shows every scene's value), only when it
      // differs from what the control shows (Geluid uit everywhere: no "Zand: uit" beside it)
      const cs = S.current(st);
      const bs = S.base(st);
      const word = mine.length ? valueWord(mine[0], cs) : '';
      // the values differ (else it would not be the scene's own), the words may not: then "Zand: eigen"; with sound
      // off everywhere the volume does not matter (no "Zand: uit" beside Geluid uit)
      const muted = keys.includes('sound') && !cs.sound && !bs.sound;
      const differs = mine.some((k) => JSON.stringify(cs[k]) !== JSON.stringify(bs[k]));
      tag.hidden = !mine.length || (scope === 'all' && (muted || !differs));
      tag.textContent = scope === 'scene' ? 'eigen' : `${name}: ${mine.length && word === valueWord(mine[0], bs) ? 'eigen' : word}`;
      // under Alleen <scène>: one setting back to every scene's value
      let clr = lab.querySelector('.own-clear');
      if (!clr) {
        clr = document.createElement('button');
        clr.type = 'button';
        clr.className = 'own-clear';
        clr.textContent = '×';
        box.append(' ', clr);
      }
      clr.hidden = scope !== 'scene' || !mine.length;
      box.hidden = tag.hidden;
      clr.dataset.keys = keys.join(' ');
      const rowName = (lab.querySelector('#l-geluid')?.textContent || lab.childNodes[0]?.textContent || '').trim();
      clr.setAttribute('aria-label', `${rowName} weer als alle scènes`);
    }
    $('#keys-all').hidden = scope === 'all';
    for (const b of el.querySelectorAll('[data-profile]')) {
      const on = b.dataset.profile === st.device.profile;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    for (const g of el.querySelectorAll('[data-key]')) {
      const v = String(c[g.dataset.key]);
      for (const r of g.querySelectorAll('input[type=radio]')) r.checked = r.value === v;
    }
    $('#sound').setAttribute('aria-checked', String(c.sound));
    $('#sound span').textContent = c.sound ? 'Aan' : 'Uit';
    $('#volume').value = String(c.volume);
    $('#volume').style.setProperty('--fill', `${Math.round(c.volume * 100)}%`);
    $('#volume').disabled = !c.sound;
    $('#volume-out').textContent = c.sound ? volumeWord(c.volume) : 'uit';
    $('#volume').setAttribute('aria-valuetext', $('#volume-out').textContent);
    $('#brightness').value = String(c.brightness);
    $('#brightness').style.setProperty('--fill', `${Math.round(((c.brightness - S.BRIGHT_MIN) / (1 - S.BRIGHT_MIN)) * 100)}%`);
    $('#bright-out').textContent = brightWord(c.brightness);
    $('#brightness').setAttribute('aria-valuetext', `${brightWord(c.brightness)}, ${Math.round(c.brightness * 100)} procent`);
    $('#all-still').setAttribute('aria-pressed', String(isStill()));
    const scanning = c.access === 'schakelaar';
    $('#scan-hint').textContent = scanning ? 'tijd per plek' : 'alleen bij één schakelaar';
    $('#scan-less').disabled = !scanning || c.scanSeconds <= SCAN_MIN;
    $('#scan-more').disabled = !scanning || c.scanSeconds >= SCAN_MAX;
    $('#scan-out').textContent = `${String(c.scanSeconds).replace('.', ',')} s`;
    const keys = c.access === 'schakelaar' || c.access === 'twee';
    $('#key-row').hidden = !keys;
    $('#key2-box').hidden = c.access !== 'twee';
    $('#key1-name').textContent = c.access === 'twee' ? 'Schakelaar 1 (verplaatst)' : 'Schakelaar';
    $('#key1-out').textContent = c.key1.label;
    $('#key2-out').textContent = c.key2.label;
    const pinOn = st.device.pin !== '';
    $('#pin-on').setAttribute('aria-checked', String(pinOn));
    $('#hold-long').setAttribute('aria-checked', String(st.device.hold === 3));
    $('#pin-set').hidden = !(pinOn || pinOpen);
    $('#pin-save').textContent = pinOn ? 'Nieuwe pincode bewaren' : 'Bewaar pincode';
    const s = session();
    const left = minutesLeft(s, now());
    const ph = sessionLevel(s, now()).phase;
    $('#session-out').textContent =
      ph === 'ended' ? 'De sessie is afgelopen. Nog 10 minuten begint opnieuw.' : ph === 'fading' ? 'Het einde dooft nu uit.' : left === null ? 'Open: geen vast einde.' : `Nog ${left} min, daarna dooft het zacht uit.`;
  }

  /** On opening: nothing half done from an earlier visit. */
  function open() {
    pinOpen = false;
    beforeStill = null; // Alles stil's undo belongs to one visit
    scope = 'all'; // every visit starts on the settings for every scene
    stopLearning();
    $('#pin-note').textContent = get().device.pin ? 'Er is een pincode. Een nieuwe vervangt hem.' : '';
    $('#learn-note').textContent = '';
    render();
  }

  return { render, open };
}
