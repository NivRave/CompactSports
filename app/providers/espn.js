// The only module that knows ESPN's URLs and JSON. Everything else sees the model below.
// Unknown or missing fields are ignored; odds, news and video are never read.

/**
 * @typedef {{id: string, name: string, short: string, logo: string|null, score: number|null}} Side
 * @typedef {{minute: string, kind: 'goal'|'penalty'|'own-goal'|'yellow'|'red'|'sub', teamId: string, players: string[]}} MatchEvent
 * @typedef {{id: string, slug: string, date: string, state: 'pre'|'in'|'post', status: string, clock: string,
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

// Shared by scoreboard events and summary headers: both carry status + competitors.
function toMatch(id, slug, date, status, competitors) {
  const type = status?.type ?? {};
  const state = STATES.includes(type.state) ? type.state : 'pre';
  // ESPN sends score "0" for scheduled and postponed matches; only show played scores.
  const played = state === 'in' || (state === 'post' && type.completed === true);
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
    id: String(id ?? ''), slug, date: date ?? '', state,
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

export const fetchScoreboard = async (slug, day) => parseScoreboard(await getJson(scoreboardUrl(slug, day)), slug);
export const fetchStandings = async slug => parseStandings(await getJson(standingsUrl(slug)));
