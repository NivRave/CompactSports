import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cached, TTL } from '../app/lib/cache.js';

const memStore = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};
const entry = (data, savedAt) => JSON.stringify({ data, savedAt });

test('TTL values from the spec', () => {
  assert.deepEqual(TTL, { live: 0, table: 300_000, stats: 3_600_000, day: 86_400_000 });
});

test('cached returns fresh entry without loading', async () => {
  const store = memStore({ 'cs1:k': entry({ a: 1 }, 1000) });
  let calls = 0;
  const r = await cached('k', 300_000, async () => { calls++; return { a: 2 }; }, { store, now: () => 1000 + 299_999 });
  assert.equal(calls, 0);
  assert.deepEqual(r, { data: { a: 1 }, savedAt: 1000, stale: false });
});

test('cached loads and stores when expired', async () => {
  const store = memStore({ 'cs1:k': entry({ a: 0 }, 1000) });
  const r = await cached('k', 300_000, async () => ({ a: 1 }), { store, now: () => 1000 + 300_000 });
  assert.deepEqual(r, { data: { a: 1 }, savedAt: 301_000, stale: false });
  assert.deepEqual(JSON.parse(store.m.get('cs1:k')), { data: { a: 1 }, savedAt: 301_000 });
});

test('cached with ttl 0 always loads', async () => {
  const store = memStore({ 'cs1:k': entry('old', 5) });
  const r = await cached('k', 0, async () => 'new', { store, now: () => 5 });
  assert.equal(r.data, 'new');
});

test('cached falls back to last good on failure', async () => {
  const store = memStore({ 'cs1:k': entry('old', 1000) });
  const r = await cached('k', 0, () => Promise.reject(new Error('ESPN 500')), { store, now: () => 9000 });
  assert.deepEqual(r, { data: 'old', savedAt: 1000, stale: true });
});

test('cached rethrows when nothing stored', async () => {
  const store = memStore();
  await assert.rejects(cached('k', 0, () => Promise.reject(new Error('ESPN 500')), { store, now: () => 1 }), /ESPN 500/);
});

test('cached ignores a corrupt stored entry', async () => {
  const store = memStore({ 'cs1:k': '{not json' });
  await assert.rejects(cached('k', 0, () => Promise.reject(new Error('offline')), { store, now: () => 1 }), /offline/);
});

test('cached works when storage throws', async () => { // Review Focus 4
  const store = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  const r = await cached('k', 0, async () => 42, { store, now: () => 5 });
  assert.deepEqual(r, { data: 42, savedAt: 5, stale: false });
});

test('cached works when reading localStorage itself throws', async () => { // Review: storage blocked
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    const r = await cached('k', 0, async () => 7, { now: () => 1 });
    assert.deepEqual(r, { data: 7, savedAt: 1, stale: false });
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc); else delete globalThis.localStorage;
  }
});

test('cached prunes entries older than 7 days when storage is full, then saves', async () => {
  const DAY = 86_400_000, now = 30 * DAY;
  const m = new Map([
    ['cs1:sb:eng.1:old', entry('x'.repeat(50), now - 8 * DAY)],
    ['cs1:sum:1', entry('y'.repeat(50), now - 9 * DAY)],
    ['cs1:sb:eng.1:recent', entry('z', now - 1 * DAY)],
    ['other-app', 'keep'],
  ]);
  const size = () => [...m.values()].reduce((s, v) => s + v.length, 0);
  const store = {
    get length() { return m.size; },
    key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null),
    removeItem: k => m.delete(k),
    setItem(k, v) { if (size() + String(v).length > 200) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
  };
  await cached('new', 0, async () => 'n'.repeat(40), { store, now: () => now });
  assert.ok(m.has('cs1:new'), 'new entry saved after pruning');
  assert.ok(!m.has('cs1:sb:eng.1:old') && !m.has('cs1:sum:1'), 'old entries pruned');
  assert.ok(m.has('cs1:sb:eng.1:recent') && m.has('other-app'), 'recent and foreign keys kept');
});
