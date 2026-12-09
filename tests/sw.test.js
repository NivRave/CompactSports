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
