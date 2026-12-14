// Pure helpers for in-app alerts and the install hint.

const reds = (m, teamId) => (m.events ?? []).filter(e => e.kind === 'red' && e.teamId === teamId).length;
const snapshot = m => ({ state: m.state, phase: m.phase, home: m.home.score ?? 0, away: m.away.score ?? 0, homeReds: reds(m, m.home.id), awayReds: reds(m, m.away.id) });
const FINISHED = new Set(['ft', 'aet', 'pens']);

// Compare this refresh with the previous one. A match seen for the first time is only a baseline,
// so opening the app never fires alerts for things that already happened.
export function detectChanges(prev, matches) {
  const next = new Map(prev);
  const changes = [];
  for (const m of matches) {
    const now = snapshot(m), was = prev.get(m.id);
    next.set(m.id, now);
    if (!was) continue;
    if (was.state === 'pre' && m.state === 'in') changes.push({ kind: 'kickoff', side: null, match: m });
    for (const side of ['home', 'away']) for (let i = was[side]; i < now[side]; i++) changes.push({ kind: 'goal', side, match: m });
    for (const side of ['home', 'away']) for (let i = was[side + 'Reds']; i < now[side + 'Reds']; i++) changes.push({ kind: 'red', side, match: m });
    if (was.phase === 'live' && m.phase === 'halftime') changes.push({ kind: 'half-time', side: null, match: m });
    if (was.state === 'in' && m.state === 'post' && FINISHED.has(m.phase)) changes.push({ kind: 'full-time', side: null, match: m });
  }
  return { changes, next };
}

// iPhone and iPad Safari outside the installed app need the manual "Add to Home Screen" step.
// iPadOS reports itself as a Mac, so a Mac with a touch screen counts as an iPad.
export function installHint(ua, standalone, maxTouchPoints) {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return ios && safari && !standalone;
}

// Refresh while a match is live or kicks off within 15 minutes, so kick-off and first goals are seen.
const SOON = 15 * 60_000;
export const keepPolling = (m, now = Date.now()) =>
  m.state === 'in' || (m.state === 'pre' && Math.abs(Date.parse(m.date) - now) < SOON);

// The scorer of a side's latest goal (own goals excluded), from the match's events.
export const scorer = (m, side) => [...(m.events ?? [])].reverse()
  .find(e => ['goal', 'penalty'].includes(e.kind) && e.teamId === m[side]?.id)?.players?.[0] ?? null;

// T14: kick-off times of followed teams' upcoming fixtures, compared with the times saved last time.
// A fixture seen for the first time is only saved; returns the moves and what to save next.
export function kickoffMoves(saved, fixtures, teamIds) {
  const next = {}, moves = [];
  for (const m of fixtures) {
    if (m.state !== 'pre' || !(teamIds.includes(m.home.id) || teamIds.includes(m.away.id))) continue;
    next[m.id] = m.date;
    if (saved[m.id] && saved[m.id] !== m.date) moves.push({ match: m, from: saved[m.id], to: m.date });
  }
  return { moves, next };
}

// Live matches of followed teams, for the icon badge (here, not in push.js, so the Matches screen needs no push code).
export const liveFollowed = (matches, teamIds) =>
  matches.filter(m => m.state === 'in' && (teamIds.includes(m.home?.id) || teamIds.includes(m.away?.id))).length;
