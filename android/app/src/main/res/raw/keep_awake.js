// The Screen Wake Lock API for Luwte's Android app, run in the page before the page's own scripts
// (KeepAwakePlugin.java). The web app only knows navigator.wakeLock (web/js/main.js); here request('screen') asks the
// app to keep the tablet's screen on, and the sentinel's release() lets it sleep again. As in a browser: a request
// from a hidden page is refused, and a lock is released when the page is hidden (the web app asks again at the next
// touch or switch press). tests/unit/android.test.mjs runs this file.
(() => {
  if (navigator.wakeLock && navigator.wakeLock.luwte) return;
  const native = (on) => {
    try {
      return window.Capacitor.nativePromise('KeepAwake', 'set', { on });
    } catch (e) {
      return Promise.reject(e);
    }
  };
  let held = 0; // locks not yet released: the screen may sleep when the last one goes
  const request = async (type = 'screen') => {
    if (type !== 'screen') throw new TypeError(`unknown wake lock type: ${type}`);
    if (document.visibilityState !== 'visible') throw new DOMException('the page is not visible', 'NotAllowedError');
    await native(true);
    held++;
    const lock = new EventTarget();
    const hidden = () => {
      if (document.visibilityState !== 'visible') lock.release();
    };
    lock.type = 'screen';
    lock.released = false;
    lock.release = async () => {
      if (lock.released) return;
      lock.released = true;
      document.removeEventListener('visibilitychange', hidden);
      if (--held === 0) await native(false).catch(() => {});
      lock.dispatchEvent(new Event('release'));
    };
    document.addEventListener('visibilitychange', hidden);
    return lock;
  };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { luwte: true, request } });
})();
