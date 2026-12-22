'use strict';
const CACHE='nitzanim-race-06-v3.0.0';
const SCOPE=new URL(self.registration.scope);
const HOME=new URL('./', SCOPE).href;
const INDEX=new URL('./index.html', SCOPE).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response=await fetch(new Request(HOME, {cache:'reload'}));
    if (!response.ok || !(response.headers.get('content-type') || '').includes('text/html')) throw new Error('Station 06 is not yet ready');
    const cache=await caches.open(CACHE);
    await cache.put(HOME,response);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names=await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith('nitzanim-race-06-')&&name!==CACHE).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method!=='GET' || event.request.mode!=='navigate') return;
  const url=new URL(event.request.url);
  const key=url.origin+url.pathname;
  if (key!==HOME && key!==INDEX) return;
  event.respondWith((async () => {
    const cache=await caches.open(CACHE);
    try {
      const response=await fetch(event.request);
      if (response.ok && (response.headers.get('content-type') || '').includes('text/html')) {
        await cache.put(HOME,response.clone());return response;
      }
      return await cache.match(HOME) || response;
    } catch {
      return await cache.match(HOME) || Response.error();
    }
  })());
});
