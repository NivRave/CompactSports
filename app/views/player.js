import { formatDate } from '../lib/day.js';
import { locale, t } from '../lib/i18n.js';
import { fetchAthlete, fetchPlayerOverview } from '../providers/espn.js';
import { cached, TTL } from '../lib/cache.js';
import { href } from '../lib/router.js';
import { h, staleNote, emptyNote, formChips, starButton } from './dom.js';
import { getPrefs, updatePrefs, togglePlayer, isFollowedPlayer } from '../lib/prefs.js';
import { searchBox } from './search.js';
import { comparable } from '../lib/search.js';

const shortDate = { format: d => formatDate(d, { day: 'numeric', month: 'short' }) };
const KEY_STATS = ['Starts', 'Appearances', 'Total Goals', 'Assists', 'Shots', 'Shots On Goal', 'Yellow Cards', 'Red Cards'];

export function render(el, route, shell) {
  shell.header({ title: t('Player'), back: shell.from?.() || '#/' });
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  el.append(body);
  let live = true;

  // Profile and overview are separate ESPN hosts; either can be missing without breaking the page.
  Promise.allSettled([
    cached(`ath:${route.slug}:${route.id}`, TTL.day, () => fetchAthlete(route.slug, route.id)),
    cached(`pov:${route.slug}:${route.id}`, TTL.day, () => fetchPlayerOverview(route.slug, route.id)),
  ]).then(([a, o]) => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    const p = a.status === 'fulfilled' ? a.value.data : null;
    const ov = o.status === 'fulfilled' ? o.value.data : { seasons: [], games: [], next: null };
    if (!p && !ov.seasons.length && !ov.games.length) { body.replaceChildren(emptyNote(t('Player not available.'))); return; }
    if (p) {
      shell.header({ title: p.name, back: shell.from?.() || '#/' });
      shell.action(starButton(p.name, () => isFollowedPlayer(getPrefs(), p.id), () => updatePrefs(q => togglePlayer(q, { id: p.id, name: p.name, slug: route.slug }))));
    }
    const stale = [a, o].find(r => r.status === 'fulfilled' && r.value.stale);
    const info = p ? [p.position, p.jersey && `#${p.jersey}`, p.age && t('{n} yrs', { n: p.age }), p.nationality, p.height].filter(Boolean).join(' · ') : '';
    body.replaceChildren(...[
      stale && staleNote(stale.value.savedAt),
      p && h('div', { className: 'team-head' },
        h('div', { className: 'team-id' }, h('strong', {}, p.name)),
        h('p', { className: 'team-meta' }, h('span', { className: 'muted' }, info),
          p.teamId && h('a', { href: href.team(route.slug, p.teamId) }, t('Team')))),
      ov.next && h('p', { className: 'preview-line' }, h('span', { className: 'muted' }, t('Next: ')),
        h('a', { href: href.match(ov.next.slug || route.slug, ov.next.id) }, ov.next.name),
        h('span', { className: 'muted' }, ` · ${shortDate.format(new Date(ov.next.date))}`)),
      ov.games.length > 0 && h('h2', { className: 'group-title' }, t('Last matches')),
      ov.games.length > 0 && h('ul', { className: 'plain-list' }, ov.games.map(g => h('li', { className: 'list-row' },
        formChips([{ result: g.result, score: g.score, opponent: g.opponent, home: g.home, comp: g.comp }]),
        h('span', { className: 'grow' }, g.home ? t('v {team}', { team: g.opponent }) : t('at {team}', { team: g.opponent }), h('small', { className: 'muted block' }, `${g.score} · ${g.comp}`)),
        h('span', { className: 'muted' }, [g.stats['Total Goals'] > 0 && t('{n} G', { n: g.stats['Total Goals'] }), g.stats.Assists > 0 && t('{n} A', { n: g.stats.Assists })].filter(Boolean).join(' ') || (g.date && shortDate.format(new Date(g.date))))))),
      ...ov.seasons.flatMap(s => [
        h('h2', { className: 'group-title' }, s.name),
        h('dl', { className: 'stat-grid' }, s.stats.filter(x => KEY_STATS.includes(x.label)).map(x => h('div', {}, h('dt', {}, t(x.label)), h('dd', {}, x.value)))),
      ]),
      !ov.seasons.length && emptyNote(t('No season statistics available.')),
      ov.seasons.length > 0 && comparable(route.slug) && h('details', { className: 'compare-pick' }, h('summary', {}, t('Compare with another player')),
        searchBox({ slug: route.slug, onPlayer: x => { if (x.id !== route.id) location.hash = href.pvs(route.slug, route.id, x.id); } })),
    ].filter(Boolean));
  });
  return () => { live = false; };
}
