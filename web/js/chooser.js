// The picture chooser (design-v0 section 4: "an optional picture-only chooser of at most four"; mockup 03-kiezen): four
// large picture tiles, one per scene. It opens
// - on a new device, for the carer ("eerst"): a title, a small name under each picture and one line on how to come back
//   (the carer corner), so every scene is found on the first visit;
// - on every start when the profile asks for it ("speler", Bij het openen: Eerst kiezen): pictures only, no words on
//   screen, for the player to choose; then the scene fills the screen and nothing leads back here but the carer corner.
// A touch picks the tile it went down on when it lifts, however long it stayed or however far it drifted (a slow
// press, a tremor, a palm); a keyboard picks the focused tile. With a switch or a keyboard the scenes' ring of light
// moves over the tiles (createScan) and keyboard focus goes with it; a press picks the ringed tile. On a pick the
// chooser fades out over the scene (at once with reduced motion).
// v4: the profile's touch sensitivity holds here too (gate.js): a large contact is left out if the carer asks, and a
// touch that must stay a while shows its ring only once it has, picks nothing when lifted sooner, and nothing when it
// slid further than allowed before that.
import { createScan, scanTick, scanMove, scanActed } from './scan.js';
import { isLarge, onWaitMove } from './gate.js';
import { t } from './i18n.js';

export const FADE_MS = 600;

