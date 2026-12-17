/* Payday Reef offline support: keeps a copy of the app's own files so it opens without internet.
   It only ever fetches files from this same site. Your budget is never in these requests. */
const PREFIX = 'payday-reef-';
const CACHE = PREFIX + 'X9lvreHpfg';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-512.png', './icon-192.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// Remove only this app's older copies, never another site's caches.
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first (so updates arrive), but give up after 3 seconds and use the saved copy.
// Only good responses are saved, so an error page never becomes the offline copy.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const fromCache = () => caches.match(e.request).then((m) => m || caches.match('./index.html'));
  const fromNetwork = fetch(e.request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return res;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
  e.respondWith(
    Promise.race([fromNetwork, timeout])
      .then((res) => (res && res.ok ? res : fromCache().then((m) => m || res || fromNetwork)))
      .catch(() => fromCache())
  );
});
