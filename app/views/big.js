// G4: a full-screen scoreboard for a second monitor or a TV. It cycles through live matches every 10 seconds.
import { t } from '../lib/i18n.js';
import { getPrefs, orderedCompetitions, allCompetitions, refreshMs } from '../lib/prefs.js';
import { bigList } from '../lib/ticker.js';
import { spoilerHidden } from '../lib/spoilers.js';
import { keepPolling } from '../lib/alerts.js';
import { startPoll } from '../lib/poll.js';
import { dayKey, kickoffTime } from '../lib/day.js';
import { href } from '../lib/router.js';
import { h, emptyNote, imagesOn, put, fill, teamName } from './dom.js';
import { fetchDay, statusLong } from './matches.js';
import { watch } from './alerts.js';
import { iconButton } from './extras.js';
import { KIND } from './ticker.js';

export function render(el, route, shell) {
  shell.header({ title: t('Big screen'), back: href.ticker() });
  if (document.documentElement.requestFullscreen) {
    shell.action(iconButton('big', t('Full screen'), () => document.documentElement.requestFullscreen().catch(() => {})));
  }
  const stage = h('div', { className: 'big', 'aria-live': 'polite' }, emptyNote(t('Loading…')));
  put(el, stage);
  const p = getPrefs(), comps = orderedCompetitions(allCompetitions(p), p);
  let list = [], i = 0;

  const side = s => h('div', { className: 'big-team' },
    s.logo && imagesOn() ? h('img', { src: s.logo, alt: '', width: 96, height: 96, className: 'big-crest' })
      : h('span', { className: 'big-crest crest-fallback', 'aria-hidden': 'true' }, (s.short || '?')[0]),
    teamName(s.id, s.name, 'span', { className: 'big-name' }));
  function show() {
    if (!list.length) { fill(stage, emptyNote(t('No matches today.'))); return; }
    i %= list.length;
    const m = list[i], hide = spoilerHidden(m, getPrefs());
    const score = m.state === 'pre' ? kickoffTime(m.date) : hide ? '• – •' : `${m.home.score ?? 0} – ${m.away.score ?? 0}`;
    const events = hide ? [] : (m.events ?? []).filter(e => KIND[e.kind]).slice(-4);
    fill(stage, ...[
      h('p', { className: 'big-comp' }, comps.find(c => c.slug === m.slug)?.name ?? ''),
      h('a', { className: 'big-row', href: href.match(m.slug, m.id) }, side(m.home), h('span', { className: 'big-score' + (m.state === 'in' ? ' is-live' : '') }, score), side(m.away)),
      h('p', { className: 'big-status' }, m.state === 'pre' ? t('Kick-off {time}', { time: kickoffTime(m.date) }) : statusLong(m)),
      events.length > 0 && h('ul', { className: 'big-events' }, events.map(e => h('li', {}, `${e.minute} ${t(KIND[e.kind])} · ${e.players[0] ?? ''}`))),
      list.length > 1 && h('p', { className: 'big-count' }, t('{n} of {total}', { n: i + 1, total: list.length })),
    ].filter(Boolean));
  }

  async function load({ active }) {
    const groups = await fetchDay(comps, dayKey());
    if (!active()) return false;
    const all = groups.flatMap(g => g.matches ?? []);
    watch(all);
    const current = list[i]?.id;
    list = bigList(all);
    i = Math.max(0, list.findIndex(m => m.id === current));
    show();
    return all.some(m => keepPolling(m));
  }
  const every = refreshMs(p);
  const stop = startPoll(ctx => load(ctx).then(again => again && every > 0), every || 30_000);
  const turn = n => { i = (i + n + list.length) % (list.length || 1); show(); };
  const rotate = setInterval(() => { if (!document.hidden && list.length > 1) turn(1); }, 10_000);
  const keys = e => {
    const back = document.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') turn(e.key === back ? -1 : 1);
  };
  addEventListener('keydown', keys);
  // Keep the screen on while this is showing; the browser drops the lock when hidden, so take it back.
  let lock = null, left = false;
  const wake = () => { if (!document.hidden && !left) navigator.wakeLock?.request('screen').then(l => { if (left) l.release(); else lock = l; }, () => {}); };
  wake();
  document.addEventListener('visibilitychange', wake);
  return () => { left = true; stop(); clearInterval(rotate); removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', wake); lock?.release(); };
}
