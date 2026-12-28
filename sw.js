/* Armador de Mesa — funciona sin internet */
const VERSION = 'v1_11_1';
const CACHE_NAME = 'armador-mesa-' + VERSION;
const URLS_TO_CACHE = ['./', './index.html', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png'];
const IA_CACHE = 'armador-ia-1'; // la IA pesa mucho: se conserva al cambiar de versión
const MUESTRA_CACHE = 'armador-muestra-1'; // modelos 3D: también se conservan
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(URLS_TO_CACHE)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => (k.startsWith('armador-mesa-') && k !== CACHE_NAME) ? caches.delete(k) : null));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  const data = event && event.data;
  if (!data) return;
  if (data.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (data.type === 'GET_VERSION' && event.ports && event.ports[0]) event.ports[0].postMessage({ type: 'VERSION', version: VERSION });
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const mine = url.origin === self.location.origin, font = FONTS.test(request.url);
  if (!mine && !font) return;
  event.respondWith(
    caches.match(request, { ignoreSearch: mine && request.mode === 'navigate' }).then(cached => {
      if (cached) return cached;
      return fetch(request).then(resp => {
        if (resp && (resp.ok || resp.type === 'opaque')) {
          const copy = resp.clone();
          caches.open(/\/ia\/v\d+-\d+\.js$/.test(url.pathname) ? IA_CACHE : /\/muestra\/v\d+-[\w-]+\.js$/.test(url.pathname) ? MUESTRA_CACHE : CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return resp;
      }).catch(() => request.mode === 'navigate' ? caches.match('./index.html') : Response.error());
    })
  );
});
