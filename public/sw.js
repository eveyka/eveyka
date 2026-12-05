const CACHE_NAME = 'eveyka-pwa-v3';
const ASSETS_TO_CACHE = [
  '/manifest.json',
  '/favicon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  if (
    event.request.method !== 'GET' ||
    !url.startsWith('http') ||
    url.includes('localhost:5173') ||
    url.includes('/@vite') ||
    url.includes('/src/') ||
    url.includes('/api/') ||
    url.includes('/uploads/') ||
    url.includes('/assets/')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok && ASSETS_TO_CACHE.some((p) => url.endsWith(p))) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then(
          (cached) =>
            cached ||
            new Response('Offline', { status: 503, statusText: 'Service Unavailable' })
        )
      )
  );
});
