// G3 goal ticker and G4 big screen: pure helpers over today's scoreboards.

// "67'" -> 67, "45'+2'" -> 47.
export const minuteOf = s => (String(s).match(/\d+/g) ?? []).reduce((a, n) => a + Number(n), 0);

// Rough clock time of an event: kick-off plus the minute, plus 15 minutes of half time after 45'.
const at = (m, ev) => {
  const min = minuteOf(ev.minute);
  return Date.parse(m.date) + (min + (min > 45 ? 15 : 0)) * 60_000;
};

const KINDS = new Set(['goal', 'penalty', 'own-goal', 'red']);
// Every goal and red card of matches that have started, newest first.
export const tickerFeed = matches => matches.filter(m => m.state !== 'pre')
  .flatMap(m => (m.events ?? []).filter(ev => KINDS.has(ev.kind)).map(ev => ({ match: m, ev, at: at(m, ev) })))
  .sort((a, b) => b.at - a.at);

// Live matches in kick-off order; with none live, the next to start, then the finished ones (latest first).
export function bigList(matches, now = Date.now()) {
  const by = (a, b) => a.date.localeCompare(b.date);
  const live = matches.filter(m => m.state === 'in').sort(by);
  if (live.length) return live;
  return [...matches.filter(m => m.state === 'pre' && Date.parse(m.date) >= now - 3_600_000).sort(by),
    ...matches.filter(m => m.state === 'post').sort((a, b) => b.date.localeCompare(a.date))];
}
