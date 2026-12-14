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

import { espnLang } from '../lib/i18n.js';

// Each competition belongs to a sport; football unless listed here.
const SPORT = { nba: 'basketball' };
export const sportOf = slug => SPORT[slug] ?? 'soccer';
const SITE_ROOT = 'https://site.api.espn.com/apis/site/v2/sports/';
const V2_ROOT = 'https://site.api.espn.com/apis/v2/sports/';
const site = slug => `${SITE_ROOT}${sportOf(slug)}/${slug}/`;
const v2 = slug => `${V2_ROOT}${sportOf(slug)}/${slug}/`;
const LEAGUES = 'https://site.api.espn.com/apis/site/v2/leagues/dropdown?sport=soccer&limit=400';
const CORE = 'https://sports.core.api.espn.com/v2/sports/soccer/leagues/';
const WEB = 'https://site.web.api.espn.com/apis/common/v3/sports/soccer/';
const SEARCH = 'https://site.web.api.espn.com/apis/common/v3/search';

export const scoreboardUrl = (slug, day) => `${site(slug)}scoreboard?dates=${day}`;
export const standingsUrl = (slug, season) => `${v2(slug)}standings` + (season ? `?season=${season}` : '');
export const summaryUrl = (slug, id) => `${site(slug)}summary?event=${encodeURIComponent(id)}`;
export const statisticsUrl = slug => `${site(slug)}statistics`;

// B7: the last five failed requests, for a problem report. Memory only, cleared on reload. Each is labelled in
// the app's own terms ("eng.1 scoreboard 20261210"), never a full address, and a search never keeps its text.
const failed = [];
export const failedRequests = () => [...failed];
const requestLabel = url => {
  if (url.startsWith(SEARCH)) return 'search';
  if (url === LEAGUES) return 'leagues';
  const u = new URL(url);
  return [...u.pathname.replace(/^\/(?:apis\/(?:site\/v2|v2|common\/v3)\/)?(?:v2\/)?sports\/\w+\/(?:leagues\/)?/, '').split('/'), ...u.searchParams.values()]
    .filter(Boolean).join(' ');
};
// Shared with providers/fifa.js, which labels its calls the same way ("fifa isr.1 season").
export const noteFailed = (what, status) => {
  failed.push({ time: new Date().toTimeString().slice(0, 8), what, status });
  if (failed.length > 5) failed.shift();
};
const noteFailure = (url, status) => noteFailed(requestLabel(url), status);

// G4, G5: in Spanish and Portuguese ESPN is asked for its data in that language (commentary, national teams).
async function getJson(url) {
  let res;
  const lang = espnLang(), full = lang ? url + (url.includes('?') ? '&' : '?') + lang : url;
  try { res = await fetch(full); } catch (err) { noteFailure(url, 'network'); throw err; }
  if (!res.ok) { noteFailure(url, res.status); throw new Error('ESPN ' + res.status); }
  return res.json();
}

