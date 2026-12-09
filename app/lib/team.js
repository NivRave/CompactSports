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
