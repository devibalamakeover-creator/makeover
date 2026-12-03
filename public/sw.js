// Network only: never cache customer, booking, payment or authentication data.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
 if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return;
 event.respondWith(fetch(event.request).catch(() => new Response('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Makeover offline</title><body><h1>Internet connection required</h1><p>Reconnect to access your beauty parlour records.</p><button onclick="location.reload()">Retry</button></body></html>', {headers:{'Content-Type':'text/html; charset=utf-8'},status:503})));
});
