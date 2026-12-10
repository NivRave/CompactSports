// G1: teams, players and competitions from one box. Teams and players come from ESPN's search;
// competitions are matched locally in the cached catalogue.
import { t } from '../lib/i18n.js';
import { fetchSearch, fetchLeagues } from '../providers/espn.js';
import { matchLeagues } from '../lib/search.js';
import { cached, TTL } from '../lib/cache.js';
import { href } from '../lib/router.js';
import { h, crest, emptyNote, put, fill, teamName, failNote } from './dom.js';

const memo = new Map(); // results for this visit only: searches are not worth storing on the device
const find = (q, type) => {
  const k = type + ':' + q.toLowerCase();
  if (!memo.has(k)) memo.set(k, fetchSearch(q, type).catch(err => { memo.delete(k); throw err; }));
  return memo.get(k);
};

// onTeam(team): pick mode (the team picker), where only teams are listed and tapping one chooses it.
// onPlayer(player): players only, from one competition (`slug`), for comparing.
export function searchBox({ onTeam = null, onPlayer = null, slug = null, autofocus = false } = {}) {
  const results = h('div', { className: 'search-results', 'aria-live': 'polite' });
  const input = h('input', { type: 'search', className: 'search-input', autocomplete: 'off', enterKeyHint: 'search',
    placeholder: onTeam ? t('Search for a team') : onPlayer ? t('Search for a player') : t('Teams, players, competitions'),
    'aria-label': onTeam ? t('Search for a team') : onPlayer ? t('Search for a player') : t('Search') });
  let timer = null, latest = '';
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 300); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(timer); run(); } });

  async function run() {
    const q = input.value.trim();
    latest = q;
    if (q.length < 2) { fill(results); return; }
    fill(results, emptyNote(t('Searching…')));
    const [teams, players, catalogue] = await Promise.allSettled([
      onPlayer ? [] : find(q, 'team'), onTeam ? [] : find(q, 'player').then(list => (slug ? list.filter(x => x.slug === slug) : list)), cached('leagues', TTL.day, fetchLeagues).then(r => r.data),
    ]);
    if (q !== latest) return; // a newer search is on its way
    const ok = r => (r.status === 'fulfilled' ? r.value : []);
    const names = new Map(ok(catalogue).map(l => [l.slug, l.name]));
    const league = slug => h('small', { className: 'muted' }, names.get(slug) ?? (slug === 'nba' ? 'NBA' : slug));
    const leagues = { status: 'fulfilled', value: onTeam || onPlayer ? [] : matchLeagues(ok(catalogue), q) };
    const section = (title, list, row) => list.length > 0 && [h('h2', { className: 'group-title' }, title), h('ul', { className: 'plain-list' }, list.map(row))];
    const teamRow = x => h('li', {}, onTeam
      ? h('button', { type: 'button', className: 'list-row pick-row', onclick: () => onTeam(x) }, crest(x), teamName(x.id, x.name, 'span', { className: 'grow' }), league(x.slug))
      : h('a', { className: 'list-row', href: href.team(x.slug, x.id) }, crest(x), teamName(x.id, x.name, 'span', { className: 'grow' }), league(x.slug)));
    const found = [
      section(t('Teams'), ok(teams), teamRow),
      section(t('Players'), ok(players), x => h('li', {}, onPlayer
        ? h('button', { type: 'button', className: 'list-row pick-row', onclick: () => onPlayer(x) }, h('span', { className: 'grow' }, x.name), league(x.slug))
        : h('a', { className: 'list-row', href: href.player(x.slug, x.id) }, h('span', { className: 'grow' }, x.name), league(x.slug)))),
      section(t('Competitions'), ok(leagues), x => h('li', {}, h('a', { className: 'list-row', href: href.competition(x.slug) }, h('span', { className: 'grow' }, x.name)))),
    ].filter(Boolean);
    const failed = [teams, players].some(r => r.status === 'rejected');
    fill(results, ...(found.length ? found.flat() : [failed ? failNote(t("Can't reach ESPN right now.")) : emptyNote(t('Nothing found for "{q}".', { q }))]));
  }
  if (autofocus) queueMicrotask(() => input.focus());
  return h('div', { className: 'search-box' }, h('div', { className: 'search-bar' }, input), results);
}

export function render(el, route, shell) {
  shell.header({ title: t('Search'), back: shell.from?.() || '#/' });
  put(el, searchBox({ autofocus: true }));
}
