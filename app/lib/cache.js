// Keeps the last good parsed result per key, so the app shows something when ESPN is unreachable.
export const TTL = { live: 0, table: 300_000, stats: 3_600_000, day: 86_400_000 };

const PREFIX = 'cs1:';
const KEEP_MS = 7 * 86_400_000;

// Reading window.localStorage throws when the browser blocks site data.
function defaultStore() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function read(store, key) {
  try {
    const e = JSON.parse(store.getItem(PREFIX + key));
    return e && typeof e.savedAt === 'number' ? e : null;
  } catch { return null; }
}

// Drop our entries older than a week (past days, old matches) to make room.
function prune(store, now) {
  const old = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k?.startsWith(PREFIX)) continue;
    try { if (now - JSON.parse(store.getItem(k)).savedAt > KEEP_MS) old.push(k); } catch { old.push(k); }
  }
  old.forEach(k => store.removeItem(k));
}

function save(store, key, value, now) {
  try { store.setItem(PREFIX + key, value); return; } catch { /* full, or storage off */ }
  try { prune(store, now); store.setItem(PREFIX + key, value); } catch { /* offline fallback lost for this key only */ }
}

export async function cached(key, ttlMs, load, { store = defaultStore(), now = Date.now } = {}) {
  const old = read(store, key);
  if (old && ttlMs > 0 && now() - old.savedAt < ttlMs) return { data: old.data, savedAt: old.savedAt, stale: false };
  try {
    const data = await load();
    const savedAt = now();
    save(store, key, JSON.stringify({ data, savedAt }), savedAt);
    return { data, savedAt, stale: false };
  } catch (err) {
    if (old) return { data: old.data, savedAt: old.savedAt, stale: true };
    throw err;
  }
}

// Keys (without prefix) of stored entries that start with `prefix` and hold a non-empty list.
export function keysWithData(prefix, store = defaultStore()) {
  const out = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (!k?.startsWith(PREFIX + prefix)) continue;
      try { if (JSON.parse(store.getItem(k))?.data?.length) out.push(k.slice(PREFIX.length)); } catch { /* skip junk */ }
    }
  } catch { /* storage off */ }
  return out;
}
