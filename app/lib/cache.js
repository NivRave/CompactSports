// Keeps the last good parsed result per key, so the app shows something when ESPN is unreachable.
export const TTL = { live: 0, table: 300_000, stats: 3_600_000 };

const PREFIX = 'cs1:';

function read(store, key) {
  try {
    const e = JSON.parse(store.getItem(PREFIX + key));
    return e && typeof e.savedAt === 'number' ? e : null;
  } catch { return null; }
}

export async function cached(key, ttlMs, load, { store = globalThis.localStorage, now = Date.now } = {}) {
  const old = read(store, key);
  if (old && ttlMs > 0 && now() - old.savedAt < ttlMs) return { data: old.data, savedAt: old.savedAt, stale: false };
  try {
    const data = await load();
    const savedAt = now();
    try { store.setItem(PREFIX + key, JSON.stringify({ data, savedAt })); } catch { /* storage off or full: offline fallback only */ }
    return { data, savedAt, stale: false };
  } catch (err) {
    if (old) return { data: old.data, savedAt: old.savedAt, stale: true };
    throw err;
  }
}
