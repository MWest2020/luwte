// The carer screen: every control is a native control (radio groups, range inputs, switches as buttons with
// role="switch"), in plain Dutch or English (i18n.js), at least 44 px high. Changes are saved on this device at once.
// Prikkels, Bediening and Sessie hold for every scene ("Alle scènes", the default), or, under "Alleen <scène>", for the
// scene that plays now only (its own values, marked "eigen voor <scène>" on every setting it has one for).
// v4: presets in one tap (Prikkelarm, Gewoon, Prikkelrijk), the scene's colours, touch sensitivity per profile with a
// test pad (gate.js), a sequence of up to five steps (seq.js; its run is main.js's), and a three-step setup that shows
// the same cards one at a time (profile and stimuli, touch, sequence), opened by itself the first time on a device.
import * as S from './settings.js';
import { extend, finishNow, minutesLeft, sessionLevel } from './session.js';
import { clampScan, SCAN_STEP, SCAN_MIN, SCAN_MAX } from './scan.js';
import { createPad, gateOf } from './gate.js';
import { minutesOf } from './seq.js';
import { t, getLang } from './i18n.js';

const $ = (s) => document.querySelector(s);
export const keyLabel = (e) => (`key.${e.code}` in KEYS ? t(`key.${e.code}`) : e.key && e.key.length === 1 ? e.key.toUpperCase() : e.code || e.key);
/** A switch key's name in the language in use (a key learned with a name of its own keeps that name). */
const keyName = (k) => (`key.${k.code}` in KEYS ? t(`key.${k.code}`) : k.label);
const KEYS = { 'key.Space': 1, 'key.Enter': 1, 'key.NumpadEnter': 1, 'key.ArrowRight': 1, 'key.ArrowLeft': 1, 'key.ArrowUp': 1, 'key.ArrowDown': 1 };

