'use strict';
const VERSION = '5.0.40';
const CACHE = `nitzanim-race-06-v${VERSION}`;
const scope = new URL(self.registration.scope);
const urlFor = file => new URL(file, scope).href;
const HOME = urlFor('./');
const INDEX = urlFor('./index.html');
const shell = [
  './', `./css/tokens.css?v=${VERSION}`, `./js/v5-core.js?v=${VERSION}`, `./js/v5.js?v=${VERSION}`, `./css/v5.css?v=${VERSION}`,
  './assets/assistant-hebrew-wght-normal.woff2', './assets/assistant-latin-wght-normal.woff2',
  './assets/fira-code-latin-wght-normal.woff2', './assets/race-track.svg', './assets/nitzi.svg', './css/race-free-entry.css', './css/race-assist.css', './js/race-assist.js', './css/race-practice.css', './js/race-practice.js', './js/race-free-entry.js',
  './assets/secular-one-hebrew.woff2', './assets/secular-one-latin.woff2',
  './data/python-lab.json', './data/python_challenges.json', './data/questions.json',
  './js/gatekeeper.js', './js/runner.js'
];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const responses = await Promise.all(shell.map(async file => {
      const request = new Request(urlFor(file), {cache:'reload'});
      const response = await fetch(request);
      if (!response.ok) throw new Error('Station shell is incomplete');
      if (file === './' && (!(response.headers.get('content-type') || '').includes('text/html') ||
        !(await response.clone().text()).includes(`tokens.css?v=${VERSION}`))) throw new Error('Station shell versions differ');
      return [request, response];
    }));
    await Promise.all(responses.map(([request, response]) => cache.put(request, response)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('nitzanim-race-06-') && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (request.mode === 'navigate' && [HOME, INDEX].includes(url.origin + url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok && (response.headers.get('content-type') || '').includes('text/html')) {
          if ((await response.clone().text()).includes(`tokens.css?v=${VERSION}`)) await cache.put(HOME, response.clone());
          return response;
        }
        return await cache.match(HOME) || response;
      } catch { return await cache.match(HOME) || Response.error(); }
    })());
    return;
  }
  if (url.pathname.endsWith('.json')) {
    const refresh = caches.open(CACHE).then(async cache => {
      const response = await fetch(request, {cache:'no-cache'});
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }).catch(() => null);
    event.waitUntil(refresh);
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return await cache.match(request) || await refresh || Response.error();
    })());
  } else if (/\.(?:css|js|woff2|svg)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const saved = await cache.match(request);
      if (saved) return saved;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
  }
});
