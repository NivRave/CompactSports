// Pure helpers for pitch views and live tables.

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
