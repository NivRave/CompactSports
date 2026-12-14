import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Run app/sw.js in a sandbox with fake caches and fetch, and capture its event handlers.
function loadWorker({ cached }) {
  const handlers = {};
  let releasePut;
  const putDone = new Promise(r => { releasePut = r; });
  const cache = {
    match: async () => cached,
    put: () => putDone, // stays pending until the test releases it
    addAll: async () => {},
  };
  const ctx = {
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: async () => ({ ok: true, clone() { return this; } }),
    location: { origin: 'https://app.test' },
    URL,
  };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), ctx);
  return { handlers, releasePut };
}

test('background refresh keeps the worker alive until the cache write lands', async () => {
  const { handlers, releasePut } = loadWorker({ cached: { cachedResponse: true } });
  let waited, responded;
  handlers.fetch({
    request: { method: 'GET', url: 'https://app.test/app.js' },
    respondWith: p => { responded = p; },
    waitUntil: p => { waited = p; },
  });
  assert.deepEqual(await responded, { cachedResponse: true }); // served from cache at once
  let settled = false;
  waited.then(() => { settled = true; });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(settled, false, 'waitUntil promise must still be pending while cache.put is pending');
  releasePut();
  await waited;
});

test('cross-origin requests (ESPN) are never intercepted', () => {
  const { handlers } = loadWorker({ cached: null });
  let responded = false;
  handlers.fetch({ request: { method: 'GET', url: 'https://site.api.espn.com/x' }, respondWith: () => { responded = true; }, waitUntil() {} });
  assert.equal(responded, false);
});

test('D: a push shows a notification, sets the badge, and a tap opens the match', async () => {
  const handlers = {};
  const shown = [];
  let badge = null, opened = null;
  const ctx = {
    self: { addEventListener: (t, fn) => { handlers[t] = fn; }, skipWaiting() {}, clients: { claim() {} },
      registration: { scope: 'https://app.test/', showNotification: async (title, opts) => { shown.push({ title, ...opts }); } } },
    navigator: { setAppBadge: async n => { badge = n; }, clearAppBadge: async () => { badge = 0; } },
    clients: { matchAll: async () => [], openWindow: async url => { opened = url; } },
    caches: { open: async () => ({}), keys: async () => [] }, fetch: async () => ({}), location: { origin: 'https://app.test' }, URL,
  };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), ctx);
  let done;
  handlers.push({ data: { json: () => ({ title: 'Goal · Arsenal 1–0 Real Madrid', body: "67'", url: '#/match/uefa.champions/77', tag: 'match-77', liveCount: 2 }) }, waitUntil: p => { done = p; } });
  await done;
  assert.equal(shown[0].title, 'Goal · Arsenal 1–0 Real Madrid');
  assert.equal(shown[0].tag, 'match-77');
  assert.equal(badge, 2);
  let clicked;
  handlers.notificationclick({ notification: { close() {}, data: shown[0].data }, waitUntil: p => { clicked = p; } });
  await clicked;
  assert.equal(opened, 'https://app.test/#/match/uefa.champions/77');
});

// The page itself carries the security policy in its headers; a cached copy would keep an old one (FIFA blocked on
// a phone on 14 Dec 2026), so a page load goes to the network first and uses the cache only when that fails.
function navWorker({ cached, network }) {
  const handlers = {}, stored = [];
  const cache = { match: async () => cached, put: async (r, res) => { stored.push(res); }, addAll: async () => {} };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), {
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: network, location: { origin: 'https://app.test' }, URL,
  });
  const go = async () => { let responded; handlers.fetch({ request: { method: 'GET', mode: 'navigate', url: 'https://app.test/' }, respondWith: p => { responded = p; }, waitUntil() {} }); return responded; };
  return { go, stored };
}

test('a page load comes from the network, with today\'s headers, and is stored for offline', async () => {
  const fresh = { ok: true, fresh: true, clone() { return this; } };
  const { go, stored } = navWorker({ cached: { stale: true }, network: async () => fresh });
  assert.equal(await go(), fresh);
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(stored, [fresh]);
});

test('offline, a page load falls back to the cached page', async () => {
  const { go } = navWorker({ cached: { stale: true }, network: async () => { throw new TypeError('offline'); } });
  assert.deepEqual(await go(), { stale: true });
});
