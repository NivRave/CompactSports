import { COMPETITIONS } from '../config.js';
import { fetchScoreboard } from '../providers/espn.js';
import { cached, TTL } from '../lib/cache.js';
import { startPoll } from '../lib/poll.js';
import { dayKey, addDays, dayLabel, kickoffTime, orderGroups } from '../lib/day.js';
import { href } from '../lib/router.js';
import { h, crest, staleNote, errorRow, emptyNote } from './dom.js';

const SHORT = { halftime: 'HT', ft: 'FT', aet: 'AET', pens: 'Pens', postponed: 'Postp.', cancelled: 'Canc.', delayed: 'Delayed' };
const LONG = { halftime: 'Half time', ft: 'Full time', aet: 'After extra time', pens: 'After penalties', postponed: 'Postponed', cancelled: 'Cancelled', delayed: 'Delayed' };
const resumesLater = (m, now) => m.phase === 'suspended' && Date.parse(m.date) > now;

// Status column: one short line, plus the resumption time for a suspended match that restarts later.
export function statusLines(m, now = Date.now()) {
  switch (m.phase) {
    case 'scheduled': return [kickoffTime(m.date)];
    case 'live': return [m.clock || m.status];
    case 'suspended':
    case 'abandoned': {
      const first = (m.phase === 'suspended' ? 'Susp.' : 'Aband.') + (m.clock ? ' ' + m.clock : '');
      return resumesLater(m, now) ? [first, kickoffTime(m.date)] : [first];
    }
    default: return [SHORT[m.phase] ?? m.status];
  }
}

// Full wording for the match page header and the status cell's tooltip.
export function statusLong(m, now = Date.now()) {
  switch (m.phase) {
    case 'scheduled': return `Kick-off ${kickoffTime(m.date)}`;
    case 'live': return m.clock || m.status;
    case 'suspended': {
      const s = 'Suspended' + (m.clock ? ` at ${m.clock}` : '');
      return resumesLater(m, now) ? `${s} · resumes ${kickoffTime(m.date)}` : s;
    }
    case 'abandoned': return 'Abandoned' + (m.clock ? ` at ${m.clock}` : '');
    default: return LONG[m.phase] ?? m.status;
  }
}

export const finished = m => m.phase === 'ft' || m.phase === 'aet' || m.phase === 'pens';
const ALERT = new Set(['postponed', 'suspended', 'abandoned', 'cancelled', 'delayed', 'other']);

const redCards = (m, side) => m.events.filter(e => e.kind === 'red' && e.teamId === side.id).length;

function teamLine(m, side, other) {
  const won = finished(m) && side.score != null && side.score > other.score;
  const reds = redCards(m, side);
  return h('span', { className: 'team' + (won ? ' winner' : '') },
    crest(side),
    h('span', { className: 'name' }, side.name),
    reds > 0 && h('span', { className: 'rc' },
      h('span', { className: 'sr-only' }, `${reds} red card${reds > 1 ? 's' : ''}`),
      reds > 1 && h('span', { 'aria-hidden': 'true' }, reds)),
    h('span', { className: 'score' }, side.score ?? ''));
}

export const matchRow = m => h('a', {
  className: 'match' + (m.state === 'in' ? ' is-live' : '') + (ALERT.has(m.phase) ? ' is-alert' : ''),
  href: href.match(m.slug, m.id),
},
  h('span', { className: 'status', title: statusLong(m) }, statusLines(m).map(line => h('span', {}, line))),
  h('span', { className: 'teams' }, teamLine(m, m.home, m.away), teamLine(m, m.away, m.home)));

function groupsView(groups) {
  const ordered = orderGroups(groups);
  if (!ordered.length) return [emptyNote('No matches on this day.')];
  const stale = groups.filter(g => g.stale);
  return [
    stale.length && staleNote(Math.min(...stale.map(g => g.savedAt))),
    ...ordered.map(g => h('section', { className: 'group' },
      h('h2', { className: 'group-title' }, h('a', { href: href.competition(g.comp.slug) }, g.comp.name)),
      g.error ? errorRow(`Couldn't load ${g.comp.name}.`) : g.matches.map(matchRow))),
  ].filter(Boolean);
}

// After a load: keep polling while live; retry with backoff if a competition failed; else stop.
export function pollAgain(groups) {
  if (groups.some(g => g.matches?.some(m => m.state === 'in'))) return 'live';
  return groups.some(g => g.error) ? 'retry' : 'stop';
}

export function render(el, route, shell) {
  const today = dayKey();
  const day = route.day ?? today;
  shell.header({ title: 'CompactSports' });

  const dayLink = (d, label, cls) => h('a', { className: 'icon-btn ' + cls, href: href.matches(d === today ? null : d), 'aria-label': label });
  const body = h('div', { className: 'groups', 'aria-busy': 'true' }, emptyNote('Loading…'));
  el.append(
    h('div', { className: 'daybar' },
      dayLink(addDays(day, -1), 'Previous day', 'chev-left'),
      h('p', { className: 'day' }, dayLabel(day, today)),
      dayLink(addDays(day, 1), 'Next day', 'chev-right')),
    body);

  async function load() {
    const results = await Promise.allSettled(COMPETITIONS.map(c =>
      cached(`sb:${c.slug}:${day}`, TTL.live, () => fetchScoreboard(c.slug, day))));
    const groups = COMPETITIONS.map((comp, i) => {
      const r = results[i];
      return r.status === 'fulfilled' ? { comp, matches: r.value.data, stale: r.value.stale, savedAt: r.value.savedAt } : { comp, error: r.reason };
    });
    body.removeAttribute('aria-busy');
    if (groups.every(g => g.error)) {
      body.replaceChildren(emptyNote("Can't reach ESPN right now."),
        h('p', { className: 'empty' }, h('button', { className: 'btn', type: 'button', onclick: shell.rerender }, 'Retry')));
      throw new Error('all competitions failed'); // poller retries with backoff
    }
    body.replaceChildren(...groupsView(groups));
    const next = pollAgain(groups);
    if (next === 'retry') throw new Error('some competitions failed'); // backoff retry
    return next === 'live';
  }

  const stop = startPoll(load, 30_000);
  // "Today" rolls over when the app comes back after midnight.
  const onVisible = () => { if (!document.hidden && !route.day && dayKey() !== today) shell.rerender(); };
  document.addEventListener('visibilitychange', onVisible);
  return () => { stop(); document.removeEventListener('visibilitychange', onVisible); };
}
