const CACHE_NAME = 'folio-cache-v3';
const CORE_ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const assetsToCache = new Set(CORE_ASSETS);
      try {
        const response = await fetch('/index.html', { cache: 'no-cache' });
        if (response.ok) {
          const html = await response.text();
          const assetRegex = /(?:src|href)=["'](\/assets\/[^"']+)["']/g;
          let match;
          while ((match = assetRegex.exec(html)) !== null) {
            assetsToCache.add(match[1]);
          }
        }
      } catch {
        // Proceed with core assets if offline during install
      }
      await cache.addAll(Array.from(assetsToCache));
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreVary: true });
      if (cached) {
        return cached;
      }

      try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok && networkResponse.type === 'basic') {
          await cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        if (request.mode === 'navigate') {
          const fallback =
            (await cache.match('/index.html', { ignoreVary: true })) ||
            (await cache.match('/', { ignoreVary: true }));
          if (fallback) {
            return fallback;
          }
        }
        return Response.error();
      }
    })()
  );
});
