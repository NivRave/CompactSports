// G7 league insights and G8 what-if table: pure calculations over a competition's results and table.
import { liveTable } from './pitch.js';

const done = m => m.state === 'post' && ['ft', 'aet', 'pens'].includes(m.phase) && m.home.score != null && m.away.score != null;

// "YYYYMM" months from the season's first match day to today.
export function seasonMonths(firstDay, today) {
  const out = [];
  let y = +(firstDay ?? today).slice(0, 4), mo = +(firstDay ?? today).slice(4, 6);
  const end = +today.slice(0, 6);
  while (y * 100 + mo <= end) {
    out.push(`${y}${String(mo).padStart(2, '0')}`);
    if (++mo > 12) { mo = 1; y++; }
  }
  return out.length ? out : [today.slice(0, 6)];
}

// Per team: last five results, home and away records, yellow and red cards, clean sheets.
export function insights(matches) {
  const teams = new Map();
  const row = side => {
    if (!teams.has(side.id)) teams.set(side.id, { teamId: side.id, team: side.name, short: side.short, logo: side.logo,
      form: [], home: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }, away: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }, yellow: 0, red: 0, cleanSheets: 0 });
    return teams.get(side.id);
  };
  for (const m of matches.filter(done).sort((a, b) => a.date.localeCompare(b.date))) {
    for (const [where, us, them] of [['home', m.home, m.away], ['away', m.away, m.home]]) {
      const r = row(us), rec = r[where];
      const result = us.score > them.score ? 'W' : us.score < them.score ? 'L' : 'D';
      rec.p++; rec.gf += us.score; rec.ga += them.score;
      rec[result === 'W' ? 'w' : result === 'D' ? 'd' : 'l']++;
      rec.pts += result === 'W' ? 3 : result === 'D' ? 1 : 0;
      if (them.score === 0) r.cleanSheets++;
      r.form = [...r.form, { result, score: `${us.score}-${them.score}`, opponent: them.name, home: where === 'home', date: m.date }].slice(-5);
      for (const e of m.events ?? []) if (e.teamId === us.id) { if (e.kind === 'yellow') r.yellow++; if (e.kind === 'red') r.red++; }
    }
  }
  return [...teams.values()];
}

// The home-only or away-only table, ranked by points, goal difference, goals.
export const sideTable = (rows, side) => rows.map(r => ({ ...r[side], teamId: r.teamId, team: r.team, short: r.short, logo: r.logo }))
  .filter(r => r.p > 0)
  .sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)
  .map((r, i) => ({ ...r, rank: i + 1 }));

// G8: the table with entered results counted, re-ranked; move = places gained or lost.
export const whatIf = (rows, entered) => liveTable(rows, entered.map(({ match: m, home, away }) =>
  ({ ...m, state: 'in', home: { ...m.home, score: home }, away: { ...m.away, score: away } })));

// The next unplayed fixtures, soonest first.
export const upcoming = (matches, now = new Date(), n = 20) => matches
  .filter(m => m.state === 'pre' && m.phase === 'scheduled' && Date.parse(m.date) >= now.getTime() - 3 * 3_600_000)
  .sort((a, b) => a.date.localeCompare(b.date)).slice(0, n);
