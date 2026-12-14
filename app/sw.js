// Caches the app's own files so it opens instantly and installs. ESPN data and logos are never intercepted.
// Stale-while-revalidate per file: the first load after a deploy runs the previous version, so when a refreshed
// file differs from the cached one the worker waits for every pending write and tells open pages (X2).
const CACHE = 'cs-shell-v31'; // bump when SHELL changes so old caches are dropped
// Language files (i18n/) and the Hebrew font are not listed: each is cached by the fetch handler below when first used (V2).
const SHELL = [
  './',
  './app.js',
  './config.js',
  './providers/espn.js',
  './providers/index.js',
  './providers/fifa.js',
  './lib/cache.js',
  './lib/day.js',
  './lib/poll.js',
  './lib/router.js',
  './lib/prefs.js',
  './lib/pitch.js',
  './lib/alerts.js',
  './views/alerts.js',
  './heal.js',
  './views/settings.js',
  './views/picker.js',
  './views/team.js',
  './views/pitchview.js',
  './views/player.js',
  './views/extras.js',
  './lib/share.js',
  './lib/push.js',
  './lib/i18n.js',
  './views/push.js',
  './views/about.js',
  './views/dom.js',
  './views/matches.js',
  './views/match.js',
  './views/competitions.js',
  './styles/tokens.css',
  './styles/app.css',
  './styles/more.css',
  './lib/update.js',
  './views/schedule.js',
  './views/myteam.js',
  './views/teamparts.js',
  './lib/team.js',
  './lib/search.js',
  './lib/colour.js',
  './lib/visit.js',
  './lib/spoilers.js',
  './lib/ticker.js',
  './views/ticker.js',
  './views/big.js',
  './lib/league.js',
  './views/insights.js',
  './lib/keys.js',
  './views/compare.js',
  './views/icons.js',
  './lib/events.js',
  './lib/zones.js',
  './lib/mark.js',
  './views/search.js',
  './lib/report.js',
  './views/report.js',
  './views/help.js',
  './views/whatsnew.js',
  './CHANGELOG.md',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/rubik-latin.woff2',
  './fonts/rubik-latin-ext.woff2',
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
  // The page carries the security policy in its headers, and a cached copy keeps the one it was stored with: after
  // FIFA was allowed, phones kept blocking it for a few opens. So the page itself comes from the network when online
  // (3.6 KB), is stored for offline, and the cached copy is used only when the network fails.
  if (req.mode === 'navigate') {
    const fresh = fetch(req);
    event.waitUntil(fresh.then(res => res.ok && caches.open(CACHE).then(c => c.put(req, res.clone()))).catch(() => {}));
    event.respondWith(fresh.catch(() => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true })).then(hit => hit || Response.error())));
    return;
  }
  const cache = caches.open(CACHE);
  const hit = cache.then(c => c.match(req, { ignoreSearch: true }));
  const fresh = fetch(req);
  const copy = fresh.then(res => (res.ok ? res.clone() : null)); // clone before the page starts reading the body
  pending++;
  // The worker stays alive until the refreshed copy is stored, so the next load really gets it.
  event.waitUntil(Promise.all([cache, copy, hit]).then(([c, res, old]) => {
    if (res && old && version(old) !== version(res)) changed = true;
    return res && c.put(req, res);
  }).catch(() => {}).finally(settle));
  event.respondWith(hit.then(h => h || fresh));
});

const version = res => ['etag', 'last-modified', 'content-length'].map(k => res.headers?.get?.(k) ?? '').join('|');
let pending = 0, changed = false;
// Once nothing is still being stored, announce a changed app to every open page (it offers a refresh).
async function settle() {
  if (--pending > 0 || !changed) return;
  changed = false;
  // Screens load only when opened (V1), so a changed deploy refreshes the whole list at once: a screen opened later
  // must not come from an older deploy than the code that opens it.
  await caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })))).catch(() => {});
  for (const c of await clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ type: 'updated' });
}

// V2: language files and fonts are fetched only when chosen; the page asks the worker to keep its own, so the app
// opens offline in that language. Only those two folders can be named.
self.addEventListener('message', event => {
  if (event.data?.type !== 'keep') return;
  const urls = (event.data.urls ?? []).filter(u => /^\.\/(i18n|fonts)\/[\w.-]+$/.test(u));
  event.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.map(u => c.match(u).then(hit => hit || c.add(u))))).catch(() => {}));
});

// Push alerts from the owner's relay: show the notification and update the icon badge.
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { /* not JSON: show a plain alert */ }
  const shown = self.registration.showNotification(data.title || 'CompactSports', {
    body: data.body || '', tag: data.tag, renotify: !!data.tag, data: { url: data.url || './' },
    icon: './icons/icon-192.png', badge: './icons/icon-192.png',
  });
  const badge = typeof navigator !== 'undefined' && 'setAppBadge' in navigator
    ? (data.liveCount ? navigator.setAppBadge(data.liveCount) : navigator.clearAppBadge()).catch(() => {})
    : Promise.resolve();
  event.waitUntil(Promise.all([shown, badge]));
});

// Tapping a notification opens (or focuses) the app on that match.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const scope = self.registration.scope;
  let url = new URL(event.notification.data?.url || './', scope).href;
  if (!url.startsWith(scope)) url = scope; // only ever open the app itself
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    const open = list.find(w => w.url.startsWith(scope));
    if (open) {
      try { await open.navigate(url); return open.focus(); } catch { /* not controlled by this worker */ }
    }
    return clients.openWindow(url);
  }));
});
