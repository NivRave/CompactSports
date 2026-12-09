// Push alert rules, shared by the app (to build the filter) and the relay (to apply it).

export const PUSH_EVENTS = ['kickoff', 'goal', 'red', 'half-time', 'full-time'];
const LABEL = { kickoff: 'Kick-off', goal: 'Goal', red: 'Red card', 'half-time': 'Half time', 'full-time': 'Full time' };
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// What the relay needs to know: ids and choices only, nothing else about the user.
export function buildFilter(p, comps, tz) {
  return {
    teams: p.teams.map(t => t.id),
    matches: [...p.alertMatches],
    comps: comps.map(c => c.slug).filter(s => !p.hidden.includes(s)),
    muted: [...p.muted],
    events: { ...p.pushEvents },
    quiet: HHMM.test(p.quietFrom) && HHMM.test(p.quietTo) ? { from: p.quietFrom, to: p.quietTo } : null,
    tz,
  };
}

function localTime(now, tz) {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  } catch {
    return now.toISOString().slice(11, 16); // unknown time zone: UTC
  }
}

// Quiet hours may cross midnight (23:00-07:00).
const inQuiet = ({ from, to }, t) => (from <= to ? t >= from && t < to : t >= from || t < to);

export function shouldNotify({ kind, match: m }, f, now) {
  if (!f.events?.[kind]) return false;
  const byMatch = f.matches?.includes(m.id);
  const byTeam = f.teams?.includes(m.home.id) || f.teams?.includes(m.away.id);
  if (!byMatch && !byTeam) return false;
  if (!byMatch && f.muted?.includes(m.slug)) return false; // a bell on the match beats a muted competition
  if (f.quiet && inQuiet(f.quiet, localTime(now, f.tz))) return false;
  return true;
}

export function pushPayload({ kind, match: m }, liveCount) {
  return {
    title: `${LABEL[kind]} · ${m.home.name} ${m.home.score ?? 0}–${m.away.score ?? 0} ${m.away.name}`,
    body: [(kind === 'goal' || kind === 'red') && m.clock, m.comp || m.compName].filter(Boolean).join(' · '),
    url: `#/match/${m.slug}/${m.id}`,
    tag: `match-${m.id}`,
    liveCount,
  };
}

// D2: live matches involving followed teams, for the app icon badge.
export const liveFollowed = (matches, teamIds) =>
  matches.filter(m => m.state === 'in' && (teamIds.includes(m.home?.id) || teamIds.includes(m.away?.id))).length;

// Is this push subscription bound to the relay's current key? (A different relay or new keys need a new one.)
export function sameKey(buffer, b64) {
  if (!buffer) return false;
  const a = new Uint8Array(buffer);
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4));
  return a.length === s.length && a.every((v, i) => v === s.charCodeAt(i));
}
