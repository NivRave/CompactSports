// "My team": pure calculations over a team's matches and tables. No ESPN JSON here.
import { t } from './i18n.js';

const done = m => ['ft', 'aet', 'pens'].includes(m.phase) && m.home.score != null && m.away.score != null;
const friendly = m => /friendly/.test(m.slug ?? '');

// Five rows of a table around the team, clamped at the top and bottom.
export function tableSlice(rows, teamId, n = 5) {
  const i = rows.findIndex(r => r.teamId === teamId);
  if (i < 0) return [];
  const start = Math.max(0, Math.min(i - Math.floor(n / 2), rows.length - n));
  return rows.slice(start, start + n);
}

// The nearest place above and below whose zone differs from the team's, with the points gap.
// place is the zone's label, or null for "outside every zone" (e.g. safety from relegation).
export function zoneGaps(rows, teamId, zoneOf) {
  const i = rows.findIndex(r => r.teamId === teamId);
  if (i < 0) return null;
  const me = rows[i], mine = zoneOf(me)?.label ?? null;
  const differs = r => (zoneOf(r)?.label ?? null) !== mine;
  const gap = (r, pts) => (r ? { place: zoneOf(r)?.label ?? null, rank: r.rank, points: pts } : null);
  const up = rows.slice(0, i).reverse().find(differs), down = rows.slice(i + 1).find(differs);
  return { above: gap(up, up && up.points - me.points), below: gap(down, down && me.points - down.points) };
}

// Result from the team's point of view.
export const resultFor = (m, teamId) => {
  const home = m.home.id === teamId, us = home ? m.home.score : m.away.score, them = home ? m.away.score : m.home.score;
  return us > them ? 'W' : us < them ? 'L' : 'D';
};

// Season at a glance across competitive matches (friendlies left out).
export function seasonSummary(matches, teamId) {
  const list = matches.filter(m => done(m) && !friendly(m)).sort((a, b) => a.date.localeCompare(b.date));
  const s = { played: list.length, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, cleanSheets: 0,
    home: { won: 0, drawn: 0, lost: 0 }, away: { won: 0, drawn: 0, lost: 0 }, streak: null, unbeaten: 0, biggestWin: null };
  const key = { W: 'won', D: 'drawn', L: 'lost' };
  let best = null;
  for (const m of list) {
    const home = m.home.id === teamId, us = home ? m.home.score : m.away.score, them = home ? m.away.score : m.home.score;
    const r = resultFor(m, teamId);
    s[key[r]]++; s[home ? 'home' : 'away'][key[r]]++;
    s.gf += us; s.ga += them;
    if (them === 0) s.cleanSheets++;
    if (r === 'W' && (!best || us - them > best.margin || (us - them === best.margin && us >= best.us))) best = { margin: us - them, us, m };
  }
  s.biggestWin = best?.m ?? null;
  const results = list.map(m => resultFor(m, teamId)).reverse(); // newest first
  if (results.length) {
    const n = results.findIndex(r => r !== results[0]);
    s.streak = { result: results[0], n: n < 0 ? results.length : n };
    const u = results.findIndex(r => r === 'L');
    s.unbeaten = u < 0 ? results.length : u;
  }
  return s;
}

// The next match not yet finished, and the last finished one.
export function nextAndLast(matches) {
  const sorted = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  return {
    next: sorted.find(m => m.state !== 'post') ?? null,
    last: sorted.filter(m => m.state === 'post' && done(m)).at(-1) ?? null,
  };
}

