// Provider selection. ESPN is the only data source today; this is where a second one plugs in.
// A fallback provider implements { id, name, attribution, covers(slug), fetchScoreboard(slug, day) }
// and is used only when the user turns it on and ESPN fails. No fallback is configured yet: see
// docs/roadmap-run-log.md (E1) for why the candidates were not built.
import * as espn from './espn.js';

export const FALLBACK = null;

// Matches for a day, from ESPN or (when enabled and ESPN fails) the fallback. `source` is null for ESPN,
// otherwise the fallback's id, name and attribution, which the screen must show while it is in use.
export async function scoreboardWithFallback(slug, day, { primary = espn, fallback = FALLBACK, enabled = false } = {}) {
  try {
    return { matches: await primary.fetchScoreboard(slug, day), source: null };
  } catch (err) {
    if (!enabled || !fallback || !fallback.covers(slug)) throw err;
    return { matches: await fallback.fetchScoreboard(slug, day), source: { id: fallback.id, name: fallback.name, attribution: fallback.attribution } };
  }
}
