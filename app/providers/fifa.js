// The only module that knows FIFA's addresses and JSON, as espn.js is for ESPN. It serves the competitions whose
// entry in config.js names provider 'fifa', in the app's own model (see the typedefs in espn.js). Loaded with
// import() by providers/index.js, so nobody downloads it until such a competition is shown.
// FIFA's terms (6.4) allow non-commercial display with credit: every screen of these competitions says "Data: FIFA".
import { competitionBySlug, FIFA_COMPETITIONS } from '../config.js';
import { cached, TTL } from '../lib/cache.js';
import { dayKey } from '../lib/day.js';
import { getLang, t } from '../lib/i18n.js';
import { minuteOf } from '../lib/ticker.js';
import { liveTable } from '../lib/pitch.js';
import { noteFailed } from './espn.js';

const API = 'https://api.fifa.com/api/v3/';
export const crestUrl = id => `${API}picture/teams-sq-2/${encodeURIComponent(id)}`; // 50 × 50 px PNG
// Team ids are prefixed so they never collide with ESPN's, and so a team page knows its provider.
export const teamId = id => 'fifa-' + id;
const rawTeam = id => String(id).replace(/^fifa-/, '');

// FIFA has Arabic team names; Hebrew is refused, so Hebrew names come from the app's Hebrew file through t().
const apiLang = () => (getLang() === 'ar' ? 'ar' : 'en');
const text = list => list?.[0]?.Description ?? '';
const name = list => t(text(list));
// Player names come as "Yoav GERAFI"; the surname is shown in normal case.
export const playerName = s => s.replace(/(?<![\p{L}])(\p{Lu})(\p{Lu}+)(?![\p{L}])/gu, (_, a, b) => a + b.toLowerCase());

async function getJson(path, what) {
  let res;
  const url = `${API}${path}${path.includes('?') ? '&' : '?'}language=${apiLang()}`;
  try { res = await fetch(url); } catch (err) { noteFailed('fifa ' + what, 'network'); throw err; }
  if (!res.ok) { noteFailed('fifa ' + what, res.status); throw new Error('FIFA ' + res.status); }
  return res.json();
}

// I2: 0 finished, 1 not started, 3 in play, 9 finished with the result awarded (seen once: ResultType 12, a 0–3
// where the match itself had a home goal). Seen during play (I12): Period 2 before kick-off, 3 first half, 4 half
// time, 5 second half, 10 full time (with status 0). Any other status shows the kick-off time and no state.
const STATUS = { 0: ['post', 'ft'], 1: ['pre', 'scheduled'], 3: ['in', 'live'], 9: ['post', 'ft'] };
export function toMatch(r, slug) {
  const [state, phase0] = STATUS[r.MatchStatus] ?? ['pre', 'scheduled'];
  const phase = phase0 === 'live' && r.Period === 4 ? 'halftime' : phase0;
  const played = state !== 'pre';
  const side = s => ({
    id: s?.IdTeam ? teamId(s.IdTeam) : '', name: name(s?.TeamName), short: s?.Abbreviation ?? '',
    logo: s?.IdTeam ? crestUrl(s.IdTeam) : null, score: played && typeof s?.Score === 'number' ? s.Score : null,
  });
  const home = side(r.Home ?? r.HomeTeam), away = side(r.Away ?? r.AwayTeam);
  // A fixture with no time yet is dated midnight UTC; noon keeps it on the right day in every time zone near Israel's.
  const tbc = r.TimeDefined === false;
  const date = tbc ? (r.Date ?? '').slice(0, 10) + 'T12:00:00Z' : r.Date ?? '';
  const clock = state === 'in' ? r.MatchTime ?? '' : '';
  return {
    id: String(r.IdMatch ?? ''), slug, date, state, phase, status: phase === 'halftime' ? 'HT' : clock || (state === 'post' ? 'FT' : ''), clock,
    home, away, events: [], ko: null, round: null, sport: 'soccer', matchDay: Number(r.MatchDay) || null,
    winnerId: r.Winner ? teamId(r.Winner) : null, note: r.MatchStatus === 9 ? t('Result awarded') : null,
    ...(tbc ? { tbc: true } : {}),
  };
}

const ids = slug => competitionBySlug(slug)?.fifa ?? {};

