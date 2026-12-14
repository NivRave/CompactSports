// G3: every goal and red card of today in one feed; on wide screens, the live matches side by side as well.
import { t } from '../lib/i18n.js';
import { getPrefs, orderedCompetitions, allCompetitions, refreshMs } from '../lib/prefs.js';
import { tickerFeed } from '../lib/ticker.js';
import { spoilerHidden } from '../lib/spoilers.js';
import { keepPolling } from '../lib/alerts.js';
import { startPoll } from '../lib/poll.js';
import { dayKey } from '../lib/day.js';
import { href } from '../lib/router.js';
import { h, emptyNote, put, fill, teamName, failNote, downNote } from './dom.js';
import { sourceName } from '../providers/index.js';
import { fetchDay, matchRow } from './matches.js';
import { watch } from './alerts.js';
import { iconButton } from './extras.js';

export const KIND = { goal: 'Goal', penalty: 'Penalty goal', 'own-goal': 'Own goal', red: 'Red card' };
const line = m => [teamName(m.home.id, m.home.short || m.home.name), ` ${m.home.score ?? 0}–${m.away.score ?? 0} `, teamName(m.away.id, m.away.short || m.away.name)];

export function render(el, route, shell) {
  shell.header({ title: t('Goal ticker'), back: '#/' });
  shell.action(iconButton('big', t('Big screen'), () => { location.hash = href.big(); }));
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, body);
  const p = getPrefs(), comps = orderedCompetitions(allCompetitions(p), p);

  async function load({ active }) {
    const groups = await fetchDay(comps, dayKey());
    if (!active()) return false;
    body.removeAttribute('aria-busy');
    if (groups.every(g => g.error)) { fill(body, downNote([...new Set(groups.map(g => sourceName(g.comp.slug)))])); throw new Error('offline'); }
    const all = groups.flatMap(g => g.matches ?? []);
    watch(all);
    const started = all.filter(m => m.state !== 'pre');
    const shown = started.filter(m => !spoilerHidden(m, getPrefs()));
    const feed = tickerFeed(shown), live = shown.filter(m => m.state === 'in');
    fill(body, h('div', { className: 'ticker' },
      h('section', { className: 'ticker-feed' },
        h('h2', { className: 'group-title' }, t('Goals and red cards today')),
        feed.length ? h('ol', { className: 'plain-list' }, feed.map(({ match: m, ev }) => h('li', {},
          h('a', { className: 'tick tick-' + ev.kind, href: href.match(m.slug, m.id) },
            h('span', { className: 'tick-min' }, ev.minute),
            h('span', { className: 'tick-what' }, h('strong', {}, t(KIND[ev.kind])), ev.players[0] && ` · ${ev.players[0]}`),
            h('span', { className: 'tick-score' }, line(m))))))
          : emptyNote(t('No goals yet today.')),
        started.length > shown.length && h('p', { className: 'empty' }, t('{n} matches hidden (spoiler-free mode).', { n: started.length - shown.length }))),
      live.length > 0 && h('section', { className: 'ticker-live' },
        h('h2', { className: 'group-title' }, t('Live now')),
        h('div', { className: 'ticker-cards' }, live.map(m => h('div', { className: 'ticker-card' }, matchRow(m),
          h('ul', { className: 'plain-list' }, (m.events ?? []).filter(e => KIND[e.kind])
            .map(e => h('li', { className: 'tick-mini' }, `${e.minute} ${t(KIND[e.kind])} · ${e.players[0] ?? ''}`)))))))));
    return all.some(m => keepPolling(m));
  }
  const every = refreshMs(p);
  return startPoll(ctx => load(ctx).then(again => again && every > 0), every || 30_000);
}
