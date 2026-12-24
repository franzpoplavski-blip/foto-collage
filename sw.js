// Service worker: keeps the app available offline.
// Raise the version with every release that changes one of the files, or installed apps keep the old ones.
const CACHE = 'foto-collage-v7';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './css/app.css',
  './js/i18n.js',
  './js/config.js',
  './js/drawing.js',
  './js/history.js',
  './js/templates.js',
  './js/gestures.js',
  './js/photos.js',
  './js/export.js',
  './js/ui.js',
  './js/start.js',
  './lang/de.js',
  './lang/en.js',
  './lang/zh.js',
  './lang/zh_hant.js',
  './lang/hi.js',
  './lang/es.js',
  './lang/ar.js',
  './lang/fr.js',
  './lang/bn.js',
  './lang/pt.js',
  './lang/id.js',
  './lang/ur.js',
  './lang/ru.js',
  './lang/ja.js',
  './lang/pcm.js',
  './lang/mr.js',
  './lang/te.js',
  './lang/tr.js',
  './lang/ta.js',
  './lang/yue.js',
  './lang/vi.js',
];

// 'reload' skips the HTTP cache of the browser, so a new version never picks up old files.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Answer from the cache. Never refresh single files here: that would mix files of two versions.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(caches.match(req, { ignoreSearch: true }).then(cached => cached || fetch(req)));
});
