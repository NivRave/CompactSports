import { t } from '../lib/i18n.js';
import { fetchMonth, fetchCurrent, fetchScoreboard, sourceName } from '../providers/index.js';
import { cached, TTL } from '../lib/cache.js';
import { dayKey, dayLabel, addMonths, monthTtl, groupByDay, roundOf, formatDate } from '../lib/day.js';
import { keepPolling } from '../lib/alerts.js';
import { startPoll } from '../lib/poll.js';
import { getPrefs, refreshMs } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { h, emptyNote, staleNote, fill, failNote } from './dom.js';
import { matchRow } from './matches.js';

const monthName = m => formatDate(`${m.slice(0, 4)}-${m.slice(4)}-15T12:00:00`, { month: 'long', year: 'numeric' });

// The next match day and round dates, cached an hour; a failure just means no anchor and no round names.
export const current = slug => cached('cur:' + slug, TTL.stats, () => fetchCurrent(slug)).then(r => r.data, () => ({ day: null, rounds: [] }));

// One competition's fixtures and results for a month (G12). The month itself is never polled: while one of
// today's matches is in play or about to start, today's scoreboard is, and its scores replace the month's.
export function renderSchedule(body, route) {
  const today = dayKey();
  let first = true;

  let got = null; // the month, fetched once per visit; polls only patch today's scores into it
  async function load({ active }) {
    const cur = await current(route.slug);
    const month = route.month ?? (cur.day && cur.day > today ? cur.day : today).slice(0, 6);
    const r = got ??= await cached(`month:${route.slug}:${month}`, monthTtl(month), () => fetchMonth(route.slug, month));
    let rows = r.data;
    const soon = rows.some(m => dayKey(new Date(m.date)) === today && keepPolling(m));
    if (soon && route.slug !== 'nba') {
      const day = await cached(`sb:${route.slug}:${today}`, TTL.live, () => fetchScoreboard(route.slug, today)).then(x => x.data, () => []);
      const byId = new Map(day.map(m => [m.id, m]));
      rows = rows.map(m => byId.get(m.id) ?? m);
    }
    if (!active()) return false;
    got = { ...r, data: rows };
    draw(month, rows, cur, r);
    return rows.some(m => keepPolling(m));
  }

  function draw(month, rows, cur, r) {
    const step = n => {
      const link = href.competition(route.slug, 'matches', addMonths(month, n));
      return h('a', { className: 'icon-btn ' + (n < 0 ? 'chev-left' : 'chev-right'), href: link,
        'aria-label': n < 0 ? t('Previous month') : t('Next month'), onclick: e => { e.preventDefault(); location.replace(link); } });
    };
    let lastRound = null;
    const days = groupByDay(rows).map(g => {
      const round = roundOf(g.matches[0].date, cur.rounds), shown = round && round !== lastRound;
      lastRound = round;
      return h('section', { className: 'group', id: 'd' + g.day },
        h('h2', { className: 'group-title day-title' }, dayLabel(g.day, today), shown && h('span', { className: 'round' }, t(round))),
        g.matches.map(matchRow));
    });
    body.removeAttribute('aria-busy');
    fill(body, ...[
      h('div', { className: 'daybar' }, step(-1), h('span', { className: 'day' }, monthName(month)), step(1)),
      r.stale && staleNote(r.savedAt),
      ...(days.length ? days : [emptyNote(t('No matches this month.'))])].filter(Boolean));
    if (first && days.length) {
      // Open at today, else the next match day, else the end of a past month.
      const keys = days.map(d => d.id.slice(1));
      const target = keys.find(k => k >= (cur.day && cur.day > today ? cur.day : today)) ?? keys.at(-1);
      if (target !== keys[0]) body.querySelector('#d' + target)?.scrollIntoView({ block: 'start' });
    }
    first = false;
  }

  const fail = () => {
    if (!first) return; // keep showing the last good month
    body.removeAttribute('aria-busy');
    fill(body, failNote(t("Can't reach {source} right now.", { source: sourceName(route.slug) })));
  };
  const every = refreshMs(getPrefs()); // 0 = manual: load once
  return startPoll(ctx => load(ctx).then(again => again && every > 0, err => { fail(); throw err; }), every || 30_000);
}
