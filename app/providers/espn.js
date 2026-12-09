// The only module that knows ESPN's URLs and JSON. Everything else sees the model below.
// Unknown or missing fields are ignored; odds, news and video are never read.

/**
 * @typedef {{id: string, name: string, short: string, logo: string|null, score: number|null}} Side
 * @typedef {{minute: string, kind: 'goal'|'penalty'|'own-goal'|'yellow'|'red'|'sub', teamId: string, players: string[]}} MatchEvent
 * @typedef {'scheduled'|'live'|'halftime'|'ft'|'aet'|'pens'|'postponed'|'suspended'|'abandoned'|'cancelled'|'delayed'|'other'} Phase
 * @typedef {{id: string, slug: string, date: string, state: 'pre'|'in'|'post', phase: Phase, status: string, clock: string,
 *   home: Side, away: Side, events: MatchEvent[]}} Match
 * @typedef {{rank: number, teamId: string, team: string, short: string, logo: string|null, played: number,
 *   won: number, drawn: number, lost: number, gf: number, ga: number, gd: string, points: number}} TableRow
 */

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer/';
const V2 = 'https://site.api.espn.com/apis/v2/sports/soccer/';

export const scoreboardUrl = (slug, day) => `${SITE}${slug}/scoreboard?dates=${day}`;
export const standingsUrl = slug => `${V2}${slug}/standings`;
export const summaryUrl = (slug, id) => `${SITE}${slug}/summary?event=${encodeURIComponent(id)}`;
export const statisticsUrl = slug => `${SITE}${slug}/statistics`;

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('ESPN ' + res.status);
  return res.json();
}

/** @returns {MatchEvent['kind']|null} */
export function eventKind(typeText = '') {
  const t = typeText.toLowerCase();
  if (t.includes('own goal')) return 'own-goal';
  if (t.startsWith('penalty - scored')) return 'penalty';
  if (t.startsWith('goal')) return 'goal';
  if (t.includes('yellow')) return 'yellow';
  if (t.includes('red card')) return 'red';
  if (t.startsWith('substitution')) return 'sub';
  return null;
}

const STATES = ['pre', 'in', 'post'];

const PHASES = {
  STATUS_SCHEDULED: 'scheduled',
  STATUS_FIRST_HALF: 'live', STATUS_SECOND_HALF: 'live', STATUS_IN_PROGRESS: 'live',
  STATUS_HALFTIME: 'halftime',
  STATUS_FULL_TIME: 'ft', STATUS_FINAL: 'ft', STATUS_FINAL_AET: 'aet', STATUS_FINAL_PEN: 'pens',
  STATUS_POSTPONED: 'postponed', STATUS_SUSPENDED: 'suspended', STATUS_ABANDONED: 'abandoned',
  STATUS_CANCELED: 'cancelled', STATUS_DELAYED: 'delayed',
};

// ESPN's state alone can't tell "suspended at 33'" from full time (both are "post"), so map the name first.
// Unknown names fall back on state; "post" without completed is never treated as finished.
/** @returns {Phase} */
export function phaseOf(type = {}) {
  if (PHASES[type.name]) return PHASES[type.name];
  if (type.state === 'in') return 'live';
  if (type.state === 'post') return type.completed === true ? 'ft' : 'other';
  return 'scheduled';
}

// Phases where the score on the board is real (the match has been played, at least partly).
const SCORED = new Set(['live', 'halftime', 'ft', 'aet', 'pens', 'suspended', 'abandoned']);

// Shared by scoreboard events and summary headers: both carry status + competitors.
function toMatch(id, slug, date, status, competitors) {
  const type = status?.type ?? {};
  const state = STATES.includes(type.state) ? type.state : 'pre';
  const phase = phaseOf(type);
  // ESPN sends score "0" for scheduled and postponed matches; only show scores of matches that were played.
  const played = SCORED.has(phase);
  const side = homeAway => {
    const c = competitors?.find(x => x.homeAway === homeAway) ?? {};
    const t = c.team ?? {};
    return {
      id: String(t.id ?? ''),
      name: t.displayName ?? '',
      short: t.abbreviation ?? '',
      logo: t.logo ?? t.logos?.[0]?.href ?? null,
      score: played && c.score != null && c.score !== '' ? Number(c.score) : null,
    };
  };
  return {
    id: String(id ?? ''), slug, date: date ?? '', state, phase,
    status: type.shortDetail ?? '', clock: status?.displayClock ?? '',
    home: side('home'), away: side('away'), events: [],
  };
}

/** @returns {Match[]} */
export function parseScoreboard(json, slug) {
  return (json?.events ?? []).map(e => {
    const c = e.competitions?.[0] ?? {};
    const m = toMatch(e.id, slug, e.date, e.status ?? c.status, c.competitors);
    m.events = (c.details ?? []).flatMap(d => {
      const kind = eventKind(d.type?.text);
      return kind ? [{
        minute: d.clock?.displayValue ?? '', kind, teamId: String(d.team?.id ?? ''),
        players: (d.athletesInvolved ?? []).map(a => a.displayName ?? ''),
      }] : [];
    });
    return m;
  });
}

