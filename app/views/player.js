import { fetchAthlete, fetchPlayerOverview } from '../providers/espn.js';
import { cached, TTL } from '../lib/cache.js';
import { href } from '../lib/router.js';
import { h, staleNote, emptyNote, formChips } from './dom.js';

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const KEY_STATS = ['Starts', 'Appearances', 'Total Goals', 'Assists', 'Shots', 'Shots On Goal', 'Yellow Cards', 'Red Cards'];

export function render(el, route, shell) {
  shell.header({ title: 'Player', back: shell.from?.() || '#/' });
  const body = h('div', { 'aria-busy': 'true' }, emptyNote('Loading…'));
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
    if (!p && !ov.seasons.length && !ov.games.length) { body.replaceChildren(emptyNote('Player not available.')); return; }
    if (p) shell.header({ title: p.name, back: shell.from?.() || '#/' });
    const stale = [a, o].find(r => r.status === 'fulfilled' && r.value.stale);
    const info = p ? [p.position, p.jersey && `#${p.jersey}`, p.age && `${p.age} yrs`, p.nationality, p.height].filter(Boolean).join(' · ') : '';
    body.replaceChildren(...[
      stale && staleNote(stale.value.savedAt),
      p && h('div', { className: 'team-head' },
        h('div', { className: 'team-id' }, h('strong', {}, p.name)),
        h('p', { className: 'team-meta' }, h('span', { className: 'muted' }, info),
          p.teamId && h('a', { href: href.team(route.slug, p.teamId) }, 'Team'))),
      ov.next && h('p', { className: 'preview-line' }, h('span', { className: 'muted' }, 'Next: '),
        h('a', { href: href.match(ov.next.slug || route.slug, ov.next.id) }, ov.next.name),
        h('span', { className: 'muted' }, ` · ${shortDate.format(new Date(ov.next.date))}`)),
      ov.games.length > 0 && h('h2', { className: 'group-title' }, 'Last matches'),
      ov.games.length > 0 && h('ul', { className: 'plain-list' }, ov.games.map(g => h('li', { className: 'list-row' },
        formChips([{ result: g.result, score: g.score, opponent: g.opponent, home: g.home, comp: g.comp }]),
        h('span', { className: 'grow' }, `${g.home ? 'v' : 'at'} ${g.opponent}`, h('small', { className: 'muted block' }, `${g.score} · ${g.comp}`)),
        h('span', { className: 'muted' }, [g.stats['Total Goals'] > 0 && `${g.stats['Total Goals']} G`, g.stats.Assists > 0 && `${g.stats.Assists} A`].filter(Boolean).join(' ') || (g.date && shortDate.format(new Date(g.date))))))),
      ...ov.seasons.flatMap(s => [
        h('h2', { className: 'group-title' }, s.name),
        h('dl', { className: 'stat-grid' }, s.stats.filter(x => KEY_STATS.includes(x.label)).map(x => h('div', {}, h('dt', {}, x.label), h('dd', {}, x.value)))),
      ]),
      !ov.seasons.length && emptyNote('No season statistics available.'),
    ].filter(Boolean));
  });
  return () => { live = false; };
}
