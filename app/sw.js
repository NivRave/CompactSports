// Caches the app's own files so it opens instantly and installs. ESPN data and logos are never intercepted.
// shortcut: stale-while-revalidate per file, so the first load after a deploy runs the previous version
// (rarely, a mix of old and new files). Upgrade to versioned precaching if a release ever changes module interfaces.
const CACHE = 'cs-shell-v2'; // bump when SHELL changes so old caches are dropped
const SHELL = [
  './',
  './app.js',
  './config.js',
  './providers/espn.js',
  './lib/cache.js',
  './lib/day.js',
  './lib/poll.js',
  './lib/router.js',
  './views/dom.js',
  './views/matches.js',
  './views/match.js',
  './views/competitions.js',
  './styles/tokens.css',
  './styles/app.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('cs-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    if (!hit) return fresh;
    event.waitUntil(fresh.catch(() => {}));
    return hit;
  }));
});
