// Offline: the app's own files, cached at install, served from the cache first. No other requests are ever made.
const VERSION = 'luwte-v0.1.0';
const FILES = [
  './',
  'index.html',
  'app.css',
  'manifest.webmanifest',
  'icon.svg',
  'js/main.js',
  'js/carer.js',
  'js/settings.js',
  'js/session.js',
  'js/scan.js',
  'js/touch.js',
  'js/contrast.js',
  'js/audio.js',
  'js/core/pond.js',
  'js/core/tray.js',
  'js/scenes/stage.js',
  'js/scenes/water.js',
  'js/scenes/zand.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)),
  );
});
