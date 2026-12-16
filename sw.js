'use strict';

const scope = self.registration.scope;
const prefix = 'factor-ai-shell:' + scope + ':';
const cacheName = prefix + 'v3';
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
  const root = new URL(scope).pathname;
  const isHome = request.mode === 'navigate' && [root, root + 'index.html', root + 'index'].includes(url.pathname);
  const isManifest = url.href === manifest;
  if (!isHome && !isManifest) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(isManifest ? manifest : home);
    return cached || fetch(request);
  })());
});
