// Pure helpers for pitch views and live tables.
import { minuteOf } from './ticker.js';

// How far up the pitch a position code sits (ESPN codes: G, LB, CD-L, RB, LWB, DM, CM, LM, AM-R, LF, F, ...).
function depth(pos) {
  if (pos === 'G') return 0;
  if (/^(LWB|RWB)$/.test(pos)) return 2;
  if (/^(LB|RB|CB|CD|SW|D)\b|^CD-/.test(pos)) return 1;
  if (/^(DM|CDM)/.test(pos)) return 2;
  if (/^(CM|LM|RM|M)\b|^CM-/.test(pos)) return 3;
  if (/^(AM|CAM)/.test(pos)) return 4;
  if (/^(LW|RW|LF|RF)$/.test(pos)) return 5;
  if (/^(F|CF|ST)\b|^CF-/.test(pos)) return 6;
  return 3;
}

// Left (0) to right (4) across the pitch.
function lateral(pos) {
  if (/^L(B|WB|M|W|F)$/.test(pos)) return 0;
  if (/^R(B|WB|M|W|F)$/.test(pos)) return 4;
  if (pos.endsWith('-L')) return 1;
  if (pos.endsWith('-R')) return 3;
  return 2;
}

// Starters arranged in formation lines, goalkeeper first, each line left to right.
// Returns null when the formation and the starters don't add up, so the caller shows the list instead.
export function pitchRows({ formation = '', starters = [] }) {
  const lines = formation.split('-').map(Number);
  if (!formation || lines.some(n => !Number.isInteger(n) || n <= 0)) return null;
  if (starters.length !== 1 + lines.reduce((a, b) => a + b, 0)) return null;
  const keeper = starters.filter(p => p.position === 'G');
  if (keeper.length !== 1) return null;
  const outfield = starters.filter(p => p.position !== 'G')
    .sort((a, b) => depth(a.position) - depth(b.position) || a.place - b.place);
  let i = 0;
  return [keeper, ...lines.map(n => {
    const line = outfield.slice(i, i + n);
    i += n;
    return line.sort((a, b) => lateral(a.position) - lateral(b.position) || a.place - b.place);
  })];
}

// The table as it stands: in-progress results counted as if they ended now, then re-ranked
// by points, goal difference, goals. `move` is places gained (+) or lost (-).
export function liveTable(rows, matches) {
  const inPlay = matches.filter(m => m.state === 'in' && m.home.score != null && m.away.score != null);
  if (!inPlay.length) return rows;
  const byTeam = new Map(rows.map(r => [r.teamId, { ...r, live: false }]));
  for (const m of inPlay) {
    for (const [us, them] of [[m.home, m.away], [m.away, m.home]]) {
      const r = byTeam.get(us.id);
      if (!r) continue;
      r.played += 1; r.gf += us.score; r.ga += them.score; r.live = true;
      if (us.score > them.score) { r.won += 1; r.points += 3; } else if (us.score === them.score) { r.drawn += 1; r.points += 1; } else r.lost += 1;
    }
  }
  return [...byTeam.values()]
    .sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)
    .map((r, i) => {
      const gd = r.gf - r.ga;
      return { ...r, rank: i + 1, gd: (gd > 0 ? '+' : '') + gd, move: r.rank - (i + 1) };
    });
}

// Knockout bracket from a season's matches (each carries its round slug), as rounds of ties.
const ROUNDS = [['knockout-round-playoffs', 'Knockout play-offs'], ['round-of-16', 'Round of 16'],
  ['quarterfinals', 'Quarter-finals'], ['semifinals', 'Semi-finals'], ['final', 'Final']];

export function buildBracket(matches) {
  return ROUNDS.map(([slug, title]) => {
    const ties = new Map();
    for (const m of matches.filter(x => x.round === slug).sort((a, b) => a.date.localeCompare(b.date))) {
      const key = [m.home.id, m.away.id].sort().join('-');
      if (!ties.has(key)) ties.set(key, []);
      ties.get(key).push(m);
    }
    return {
      title,
      ties: [...ties.values()].map(legs => {
        const last = legs.at(-1);
        return {
          teams: [last.home, last.away], legs,
          aggregate: last.ko?.aggregate ?? null,
          winner: last.winnerId, note: last.ko?.note ?? last.note,
        };
      }),
    };
  }).filter(r => r.ties.length);
}

// Momentum: attacking pressure per 5 minutes from play positions, home positive and away negative,
// scaled to -1..1. CompactSports' own rough measure: only plays in the attacking half count, weighted
// by how dangerous they are and how close to goal they happen.
const WEIGHT = { goal: 4, shot: 2.5, corner: 1.2, offside: 0.4, foul: 0.3, other: 0.3 };

export function momentum(plays, minutes = 90) {
  const buckets = Array(Math.ceil(minutes / 5)).fill(0);
  for (const p of plays) {
    const threat = (WEIGHT[p.type] ?? WEIGHT.other) * Math.max(0, (p.x - 50) / 50);
    const i = Math.min(buckets.length - 1, Math.max(0, Math.floor(p.minute / 5)));
    buckets[i] += p.team === 'home' ? threat : -threat;
  }
  const peak = Math.max(...buckets.map(Math.abs));
  return peak ? buckets.map(v => Math.round((v / peak) * 100) / 100) : buckets;
}

// Live matches from a cached scoreboard entry, only if it was saved in the last two minutes.
export const freshLive = (entry, now = Date.now(), maxAge = 120_000) =>
  entry && now - entry.savedAt <= maxAge ? (entry.data ?? []).filter(m => m.state === 'in') : [];

// G5 "chance quality": CompactSports' own experimental estimate of how likely a shot was to score, from where it
// was taken. Not an official statistic and not xG: a simple logistic curve on distance (metres) and the angle the
// goal mouth makes from the shot (radians), tuned so a shot from the six-yard box is about 0.35, from the penalty
// spot about 0.15 and from 30 m under 0.03 (an average shot comes out near 0.1, like public models). Penalties count as 0.76, the long-run conversion rate.
export function chance(s) {
  if (s.penalty) return 0.76;
  const dx = Math.max(0.5, (100 - s.x) * 1.05), dy = (s.y - 50) * 0.68;
  const d = Math.hypot(dx, dy);
  const angle = Math.atan2(7.32 * dx, dx * dx + dy * dy - (7.32 / 2) ** 2);
  return 1 / (1 + Math.exp(0.1 * d - 1.2 * Math.max(0, angle) + 1.5));
}
export function chanceTotals(shots) {
  const sum = side => Math.round(shots.filter(s => s.team === side).reduce((a, s) => a + chance(s), 0) * 10) / 10;
  return { home: sum('home'), away: sum('away') };
}

// G6: the match as it stood at a minute: shots, plays and events up to then, and the score at that point.
export function upTo({ match: m, events, shots, plays }, minute) {
  const before = x => minuteOf(x) <= minute;
  const ev = events.filter(e => before(e.minute));
  const goals = side => ev.filter(e => ['goal', 'penalty', 'own-goal'].includes(e.kind) && e.teamId === m[side].id).length;
  return { events: ev, shots: shots.filter(s => before(s.minute)), plays: plays.filter(p => p.minute <= minute), score: { home: goals('home'), away: goals('away') } };
}
