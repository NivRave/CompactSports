import { t } from '../lib/i18n.js';
import { fetchCalendar, fetchMonth, fetchSeasonDays, sourceName } from '../providers/index.js';
import { scoreboardWithFallback } from '../providers/index.js';
import { cached, TTL, keysWithData } from '../lib/cache.js';
import { getPrefs, orderedCompetitions, refreshMs, allCompetitions } from '../lib/prefs.js';
import { openPicker } from './picker.js';
import { watch, liveTitle, updateBadge } from './alerts.js';
import { keepPolling } from '../lib/alerts.js';
import { pipSupported, openPip, updatePip, iconButton, pipOpen } from './extras.js';
import { startPoll } from '../lib/poll.js';
import { dayKey, addDays, dayLabel, kickoffTime, orderGroups, nextMatchDay, prevMatchDay, onLocalDay, monthTtl, quietDay } from '../lib/day.js';
import { href } from '../lib/router.js';
import { fetchTeamSchedule } from '../providers/index.js';
import { awayResults, rivalIds } from '../lib/team.js';
import { kickoffMoves } from '../lib/alerts.js';
import { formatDate } from '../lib/day.js';
import { notice } from './alerts.js';
import { fetchStandings } from '../providers/index.js';
import { primaryTeam } from '../lib/prefs.js';
import { lastVisit } from '../lib/visit.js';
import { spoilerHidden } from '../lib/spoilers.js';
import { h, crest, staleNote, errorRow, emptyNote, put, fill, teamName, rowMark, teamBar, failNote, downNote, updatedAt } from './dom.js';

const SHORT = { halftime: 'HT', ft: 'FT', aet: 'AET', pens: 'Pens', postponed: 'Postp.', cancelled: 'Canc.', delayed: 'Delayed' };
const LONG = { halftime: 'Half time', ft: 'Full time', aet: 'After extra time', pens: 'After penalties', postponed: 'Postponed', cancelled: 'Cancelled', delayed: 'Delayed' };
const resumesLater = (m, now) => m.phase === 'suspended' && Date.parse(m.date) > now;

// Status column: one short line, plus the resumption time for a suspended match that restarts later.
export function statusLines(m, now = Date.now()) {
  switch (m.phase) {
    case 'scheduled': return [m.tbc ? t('TBC') : kickoffTime(m.date)]; // I3: FIFA dates some fixtures without a time
    case 'live': return [m.clock || m.status];
    case 'suspended':
    case 'abandoned': {
      const first = (m.phase === 'suspended' ? t('Susp.') : t('Aband.')) + (m.clock ? ' ' + m.clock : '');
      return resumesLater(m, now) ? [first, kickoffTime(m.date)] : [first];
    }
    default: return [SHORT[m.phase] ? t(SHORT[m.phase]) : m.status];
  }
}

// Full wording for the match page header and the status cell's tooltip.
export function statusLong(m, now = Date.now()) {
  switch (m.phase) {
    case 'scheduled': return m.tbc ? t('Kick-off time to be confirmed') : t('Kick-off {time}', { time: kickoffTime(m.date) });
    case 'live': return m.clock || m.status;
    case 'suspended': {
      const s = m.clock ? t('Suspended at {clock}', { clock: m.clock }) : t('Suspended');
      return resumesLater(m, now) ? t('{status} · resumes {time}', { status: s, time: kickoffTime(m.date) }) : s;
    }
    case 'abandoned': return m.clock ? t('Abandoned at {clock}', { clock: m.clock }) : t('Abandoned');
    default: return LONG[m.phase] ? t(LONG[m.phase]) : m.status;
  }
}

export const finished = m => m.phase === 'ft' || m.phase === 'aet' || m.phase === 'pens';
const ALERT = new Set(['postponed', 'suspended', 'abandoned', 'cancelled', 'delayed', 'other']);
const OFF = new Set(['postponed', 'cancelled']); // printed in grey: nothing will happen in them today

