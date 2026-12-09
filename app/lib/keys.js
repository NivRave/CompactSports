// G10: keyboard shortcuts and the wide-screen split view. Pure, so they can be tested.
import { parseRoute } from './router.js';

const KEYS = { '/': 'search', m: 'matches', c: 'competitions', t: 'my', s: 'settings', '[': 'prev-day', ']': 'next-day', j: 'next-match', k: 'prev-match', '?': 'help' };

// ctx.typing: focus is in a text field, where every key is the user's text.
export const shortcutFor = (e, ctx = {}) => (ctx.typing || e.ctrlKey || e.metaKey || e.altKey ? null : KEYS[e.key] ?? null);

export const SPLIT_MIN = 1100;
// At SPLIT_MIN px and wider, a match page gets the match list beside it, for the day it was opened from.
export function splitPane(route, width, from) {
  if (route.name !== 'match' || width < SPLIT_MIN) return null;
  const r = from ? parseRoute(from) : null;
  return { day: r?.name === 'matches' ? r.day : null };
}
