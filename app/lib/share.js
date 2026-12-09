import { t, locale } from './i18n.js';
// Pure helpers for calendar files, share cards and the floating scoreboard.
import { kickoffTime } from './day.js';

const pad = n => String(n).padStart(2, '0');
const utcStamp = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// RFC 5545: lines longer than 75 octets continue on the next line, which starts with a space.
function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (enc.encode(cur + ch).length > 75) { out.push(cur); cur = ' ' + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

// A calendar file for upcoming matches (two hours each). Finished and undated matches are left out.
export function buildIcs(matches, now = new Date()) {
  const events = matches.filter(m => m.state !== 'post' && !Number.isNaN(Date.parse(m.date))).flatMap(m => {
    const start = new Date(m.date);
    return [
      'BEGIN:VEVENT',
      `UID:${m.id}@compactsports`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${utcStamp(start)}`,
      `DTEND:${utcStamp(new Date(start.getTime() + 2 * 3600_000))}`,
      `SUMMARY:${esc(`${m.home.name} v ${m.away.name}`)}`,
      `DESCRIPTION:${esc(m.comp || m.compName || '')}`,
      'END:VEVENT',
    ];
  });
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CompactSports//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...events, 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}

const LONG = { ft: 'Full time', aet: 'After extra time', pens: 'After penalties', halftime: 'Half time' };
const cardDate = () => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' });

// Text for the share card.
export function cardLines(m) {
  const upcoming = m.phase === 'scheduled' || (m.home.score == null && m.away.score == null);
  return {
    comp: m.comp || m.compName || '',
    score: upcoming ? 'v' : `${m.home.score ?? 0} – ${m.away.score ?? 0}`,
    status: m.phase === 'live' ? t('Live · {clock}', { clock: m.clock }) : LONG[m.phase] ? t(LONG[m.phase])
      : (m.phase === 'scheduled' ? `${cardDate().format(new Date(m.date))} · ${kickoffTime(m.date)}` : m.status),
    home: m.home.name, away: m.away.name,
  };
}

// Floating scoreboard: followed teams' live matches first, then other live ones, at most six.
export function pipMatches(matches, teamIds) {
  const live = matches.filter(m => m.state === 'in');
  const mine = m => teamIds.includes(m.home.id) || teamIds.includes(m.away.id);
  return [...live.filter(mine), ...live.filter(m => !mine(m))].slice(0, 6);
}

// T15: the post-match recap: scorers per side ("Saka 23'") and up to four key stats.
const RECAP_STATS = ['possessionPct', 'totalShots', 'shotsOnTarget', 'wonCorners'];
export function recapLines({ match: m, events, stats }) {
  const goals = side => events.filter(e => ['goal', 'penalty', 'own-goal'].includes(e.kind) && e.teamId === m[side].id)
    .map(e => `${e.players[0] ?? ''}${e.kind === 'penalty' ? ' (pen)' : e.kind === 'own-goal' ? ' (og)' : ''} ${e.minute}`.trim());
  return {
    home: goals('home'), away: goals('away'),
    stats: RECAP_STATS.map(k => stats.find(s => s.key === k)).filter(Boolean)
      .map(s => [s.label, s.key === 'possessionPct' ? s.home + '%' : s.home, s.key === 'possessionPct' ? s.away + '%' : s.away]),
  };
}
