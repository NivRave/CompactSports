// T11: when the app was last left (on this device only), so the next open can show what was missed.
const KEY = 'csp:lastSeen';
let previous;

export function lastVisit() {
  if (previous === undefined) { try { previous = Number(localStorage.getItem(KEY)) || null; } catch { previous = null; } }
  return previous;
}
export function markSeen(now = Date.now()) {
  lastVisit(); // keep the value from before this visit
  try { localStorage.setItem(KEY, String(now)); } catch { /* storage off: no catch-up strip */ }
}