// I3: one call has the whole season, for months, rounds, match days and team pages. It is kept a day, or ten
// minutes on a day with matches.
async function season(slug) {
  const c = ids(slug), key = `fifa:${slug}`; // cached() keeps each language apart (G7)
  const load = () => getJson(`calendar/matches?idCompetition=${c.competition}&from=${c.from}T00:00:00Z&to=${c.to}T00:00:00Z&count=500`, slug + ' season')
    .then(j => (j?.Results ?? []).filter(r => r.IdSeason === c.season).map(r => toMatch(r, slug)));
  let r = await cached(key, TTL.day, load);
  if (Date.now() - r.savedAt > 10 * 60_000 && r.data.some(m => dayKey(new Date(m.date)) === dayKey())) r = await cached(key, 10 * 60_000, load);
  return r.data;
}

// I6: a match in play, or from 15 minutes before kick-off until three hours after, is read from its own call
// at the app's normal refresh, because the season call can be ten minutes old.
export const needsLive = (m, now = Date.now()) => m.state === 'in'
  || (m.state === 'pre' && !m.tbc && now >= Date.parse(m.date) - 15 * 60_000 && now < Date.parse(m.date) + 3 * 3_600_000);
const matchPath = (slug, id) => { const c = ids(slug); return `live/football/${c.competition}/${c.season}/${c.stage}/${encodeURIComponent(id)}`; };

// A day list asks FIFA for that local day only (a few KB), not the season (about 100 KB compressed).
export const dayRange = day => {
  const from = new Date(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6)), to = new Date(from);
  to.setDate(to.getDate() + 1);
  return [from, to].map(d => d.toISOString().replace(/\.\d+Z$/, 'Z'));
};
export async function fetchScoreboard(slug, day) {
  const c = ids(slug), [from, to] = dayRange(day);
  const json = await getJson(`calendar/matches?idCompetition=${c.competition}&from=${from}&to=${to}&count=50`, `${slug} scoreboard ${day}`);
  const list = (json?.Results ?? []).filter(r => r.IdSeason === c.season).map(r => toMatch(r, slug)).filter(m => dayKey(new Date(m.date)) === day);
  return Promise.all(list.map(m => (needsLive(m) ? getJson(matchPath(slug, m.id), `${slug} match`).then(j => toMatch(j, slug), () => m) : m)));
}
export const fetchMonth = async (slug, yyyymm) => (await season(slug)).filter(m => dayKey(new Date(m.date)).startsWith(yyyymm));
export const fetchCalendar = async slug => [...new Set((await season(slug)).map(m => dayKey(new Date(m.date))))].sort();

// Rounds as date ranges, so the competition's Matches tab heads each round's first day with it.
export async function fetchCurrent(slug) {
  const all = await season(slug), today = dayKey(), byRound = new Map();
  for (const m of all) if (m.matchDay) byRound.set(m.matchDay, [...(byRound.get(m.matchDay) ?? []), m.date]);
  const iso = ms => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
  const rounds = [...byRound].sort((a, b) => a[0] - b[0]).map(([n, dates]) => ({
    label: t('Round {n}', { n }), start: dates.reduce((a, b) => (a < b ? a : b)), end: iso(Date.parse(dates.reduce((a, b) => (a > b ? a : b))) + 60_000),
  }));
  const next = all.map(m => dayKey(new Date(m.date))).filter(d => d >= today).sort()[0] ?? null;
  return { day: next, rounds };
}