const redCards = (m, side) => m.events.filter(e => e.kind === 'red' && e.teamId === side.id).length;

function teamLine(m, side, other, hide, rival) {
  const won = !hide && finished(m) && side.score != null && side.score > other.score;
  const reds = hide ? 0 : redCards(m, side);
  return h('span', { className: 'team' + (won ? ' winner' : '') },
    crest(side),
    teamName(side.id, side.name),
    rival === side.id && h('span', { className: 'tag rival-tag', title: t('Within three points of your team') }, t('Rival')),
    reds > 0 && h('span', { className: 'rc' },
      h('span', { className: 'sr-only' }, reds === 1 ? t('1 red card') : t('{n} red cards', { n: reds })),
      reds > 1 && h('span', { 'aria-hidden': 'true' }, reds)),
    hide ? h('span', { className: 'score hidden-score', 'aria-hidden': 'true' }, '•') : h('span', { className: 'score' }, side.score ?? ''));
}

// T10: teams within three points of my team in its league table; their matches carry a "Rival" mark on Matches.
let rivals = new Set();
export async function loadRivals() {
  const me = primaryTeam(getPrefs());
  if (!me?.league) { rivals = new Set(); return; }
  rivals = await cached('tbl:' + me.league, TTL.table, () => fetchStandings(me.league)).then(r => rivalIds(r.data, me.id), () => new Set());
}

// G2: with spoiler-free mode on, the score, winner and red cards stay hidden; the match page can reveal them.
export const matchRow = (m, i, list, { markRivals = false } = {}) => {
  const hide = spoilerHidden(m, getPrefs());
  const rival = markRivals && [m.home.id, m.away.id].find(id => rivals.has(id));
  return teamBar(h('a', {
    className: 'match' + (m.state === 'in' ? ' is-live' : '') + (ALERT.has(m.phase) ? ' is-alert' : '') + (OFF.has(m.phase) ? ' is-off' : '') + rowMark(m.home.id, m.away.id),
    href: href.match(m.slug, m.id),
  },
  h('span', { className: 'status', title: statusLong(m) }, statusLines(m).map(line => h('span', {}, line))),
  h('span', { className: 'teams' }, teamLine(m, m.home, m.away, hide, rival), teamLine(m, m.away, m.home, hide, rival),
    hide && h('span', { className: 'sr-only' }, t('Score hidden')))), m.home.id, m.away.id);
};

export function groupsView(groups, favourites = {}) {
  const ordered = orderGroups(groups, favourites);
  if (!ordered.length) return [emptyNote(t('No matches on this day.')), h('p', { className: 'empty' }, h('a', { href: href.help() }, t('Why a league or a stat is missing')))];
  return ordered.map(g => h('section', { className: 'group' + (g.mine ? ' is-mine' : '') },
    h('h2', { className: 'group-title' }, g.mine ? h('span', {}, t('My matches')) : h('a', { href: href.competition(g.comp.slug) }, g.comp.name)),
    g.stale && staleNote(g.savedAt), // only the competition that is out of date
    g.source && h('p', { className: 'stale' }, g.source.attribution),
    g.error ? errorRow(t("Couldn't load {name}.", { name: g.comp.name })) : g.matches.map(m => matchRow(m, 0, null, { markRivals: true }))));
}

// After a load: keep polling while live; retry with backoff if a competition failed; else stop.
export function pollAgain(groups, now = Date.now()) {
  if (groups.some(g => g.matches?.some(m => keepPolling(m, now)))) return 'live';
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
    const months = await Promise.allSettled(roundBased.map(c => cached(`month:${c.slug}:${month}`, monthTtl(month), () => fetchMonth(c.slug, month))));
    for (const r of months) if (r.status === 'fulfilled') r.value.data.forEach(m => days.add(m.date.slice(0, 10).replaceAll('-', '')));
  }
  return days;
}

