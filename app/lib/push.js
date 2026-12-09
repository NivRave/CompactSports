// Push alert rules, shared by the app (to build the filter) and the relay (to apply it).
import { scorer } from './alerts.js';

export const PUSH_EVENTS = ['kickoff', 'goal', 'red', 'half-time', 'full-time', 'lineups', 'hour', 'moved', 'digest'];
const LABEL = { kickoff: 'Kick-off', goal: 'Goal', red: 'Red card', 'half-time': 'Half time', 'full-time': 'Full time',
  lineups: 'Lineups are out', hour: 'Kick-off in 1 hour', moved: 'Kick-off moved' };
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// What the relay needs to know: ids and choices only, nothing else about the user.
export function buildFilter(p, comps, tz) {
  return {
    teams: p.teams.map(t => t.id),
    players: p.players.map(x => x.name), // goal events name the scorer, they carry no id
    matches: [...p.alertMatches],
    comps: comps.map(c => c.slug).filter(s => !p.hidden.includes(s)),
    muted: [...p.muted],
    events: { ...p.pushEvents },
    spoilers: p.spoilers,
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

export function shouldNotify({ kind, side, match: m }, f, now) {
  if (!f.events?.[kind]) return false;
  const byMatch = f.matches?.includes(m.id);
  const byTeam = f.teams?.includes(m.home.id) || f.teams?.includes(m.away.id);
  const byPlayer = kind === 'goal' && side && f.players?.includes(scorer(m, side));
  if (!byMatch && !byTeam && !byPlayer) return false;
  if (!byMatch && f.muted?.includes(m.slug)) return false; // a bell on the match beats a muted competition
  if (f.quiet && inQuiet(f.quiet, localTime(now, f.tz))) return false;
  return true;
}

const PRE = new Set(['lineups', 'hour', 'moved']);
// tz: the subscriber's time zone, for the kick-off time in pre-match alerts.
// Spoiler-free on the relay: the same rule as the app, without per-match reveals.
export const hidesScore = (f, m) => f.spoilers === 'all' || (f.spoilers === 'followed' && !!(f.teams?.includes(m.home.id) || f.teams?.includes(m.away.id)));

export function pushPayload({ kind, match: m }, liveCount, tz = 'UTC', hide = false) {
  const when = () => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(m.date)); } catch { return m.date; } };
  return {
    title: PRE.has(kind) || hide ? `${LABEL[kind]} · ${m.home.name} v ${m.away.name}` : `${LABEL[kind]} · ${m.home.name} ${m.home.score ?? 0}–${m.away.score ?? 0} ${m.away.name}`,
    body: [(kind === 'goal' || kind === 'red') && !hide && m.clock, PRE.has(kind) && when(), m.comp || m.compName].filter(Boolean).join(' · '),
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

// T14 on the relay: "one hour to kick-off" (sent once, 55 to 65 minutes before) and "kick-off moved" (a match's
// time differs from the last poll). dates: id -> kick-off from the last poll; sent: ids already given the hour alert.
export function preMatchChanges(dates, matches, now, sent) {
  const changes = [], next = {};
  for (const m of matches) {
    if (m.state !== 'pre') continue;
    next[m.id] = m.date;
    if (dates[m.id] && dates[m.id] !== m.date) changes.push({ kind: 'moved', side: null, match: m });
    const mins = (Date.parse(m.date) - now.getTime()) / 60_000;
    if (mins > 55 && mins <= 65 && !sent.has(m.id)) { sent.add(m.id); changes.push({ kind: 'hour', side: null, match: m }); }
  }
  return { changes, dates: next };
}

// G11: one push on a matchday morning listing my teams' fixtures, between 9:00 and noon in my time zone, once a day.
// key identifies the subscriber; sent remembers the local date each was last sent a digest.
export function digestFor(key, f, matches, now, sent) {
  if (!f.events?.digest) return null;
  const local = localTime(now, f.tz);
  if (local < '09:00' || local >= '12:00' || (f.quiet && inQuiet(f.quiet, local))) return null;
  const dateIn = d => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: f.tz }).format(d); } catch { return d.toISOString().slice(0, 10); } };
  const today = dateIn(now);
  if (sent.get(key) === today) return null;
  const mine = matches.filter(m => m.state !== 'post' && (f.teams?.includes(m.home.id) || f.teams?.includes(m.away.id)) && dateIn(new Date(m.date)) === today)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!mine.length) return null;
  sent.set(key, today);
  const line = m => `${m.home.name} v ${m.away.name} ${localTime(new Date(m.date), f.tz)}`;
  return { title: mine.length === 1 ? `Today · ${mine[0].home.name} v ${mine[0].away.name}` : `Today · ${mine.length} matches for your teams`,
    body: mine.map(line).join(' · '), url: '#/my', tag: 'digest' };
}