const volumeWord = (v) => t(v <= 0.001 ? 'vol.0' : v < 0.3 ? 'vol.1' : v < 0.55 ? 'vol.2' : v < 0.8 ? 'vol.3' : 'vol.4');
const brightWord = (v) => t(v < 0.65 ? 'br.0' : v < 0.9 ? 'br.1' : 'br.2');
export const sceneName = (sc) => t(`s.${sc}`);
/** A number as the language writes it (a decimal comma in Dutch). */
const dec = (v) => (getLang() === 'en' ? String(v) : String(v).replace('.', ','));
const secs = (v) => `${dec(v)} s`;
const cm = (px) => `${dec(px / 40)} cm`; // about 40 CSS px to a centimetre on a tablet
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
  if (k === 'sound' || k === 'volume') return c.sound ? volumeWord(c.volume) : t('vol.0');
  if (k === 'brightness') return brightWord(c.brightness);
  if (k === 'scanSeconds') return secs(c.scanSeconds);
  const r = document.querySelector(`[data-key="${k}"] input[value="${c[k]}"]`);
  return (r?.nextElementSibling?.firstChild?.textContent || String(c[k])).trim().toLowerCase();
}
const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${t('and')} ${words[words.length - 1]}`);
const NUMERIC = ['session', 'fade', 'accept', 'debounce', 'tapMin', 'repeatGap', 'slide'];

export function createCarer({ get, set, session, setSession, now, resume, choose, startOver, playing, run, stale, runCtl, reduced }) {
  const el = $('#carer');
  let beforeStill = null; // what "Alles stil" changed, to undo it
  let learning = null; // 'key1' | 'key2' while waiting for a switch press
  let scope = 'all'; // 'all': the settings for every scene; 'scene': the playing scene's own
  let wizard = 0; // 0: the whole screen; 1 to 3: the three-step setup's step
  let sureUntil = 0; // "Opnieuw vanaf stap 1" asks a second tap until then
  let resetSure = 0; // "Instellingen terug naar …" asks a second tap until then
  let resetFrom = 0; // when it asked

  const sceneNow = () => playing();
  const here = () => S.effective(get(), sceneNow());
  /** The values the controls show: every scene's, or the playing scene's (its own where it has them). */
  const cur = () => (scope === 'all' ? S.base(get()) : here());
  const patch = (p, what = 'setting') => set(S.update(get(), p, scope === 'all' ? 'all' : sceneNow()), what);
  // the fade in use may have changed (a change for every scene, or the scene's own): the running session follows it
  const syncFade = () => setSession({ ...session(), fade: here().fade * 1000 });

  el.querySelector('#scope').addEventListener('change', (e) => {
    scope = e.target.value === 'scene' ? 'scene' : 'all';
    render();
  });
  // × beside a setting's mark: that setting follows every scene again (a slider's exact value is hard to hit back)
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.own-clear[data-keys]');
    if (!b) return;
    e.preventDefault();
    const was = here().session;
    const row = b.closest('fieldset, .row, .step');
    set(S.clearOwn(get(), sceneNow(), b.dataset.keys.split(' ')), 'setting');
    if (here().session !== was) set(get(), 'session');
    syncFade();
    render();
    // focus stays at the row (its control), not back at the top of the screen
    (row?.querySelector('input:checked, input:not([type=radio]), button:not(.own-clear)') || el.querySelector('#scope input:checked'))?.focus();
  });
  $('#scope-clear').addEventListener('click', () => {
    const was = here().session;
    set(S.clearOwn(get(), sceneNow()), 'setting');
    if (here().session !== was) set(get(), 'session'); // a new length counts from now
    syncFade();
    beforeStill = null;
    render();
    el.querySelector('#scope input:checked')?.focus();
  });

  // radio groups (segmented and option lists)
  el.addEventListener('change', (e) => {
    const tg = e.target;
    if (tg.type === 'radio' && tg.name.startsWith('lang')) {
      set(S.setLang(get(), tg.value), 'lang');
      render();
      return;
    }
    if (tg.type === 'radio' && tg.closest('[data-key]')) {
      const key = tg.closest('[data-key]').dataset.key;
      const v = NUMERIC.includes(key) ? Number(tg.value) : tg.value;
      const before = here();
      if (key === 'fade') {
        patch({ fade: v });
        syncFade();
      } else if (key === 'session') {
        // a new length counts from now, if it is the length that plays (not when the scene has its own)
        const was = before.session;
        patch({ session: v }, 'setting');
        if (here().session !== was) set(get(), 'session');
      } else patch({ [key]: v });
      if (key === 'scene') {
        // another scene: the scope goes back to every scene (never "Alleen Water" without the carer choosing it), and
        // its own fade and length apply (a new length counts from now)
        scope = 'all';
        syncFade();
        if (here().session !== before.session) set(get(), 'session');
      }
      if (key === 'motion' || key === 'session') beforeStill = null;
      render();
      // an activity chosen: its line on what it does comes into view (it lies under the pictures, often below the fold)
      if (key === 'scene' && S.ACTIVITIES.includes(v)) {
        const note = document.getElementById(`${v}-note`);
        note?.scrollIntoView?.({ block: 'nearest', behavior: document.body.classList.contains('still') ? 'auto' : 'smooth' });
      }
    }
  });
  // the session length already chosen, chosen again (e.g. after the end): start it again from now
  el.addEventListener('click', (e) => {
    const tg = e.target;
    if (tg.type === 'radio' && tg.name === 'session' && tg.checked && Number(tg.value) === cur().session && e.detail !== -1) {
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
    const c = here();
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
  // Opnieuw beginnen: one tap, nothing to confirm (no setting changes): what plays ends, and the profile starts as when
  // the app opens (the sequence from step 1, the pictures, or its scene empty and calm), with a new session
  $('#start-over').addEventListener('click', () => {
    stopLearning();
    startOver();
  });
  // Instellingen terug naar <preset>: a second tap within four seconds confirms it (it changes this profile's settings)
  $('#preset-reset').addEventListener('click', () => {
    const btn = $('#preset-reset');
    const at = performance.now();
    const name = t(`q.${S.presetTarget(get())}`);
    if (at > resetSure) {
      resetSure = at + 4000;
      resetFrom = at;
      btn.textContent = t('q.reset.sure', { p: name });
      $('#preset-reset-done').textContent = t('q.reset.sure', { p: name }); // (a screen reader hears the question)
      btn.classList.add('sure');
      setTimeout(() => performance.now() > resetSure && render(), 4100);
      return;
    }
    if (at - resetFrom < 500) return; // a bounce or a double tap is not a second, deliberate tap
    resetSure = 0;
    set(S.resetToPreset(get()), 'setting');
    beforeStill = null;
    render();
    $('#preset-reset-done').textContent = t('q.reset.done', { p: name });
    btn.focus();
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
    resetSure = 0; // a second tap never resets another profile than the one it asked for
    $('#preset-reset-done').textContent = '';
    render();
  });
  // arrow keys move between the profiles (a radio group)
  el.querySelector('.profiles').addEventListener('keydown', (e) => {
    const all = [...el.querySelectorAll('[data-profile]')];
    const i = all.indexOf(document.activeElement);
    if (i < 0) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const b = all[(i + d + all.length) % all.length];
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

  // ---------- presets ----------
  el.querySelector('.presets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    set(S.applyPreset(get(), b.dataset.preset), 'setting');
    beforeStill = null;
    render();
  });

  // ---------- touch sensitivity and its test pad ----------
  $('#touch').addEventListener('input', (e) => {
    set(S.setTouchLevel(get(), Number(e.target.value)), 'setting');
    render();
  });
  $('#ignore-big').addEventListener('click', () => {
    set(S.update(get(), { ignoreBig: !S.base(get()).ignoreBig }), 'setting');
    render();
  });
  const padEl = $('#trypad');
  const pad = createPad(() => gateOf(S.base(get())));
  const marks = new Map(); // pointerId -> the mark that waits
  const padAt = (e) => {
    const r = padEl.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function mark(x, y, verdict, id) {
    let m = id !== undefined ? marks.get(id) : null;
    if (m) marks.delete(id);
    else {
      m = document.createElement('i');
      m.className = 'mark';
      m.append(document.createElement('em'));
      padEl.append(m);
    }
    m.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    m.classList.toggle('up', y > padEl.clientHeight - 74); // its word above it near the bottom edge, inward near a side
    m.classList.toggle('left', x < 64);
    m.classList.toggle('right', x > padEl.clientWidth - 64);
    m.dataset.v = verdict;
    m.firstChild.textContent = verdict === 'wait' ? '' : t(`t.w.${verdict}`);
    if (verdict === 'wait') {
      marks.set(id, m);
      return;
    }
    $('#pad-out').textContent = t(`t.v.${verdict}`);
    $('#pad-sized').hidden = !pad.sized;
    clearTimeout(m.timer);
    m.timer = setTimeout(() => m.classList.add('gone'), 1400);
    setTimeout(() => m.remove(), 2400);
    const all = padEl.querySelectorAll('.mark');
    if (all.length > 12) all[0].remove();
  }
  const show = (out) => out.forEach((v) => mark(v.x, v.y, v.verdict, v.id));
  let padTimer = 0;
  const padTick = () => {
    clearTimeout(padTimer);
    if (!marks.size) return;
    show(pad.tick(performance.now()));
    padTimer = setTimeout(padTick, 40);
  };
  padEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    padEl.setPointerCapture?.(e.pointerId);
    const p = padAt(e);
    const out = pad.down(e.pointerId, p.x, p.y, e.width || 0, e.height || 0, performance.now());
    if (!out.length) {
      mark(p.x, p.y, 'wait', e.pointerId);
      padTick();
    } else show(out);
  });
  padEl.addEventListener('pointermove', (e) => {
    const p = padAt(e);
    const m = marks.get(e.pointerId);
    if (m) m.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
    show(pad.move(e.pointerId, p.x, p.y, e.width || 0, e.height || 0, performance.now()));
  });
  padEl.addEventListener('pointerup', (e) => {
    const p = padAt(e);
    show(pad.up(e.pointerId, p.x, p.y, performance.now()));
  });
  padEl.addEventListener('pointercancel', (e) => {
    pad.cancel(e.pointerId);
    marks.get(e.pointerId)?.remove();
    marks.delete(e.pointerId);
  });
  padEl.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- the sequence ----------
  const seq = () => S.base(get()).seq;
  const setSeq = (q) => {
    set(S.setSeq(get(), q), 'seq');
    render();
  };
  $('#seq-on').addEventListener('click', () => {
    const q = seq();
    if (q.on) return setSeq({ on: false });
    // the first time: three steps to start from, the scene that plays first
    const steps = q.steps.length ? q.steps : [sceneNow(), ...S.SCENES.filter((s) => s !== sceneNow())].slice(0, 3).map((scene) => ({ scene, min: 5 }));
    setSeq({ on: true, steps });
  });
  $('#seq-strip').addEventListener('click', () => setSeq({ strip: !seq().strip }));
  $('#seq-add').addEventListener('click', () => {
    const q = seq();
    if (q.steps.length >= S.SEQ_MAX) return;
    // a scene not yet in the sequence, else the one after the last step's
    const last = q.steps[q.steps.length - 1]?.scene ?? sceneNow();
    const scene = S.SCENES.find((x) => !q.steps.some((st) => st.scene === x)) ?? S.SCENES[(S.SCENES.indexOf(last) + 1) % S.SCENES.length];
    setSeq({ steps: [...q.steps, { scene, min: 5 }], on: true });
    el.querySelector('#seq-steps li:last-child select')?.focus();
  });
  const stepsEl = $('#seq-steps');
  stepsEl.addEventListener('change', (e) => {
    const li = e.target.closest('li');
    if (!li || e.target.tagName !== 'SELECT') return;
    const i = Number(li.dataset.i);
    setSeq({ steps: seq().steps.map((s, k) => (k === i ? { ...s, scene: e.target.value } : s)) });
    stepsEl.querySelector(`li[data-i="${i}"] select`)?.focus();
  });
  stepsEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    const li = e.target.closest('li');
    if (!b || !li) return;
    const i = Number(li.dataset.i);
    const q = seq();
    if (b.dataset.do === 'del') {
      const steps = q.steps.filter((_, k) => k !== i);
      setSeq({ steps, on: q.on && steps.length > 0 });
      (stepsEl.querySelector(`li[data-i="${Math.min(i, steps.length - 1)}"] [data-do="del"]`) || $('#seq-add'))?.focus();
      return;
    }
    const m = S.SEQ_MINUTES;
    const k = m.indexOf(q.steps[i].min) + (b.dataset.do === 'more' ? 1 : -1);
    if (k < 0 || k >= m.length) return;
    setSeq({ steps: q.steps.map((s, j) => (j === i ? { ...s, min: m[k] } : s)) });
    stepsEl.querySelector(`li[data-i="${i}"] [data-do="${b.dataset.do}"]`)?.focus();
  });
  $('#seq-pause').addEventListener('click', () => {
    const r = run();
    if (r) runCtl.pause(!r.paused);
    render();
  });
  $('#seq-next').addEventListener('click', () => {
    // past the last step the sequence ends gently: back to play at once (as Nu afronden), so the end is seen
    if (runCtl.next()) {
      stopLearning();
      return resume();
    }
    render();
  });
  $('#seq-more').addEventListener('click', () => {
    runCtl.more();
    render();
  });
  // starting again from step 1 throws away where the resident is: a second tap within four seconds confirms it
  $('#seq-restart').addEventListener('click', () => {
    if (performance.now() > sureUntil) {
      sureUntil = performance.now() + 4000;
      $('#seq-restart').textContent = t('r.sure');
      setTimeout(() => performance.now() > sureUntil && renderRun(), 4100);
      return;
    }
    sureUntil = 0;
    runCtl.restart();
    render();
  });
  function renderSteps(q) {
    // (scenes and activities in two groups)
    const group = (label, list) => `<optgroup label="${label}">${list.map((s) => `<option value="${s}">${sceneName(s)}</option>`).join('')}</optgroup>`;
    const opts = group(t('r.scenes'), S.SCENES.filter((s) => !S.ACTIVITIES.includes(s))) + group(t('r.activities'), [...S.ACTIVITIES]);
    const want = q.steps.map((s) => `${s.scene}:${s.min}`).join(',') + t('r.step', { n: 0 });
    if (stepsEl.dataset.sig === want) return;
    stepsEl.dataset.sig = want;
    stepsEl.replaceChildren(
      ...q.steps.map((s, i) => {
        const li = document.createElement('li');
        li.dataset.i = String(i);
        const k = S.SEQ_MINUTES.indexOf(s.min);
        li.innerHTML =
          `<span class="n" aria-hidden="true">${i + 1}</span><img class="pic sm" src="img/${s.scene}.jpg" alt="" width="300" height="400">` +
          `<select aria-label="${t('r.scene', { n: i + 1 })}">${opts}</select>` +
          `<span class="stepper"><button type="button" data-do="less" aria-label="${t('r.less', { n: i + 1 })}"${k <= 0 ? ' disabled' : ''}>−</button>` +
          `<output>${t('r.min', { m: s.min })}</output>` +
          `<button type="button" data-do="more" aria-label="${t('r.longer', { n: i + 1 })}"${k >= S.SEQ_MINUTES.length - 1 ? ' disabled' : ''}>+</button></span>` +
          `<button type="button" class="own-clear del" data-do="del" aria-label="${t('r.del', { n: i + 1 })}">×</button>`;
        li.querySelector('select').value = s.scene;
        return li;
      }),
    );
  }

  // ---------- the three-step setup ----------
  function wiz(n) {
    wizard = n;
    if (n) el.dataset.wizard = String(n);
    else delete el.dataset.wizard;
    $('#wiz').hidden = !n;
    $('#wiz-nav').hidden = !n;
    render();
    if (n) $('#wiz-title').focus();
    else $('#carer-title').focus();
    el.scrollTop = 0;
  }
  const wizEnd = () => {
    set(S.setSetup(get()), 'device');
    wiz(0);
  };
  $('#wiz-open').addEventListener('click', () => wiz(1));
  $('#wiz-skip').addEventListener('click', wizEnd);
  $('#wiz-back').addEventListener('click', () => wiz(Math.max(1, wizard - 1)));
  $('#wiz-next').addEventListener('click', () => (wizard >= 3 ? wizEnd() : wiz(wizard + 1)));

  // ---------- the switch keys ----------
  // the next key pressed becomes the switch (a USB switch interface sends a key). Pressing the button again, or
  // Escape, stops listening; the two switches never share a key.
  for (const which of ['key1', 'key2']) {
    $(`#${which}-learn`).addEventListener('click', () => {
      if (learning === which) {
        stopLearning();
        $('#learn-note').textContent = t('b.nothing');
        return;
      }
      stopLearning();
      learning = which;
      $(`#${which}-learn`).classList.add('listening');
      $(`#${which}-learn`).textContent = t('b.press');
      $(`#${which}-learn`).setAttribute('aria-label', t('b.press.label', { n: which === 'key1' ? 1 : 2 }));
      $('#learn-note').textContent = t('b.press.note');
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
        $('#learn-note').textContent = t('b.nothing.esc');
        return;
      }
      if (S.MODIFIER_KEYS.includes(e.key)) return; // wait for a real key
      if (S.RESERVED_KEYS.includes(e.code) || S.RESERVED_KEYS.includes(e.key)) {
        $('#learn-note').textContent = t('b.reserved');
        return;
      }
      const which = learning;
      const other = cur()[which === 'key1' ? 'key2' : 'key1'];
      const key = { code: e.code || (e.key === ' ' ? 'Space' : e.key), label: keyLabel(e) };
      if (cur().access === 'twee' && S.isKey(e, other)) {
        $('#learn-note').textContent = t('b.taken', { k: key.label, n: which === 'key1' ? 2 : 1 });
        return;
      }
      patch({ [which]: key });
      stopLearning();
      $('#learn-note').textContent = t('b.saved', { k: key.label });
      $(`#${which}-learn`).focus();
      render();
    },
    true,
  );
  function stopLearning() {
    learning = null;
    for (const w of ['key1', 'key2']) {
      $(`#${w}-learn`).classList.remove('listening');
      $(`#${w}-learn`).textContent = t('b.learn');
      $(`#${w}-learn`).setAttribute('aria-label', t('b.learn.label', { n: w === 'key1' ? 1 : 2 }));
    }
  }

  // the device's pincode: the switch is on only when a code is saved (never "on" while nothing locks)
  let pinOpen = false;
  $('#pin-on').addEventListener('click', () => {
    if (get().device.pin !== '') {
      set(S.setPin(get(), ''), 'device');
      pinOpen = false;
      $('#pin-note').textContent = t('d.pin.none');
    } else {
      pinOpen = !pinOpen;
      $('#pin-note').textContent = pinOpen ? t('d.pin.choose') : '';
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
      $('#pin-note').textContent = t('d.pin.four');
      return;
    }
    set(S.setPin(get(), v), 'device');
    $('#pin-input').value = '';
    pinOpen = false;
    $('#pin-note').textContent = t('d.pin.saved');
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
    runCtl.finish();
    stopLearning();
    resume();
  });

  function render() {
    const st = get();
    const c = cur();
    const b = S.base(st);
    // which scenes the settings hold for, and which ones the playing scene has its own value for
    const sc = sceneNow();
    const name = sceneName(sc);
    const own = S.ownKeys(st, sc);
    for (const r of el.querySelectorAll('#scope input')) r.checked = r.value === scope;
    $('#scope-scene').textContent = t('sc.only', { s: name });
    el.querySelector('.scope').classList.toggle('mine', scope === 'scene');
    const words = list([...new Set(own.map((k) => t(`kw.${k}`)))]);
    $('#scope-note').textContent = t(scope === 'all' ? (own.length ? 'sc.n.allown' : 'sc.n.all') : own.length ? 'sc.n.sceneown' : 'sc.n.scene', { s: name, w: words });
    $('#scope-clear').hidden = !own.length;
    $('#scope-clear').textContent = t('sc.clear', { s: name });
    for (const tag of el.querySelectorAll('.scope-tag')) {
      tag.textContent = scope === 'all' ? t('sc.tag.all') : t('sc.tag.only', { s: name });
      tag.classList.toggle('mine', scope === 'scene');
    }
    const labs = new Map(); // a row's label -> the scene settings in that row
    for (const k of S.SCENE_KEYS) {
      const lab = rowLabel(k);
      if (lab) labs.set(lab, [...(labs.get(lab) || []), k]);
    }
    const cs = here();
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
      const word = mine.length ? valueWord(mine[0], cs) : '';
      // the values differ (else it would not be the scene's own), the words may not: then "Zand: eigen"; with sound
      // off everywhere the volume does not matter (no "Zand: uit" beside Geluid uit)
      const muted = keys.includes('sound') && !cs.sound && !b.sound;
      const differs = mine.some((k) => JSON.stringify(cs[k]) !== JSON.stringify(b[k]));
      tag.hidden = !mine.length || (scope === 'all' && (muted || !differs));
      tag.textContent = scope === 'scene' ? t('own') : `${name}: ${mine.length && word === valueWord(mine[0], b) ? t('own') : word}`;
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
      clr.setAttribute('aria-label', t('sc.clear', { s: rowName }));
    }
    $('#keys-all').hidden = scope === 'all';
    for (const p of el.querySelectorAll('[data-profile]')) {
      const on = p.dataset.profile === st.device.profile;
      p.setAttribute('aria-checked', String(on));
      p.tabIndex = on ? 0 : -1;
    }
    for (const g of el.querySelectorAll('[data-key]')) {
      const v = String(['tapMin', 'repeatGap', 'slide', 'start', 'scene', 'zandTool'].includes(g.dataset.key) ? b[g.dataset.key] : c[g.dataset.key]);
      for (const r of g.querySelectorAll('input[type=radio]')) r.checked = r.value === v;
    }
    for (const r of el.querySelectorAll('.lang input')) r.checked = r.value === (document.documentElement.lang === 'en' ? 'en' : 'nl');
    $('#sound').setAttribute('aria-checked', String(c.sound));
    $('#sound span').textContent = c.sound ? t('on') : t('off');
    $('#volume').value = String(c.volume);
    $('#volume').style.setProperty('--fill', `${Math.round(c.volume * 100)}%`);
    $('#volume').disabled = !c.sound;
    $('#volume-out').textContent = c.sound ? volumeWord(c.volume) : t('vol.0');
    $('#volume').setAttribute('aria-valuetext', $('#volume-out').textContent);
    $('#brightness').value = String(c.brightness);
    $('#brightness').style.setProperty('--fill', `${Math.round(((c.brightness - S.BRIGHT_MIN) / (1 - S.BRIGHT_MIN)) * 100)}%`);
    $('#bright-out').textContent = brightWord(c.brightness);
    $('#brightness').setAttribute('aria-valuetext', t('pct', { w: brightWord(c.brightness), p: Math.round(c.brightness * 100) }));
    $('#rm-note').hidden = !reduced();
    $('#all-still').setAttribute('aria-pressed', String(isStill()));
    // presets: which one this profile is at now
    const pr = S.presetOf(st);
    for (const p of el.querySelectorAll('[data-preset]')) p.setAttribute('aria-pressed', String(p.dataset.preset === pr));
    // Instellingen terug: to the preset chosen last; Opnieuw beginnen: its line says where it goes
    const back = t(`q.${S.presetTarget(st)}`);
    if (performance.now() > resetSure) {
      $('#preset-reset').textContent = t('q.reset', { p: back });
      $('#preset-reset').classList.remove('sure');
      if ($('#preset-reset-done').textContent.startsWith(t('q.reset.sure', { p: '' }).split(':')[0])) $('#preset-reset-done').textContent = '';
    }
    setText('#preset-reset-note', t('q.reset.note', { p: back }));
    setText('#over-sub', b.seq.on ? t('c.over.seq') : S.opensChooser(st) ? t('c.over.kiezen') : t('c.over.scene', { s: sceneName(b.scene) }));
    // touch
    const lv = S.touchLevel(b);
    $('#touch').value = String(lv < 0 ? nearestLevel(b) : lv);
    $('#touch').style.setProperty('--fill', `${Math.round(((lv < 0 ? nearestLevel(b) : lv) / 4) * 100)}%`);
    $('#touch-out').textContent = t(lv < 0 ? 't.lx' : `t.l${lv}`);
    $('#touch').setAttribute('aria-valuetext', $('#touch-out').textContent);
    const sum = [b.tapMin ? t('t.sum.hold', { s: secs(b.tapMin) }) : t('t.sum.now'), t('t.sum.repeat', { s: secs(b.repeatGap), cm: cm(b.slide) }), b.ignoreBig ? t('t.sum.big') : t('t.sum.palm')];
    // the numbers on the options as the language writes them (a decimal comma in Dutch, a point in English)
    for (const r of el.querySelectorAll('[data-key="tapMin"] input, [data-key="accept"] input, [data-key="slide"] input')) {
      const v = Number(r.value);
      const sp = r.nextElementSibling;
      if (!v) continue;
      sp.textContent = r.name === 'slide' ? cm(v) : secs(v);
    }
    $('#touch-sum').replaceChildren(...sum.map((s) => Object.assign(document.createElement('li'), { textContent: s })));
    $('#ignore-big').setAttribute('aria-checked', String(b.ignoreBig));
    // switches
    const scanning = c.access === 'schakelaar';
    $('#scan-hint').textContent = scanning ? t('b.scan.hint') : t('b.scan.only');
    $('#scan-less').disabled = !scanning || c.scanSeconds <= SCAN_MIN;
    $('#scan-more').disabled = !scanning || c.scanSeconds >= SCAN_MAX;
    $('#scan-out').textContent = secs(c.scanSeconds);
    const keys = c.access === 'schakelaar' || c.access === 'twee';
    $('#key-row').hidden = !keys;
    $('#key2-box').hidden = c.access !== 'twee';
    $('#key1-name').textContent = c.access === 'twee' ? t('b.key1.two') : t('b.key1');
    $('#key1-out').textContent = keyName(c.key1);
    $('#key2-out').textContent = keyName(c.key2);
    if (!learning) stopLearning();
    // the device
    const pinOn = st.device.pin !== '';
    $('#pin-on').setAttribute('aria-checked', String(pinOn));
    $('#hold-long').setAttribute('aria-checked', String(st.device.hold === 3));
    $('#pin-set').hidden = !(pinOn || pinOpen);
    $('#pin-save').textContent = pinOn ? t('d.pin.replace') : t('d.pin.save');
    // the sequence
    const q = b.seq;
    $('#seq-on').setAttribute('aria-checked', String(q.on));
    $('#seq-strip').setAttribute('aria-checked', String(q.strip));
    $('#seq-strip').hidden = !q.on;
    stepsEl.hidden = !q.on;
    if (q.on) renderSteps(q);
    $('#seq-add').hidden = !q.on || q.steps.length >= S.SEQ_MAX;
    el.querySelector('.c-scene').classList.toggle('by-seq', q.on);
    $('#scene-seq-note').hidden = !q.on;
    for (const i of el.querySelectorAll('#scene-pick input, #start-pick input')) i.disabled = q.on;
    for (const i of el.querySelectorAll('#session-pick input')) i.disabled = q.on;
    $('#choose-now').hidden = q.on;
    renderRun();
    // the wizard: the next button's words on its last step
    if (wizard) {
      for (const li of el.querySelectorAll('.wiz-steps li')) {
        const n = Number(li.dataset.n);
        li.classList.toggle('now', n === wizard);
        li.classList.toggle('done', n < wizard);
        if (n === wizard) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
      }
      $('#wiz-note').textContent = t(`w.n${wizard}`);
      $('#wiz-back').hidden = wizard === 1;
      $('#wiz-next span').textContent = wizard >= 3 ? t('w.done') : t('w.next');
    }
  }

  /** The run's state and the session's words: also once a second while the screen is open (main.js). */
  function renderRun() {
    const q = S.base(get()).seq;
    const r = run();
    const s = session();
    const ph = sessionLevel(s, now()).phase;
    const fresh = q.on && stale();
    $('#seq-run').hidden = !q.on;
    const live = !!r && !fresh;
    for (const id of ['#seq-pause', '#seq-next', '#seq-more']) $(id).disabled = !live || r.done;
    $('#seq-pause').textContent = r?.paused ? t('r.goon') : t('r.pause');
    if (performance.now() > sureUntil) $('#seq-restart').textContent = t('r.restart');
    $('#h-run').textContent = t(!r || fresh ? 'r.fresh.title' : r.done ? 'r.done.title' : 'r.running');
    $('#seq-pause').classList.toggle('on', !!r?.paused);
    setText('#seq-status', !q.on
      ? ''
      : fresh || !r
        ? t('r.fresh')
        : r.done
          ? t('r.done')
          : `${t('r.status', { i: r.i + 1, n: r.steps.length, name: sceneName(r.steps[r.i].scene), m: minutesOf(r, now()) })}${r.paused ? ` ${t('r.paused')}` : ''}`);
    const total = r && !fresh ? Math.round(r.steps.reduce((a, x) => a + x.ms, 0) / 60000 + (r.total - r.steps[r.i].ms) / 60000) : q.steps.reduce((a, x) => a + x.min, 0);
    // while a sequence runs, its +5 min stands in for Nog 10 minuten (after its end it is back); Nu afronden stays
    $('#more10').hidden = q.on && !!r && !r.done && !fresh;
    const left = minutesLeft(s, now());
    setText('#session-out',
      q.on && (!r || !r.done || fresh)
        ? t('r.total', { m: total })
        : ph === 'ended'
          ? t('se.ended')
          : ph === 'fading'
            ? t('se.fading')
            : left === null
              ? t('se.isopen')
              : t('se.left', { m: left }));
  }
  /** A live region's words, written only when they change (else a screen reader may read them out every second). */
  const setText = (sel, text) => {
    const n = $(sel);
    if (n.textContent !== text) n.textContent = text;
  };
  const nearestLevel = (b) => {
    let best = 0;
    let d = Infinity;
    S.TOUCH_LEVELS.forEach((l, i) => {
      const e = Math.abs(S.TAP_MINS.indexOf(l.tapMin) - S.TAP_MINS.indexOf(b.tapMin)) + Math.abs(S.SLIDES.indexOf(l.slide) - S.SLIDES.indexOf(b.slide));
      if (e < d) {
        d = e;
        best = i;
      }
    });
    return best;
  };

  /** On opening: nothing half done from an earlier visit. `first`: the first visit on this device (the setup opens). */
  function open(first = false) {
    pinOpen = false;
    resetSure = 0;
    $('#preset-reset-done').textContent = '';
    beforeStill = null; // Alles stil's undo belongs to one visit
    scope = 'all'; // every visit starts on the settings for every scene
    stopLearning();
    $('#pin-note').textContent = get().device.pin ? t('d.pin.is') : '';
    $('#learn-note').textContent = '';
    $('#pad-out').textContent = '';
    for (const m of padEl.querySelectorAll('.mark')) m.remove();
    marks.clear();
    $('#touch-more').open = S.touchLevel(S.base(get())) < 0; // values set apart: the advanced part is open
    wizard = first && !get().device.setup ? 1 : 0;
    if (wizard) el.dataset.wizard = '1';
    else delete el.dataset.wizard;
    $('#wiz').hidden = !wizard;
    $('#wiz-nav').hidden = !wizard;
    render();
  }

  return { render, renderRun, open, wizardOn: () => wizard > 0 };
}