// T11: once per app open, followed teams' results since the last visit, one short line each.
let awayShown = false;
async function awayStrip(el, teams) {
  if (awayShown || !lastVisit() || !teams.length || getPrefs().spoilers !== 'off') return;
  awayShown = true;
  const lists = await Promise.allSettled(teams.slice(0, 5).map(x => cached('tsch:' + x.id, TTL.stats, () => fetchTeamSchedule(x.id, false))));
  const results = awayResults(lists.filter(r => r.status === 'fulfilled').map(r => r.value.data.matches), lastVisit());
  if (!results.length || !el.isConnected) return;
  const strip = h('section', { className: 'away', 'aria-label': t('While you were away') },
    h('h2', { className: 'group-title split' }, t('While you were away'),
      h('button', { type: 'button', className: 'mini-btn', 'aria-label': t('Dismiss'), onclick: () => strip.remove() }, '×')),
    results.map(m => h('a', { className: 'away-row', href: href.match(m.slug, m.id) },
      `${m.home.short || m.home.name} ${m.home.score}–${m.away.score} ${m.away.short || m.away.name}`,
      h('small', { className: 'muted' }, ` · ${dayLabel(dayKey(new Date(m.date)), dayKey())}`))));
  el.querySelector('.daybar')?.after(strip);
}

// Every shown competition's scoreboard for one day, as groups. Shared by Matches, the goal ticker and the big screen.
export async function fetchDay(comps, day) {
  const sources = {};
  // V5: international competitions are asked about only on days inside their calendar (cached a day); if the
  // calendar can't be read, they are asked anyway.
  const quiet = new Set((await Promise.all(comps.filter(c => c.intl).map(c => cached('sea:' + c.slug, TTL.day, () => fetchSeasonDays(c.slug))
    .then(r => (quietDay(day, r.data) ? c.slug : null), () => null)))).filter(Boolean));
  const results = await Promise.allSettled(comps.map(c =>
    quiet.has(c.slug) ? Promise.resolve({ data: [] }) : cached(`sb:${c.slug}:${day}`, TTL.live, () => (c.sport === 'basketball'
      // ESPN files US games under the US day; a local day spans two of them.
      ? Promise.all([addDays(day, -1), day].map(d => scoreboardWithFallback(c.slug, d)))
        .then(rs => onLocalDay([...new Map(rs.flatMap(r => r.matches).map(m => [m.id, m])).values()], day))
      : scoreboardWithFallback(c.slug, day).then(r => { sources[c.slug] = r.source; return r.matches; })))));
  return comps.map((comp, i) => {
    const r = results[i];
    return r.status === 'fulfilled' ? { comp, matches: r.value.data, stale: r.value.stale, savedAt: r.value.savedAt, source: sources[comp.slug] } : { comp, error: r.reason };
  });
}

// T14: followed teams' fixtures are compared with the kick-off times saved on this device; a change is shown once.
let movesChecked = false;
async function checkMoves(teams) {
  if (movesChecked || !teams.length) return;
  movesChecked = true;
  const lists = await Promise.allSettled(teams.slice(0, 5).map(x => cached('tfix:' + x.id, TTL.stats, () => fetchTeamSchedule(x.id, true))));
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('csp:kickoffs')) ?? {}; } catch { /* none yet */ }
  const { moves, next } = kickoffMoves(saved, lists.flatMap(r => (r.status === 'fulfilled' ? r.value.data.matches : [])), teams.map(x => x.id));
  try { localStorage.setItem('csp:kickoffs', JSON.stringify(next)); } catch { /* storage off */ }
  for (const { match: m, to } of moves) {
    notice(t('Kick-off moved: {match} now {when}', { match: `${m.home.short || m.home.name} v ${m.away.short || m.away.name}`,
      when: `${formatDate(to, { weekday: 'short', day: 'numeric', month: 'short' })} ${kickoffTime(to)}` }), href.match(m.slug, m.id));
  }
}

