// Competitions are searched locally in ESPN's catalogue (already cached for Settings): no request per keystroke.
export const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function matchLeagues(leagues, query, limit = 8) {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const hits = leagues.filter(l => fold(l.name).includes(q) || l.slug.includes(q));
  // Names that start with the query first, then the rest in catalogue order.
  return [...hits.filter(l => fold(l.name).startsWith(q)), ...hits.filter(l => !fold(l.name).startsWith(q))].slice(0, limit);
}

// ESPN's search gives each player's domestic league ("eng.1", "ger.2"); only those pages can find a player to compare.
export const comparable = slug => /^[a-z]{3}\.\d+$/.test(slug);