// The competition the team plays most in: its league.
export function mainLeague(matches) {
  const n = new Map();
  for (const m of matches) if (m.slug && !friendly(m)) n.set(m.slug, (n.get(m.slug) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

// Competitions the team plays in this season, in order of appearance (friendlies left out).
export const tableSlugs = matches => [...new Set(matches.filter(m => m.slug && !friendly(m)).map(m => m.slug))];

// "3 d 5 h", "3 h 5 min", "25 min"; '' once it has started.
export function countdown(iso, now = Date.now()) {
  const min = Math.floor((Date.parse(iso) - now) / 60_000);
  if (!(min > 0)) return '';
  const d = Math.floor(min / 1440), hr = Math.floor((min % 1440) / 60), m = min % 60;
  if (d) return t('{d} d {h} h', { d, h: hr });
  return hr ? t('{h} h {m} min', { h: hr, m }) : t('{m} min', { m });
}

// The squad member with the most of one stat (goals, assists...), or null if nobody has any.
export function topBy(players, stat) {
  const best = players.filter(p => p.stats?.[stat] > 0).sort((a, b) => b.stats[stat] - a.stats[stat])[0];
  return best ?? null;
}

// T5: the season stats worth showing, grouped. ESPN's draws, save % and ratings in this feed are wrong or empty, so
// they are not listed. kind: n = count (also per match), pct = 0-1 fraction, pct100 = already a percentage.
const STAT_GROUPS = [
  ['Attack', [['totalGoals', 'Goals', 'n'], ['totalShots', 'Shots', 'n'], ['shotsOnTarget', 'Shots on target', 'n'], ['shotPct', 'Shots on target %', 'pct'],
    ['bigChanceCreated', 'Big chances created', 'n'], ['goalAssists', 'Assists', 'n'], ['possessionPct', 'Possession', 'pct100'], ['wonCorners', 'Corners', 'n']]],
  ['Passing', [['totalPasses', 'Passes', 'n'], ['passPct', 'Pass accuracy', 'pct'], ['totalCrosses', 'Crosses', 'n'], ['crossPct', 'Cross accuracy', 'pct'],
    ['totalLongBalls', 'Long balls', 'n'], ['longballPct', 'Long ball accuracy', 'pct']]],
  ['Defence', [['goalsConceded', 'Goals conceded', 'n'], ['cleanSheet', 'Clean sheets', 'n'], ['saves', 'Saves', 'n'], ['totalTackles', 'Tackles', 'n'],
    ['tacklePct', 'Tackles won %', 'pct'], ['interceptions', 'Interceptions', 'n'], ['totalClearance', 'Clearances', 'n'], ['blockedShots', 'Shots blocked', 'n']]],
  ['Discipline', [['foulsCommitted', 'Fouls committed', 'n'], ['yellowCards', 'Yellow cards', 'n'], ['redCards', 'Red cards', 'n'], ['offsides', 'Offsides', 'n']]],
];
export function teamStatGroups(s) {
  if (!s) return [];
  const fmt = (v, kind) => (kind === 'pct' ? Math.round(v * 100) + '%' : kind === 'pct100' ? Math.round(v) + '%' : String(Math.round(v)));
  return STAT_GROUPS.map(([title, rows]) => ({
    title,
    rows: rows.filter(([k]) => typeof s.values[k] === 'number').map(([key, label, kind]) => ({
      key, label, value: fmt(s.values[key], kind),
      perMatch: kind === 'n' && s.appearances > 0 ? (s.values[key] / s.appearances).toFixed(1) : null,
    })),
  })).filter(g => g.rows.length);
}

// T6: the squad's leaders in goals, assists, appearances and yellow cards.
const LEADS = [['totalGoals', 'Goals'], ['goalAssists', 'Assists'], ['appearances', 'Appearances'], ['yellowCards', 'Yellow cards']];
export const squadLeaders = players => LEADS.map(([key, label]) => {
  const p = topBy(players, key);
  return p && { key, label, player: p, value: p.stats[key] };
}).filter(Boolean);

// Highest first; players without the stat last, by shirt number.
export const sortSquad = (players, stat) => [...players].sort((a, b) =>
  (b.stats?.[stat] ?? -1) - (a.stats?.[stat] ?? -1) || (+a.jersey || 99) - (+b.jersey || 99));

// T11: followed teams' results since the last visit (a match in progress then counts), newest first, at most three.
export function awayResults(lists, since, now = Date.now()) {
  if (!since) return [];
  const seen = new Map();
  for (const m of lists.flat()) {
    const at = Date.parse(m.date);
    if (done(m) && at > since - 3 * 3_600_000 && at < now && !friendly(m)) seen.set(m.id, m);
  }
  return [...seen.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
}

// T9: past meetings with one opponent across the given schedules, from the team's side, newest first.
export function headToHead(lists, teamId, oppId) {
  const seen = new Map();
  for (const m of lists.flat()) if (done(m) && !friendly(m) && [m.home.id, m.away.id].includes(oppId) && [m.home.id, m.away.id].includes(teamId)) seen.set(m.id, m);
  const meetings = [...seen.values()].sort((a, b) => b.date.localeCompare(a.date));
  const s = { played: meetings.length, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, meetings };
  for (const m of meetings) {
    const home = m.home.id === teamId;
    s.gf += home ? m.home.score : m.away.score;
    s.ga += home ? m.away.score : m.home.score;
    s[{ W: 'won', D: 'drawn', L: 'lost' }[resultFor(m, teamId)]]++;
  }
  return s;
}

// T8: the next n fixtures, soonest first.
export const runIn = (fixtures, n = 5) => fixtures.filter(m => m.state === 'pre').sort((a, b) => a.date.localeCompare(b.date)).slice(0, n);

// T10: teams within `gap` points of mine in a table (not mine).
export function rivalIds(rows, teamId, gap = 3) {
  const me = rows.find(r => r.teamId === teamId);
  return new Set(me ? rows.filter(r => r.teamId !== teamId && Math.abs(r.points - me.points) <= gap).map(r => r.teamId) : []);
}

// T12: earlier seasons, by the year they start in, newest first.
export const pastSeasons = (current, n = 8) => Array.from({ length: n }, (_, i) => current - 1 - i);

// G9: two teams' season stats side by side. lead: which side is better ('a', 'b' or null when level);
// fewer is better for goals conceded, fouls, cards and offsides.
const FEWER = new Set(['goalsConceded', 'foulsCommitted', 'yellowCards', 'redCards', 'offsides']);
export function compareStats(sa, sb) {
  if (!sa || !sb) return [];
  const gb = teamStatGroups(sb);
  return teamStatGroups(sa).map(g => ({
    title: g.title,
    rows: g.rows.map(r => {
      const o = gb.find(x => x.title === g.title)?.rows.find(x => x.key === r.key);
      if (!o) return null;
      const va = sa.values[r.key] / (r.perMatch ? sa.appearances || 1 : 1), vb = sb.values[r.key] / (r.perMatch ? sb.appearances || 1 : 1);
      const lead = va === vb ? null : (va > vb) !== FEWER.has(r.key) ? 'a' : 'b';
      return { key: r.key, label: r.label, a: r.value, b: o.value, lead };
    }).filter(Boolean),
  })).filter(g => g.rows.length);
}

// G9: two players' numbers in their first listed season split (usually the current league).
const PLAYER_STATS = ['Appearances', 'Starts', 'Total Goals', 'Assists', 'Shots', 'Shots On Goal', 'Yellow Cards', 'Red Cards'];
export function comparePlayers(oa, ob) {
  const a = oa?.seasons?.[0], b = ob?.seasons?.[0];
  if (!a || !b) return [];
  const val = (s, label) => s.stats.find(x => x.label === label)?.value;
  return PLAYER_STATS.filter(l => val(a, l) != null || val(b, l) != null).map(label => ({ label, a: val(a, label) ?? '–', b: val(b, label) ?? '–', season: [a.name, b.name] }));
}
