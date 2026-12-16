/* CareRhythm service worker: makes the whole app work with no internet.
   All app files are saved on the phone on the first visit. All care data stays on the device (localStorage). */
const CACHE = 'carerhythm-offline-v15';
const FONTS = 'carerhythm-fonts-v1';
const FILES = ['./', 'index.html', 'manifest.json', 'assets/carerhythm.css?v=17', 'assets/carerhythm.js?v=16',
  'assets/native.js?v=3', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png', 'assets/icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function swr(cacheName, req, fallbackKey) {
  return caches.open(cacheName).then(cache => cache.match(fallbackKey || req).then(hit => {
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(fallbackKey || req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Google Fonts: saved the first time the phone is online, then used offline.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(swr(FONTS, req)); return; }
  if (url.origin !== location.origin) return;
  // The app is one page (index.html). Every page open is answered from the saved copy.
  if (req.mode === 'navigate') { e.respondWith(swr(CACHE, req, 'index.html').then(r => r || caches.match('index.html'))); return; }
  e.respondWith(swr(CACHE, req));
});

// Tapping the alarm notification brings the app to the front.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  }));
});
