// Competitions are searched locally in ESPN's catalogue (already cached for Settings): no request per keystroke.
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function matchLeagues(leagues, query, limit = 8) {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const hits = leagues.filter(l => fold(l.name).includes(q) || l.slug.includes(q));
  // Names that start with the query first, then the rest in catalogue order.
  return [...hits.filter(l => fold(l.name).startsWith(q)), ...hits.filter(l => !fold(l.name).startsWith(q))].slice(0, limit);
}
