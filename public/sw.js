// Retire only this site's old offline homepage cache.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(caches.delete('pingtungpark-v1').then(()=>self.registration.unregister()).then(()=>self.clients.claim())));

// The retirement worker may still control a page briefly. Never use an offline
// page or cached analytics document for the frame.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !['/analytics-frame', '/analytics-frame/'].includes(url.pathname)) return;
  event.respondWith(fetch(event.request, { cache: 'no-store' }).catch(() => new Response(null, {
    status: 503,
    headers: { 'Cache-Control': 'no-store, no-transform', 'X-Robots-Tag': 'noindex, nofollow' }
  })));
});
