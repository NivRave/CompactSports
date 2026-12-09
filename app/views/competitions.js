import { COMPETITIONS, competitionBySlug } from '../config.js';
import { fetchStandings, fetchStatistics } from '../providers/espn.js';
import { cached, TTL } from '../lib/cache.js';
import { href } from '../lib/router.js';
import { h, crest, staleNote, emptyNote, tabs } from './dom.js';

export function renderList(el, route, shell) {
  shell.header({ title: 'Competitions' });
  el.append(h('ul', { className: 'comp-list' }, COMPETITIONS.map(c =>
    h('li', {}, h('a', { className: 'comp-row chev-right', href: href.competition(c.slug) }, c.name)))));
}

const th = (text, cls = '', title) => h('th', { scope: 'col', className: cls, title }, text);

function tableView(rows) {
  if (!rows.length) return emptyNote('No table available.');
  return h('table', { className: 'standings' },
    h('thead', {}, h('tr', {},
      th('#', 'num'), th('Team', 'team-col'), th('P', 'num', 'Played'),
      th('W', 'num wide', 'Won'), th('D', 'num wide', 'Drawn'), th('L', 'num wide', 'Lost'),
      th('GF', 'num wide', 'Goals for'), th('GA', 'num wide', 'Goals against'),
      th('GD', 'num', 'Goal difference'), th('Pts', 'num', 'Points'))),
    h('tbody', {}, rows.map(r => h('tr', {},
      h('td', { className: 'num muted' }, r.rank),
      h('td', { className: 'team-col' }, h('span', { className: 'team' }, crest(r), h('span', { className: 'name' }, r.team))),
      h('td', { className: 'num' }, r.played),
      h('td', { className: 'num wide' }, r.won), h('td', { className: 'num wide' }, r.drawn), h('td', { className: 'num wide' }, r.lost),
      h('td', { className: 'num wide' }, r.gf), h('td', { className: 'num wide' }, r.ga),
      h('td', { className: 'num' }, r.gd),
      h('td', { className: 'num pts' }, r.points)))));
}

function leadersView(list, what) {
  if (!list.length) return emptyNote(`No ${what.toLowerCase()} yet.`);
  return h('table', { className: 'standings' },
    h('thead', {}, h('tr', {}, th('#', 'num'), th('Player', 'team-col'), th('Team'), th('MP', 'num', 'Matches played'), th(what, 'num'))),
    h('tbody', {}, list.map(l => h('tr', {},
      h('td', { className: 'num muted' }, l.rank),
      h('td', { className: 'team-col' }, h('span', { className: 'name' }, l.name)),
      h('td', { className: 'muted' }, l.team),
      h('td', { className: 'num' }, l.matches),
      h('td', { className: 'num pts' }, l.value)))));
}

export function renderCompetition(el, route, shell) {
  const comp = competitionBySlug(route.slug);
  shell.header({ title: comp.name, back: href.competitions() });
  const body = h('div', { 'aria-busy': 'true' }, emptyNote('Loading…'));
  el.append(tabs([['table', 'Table'], ['scorers', 'Scorers'], ['assists', 'Assists']]
    .map(([k, label]) => [k, label, href.competition(route.slug, k)]), route.tab), body);

  let live = true;
  const load = route.tab === 'table'
    ? cached('tbl:' + route.slug, TTL.table, () => fetchStandings(route.slug)).then(r => [r, tableView(r.data)])
    : cached('lead:' + route.slug, TTL.stats, () => fetchStatistics(route.slug)).then(r =>
      [r, route.tab === 'scorers' ? leadersView(r.data.scorers, 'Goals') : leadersView(r.data.assists, 'Assists')]);
  load.then(([r, view]) => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    body.replaceChildren(...(r.stale ? [staleNote(r.savedAt)] : []), view);
  }, () => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    body.replaceChildren(emptyNote("Can't reach ESPN right now."),
      h('p', { className: 'empty' }, h('button', { className: 'btn', type: 'button', onclick: shell.rerender }, 'Retry')));
  });
  return () => { live = false; };
}