export function render(el, route, shell) {
  const today = dayKey();
  const day = route.day ?? today;
  const prefs = getPrefs();
  const comps = orderedCompetitions(allCompetitions(prefs), prefs);
  const favourites = { teams: prefs.teams.map(x => x.id), comps: prefs.comps };
  shell.header({ title: 'CompactSports' });
  let lastAll = [];
  shell.action(iconButton('ticker', t('Goal ticker'), () => { location.hash = href.ticker(); }));
  if (pipSupported()) shell.action(iconButton('pip', t('Floating scoreboard'), () => openPip(lastAll)));

  const dayLink = (d, label, cls) => h('a', { className: 'icon-btn ' + cls, href: href.matches(d === today ? null : d), 'aria-label': label });
  const days = month => matchDays(comps, month);
  const body = h('div', { className: 'groups', 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, 
    h('div', { className: 'daybar' },
      dayLink(addDays(day, -1), t('Previous day'), 'chev-left'),
      h('button', { type: 'button', className: 'day', 'aria-haspopup': 'dialog', 'aria-label': t('{day}. Pick a day', { day: dayLabel(day, today) }),
        onclick: () => openPicker({ day, today, matchDays: days }) }, dayLabel(day, today)),
      dayLink(addDays(day, 1), t('Next day'), 'chev-right')),
    body);
  awayStrip(el, prefs.teams);
  checkMoves(prefs.teams);

  // An empty day offers the nearest match days instead of a dead end.
  async function offerMatchDays() {
    const set = await days().catch(() => new Set());
    const prev = prevMatchDay([...set], day), next = nextMatchDay([...set], day);
    const link = (d, text) => d && h('a', { className: 'btn', href: href.matches(d === today ? null : d) }, `${text} ${dayLabel(d, today)}`);
    if (body.isConnected && (prev || next) && !body.querySelector('.day-jump')) {
      put(body, h('p', { className: 'empty day-jump' }, link(prev, t('Previous match day:')), link(next, t('Next match day:'))));
    }
  }

  async function load() {
    // A second data source, when one exists and is switched on, answers only if ESPN fails; its credit is shown.
    const [groups] = await Promise.all([fetchDay(comps, day), loadRivals()]);
    body.removeAttribute('aria-busy');
    if (groups.every(g => g.error)) {
      fill(body, downNote([...new Set(groups.map(g => sourceName(g.comp.slug)))]),
        h('p', { className: 'empty' }, h('button', { className: 'btn', type: 'button', onclick: shell.rerender }, t('Retry'))));
      throw new Error('all competitions failed'); // poller retries with backoff
    }
    const all = groups.flatMap(g => g.matches ?? []);
    lastAll = all;
    watch(all);
    updatePip(all);
    updateBadge(all);
    // A followed team playing live puts its score in the tab title.
    const mine = all.find(m => m.state === 'in' && (favourites.teams.includes(m.home.id) || favourites.teams.includes(m.away.id)) && !spoilerHidden(m, getPrefs()));
    if (!route.pane) document.title = mine ? liveTitle(mine) : 'CompactSports';
    fill(body, ...groupsView(groups, favourites), all.some(m => m.state === 'in') && updatedAt(kickoffTime(new Date().toISOString())));
    if (!body.querySelector('.group')) offerMatchDays();
    const next = pollAgain(groups);
    if (next === 'retry') throw new Error('some competitions failed'); // backoff retry
    return next === 'live';
  }

  const every = refreshMs(prefs);
  const stop = startPoll(every ? load : async ctx => { await load(ctx); return false; }, every || 30_000, { whileHidden: pipOpen });
  // "Today" rolls over when the app comes back after midnight.
  const onVisible = () => { if (!document.hidden && !route.day && dayKey() !== today) shell.rerender(); };
  document.addEventListener('visibilitychange', onVisible);
  return () => { stop(); document.removeEventListener('visibilitychange', onVisible); };
}