/** @returns {TableRow[]} */
export function parseStandings(json) {
  return (json?.children?.[0]?.standings?.entries ?? []).map(r => {
    const stat = name => r.stats?.find(s => s.name === name)?.displayValue;
    const num = name => Number(stat(name) ?? 0);
    const t = r.team ?? {};
    return {
      rank: num('rank'), teamId: String(t.id ?? ''), team: t.displayName ?? '', short: t.abbreviation ?? '',
      logo: t.logos?.[0]?.href ?? null,
      played: num('gamesPlayed'), won: num('wins'), drawn: num('ties'), lost: num('losses'),
      gf: num('pointsFor'), ga: num('pointsAgainst'), gd: stat('pointDifferential') ?? '0', points: num('points'),
    };
  });
}

/**
 * @typedef {{name: string, jersey: string, position: string, subbedIn: boolean, subbedOut: boolean}} Player
 * @typedef {{teamId: string, team: string, formation: string, starters: Player[], subs: Player[]}} Lineup
 * @typedef {{key: string, label: string, home: string, away: string}} StatRow
 * @typedef {{match: Match, events: MatchEvent[], lineups: Lineup[], stats: StatRow[]}} MatchDetail
 * @typedef {{rank: number, name: string, team: string, matches: number, value: number}} Leader
 */

export const STAT_ROWS = [
  { key: 'possessionPct', label: 'Possession' },
  { key: 'totalShots', label: 'Shots' },
  { key: 'shotsOnTarget', label: 'Shots on target' },
  { key: 'totalPasses', label: 'Passes' },
  { key: 'wonCorners', label: 'Corners' },
  { key: 'foulsCommitted', label: 'Fouls' },
  { key: 'offsides', label: 'Offsides' },
  { key: 'saves', label: 'Saves' },
  { key: 'yellowCards', label: 'Yellow cards' },
  { key: 'redCards', label: 'Red cards' },
  { key: 'totalTackles', label: 'Tackles' },
];

/** @returns {MatchDetail} */
export function parseSummary(json, slug) {
  const c = json?.header?.competitions?.[0] ?? {};
  const match = toMatch(json?.header?.id ?? c.id, slug, c.date, c.status, c.competitors);

  const events = (json?.keyEvents ?? []).flatMap(k => {
    const kind = eventKind(k.type?.text);
    return kind ? [{
      minute: k.clock?.displayValue ?? '', kind, teamId: String(k.team?.id ?? ''),
      players: (k.participants ?? []).map(p => p.athlete?.displayName ?? ''),
    }] : [];
  });

  const player = p => ({
    name: p.athlete?.displayName ?? '', jersey: String(p.jersey ?? ''),
    position: p.position?.abbreviation ?? '', subbedIn: !!p.subbedIn, subbedOut: !!p.subbedOut,
  });
  const lineups = ['home', 'away'].flatMap(side => {
    const r = json?.rosters?.find(x => x.homeAway === side);
    if (!r) return [];
    const roster = r.roster ?? [];
    return [{
      teamId: String(r.team?.id ?? ''), team: r.team?.displayName ?? '', formation: r.formation ?? '',
      starters: roster.filter(p => p.starter).map(player), subs: roster.filter(p => !p.starter).map(player),
    }];
  });

  const teams = json?.boxscore?.teams ?? [];
  const values = id => Object.fromEntries(
    (teams.find(t => String(t.team?.id) === id)?.statistics ?? []).map(s => [s.name, s.displayValue]));
  const home = values(match.home.id), away = values(match.away.id);
  const stats = STAT_ROWS.filter(r => r.key in home || r.key in away)
    .map(r => ({ ...r, home: home[r.key] ?? '', away: away[r.key] ?? '' }));

  return { match, events, lineups, stats };
}

/** @returns {{scorers: Leader[], assists: Leader[]}} */
export function parseStatistics(json) {
  const list = name => (json?.stats?.find(s => s.name === name)?.leaders ?? []).map((l, i) => ({
    rank: i + 1, name: l.athlete?.displayName ?? '', team: l.athlete?.team?.abbreviation ?? '',
    matches: Number(/Matches: (\d+)/.exec(l.displayValue ?? '')?.[1] ?? 0), value: Number(l.value ?? 0),
  }));
  return { scorers: list('goalsLeaders'), assists: list('assistsLeaders') };
}

export const fetchSummary = async (slug, id) => parseSummary(await getJson(summaryUrl(slug, id)), slug);
export const fetchStatistics = async slug => parseStatistics(await getJson(statisticsUrl(slug)));
// Match days ("YYYYMMDD") from a league's season calendar. Round-based calendars (UEFA) carry no days.
export function parseCalendar(json) {
  const lg = json?.leagues?.[0];
  if (lg?.calendarType !== 'day') return [];
  return (lg.calendar ?? []).filter(d => typeof d === 'string').map(d => d.slice(0, 10).replaceAll('-', ''));
}

const currentUrl = slug => `${SITE}${slug}/scoreboard`;
export const fetchCalendar = async slug => parseCalendar(await getJson(currentUrl(slug)));
export const fetchScoreboard = async (slug, day) => parseScoreboard(await getJson(scoreboardUrl(slug, day)), slug);
export const fetchStandings = async slug => parseStandings(await getJson(standingsUrl(slug)));