export function createChooser({ pick, say, paused = () => false, touched = () => {}, gate = () => ({ hold: 0, slide: 40, big: false }) }) {
  const el = document.querySelector('#kiezen');
  const stage = document.querySelector('#stage');
  const tiles = [...el.querySelectorAll('[data-scene]')];
  let scan = null;
  let timer = 0;
  let open_ = false;
  let fading = 0;
  const downOn = new Map(); // pointerId -> the tile it went down on
  let pointerAt = -Infinity; // the last pointer down or up on the chooser (its own click follows and is not a pick)
  const held = new Map(); // pointerId -> { t, x, y, ok, timer }: the carer's touch rules for this touch

  const ours = new Set(); // pointers that came down on the chooser: their own click is never a second (or a refused) pick
  el.addEventListener('pointerdown', (e) => {
    if (!open_) return;
    touched();
    ours.add(e.pointerId);
    pointerAt = performance.now();
    const b = e.target.closest('[data-scene]');
    if (b) {
      e.preventDefault();
      const g = gate();
      if (g.big && isLarge(e.width, e.height)) return; // a palm or an arm, left out
      downOn.set(e.pointerId, b);
      const h = { x: e.clientX, y: e.clientY, ok: g.hold <= 0, timer: 0 };
      held.set(e.pointerId, h);
      // the ring shows on the touched tile at once (also for a long press), or once the touch has stayed long enough
      if (h.ok) b.classList.add('pressed');
      else
        h.timer = setTimeout(() => {
          if (held.get(e.pointerId) !== h || !downOn.has(e.pointerId)) return;
          h.ok = true;
          b.classList.add('pressed');
        }, g.hold);
    }
  });
  el.addEventListener('pointermove', (e) => {
    const h = held.get(e.pointerId);
    if (!h || h.ok) return;
    if (onWaitMove(gate(), h.x, h.y, e.clientX, e.clientY, isLarge(e.width, e.height))) {
      clearTimeout(h.timer);
      unpress(e.pointerId); // slid away (or grew to a palm) before it counted: a brush, it picks nothing
    }
  });
  const unpress = (id) => {
    const b = downOn.get(id);
    downOn.delete(id);
    clearTimeout(held.get(id)?.timer);
    const ok = held.get(id)?.ok !== false;
    held.delete(id);
    if (b && ![...downOn.values()].includes(b)) b.classList.remove('pressed');
    return ok ? b : null;
  };
  let keyAt = -Infinity; // the last key on the chooser
  window.addEventListener('pointerup', (e) => {
    if (ours.delete(e.pointerId)) pointerAt = performance.now();
    const b = unpress(e.pointerId);
    if (b && open_) {
      pointerAt = performance.now();
      pick(b.dataset.scene);
    }
  });
  el.addEventListener('keydown', () => (keyAt = performance.now()), true);
  window.addEventListener('pointercancel', (e) => {
    ours.delete(e.pointerId);
    unpress(e.pointerId);
  });
  // a click from a pointer was handled on its release. Any other click picks (a keyboard, a screen reader's double
  // tap), except a key's click while switch scanning: there a press goes through the switch's acceptance time and
  // debounce (main.js)
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-scene]');
    if (!b) return;
    e.preventDefault();
    const t = performance.now();
    if (!open_ || t - pointerAt < 800 || (scan && t - keyAt < 800)) return;
    pick(b.dataset.scene);
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  /**
   * Show the ring on the tile it is on. Keyboard focus goes with it, so a key that activates the focused button and a
   * switch press that picks the ringed tile always mean the same tile (a screen reader reads the tile as it moves).
   */
  function ring() {
    tiles.forEach((t, i) => {
      const on = !!scan && i === scan.i;
      t.classList.toggle('on', on);
      t.classList.toggle('resting', on && scan.resting);
      t.tabIndex = scan && !on ? -1 : 0;
    });
    if (scan && open_ && document.activeElement !== tiles[scan.i]) tiles[scan.i].focus({ preventScroll: true });
  }

  /** For a screen reader when focus does not move (the first tile on opening): where the ring is. */
  function announce() {
    if (scan) say(t('k.say', { name: tiles[scan.i].getAttribute('aria-label'), i: scan.i + 1, n: tiles.length }));
  }

  /** Where focus belongs on the chooser: the ringed tile, the title (the carer's first visit) or the chooser itself. */
  function focus() {
    if (scan) tiles[scan.i].focus({ preventScroll: true });
    else if (el.dataset.mode === 'eerst') el.querySelector('h1').focus({ preventScroll: true });
    else el.focus({ preventScroll: true });
  }

  /** Open: `mode` "eerst" or "speler"; the ring starts on `scene`; `access` and `seconds` as on the carer screen. */
  function open(mode, scene, access, seconds) {
    clearTimeout(fading);
    el.classList.remove('leaving');
    el.inert = false;
    el.dataset.mode = mode;
    el.hidden = false;
    open_ = true;
    // the scene underneath is not there for a screen reader or a keyboard while the chooser covers it
    stage.inert = true;
    stage.setAttribute('aria-hidden', 'true');
    const at = Math.max(0, tiles.findIndex((t) => t.dataset.scene === scene));
    scan = access === 'geen' ? null : createScan(tiles.length, seconds, access === 'schakelaar');
    if (scan) scan.i = at;
    ring();
    clearInterval(timer);
    if (scan?.auto) {
      timer = setInterval(() => {
        // the ring waits while the carer screen or the pincode lies over the chooser, or the page is hidden
        if (scan && !scan.held && !paused() && scanTick(scan, 0.1)) ring();
      }, 100);
    }
    focus();
    announce();
  }

  /** Close: at once, or (`fade`) fading out over the scene that now plays under it (the picked ring stays till gone). */
  function close(fade = false) {
    open_ = false;
    clearInterval(timer);
    timer = 0;
    scan = null;
    downOn.clear();
    for (const h of held.values()) clearTimeout(h.timer);
    held.clear();
    stage.inert = false;
    stage.removeAttribute('aria-hidden');
    const done = () => {
      el.hidden = true;
      el.inert = false;
      el.classList.remove('leaving');
      for (const t of tiles) t.classList.remove('pressed');
      ring();
    };
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!fade || reduced) return done();
    el.inert = true; // out of the keyboard's and the screen reader's way while it fades
    el.classList.add('leaving');
    fading = setTimeout(() => !open_ && done(), FADE_MS);
  }

  /** A switch press: pick the ringed tile; a press on a ring that has come to rest wakes it (the player may look). */
  function act(i = scan?.i) {
    if (scan?.resting) {
      scanActed(scan);
      ring();
      announce();
      return;
    }
    if (scan) scanActed(scan);
    pick(tiles[i ?? 0].dataset.scene);
  }

  function move(d) {
    if (!scan) return;
    scanMove(scan, d);
    ring();
  }

  return { open, close, act, move, focus, isOpen: () => open_, scan: () => scan };
}