// G3: decisions never read ESPN's translated words (type.text, label, description of a status, displayName). Plays
// and key events carry an English slug in every language (type.type, "goal---header", "shot-on-target"); it is read
// as words ("goal header"). Scoreboard events have no slug, so their kind comes from ESPN's flags (detailKind).
const words = slug => String(slug ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function shotOutcome(slug = '') {
  const t = words(slug);
  if (/^goal|^penalty scored/.test(t)) return 'goal';
  if (/^shot on target|^penalty saved/.test(t)) return 'on';
  if (/^shot off target|^penalty missed/.test(t)) return 'off';
  if (/^shot blocked/.test(t)) return 'blocked';
  return null;
}

/** @returns {MatchEvent['kind']|null} */
export function eventKind(slug = '') {
  const t = words(slug);
  if (t.includes('own goal')) return 'own-goal';
  if (t.startsWith('penalty scored')) return 'penalty';
  if (/^penalty (missed|saved)/.test(t)) return 'pen-missed';
  if (/disallowed|overturned|ruled out/.test(t)) return 'no-goal';
  if (t.startsWith('goal')) return 'goal';
  if (t.includes('second yellow')) return 'red'; // counted as a red card; marked `second` for its icon
  if (t.includes('yellow')) return 'yellow';
  if (t.includes('red card')) return 'red';
  if (t.startsWith('substitution')) return 'sub';
  return null;
}
const isSecondYellow = slug => words(slug).includes('second yellow');

// A scoreboard event's kind from its flags. A red card that is also flagged yellow is taken as a second yellow.
/** @returns {MatchEvent['kind']|null} */
export function detailKind(d = {}) {
  if (d.scoringPlay) return d.ownGoal ? 'own-goal' : d.penaltyKick ? 'penalty' : 'goal';
  if (d.penaltyKick) return 'pen-missed';
  if (d.redCard) return 'red';
  if (d.yellowCard) return 'yellow';
  return null;
}

// Position codes by ESPN's English position name, which every language keeps (the abbreviation is translated:
// Spanish "A" is both Arquero and Atacante). Taken from the saved English responses; an unknown name gets no code.
const POSITION_CODE = { Goalkeeper: 'G', 'Center Left Defender': 'CD-L', 'Center Right Defender': 'CD-R', 'Left Back': 'LB', 'Right Back': 'RB',
  'Attacking Midfielder': 'AM', 'Left Midfielder': 'LM', 'Right Midfielder': 'RM', Forward: 'F', 'Attacking Midfielder Left': 'AM-L',
  'Attacking Midfielder Right': 'AM-R', Substitute: 'SUB', 'Defensive Midfielder': 'DM', 'Center Left Midfielder': 'CM-L',
  'Center Right Midfielder': 'CM-R', 'Center Midfielder': 'CM', 'Left Forward': 'LF', 'Right Forward': 'RF', Defender: 'D', Midfielder: 'M' };
export const positionCode = position => POSITION_CODE[position?.name] ?? '';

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
// Knockout context (round, leg, aggregate) when ESPN marks the match as part of a two-legged tie.
function knockout(comp, competitors) {
  if (!comp?.leg && !comp?.series) return null;
  const agg = ['home', 'away'].map(s => competitors?.find(x => x.homeAway === s)?.aggregateScore);
  return {
    round: comp.series?.title ?? '', leg: comp.leg?.displayValue ?? '',
    aggregate: agg.every(v => typeof v === 'number') ? agg : null,
    note: comp.notes?.[0]?.headline ?? null,
  };
}

function toMatch(id, slug, date, status, competitors, comp) {
  const type = status?.type ?? {};
  const state = STATES.includes(type.state) ? type.state : 'pre';
  const phase = phaseOf(type);
  // ESPN sends score "0" for scheduled and postponed matches; only show scores of matches that were played.
  const played = SCORED.has(phase);
  const side = homeAway => {
    const c = competitors?.find(x => x.homeAway === homeAway) ?? {};
    const t = c.team ?? {};
    const raw = typeof c.score === 'object' ? c.score?.displayValue : c.score; // team schedules send {value, displayValue}
    return {
      id: String(t.id ?? ''),
      name: t.displayName ?? '',
      short: t.abbreviation ?? '',
      logo: t.logo ?? t.logos?.[0]?.href ?? null,
      score: played && raw != null && raw !== '' ? Number(raw) : null,
    };
  };
  return {
    id: String(id ?? ''), slug, date: date ?? '', state, phase,
    status: type.shortDetail ?? '', clock: status?.displayClock ?? '',
    home: side('home'), away: side('away'), events: [], ko: knockout(comp, competitors),
    // Who went through (two-legged ties) or won (single matches); null after a first leg.
    winnerId: String((competitors?.find(c => c.advance === true) ?? (comp?.leg ? null : competitors?.find(c => c.winner === true)))?.team?.id ?? '') || null,
    note: comp?.notes?.[0]?.headline ?? null,
  };
}

// Basketball: points per quarter, a "Q3 5:32" clock, and team ids namespaced per sport.
function basketball(m, competitors, status) {
  const lines = side => competitors?.find(c => c.homeAway === side)?.linescores ?? [];
  const home = lines('home'), away = lines('away');
  m.periods = home.map((x, i) => [Number(x.value ?? x.displayValue), Number(away[i]?.value ?? away[i]?.displayValue)]);
  if (m.state === 'in') {
    const p = status?.period ?? 0;
    m.clock = `${p > 4 ? 'OT' : 'Q' + p} ${status?.displayClock ?? ''}`.trim();
  }
  for (const side of [m.home, m.away]) if (side.id) side.id = 'nba-' + side.id;
}

/** @returns {Match[]} */
export function parseScoreboard(json, slug) {
  return (json?.events ?? []).map(e => {
    const c = e.competitions?.[0] ?? {};
    const m = toMatch(e.id, slug, e.date, e.status ?? c.status, c.competitors, c);
    m.round = e.season?.slug ?? null; // e.g. 'round-of-16', 'final', 'league-phase'
    m.sport = sportOf(slug);
    if (m.sport === 'basketball') basketball(m, c.competitors, e.status ?? c.status);
    m.events = (c.details ?? []).flatMap(d => {
      const kind = detailKind(d);
      return kind ? [{
        minute: d.clock?.displayValue ?? '', kind, teamId: String(d.team?.id ?? ''),
        players: (d.athletesInvolved ?? []).map(a => a.displayName ?? ''),
        ...(d.redCard && d.yellowCard ? { second: true } : {}),
      }] : [];
    });
    return m;
  });
}

// ESPN's zone notes vary by league ("Champions League", "Relegation playoff", "Qualifies for round of 16"),
// so they are grouped into the zone kinds the design system colours (P3); the description is kept for the legend.
export function zoneKind(desc = '') {
  const d = desc.toLowerCase();
  if (!d || d.includes('eliminat')) return null;
  if (/relegation play-?off/.test(d)) return 'relpo';
  if (d.includes('relegat')) return 'down';
  if (d.includes('promot')) return 'promo';
  if (d.includes('conference')) return 'uecl';
  if (d.includes('europa')) return 'uel';
  if (d.includes('champions league') || d.includes('round of 16')) return 'ucl';
  if (/play-?off|knockout/.test(d)) return 'uel'; // UEFA knockout play-off places
  return 'other';
}

export function parseSeasons(json) {
  return (json?.seasons ?? []).filter(s => Number.isInteger(s.year)).map(s => ({
    year: s.year,
    label: /^(\d{4}-\d{2})/.exec(s.displayName ?? '')?.[1] ?? `${s.year}-${String((s.year + 1) % 100).padStart(2, '0')}`,
  }));
}

/** @returns {TableRow[]} */
// V5: a group tournament has one table per group; each row then names its group.
export function parseStandings(json) {
  const groups = json?.children ?? [];
  return groups.flatMap(g => (g.standings?.entries ?? []).map(r => ({ ...row(r), ...(groups.length > 1 ? { group: g.name ?? '' } : {}) })));
}
function row(r) {
  const stat = name => r.stats?.find(s => s.name === name)?.displayValue;
  const num = name => Number(stat(name) ?? 0);
  const t = r.team ?? {};
  return {
    rank: num('rank'), teamId: String(t.id ?? ''), team: t.displayName ?? '', short: t.abbreviation ?? '',
    logo: t.logos?.[0]?.href ?? null,
    played: num('gamesPlayed'), won: num('wins'), drawn: num('ties'), lost: num('losses'),
    gf: num('pointsFor'), ga: num('pointsAgainst'), gd: stat('pointDifferential') ?? '0', points: num('points'),
    note: zoneKind(r.note?.description) ? { kind: zoneKind(r.note.description), label: r.note.description } : null,
  };
}

/**
 * @typedef {{name: string, jersey: string, position: string, subbedIn: boolean, subbedOut: boolean}} Player
 * @typedef {{teamId: string, team: string, formation: string, starters: Player[], subs: Player[]}} Lineup
 * @typedef {{key: string, label: string, home: string, away: string}} StatRow
 * @typedef {{match: Match, events: MatchEvent[], lineups: Lineup[], stats: StatRow[]}} MatchDetail
 * @typedef {{rank: number, name: string, team: string, matches: number, value: number}} Leader
 */

// Basketball team stats with the app's own labels (ESPN's "FT" would clash with full time).
const BASKETBALL_LABELS = {
  'fieldGoalsMade-fieldGoalsAttempted': 'Field goals', fieldGoalPct: 'Field goal %',
  'threePointFieldGoalsMade-threePointFieldGoalsAttempted': 'Three-pointers', 'freeThrowsMade-freeThrowsAttempted': 'Free throws',
  totalRebounds: 'Rebounds', assists: 'Assists', steals: 'Steals', blocks: 'Blocks', turnovers: 'Turnovers',
};
const BASKETBALL_ROWS = Object.keys(BASKETBALL_LABELS);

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
  const match = toMatch(json?.header?.id ?? c.id, slug, c.date, c.status, c.competitors, c);

  const events = (json?.keyEvents ?? []).flatMap(k => {
    const kind = eventKind(k.type?.type);
    return kind ? [{
      minute: k.clock?.displayValue ?? '', kind, teamId: String(k.team?.id ?? ''),
      players: (k.participants ?? []).map(p => p.athlete?.displayName ?? ''),
      ...(isSecondYellow(k.type?.type) ? { second: true } : {}),
    }] : [];
  });

  const player = p => ({
    id: String(p.athlete?.id ?? ''), name: p.athlete?.displayName ?? '', jersey: String(p.jersey ?? ''),
    position: positionCode(p.position), subbedIn: !!p.subbedIn, subbedOut: !!p.subbedOut,
    place: Number(p.formationPlace) || 0,
    stats: Object.fromEntries((p.stats ?? []).map(s => [s.name, s.displayValue ?? String(s.value ?? '')])),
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
  const basket = sportOf(slug) === 'basketball';
  const values = id => Object.fromEntries(
    (teams.find(t => String(t.team?.id) === id)?.statistics ?? []).map(s => [s.name, s.displayValue]));
  const home = values(match.home.id), away = values(match.away.id);
  const teamStats = id => teams.find(t => String(t.team?.id) === id)?.statistics ?? [];
  const stats = basket
    ? BASKETBALL_ROWS.flatMap(key => {
      const x = teamStats(match.home.id).find(s => s.name === key), y = teamStats(match.away.id).find(s => s.name === key);
      return x || y ? [{ key, label: BASKETBALL_LABELS[key], home: x?.displayValue ?? '', away: y?.displayValue ?? '' }] : [];
    })
    : STAT_ROWS.filter(r => r.key in home || r.key in away).map(r => ({ ...r, home: home[r.key] ?? '', away: away[r.key] ?? '' }));

  // Preview: each team's last five results (oldest first), the venue, and text commentary (newest first).
  const form = (json?.lastFiveGames ?? []).map(t => ({
    teamId: String(t.team?.id ?? ''),
    results: (t.events ?? []).map(e => ({
      result: e.gameResult ?? '', score: e.score ?? '', opponent: e.opponent?.displayName ?? '',
      home: e.atVs === 'vs', date: e.gameDate ?? '', comp: e.leagueName ?? '',
    })),
  }));
  const v = json?.gameInfo?.venue;
  const venue = v?.fullName ? { name: v.fullName, city: v.address?.city ?? '' } : null;
  const commentary = (json?.commentary ?? []).filter(x => x.text)
    .map(x => ({ minute: x.time?.displayValue ?? '', text: x.text })).reverse();

  // Shots from the play-by-play. Coordinates are 0-100 with every team attacking toward x = 100;
  // plays name the team but carry no id, so they are matched to home or away by name (the same response, so the
  // same language: a translated national team's name matches itself).
  const sideOf = { [match.home.name]: 'home', [match.away.name]: 'away' };
  const shots = (json?.commentary ?? []).flatMap(({ play: p }) => {
    const outcome = shotOutcome(p?.type?.type);
    const team = sideOf[p?.team?.displayName];
    if (!outcome || !team || p.fieldPositionX == null || p.fieldPositionY == null) return [];
    return [{ team, x: Number(p.fieldPositionX), y: Number(p.fieldPositionY), outcome,
      minute: p.clock?.displayValue ?? '', player: p.participants?.[0]?.athlete?.displayName ?? '',
      ...(words(p.type?.type).startsWith('penalty') ? { penalty: true } : {}) }];
  });
  const PLAY = { 'corner awarded': 'corner', foul: 'foul', offside: 'offside' };
  const plays = (json?.commentary ?? []).flatMap(({ play: p }) => {
    const team = sideOf[p?.team?.displayName];
    if (!team || p.fieldPositionX == null) return [];
    const outcome = shotOutcome(p.type?.type);
    const type = outcome === 'goal' ? 'goal' : outcome ? 'shot' : PLAY[words(p.type?.type)] ?? 'other';
    return [{ team, x: Number(p.fieldPositionX), type, minute: Math.floor((p.clock?.value ?? 0) / 60) }];
  });
  match.compName = json?.header?.league?.name ?? '';
  match.events = events; // so in-app alerts count red cards the same way as on the Matches list
  match.sport = sportOf(slug);
  if (basket) basketball(match, c.competitors, c.status);
  return { match, events, lineups, stats, form, venue, commentary, shots, plays };
}

/** @returns {{scorers: Leader[], assists: Leader[]}} */
export function parseStatistics(json) {
  const list = name => (json?.stats?.find(s => s.name === name)?.leaders ?? []).map((l, i) => ({
    rank: i + 1, id: String(l.athlete?.id ?? ''), name: l.athlete?.displayName ?? '', team: l.athlete?.team?.abbreviation ?? '',
    teamId: String(l.athlete?.team?.id ?? ''), logo: l.athlete?.team?.logos?.find(x => x.rel?.includes('default'))?.href ?? null,
    logoDark: l.athlete?.team?.logos?.find(x => x.rel?.includes('dark'))?.href ?? null,
    matches: Number(/Matches: (\d+)/.exec(l.displayValue ?? '')?.[1] ?? 0), value: Number(l.value ?? 0),
  }));
  return { scorers: list('goalsLeaders'), assists: list('assistsLeaders') };
}

// A team's matches across all competitions (results, or upcoming fixtures).
export function parseTeamSchedule(json) {
  const t = json?.team;
  const hex = c => (/^[0-9a-f]{6}$/i.test(c ?? '') ? '#' + c.toLowerCase() : null);
  const team = t ? { id: String(t.id ?? ''), name: t.displayName ?? '', short: t.abbreviation ?? '', logo: t.logo ?? t.logos?.[0]?.href ?? null,
    logoDark: t.logoDark ?? null, color: hex(t.color), altColor: hex(t.alternateColor),
    standing: t.standingSummary ?? '', record: t.recordSummary ?? '' } : null;
  const matches = (json?.events ?? []).map(e => {
    const c = e.competitions?.[0] ?? {};
    const m = toMatch(e.id, e.league?.slug ?? '', e.date, c.status ?? e.status, c.competitors, c);
    m.comp = e.league?.name ?? '';
    return m;
  });
  return { team, matches, season: Number.isInteger(json?.season?.year) ? json.season.year : null };
}

// ESPN's roster also carries a coach, but it is stale (Arsenal's showed Arsene Wenger), so it is not read.
export function parseRoster(json) {
  return {
    players: (json?.athletes ?? []).map(a => ({
      id: String(a.id ?? ''), name: a.displayName ?? '', jersey: String(a.jersey ?? ''),
      position: positionCode(a.position), age: typeof a.age === 'number' ? a.age : null,
      nationality: a.citizenship ?? '', injury: a.injuries?.[0]?.status ?? null,
      // Season numbers in this competition (goals, assists, appearances, cards, saves...), when ESPN has them.
      stats: a.statistics?.splits?.categories ? Object.fromEntries(a.statistics.splits.categories
        .flatMap(c => c.stats ?? []).filter(s => typeof s.value === 'number').map(s => [s.name, s.value])) : null,
    })),
  };
}

const teamUrl = (slug, id, path) => `${site(slug)}teams/${encodeURIComponent(id)}/${path}`;
// All competitions first; some teams get an empty list there, so fall back to the given competition.
// season: the year a past season starts in (2025 = 2025-26); ESPN still labels the response with the current season.
export async function fetchTeamSchedule(id, fixtures = false, slug = null, season = null) {
  const path = 'schedule' + (fixtures ? '?fixture=true' : season ? `?season=${encodeURIComponent(season)}` : '');
  const all = parseTeamSchedule(await getJson(teamUrl('all', id, path)));
  if (all.matches.length || !slug) return all;
  return parseTeamSchedule(await getJson(teamUrl(slug, id, path)));
}
export const fetchRoster = async (slug, id) => parseRoster(await getJson(teamUrl(slug, id, 'roster')));

export const parseLeagues = json => (json?.leagues ?? []).filter(l => l.slug)
  .map(l => ({ slug: l.slug, name: l.name ?? l.abbreviation ?? l.slug, standings: !!l.season?.type?.hasStandings }));
export const fetchLeagues = async () => parseLeagues(await getJson(LEAGUES));

export function parseAthlete(json) {
  if (!json?.id) return null;
  return {
    id: String(json.id), name: json.displayName ?? '', position: json.position?.displayName ?? '',
    jersey: String(json.jersey ?? ''), age: typeof json.age === 'number' ? json.age : null,
    height: json.displayHeight ?? '', nationality: json.citizenship ?? '',
    teamId: /teams\/(\d+)/.exec(json.team?.$ref ?? '')?.[1] ?? null,
  };
}

// Season stats per competition, the last matches with the player's numbers, and the next match.
export function parsePlayerOverview(json) {
  const st = json?.statistics, labels = st?.displayNames ?? [];
  const seasons = (st?.splits ?? []).map(s => ({
    name: s.displayName ?? '', stats: (s.stats ?? []).map((v, i) => ({ label: labels[i] ?? '', value: String(v) })),
  }));
  const log = json?.gameLog, logStats = log?.statistics?.[0], logLabels = logStats?.displayNames ?? [];
  const games = (logStats?.events ?? []).map(ev => {
    const e = log?.events?.[ev.eventId] ?? {};
    return {
      id: String(ev.eventId), date: e.gameDate ?? '', opponent: e.opponent?.displayName ?? '', home: e.atVs === 'vs',
      result: e.gameResult ?? '', score: e.score ?? '', comp: e.leagueName ?? '',
      stats: Object.fromEntries((ev.stats ?? []).map((v, i) => [logLabels[i] ?? String(i), v])),
    };
  });
  const league = json?.nextGame?.league, n = league?.events?.[0];
  return { seasons, games, next: n ? { id: String(n.id), slug: league.slug ?? '', date: n.date ?? '', name: n.name ?? '' } : null };
}

export const fetchAthlete = async (slug, id) => parseAthlete(await getJson(`${CORE}${slug}/athletes/${encodeURIComponent(id)}`));
export const fetchPlayerOverview = async (slug, id) => parsePlayerOverview(await getJson(`${WEB}${slug}/athletes/${encodeURIComponent(id)}/overview`));
// A whole month of one competition's matches (?dates=YYYYMM), used for brackets and calendar dots.
export const fetchMonth = async (slug, yyyymm) => parseScoreboard(await getJson(scoreboardUrl(slug, yyyymm)), slug);

export const fetchSummary = async (slug, id) => parseSummary(await getJson(summaryUrl(slug, id)), slug);
export const fetchStatistics = async slug => parseStatistics(await getJson(statisticsUrl(slug)));
// Match days ("YYYYMMDD") from a league's season calendar. Round-based calendars (UEFA) carry no days.
export function parseCalendar(json) {
  const lg = json?.leagues?.[0];
  if (lg?.calendarType !== 'day') return [];
  return (lg.calendar ?? []).filter(d => typeof d === 'string').map(d => d.slice(0, 10).replaceAll('-', ''));
}

const currentUrl = slug => `${site(slug)}scoreboard`;
// The dateless scoreboard: the next match day, and round names with dates for round-based calendars (UEFA).
export function parseCurrent(json) {
  const d = json?.day?.date, lg = json?.leagues?.[0];
  const rounds = lg?.calendarType === 'list' ? (lg.calendar?.[0]?.entries ?? []).filter(r => r.label && r.startDate && r.endDate)
    .map(r => ({ label: r.label, start: r.startDate, end: r.endDate })) : [];
  return { day: /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? d.replaceAll('-', '') : null, rounds };
}
export const fetchCurrent = async slug => parseCurrent(await getJson(currentUrl(slug)));
export const fetchCalendar = async slug => parseCalendar(await getJson(currentUrl(slug)));
// V5: match days (day calendars) and round date ranges (round calendars) from one call, to know when to ask.
export const fetchSeasonDays = async slug => { const j = await getJson(currentUrl(slug)); return { days: parseCalendar(j), rounds: parseCurrent(j).rounds }; };
export const fetchScoreboard = async (slug, day) => parseScoreboard(await getJson(scoreboardUrl(slug, day)), slug);
// Standings split into groups (NBA conferences), each sorted by seed.
export function parseStandingsGroups(json) {
  return (json?.children ?? []).map(g => ({
    name: g.name ?? '',
    rows: (g.standings?.entries ?? []).map(r => {
      const stat = n => r.stats?.find(s => s.name === n)?.displayValue;
      const t = r.team ?? {};
      return {
        rank: Number(stat('playoffSeed') ?? 0), teamId: 'nba-' + String(t.id ?? ''), team: t.displayName ?? '', short: t.abbreviation ?? '',
        logo: t.logos?.[0]?.href ?? null, won: Number(stat('wins') ?? 0), lost: Number(stat('losses') ?? 0), pct: stat('winPercent') ?? '', gb: stat('gamesBehind') ?? '',
      };
    }).sort((a, b) => a.rank - b.rank),
  }));
}
export const fetchStandingsGroups = async slug => parseStandingsGroups(await getJson(standingsUrl(slug)));
export const fetchStandings = async (slug, season) => parseStandings(await getJson(standingsUrl(slug, season)));
export const fetchSeasons = async slug => parseSeasons(await getJson(standingsUrl(slug)));

// Search results: football teams and players (basketball too, for the NBA), each with the league to open it in.
export function parseSearch(json) {
  const hex = c => (/^[0-9a-f]{6}$/i.test(c ?? '') ? '#' + c.toLowerCase() : null);
  return (json?.items ?? []).filter(i => ['team', 'player'].includes(i.type) && (i.sport === 'soccer' || (i.sport === 'basketball' && i.league === 'nba'))
    && /^[a-z0-9_.]+$/.test(i.league ?? '') && /^\d+$/.test(i.id ?? '')).map(i => (i.type === 'team'
    ? { type: 'team', id: i.id, name: i.displayName ?? '', short: i.abbreviation ?? '', slug: i.league,
      logo: i.logos?.find(l => l.rel?.includes('default'))?.href ?? i.logos?.[0]?.href ?? null, color: hex(i.color), altColor: hex(i.alternateColor) }
    : { type: 'player', id: i.id, name: i.displayName ?? '', slug: i.league }));
}
export const fetchSearch = async (query, type) => parseSearch(await getJson(`${SEARCH}?query=${encodeURIComponent(query)}&limit=8&type=${type}`));

// A team's season totals in one competition (core API). ESPN gives no league ranks here.
export function parseTeamStats(json) {
  const cats = json?.splits?.categories;
  if (!Array.isArray(cats)) return null;
  const values = Object.fromEntries(cats.flatMap(c => c.stats ?? []).filter(s => typeof s.value === 'number').map(s => [s.name, s.value]));
  return { appearances: values.appearances ?? 0, values };
}
export const fetchTeamStats = async (slug, season, id) =>
  parseTeamStats(await getJson(`${CORE}${slug}/seasons/${encodeURIComponent(season)}/types/1/teams/${encodeURIComponent(id)}/statistics`));
