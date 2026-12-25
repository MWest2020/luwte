// The picture chooser (design-v0 section 4: "an optional picture-only chooser of at most four"; mockup 03-kiezen): four
// large picture tiles, one per scene. It opens
// - on a new device, for the carer ("eerst"): a title, a small name under each picture and one line on how to come back
//   (the carer corner), so every scene is found on the first visit;
// - on every start when the profile asks for it ("speler", Bij het openen: Eerst kiezen): pictures only, no words on
//   screen, for the player to choose; then the scene fills the screen and nothing leads back here but the carer corner.
// With a switch or a keyboard the same ring of light as in the scenes moves over the tiles (createScan); a press picks
// the ringed tile. Touch always works.
import { createScan, scanTick, scanMove, scanActed } from './scan.js';

export function createChooser({ pick, say }) {
  const el = document.querySelector('#kiezen');
  const tiles = [...el.querySelectorAll('[data-scene]')];
  let scan = null;
  let timer = 0;

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-scene]');
    if (!b || el.hidden) return;
    e.preventDefault();
    pick(b.dataset.scene);
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  function ring() {
    tiles.forEach((t, i) => {
      const on = !!scan && i === scan.i;
      t.classList.toggle('on', on);
      t.classList.toggle('resting', on && scan.resting);
    });
  }

  function announce() {
    if (scan) say(`${tiles[scan.i].getAttribute('aria-label')}, ${scan.i + 1} van ${tiles.length}`);
  }

  /** Open: `mode` "eerst" or "speler"; the ring starts on `scene`; `access` and `seconds` as on the carer screen. */
  function open(mode, scene, access, seconds) {
    el.dataset.mode = mode;
    el.hidden = false;
    const at = Math.max(0, tiles.findIndex((t) => t.dataset.scene === scene));
    scan = access === 'geen' ? null : createScan(tiles.length, seconds, access === 'schakelaar');
    if (scan) scan.i = at;
    ring();
    clearInterval(timer);
    if (scan?.auto) {
      timer = setInterval(() => {
        if (scan && !scan.held && scanTick(scan, 0.1)) {
          ring();
          announce();
        }
      }, 100);
    }
    // the carer's first visit: start at the title (a screen reader reads it first); else nothing has focus yet
    if (mode === 'eerst') el.querySelector('h1').focus({ preventScroll: true });
    announce();
  }

  function close() {
    el.hidden = true;
    clearInterval(timer);
    timer = 0;
    scan = null;
    ring();
  }

  /** A switch press: pick the ringed tile. */
  function act(i = scan?.i) {
    if (scan) scanActed(scan);
    pick(tiles[i ?? 0].dataset.scene);
  }

  function move(d) {
    if (!scan) return;
    scanMove(scan, d);
    ring();
    announce();
  }

  return { open, close, act, move, isOpen: () => !el.hidden, scan: () => scan };
}
