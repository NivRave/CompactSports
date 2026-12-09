import { fetchCalendar, fetchMonth } from '../providers/espn.js';
import { scoreboardWithFallback } from '../providers/index.js';
import { cached, TTL, keysWithData } from '../lib/cache.js';
import { getPrefs, orderedCompetitions, refreshMs, allCompetitions } from '../lib/prefs.js';
import { openPicker } from './picker.js';
import { watch, liveTitle } from './alerts.js';
import { pipSupported, openPip, updatePip, iconButton } from './extras.js';
import { updateBadge } from './push.js';
import { startPoll } from '../lib/poll.js';
import { dayKey, addDays, dayLabel, kickoffTime, orderGroups, nextMatchDay, prevMatchDay } from '../lib/day.js';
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

export function groupsView(groups, favourites = {}) {
  const ordered = orderGroups(groups, favourites);
  if (!ordered.length) return [emptyNote('No matches on this day.')];
  return ordered.map(g => h('section', { className: 'group' + (g.mine ? ' is-mine' : '') },
    h('h2', { className: 'group-title' }, g.mine ? h('span', {}, g.comp.name) : h('a', { href: href.competition(g.comp.slug) }, g.comp.name)),
    g.stale && staleNote(g.savedAt), // only the competition that is out of date
    g.source && h('p', { className: 'stale' }, g.source.attribution),
    g.error ? errorRow(`Couldn't load ${g.comp.name}.`) : g.matches.map(matchRow)));
}

// After a load: keep polling while live; retry with backoff if a competition failed; else stop.
export function pollAgain(groups) {
  if (groups.some(g => g.matches?.some(m => m.state === 'in'))) return 'live';
  return groups.some(g => g.error) ? 'retry' : 'stop';
}

// Days with matches in the shown competitions: league calendars (cached a day), days already cached, and,
// for competitions whose calendar lists rounds instead of days (UEFA), that month's matches.
export async function matchDays(comps, month = null) {
  const days = new Set(keysWithData('sb:').filter(k => comps.some(c => k.startsWith(`sb:${c.slug}:`))).map(k => k.slice(-8)));
  const calendars = await Promise.allSettled(comps.map(c => cached('cal:' + c.slug, TTL.day, () => fetchCalendar(c.slug))));
  const roundBased = [];
  calendars.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.data.length) r.value.data.forEach(d => days.add(d));
    else roundBased.push(comps[i]);
  });
  if (month) {
    const months = await Promise.allSettled(roundBased.map(c => cached(`month:${c.slug}:${month}`, TTL.day, () => fetchMonth(c.slug, month))));
    for (const r of months) if (r.status === 'fulfilled') r.value.data.forEach(m => days.add(m.date.slice(0, 10).replaceAll('-', '')));
  }
  return days;
}

export function render(el, route, shell) {
  const today = dayKey();
  const day = route.day ?? today;
  const prefs = getPrefs();
  const comps = orderedCompetitions(allCompetitions(prefs), prefs);
  const favourites = { teams: prefs.teams.map(t => t.id), comps: prefs.comps };
  shell.header({ title: 'CompactSports' });
  let lastAll = [];
  if (pipSupported()) shell.action(iconButton('pip', 'Floating scoreboard', () => openPip(lastAll)));

  const dayLink = (d, label, cls) => h('a', { className: 'icon-btn ' + cls, href: href.matches(d === today ? null : d), 'aria-label': label });
  const days = month => matchDays(comps, month);
  const body = h('div', { className: 'groups', 'aria-busy': 'true' }, emptyNote('Loading…'));
  el.append(
    h('div', { className: 'daybar' },
      dayLink(addDays(day, -1), 'Previous day', 'chev-left'),
      h('button', { type: 'button', className: 'day', 'aria-haspopup': 'dialog', 'aria-label': `${dayLabel(day, today)}. Pick a day`,
        onclick: () => openPicker({ day, today, matchDays: days }) }, dayLabel(day, today)),
      dayLink(addDays(day, 1), 'Next day', 'chev-right')),
    body);

  // An empty day offers the nearest match days instead of a dead end.
  async function offerMatchDays() {
    const set = await days().catch(() => new Set());
    const prev = prevMatchDay([...set], day), next = nextMatchDay([...set], day);
    const link = (d, text) => d && h('a', { className: 'btn', href: href.matches(d === today ? null : d) }, `${text} ${dayLabel(d, today)}`);
    if (body.isConnected && (prev || next) && !body.querySelector('.day-jump')) {
      body.append(h('p', { className: 'empty day-jump' }, link(prev, 'Previous match day:'), link(next, 'Next match day:')));
    }
  }

  async function load() {
    // A second data source, when one exists and is switched on, answers only if ESPN fails; its credit is shown.
    const sources = {};
    const results = await Promise.allSettled(comps.map(c =>
      cached(`sb:${c.slug}:${day}`, TTL.live, () => scoreboardWithFallback(c.slug, day).then(r => { sources[c.slug] = r.source; return r.matches; }))));
    const groups = comps.map((comp, i) => {
      const r = results[i];
      return r.status === 'fulfilled' ? { comp, matches: r.value.data, stale: r.value.stale, savedAt: r.value.savedAt, source: sources[comp.slug] } : { comp, error: r.reason };
    });
    body.removeAttribute('aria-busy');
    if (groups.every(g => g.error)) {
      body.replaceChildren(emptyNote("Can't reach ESPN right now."),
        h('p', { className: 'empty' }, h('button', { className: 'btn', type: 'button', onclick: shell.rerender }, 'Retry')));
      throw new Error('all competitions failed'); // poller retries with backoff
    }
    const all = groups.flatMap(g => g.matches ?? []);
    lastAll = all;
    watch(all);
    updatePip(all);
    updateBadge(all);
    // A followed team playing live puts its score in the tab title.
    const mine = all.find(m => m.state === 'in' && (favourites.teams.includes(m.home.id) || favourites.teams.includes(m.away.id)));
    document.title = mine ? liveTitle(mine) : 'CompactSports';
    body.replaceChildren(...groupsView(groups, favourites));
    if (!body.querySelector('.group')) offerMatchDays();
    const next = pollAgain(groups);
    if (next === 'retry') throw new Error('some competitions failed'); // backoff retry
    return next === 'live';
  }

  const every = refreshMs(prefs);
  const stop = startPoll(every ? load : async ctx => { await load(ctx); return false; }, every || 30_000);
  // "Today" rolls over when the app comes back after midnight.
  const onVisible = () => { if (!document.hidden && !route.day && dayKey() !== today) shell.rerender(); };
  document.addEventListener('visibilitychange', onVisible);
  return () => { stop(); document.removeEventListener('visibilitychange', onVisible); };
}
