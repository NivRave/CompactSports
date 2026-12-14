// Provider selection (I1). ESPN serves every competition except those config.js gives to FIFA; fifa.js is fetched
// only when one of those is first shown. Views import from here, never from espn.js or fifa.js, and see one model.
// A failure in one provider never touches the other: each call goes to exactly one of them.
import * as espn from './espn.js';
import { competitionBySlug } from '../config.js';

export * from './espn.js'; // parsers and helpers; the fetchers below take precedence over ESPN's of the same name

export const providerOf = slug => (competitionBySlug(slug)?.provider === 'fifa' ? 'fifa' : 'espn');
export const sourceName = slug => (providerOf(slug) === 'fifa' ? 'FIFA' : 'ESPN');
const fifa = () => import('./fifa.js');
const bySlug = name => (slug, ...args) => (providerOf(slug) === 'fifa' ? fifa().then(f => f[name](slug, ...args)) : espn[name](slug, ...args));

export const fetchScoreboard = bySlug('fetchScoreboard');
export const fetchMonth = bySlug('fetchMonth');
export const fetchCalendar = bySlug('fetchCalendar');
export const fetchSeasonDays = bySlug('fetchSeasonDays');
export const fetchCurrent = bySlug('fetchCurrent');
export const fetchStandings = bySlug('fetchStandings');
export const fetchSeasons = bySlug('fetchSeasons');
export const fetchSummary = bySlug('fetchSummary');
export const fetchStatistics = bySlug('fetchStatistics');
export const fetchRoster = bySlug('fetchRoster');
export const fetchStandingsGroups = bySlug('fetchStandingsGroups');
export const fetchAthlete = bySlug('fetchAthlete');
export const fetchPlayerOverview = bySlug('fetchPlayerOverview');
// I10: FIFA's clubs found on the device, without a search request.
export const findLocalTeams = (q, fold) => fifa().then(f => f.findTeams(q, fold));
// Team ids carry their provider: FIFA's start with "fifa-".
const fifaTeam = id => String(id).startsWith('fifa-');
export const fetchTeamSchedule = (id, ...args) => (fifaTeam(id) ? fifa().then(f => f.fetchTeamSchedule(id, ...args)) : espn.fetchTeamSchedule(id, ...args));
export const fetchTeamStats = (slug, season, id) => (fifaTeam(id) || providerOf(slug) === 'fifa' ? Promise.resolve(null) : espn.fetchTeamStats(slug, season, id));

// A fallback provider implements { id, name, attribution, covers(slug), fetchScoreboard(slug, day) } and is used
// only when the user turns it on and ESPN fails. None is configured: see docs/roadmap-run-log.md (E1).
export const FALLBACK = null;

// Matches for a day, from the competition's provider or (when enabled and it fails) the fallback. `source` is null
// unless the fallback answered; then it holds the fallback's id, name and attribution, which the screen must show.
export async function scoreboardWithFallback(slug, day, { primary = { fetchScoreboard }, fallback = FALLBACK, enabled = false } = {}) {
  try {
    return { matches: await primary.fetchScoreboard(slug, day), source: null };
  } catch (err) {
    if (!enabled || !fallback || !fallback.covers(slug)) throw err;
    return { matches: await fallback.fetchScoreboard(slug, day), source: { id: fallback.id, name: fallback.name, attribution: fallback.attribution } };
  }
}