// I4: the table, with movement since the previous round and home and away records. FIFA's QualificationStatus
// marks the split after round 26 ("Championship Round" for the top six); only that is shown, nothing invented.
export function parseStanding(json) {
  return (json?.Results ?? []).map(r => {
    const rec = (p, w, d, l, f, a, pts) => ({ played: r[p] ?? 0, won: r[w] ?? 0, drawn: r[d] ?? 0, lost: r[l] ?? 0, gf: r[f] ?? 0, ga: r[a] ?? 0, points: r[pts] ?? 0 });
    const gd = (r.For ?? 0) - (r.Against ?? 0), q = r.QualificationStatus ?? '';
    return {
      rank: r.Position ?? 0, teamId: teamId(r.IdTeam ?? r.Team?.IdTeam), team: name(r.Team?.Name), short: r.Team?.Abbreviation ?? '',
      logo: crestUrl(r.IdTeam ?? r.Team?.IdTeam), ...rec('Played', 'Won', 'Drawn', 'Lost', 'For', 'Against', 'Points'),
      gd: (gd > 0 ? '+' : '') + gd, move: r.PreviousPosition > 0 ? r.PreviousPosition - r.Position : 0,
      home: rec('HomePlayed', 'HomeWon', 'HomeDrawn', 'HomeLost', 'HomeFor', 'HomeAgainst', 'HomePoints'),
      away: rec('AwayPlayed', 'AwayWon', 'AwayDrawn', 'AwayLost', 'AwayFor', 'AwayAgainst', 'AwayPoints'),
      note: /championship/i.test(q) ? { kind: 'other', label: t('Championship round') } : null,
    };
  });
}
// I12: on 14 Dec 2026 FIFA's table had not counted either result 55 minutes after full time, though each team's
// MatchResults lists its season's matches, scored once counted. So today's finished matches without one are added.
// shortcut: today only (the user's day), and home/away splits stay FIFA's; widen if the lag runs past midnight.
// The day's matches come from the same saved copy Matches uses, so a screen showing both asks FIFA once.
export const fetchStandings = async slug => {
  const c = ids(slug), today = dayKey();
  const json = await getJson(`calendar/${c.competition}/${c.season}/${c.stage}/standing?count=50`, slug + ' table');
  const day = await cached(`sb:${slug}:${today}`, TTL.live, () => fetchScoreboard(slug, today)).then(x => x.data, () => []);
  const counted = new Set((json?.Results ?? []).flatMap(r => (r.MatchResults ?? []).filter(m => m.HomeTeamScore != null).map(m => m.IdMatch)));
  const late = day.filter(m => m.state === 'post' && !counted.has(m.id));
  const rows = parseStanding(json);
  return late.length ? liveTable(rows, late.map(m => ({ ...m, state: 'in' }))).map(r => ({ ...r, live: false })) : rows;
};

// I5: events joined to the players' names, line-ups with formation, captain and coach, possession, officials.
// Goal types 1 and 2 are both shown as goals and card 2 as red; their exact meanings are not confirmed.
const POSITION = { 0: 'G', 1: 'D', 6: 'DM', 2: 'M', 5: 'AM', 3: 'F' };
export function parseMatch(json, slug) {
  const match = toMatch(json, slug);
  const teams = [json?.HomeTeam, json?.AwayTeam].filter(Boolean);
  const people = new Map(teams.flatMap(x => x.Players ?? []).map(p => [p.IdPlayer, playerName(text(p.PlayerName))]));
  const who = id => people.get(id) ?? '';
  const order = e => (e.Period ?? 0) * 1000 + minuteOf(e.Minute ?? '');
  const events = teams.flatMap(x => [
    ...(x.Goals ?? []).map(g => ({ at: order(g), minute: g.Minute ?? '', kind: 'goal', teamId: teamId(g.IdTeam ?? x.IdTeam), players: [who(g.IdPlayer), ...(g.IdAssistPlayer ? [who(g.IdAssistPlayer)] : [])] })),
    ...(x.Bookings ?? []).filter(b => b.IdPlayer).map(b => ({ at: order(b), minute: b.Minute ?? '', kind: b.Card === 1 ? 'yellow' : 'red', teamId: teamId(b.IdTeam ?? x.IdTeam), players: [who(b.IdPlayer)] })),
    ...(x.Substitutions ?? []).map(s => ({ at: order(s), minute: s.Minute ?? '', kind: 'sub', teamId: teamId(s.IdTeam ?? x.IdTeam),
      players: [playerName(text(s.PlayerOnName)) || who(s.IdPlayerOn), playerName(text(s.PlayerOffName)) || who(s.IdPlayerOff)] })),
  ]).sort((a, b) => a.at - b.at).map(({ at, ...e }) => e);
  const subs = teams.flatMap(x => x.Substitutions ?? []);
  const lineups = teams.filter(x => x.Players?.length).map(x => {
    const player = (p, i) => ({
      id: '', name: playerName(text(p.PlayerName)), jersey: String(p.ShirtNumber ?? ''), position: POSITION[p.Position] ?? '', place: i,
      subbedIn: subs.some(s => s.IdPlayerOn === p.IdPlayer), subbedOut: subs.some(s => s.IdPlayerOff === p.IdPlayer), captain: !!p.Captain, stats: {},
    });
    return { teamId: teamId(x.IdTeam), team: name(x.TeamName), formation: x.Tactics ?? '', coach: text(x.Coaches?.find(c => c.Role === 0)?.Name),
      starters: x.Players.filter(p => p.Status === 1).map(player), subs: x.Players.filter(p => p.Status !== 1).map(player) };
  });
  const bp = json?.BallPossession;
  const stats = bp && (bp.OverallHome || bp.OverallAway) ? [{ key: 'possessionPct', label: 'Possession', home: String(bp.OverallHome ?? ''), away: String(bp.OverallAway ?? '') }] : [];
  const st = json?.Stadium;
  match.events = events;
  match.compName = text(json?.CompetitionName);
  return {
    match, events, lineups, stats, form: [], commentary: [], shots: [], plays: [], source: competitionBySlug(slug)?.source ?? null,
    venue: text(st?.Name) ? { name: text(st.Name), city: text(st.CityName) } : null,
    referee: text(json?.Officials?.find(o => o.OfficialType === 1)?.Name), attendance: Number(json?.Attendance) || null,
  };
}
export const fetchSummary = async (slug, id) => parseMatch(await getJson(matchPath(slug, id), `${slug} match`), slug);

