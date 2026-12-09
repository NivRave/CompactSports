// G2: spoiler-free mode. Scores stay hidden until the user reveals a match (for this visit only).
const revealed = new Set();
export const reveal = id => revealed.add(id);

export function spoilerHidden(m, p, shown = revealed) {
  if (p.spoilers === 'off' || m.state === 'pre' || shown.has(m.id)) return false;
  if (p.spoilers === 'all') return true;
  const mine = new Set(p.teams.map(x => x.id));
  return mine.has(m.home?.id) || mine.has(m.away?.id);
}

// "ARS 2–1 PSV", or "ARS • – • PSV" while the match is hidden.
export const scoreText = (m, p, shown = revealed) => `${m.home.short || m.home.name} ${spoilerHidden(m, p, shown) ? '• – •' : `${m.home.score}–${m.away.score}`} ${m.away.short || m.away.name}`;
