// Offline use: the app's own files are cached at install. No other requests are ever made.
//
// - The page itself (a navigation) comes from the network first, so a new version is always picked up and a stale or
//   broken cache can never keep the app from starting; offline (or after 3 s without an answer) the cached page is used.
// - The other files come from the cache and are refreshed in the background.
// - Cloudflare Access's own paths (/cdn-cgi/) are never touched, and a redirect (an expired Access session) is passed
//   on as it is, so the browser can follow it to the login.
// - VERSION changes with every release that changes a file (tests/unit/files.test.mjs checks the list).
const VERSION = 'luwte-v0.7.0';
const FILES = [
  './',
  'app.css',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'icon-180.png',
  'js/main.js',
  'js/carer.js',
  'js/chooser.js',
  'js/settings.js',
  'js/session.js',
  'js/scan.js',
  'js/touch.js',
  'js/contrast.js',
  'js/audio.js',
  'js/gate.js',
  'js/seq.js',
  'js/i18n.js',
  'js/core/pond.js',
  'js/core/tray.js',
  'js/core/lights.js',
  'js/core/grass.js',
  'js/core/air.js',
  'js/core/klank.js',
  'js/core/scale.js',
  'js/core/strooi.js',
  'js/core/geluiden.js',
  'js/scenes/stage.js',
  'js/scenes/water.js',
  'js/scenes/zand.js',
  'js/scenes/licht.js',
  'js/scenes/wind.js',
  'js/scenes/klank.js',
  'js/scenes/strooien.js',
  'js/scenes/geluiden.js',
  'img/water.jpg',
  'img/zand.jpg',
  'img/licht.jpg',
  'img/wind.jpg',
  'img/klank.jpg',
  'img/strooien.jpg',
  'img/geluiden.jpg',
  'img/dieren/koe.png',
  'img/dieren/schaap.png',
  'img/dieren/paard.png',
  'img/dieren/eend.png',
  'img/dieren/kip.png',
  'img/dieren/kat.png',
  'img/dieren/varken.png',
  'img/dieren/hond.png',
  'snd/koe.mp3',
  'snd/schaap.mp3',
  'snd/paard.mp3',
  'snd/eend.mp3',
  'snd/kip.mp3',
  'snd/kat.mp3',
  'snd/varken.mp3',
  'snd/hond.mp3',
];

self.addEventListener('install', (e) => {
  // each file on its own: one that fails (a hiccup, an Access redirect) does not stop the others or the install
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.all(FILES.map((f) => fetch(f, { cache: 'reload' }).then((r) => (r.ok && !r.redirected ? c.put(f, r) : null)).catch(() => null))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// the app's own address: the scope ('/'), or its index.html
const isApp = (u) => {
  const root = new URL('./', self.registration ? self.registration.scope : self.location.href).pathname;
  return u.pathname === root || u.pathname === `${root}index.html`;
};
const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/cdn-cgi/')) return;
  if (req.mode === 'navigate') {
    // only the app itself is kept as './'. The pages about Luwte and its privacy are network pages: a visit to one
    // must never take the app's place in the cache (and an offline start then show that page)
    if (!isApp(url)) return;
    e.respondWith(
      Promise.race([fetch(req), timeout(3000)])
        .then((r) => {
          if (r.ok && !r.redirected && r.type === 'basic' && isApp(new URL(r.url || req.url))) caches.open(VERSION).then((c) => c.put('./', r.clone()));
          return r;
        })
        .catch(() => caches.match('./').then((hit) => hit || fetch(req))),
    );
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const fresh = fetch(req)
        .then((r) => {
          if (r.ok && !r.redirected && r.type === 'basic') caches.open(VERSION).then((c) => c.put(req, r.clone()));
          return r;
        })
        .catch(() => hit);
      return hit || fresh;
    }),
  );
});