// I7: a team's fixtures or results, from the seasons of every FIFA competition.
export async function fetchTeamSchedule(id, fixtures = false) {
  const seasons = await Promise.all(FIFA_COMPETITIONS.map(c => season(c.slug).then(list => list.map(m => ({ ...m, comp: t(c.name) })), () => [])));
  const mine = seasons.flat().filter(m => m.home.id === id || m.away.id === id);
  const any = mine.map(m => (m.home.id === id ? m.home : m.away))[0];
  const team = any ? { id, name: any.name, short: any.short, logo: crestUrl(rawTeam(id)), logoDark: null, color: null, altColor: null, standing: '', record: '' } : null;
  if (!team) throw new Error('FIFA: unknown team');
  return { team, matches: mine.filter(m => (fixtures ? m.state === 'pre' : m.state !== 'pre')), season: null };
}

// Not in FIFA's data for these competitions: the screens show their "not available" notes.
export const fetchSeasons = async () => [];
export const fetchStatistics = async () => ({ scorers: [], assists: [] });
export const fetchRoster = async () => ({ players: [] });
export const fetchTeamStats = async () => null;
export const fetchStandingsGroups = async () => [];
export const fetchAthlete = async () => null;
export const fetchPlayerOverview = async () => ({ seasons: [], games: [], next: null });

// I10: the clubs, so search finds them without a request: FIFA's English name and abbreviation, and the name in
// the app's language (Hebrew from the Hebrew file). Ids and names as FIFA sent them on 14 Dec 2026.
export const CLUBS = { 'isr.1': [
  ['1885529', 'Maccabi Tel Aviv', 'MTA'], ['1885526', 'Hapoel Tel Aviv', 'HTA'], ['1903435', 'Hapoel Beer Sheva', 'HBS'],
  ['1882973', 'Maccabi Haifa', 'MHA'], ['1885521', 'Beitar Jerusalem', 'BJM'], ['1885524', 'Hapoel Haifa', 'HHA'],
  ['1885530', 'Maccabi Petah Tikva', 'MPT'], ['1900961', 'Maccabi Netanya', 'MNT'], ['400194722', 'Hapoel Jerusalem', 'HJM'],
  ['2147481912', 'Hapoel Kiryat Shmona', 'IKS'], ['2147481913', 'Bnei Sakhnin', 'BNS'], ['8k3kbfzfqi2senhosaaimvgjm', 'Ironi Tiberias', 'ITB'],
  ['1f4f869ya31jh0biwiipqxpj2', 'Hapoel Petah Tikva', 'HPT'], ['4kgyjhvmaywlqqpi2kwxjwjge', 'Hapoel Ramat Gan', 'HRG'],
] };
export function findTeams(query, fold) {
  const q = fold(query.trim());
  return Object.entries(CLUBS).flatMap(([slug, list]) => list.map(([id, en, short]) => ({ type: 'team', id: teamId(id), name: t(en), en, short, slug, logo: crestUrl(id) })))
    .filter(x => q.length >= 2 && [x.name, x.en, x.short].some(s => fold(s).includes(q)));
}
export const fetchSeasonDays = async slug => ({ days: await fetchCalendar(slug), rounds: [] });
