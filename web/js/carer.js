// The carer screen: every control is a native control (radio groups, range inputs, switches as buttons with
// role="switch"), labelled in Dutch, at least 44 px high. Changes are saved on this device at once.
import * as S from './settings.js';
import { extend, finishNow, minutesLeft, sessionLevel } from './session.js';
import { clampScan, SCAN_STEP, SCAN_MIN, SCAN_MAX } from './scan.js';

const $ = (s) => document.querySelector(s);
const KEY_NAMES = { Space: 'Spatie', Enter: 'Enter', NumpadEnter: 'Enter (cijfers)', ArrowRight: 'Pijl rechts', ArrowLeft: 'Pijl links', ArrowUp: 'Pijl omhoog', ArrowDown: 'Pijl omlaag' };
export const keyLabel = (e) => KEY_NAMES[e.code] || (e.key && e.key.length === 1 ? e.key.toUpperCase() : e.code || e.key);

const volumeWord = (v) => (v <= 0.001 ? 'uit' : v < 0.3 ? 'heel zacht' : v < 0.55 ? 'zacht' : v < 0.8 ? 'middel' : 'luid');
const brightWord = (v) => (v < 0.65 ? 'donker' : v < 0.9 ? 'gedempt' : 'helder');

export function createCarer({ get, set, session, setSession, now, resume, choose }) {
  const el = $('#carer');
  let beforeStill = null; // what "Alles stil" changed, to undo it
  let learning = null; // 'key1' | 'key2' while waiting for a switch press

  const cur = () => S.current(get());
  const patch = (p, what = 'setting') => set(S.update(get(), p), what);

  // radio groups (segmented and option lists)
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.type === 'radio' && t.closest('[data-key]')) {
      const key = t.closest('[data-key]').dataset.key;
      const v = ['session', 'fade', 'accept', 'debounce'].includes(key) ? Number(t.value) : t.value;
      if (key === 'fade') {
        patch({ fade: v });
        setSession({ ...session(), fade: v * 1000 });
      } else patch({ [key]: v }, key === 'session' ? 'session' : 'setting');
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
  $('#all-still').addEventListener('click', () => {
    const c = cur();
    if (c.sound === false && c.motion === 'stil') {
      patch(beforeStill || { sound: true, motion: S.DEFAULTS.motion });
      beforeStill = null;
    } else {
      beforeStill = { sound: c.sound, motion: c.motion };
      patch({ sound: false, motion: 'stil' });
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
    const c = S.current(st);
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
    $('#all-still').setAttribute('aria-pressed', String(!c.sound && c.motion === 'stil'));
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
    stopLearning();
    $('#pin-note').textContent = get().device.pin ? 'Er is een pincode. Een nieuwe vervangt hem.' : '';
    $('#learn-note').textContent = '';
    render();
  }

  return { render, open };
}
