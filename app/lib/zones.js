// P3: league tables divided into zones. Each row gets its zone kind and label, and whether a new block starts there.

// 1st place: "Champion" once every team has played all its games or the leader can't be caught, else "Leader".
export function leaderLabel(rows, total) {
  const [a, b] = rows;
  if (!a) return null;
  if (!b) return 'Leader';
  const done = rows.every(r => r.played >= total);
  return done || a.points > b.points + 3 * Math.max(0, total - b.played) ? 'Champion' : 'Leader';
}

// zoneOf(row) -> {kind, label} | null (ESPN's note, or the configured UEFA zones). total: games per team in the season.
export function zoneRows(rows, zoneOf, total) {
  const leader = rows[0]?.rank === 1 && rows.some(r => r.played > 0) ? leaderLabel(rows, total) : null; // nobody leads before a game
  let prev;
  return rows.map((r, i) => {
    const z = i === 0 && leader ? { kind: 'champion', label: leader } : zoneOf(r);
    const key = z ? `${z.kind}|${z.label}` : null;
    const start = i === 0 || key !== prev;
    prev = key;
    return { kind: z?.kind ?? null, label: z?.label ?? null, start };
  });
}

// Games per team: eight in a UEFA league phase, otherwise a double round robin.
export const seasonGames = (slug, teams) => (slug.startsWith('uefa.') ? 8 : 2 * (teams - 1));
