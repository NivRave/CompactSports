// P1: match events — which icon each one gets, the score after each goal, and the header's status line.

// One icon per event kind; a red card that came from a second yellow shows both cards.
const ICONS = { goal: 'ball', penalty: 'ball-pen', 'own-goal': 'ball-og', 'pen-missed': 'ball-miss', 'no-goal': 'ball-miss', yellow: 'card-yellow', sub: 'sub' };
export const iconName = e => (e.kind === 'red' ? (e.second ? 'card-second' : 'card-red') : ICONS[e.kind] ?? 'card-red');

const SCORING = new Set(['goal', 'penalty', 'own-goal']); // ESPN files an own goal under the side it counts for
// "1–3" on each goal row (the score after that goal), null on other rows. Events are in ESPN's order.
export function runningScores(events, m) {
  let home = 0, away = 0;
  return events.map(e => {
    if (!SCORING.has(e.kind)) return null;
    if (e.teamId === m.home.id) home++; else if (e.teamId === m.away.id) away++; else return null;
    return `${home}–${away}`;
  });
}

// While a match is on, or for one finished today, just the status ("Half time", "67'", "Full time");
// the date is added only for another day. long(m) and date(m) give the words, so this stays testable.
export function headerStatus(m, now, long, date) {
  const d = new Date(m.date), today = d.toDateString() === now.toDateString();
  if (m.phase === 'scheduled') return date(m);
  if (m.state === 'in' || today) return long(m);
  return `${long(m)} · ${date(m)}`;
}
