'use strict';

const scope = self.registration.scope;
const prefix = 'factor-ai-shell:' + scope + ':';
const cacheName = prefix + 'v2';
const home = scope;
const manifest = new URL('./manifest.json', scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([home, manifest].map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(scope)) return;

  const isNavigation = request.mode === 'navigate';
  const isManifest = url.href === manifest;
  if (!isNavigation && !isManifest) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (isManifest) {
      return (await cache.match(manifest)) || fetch(request);
    }

    // Try the requested route first while online; use the app shell offline.
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const copy = response.clone();
        if (new URL(response.url).origin === self.location.origin) {
          await cache.put(home, copy);
        }
        return response;
      }
    } catch (_) {
      // Offline: continue with the cached application shell.
    }
    return (await cache.match(home)) || Response.error();
  })());
});
