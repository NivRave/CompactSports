import { COMPETITIONS, competitionBySlug, zoneFor } from '../config.js';
import { fetchStandings, fetchStatistics, fetchSeasons } from '../providers/espn.js';
import { liveTable } from '../lib/pitch.js';
import { dayKey } from '../lib/day.js';
import { cached, TTL, keysWithData } from '../lib/cache.js';
import { href } from '../lib/router.js';
import { h, crest, staleNote, emptyNote, tabs, starButton } from './dom.js';
import { getPrefs, updatePrefs, toggleComp } from '../lib/prefs.js';

export function renderList(el, route, shell) {
  shell.header({ title: 'Competitions' });
  el.append(h('ul', { className: 'comp-list' }, COMPETITIONS.map(c =>
    h('li', {}, h('a', { className: 'comp-row chev-right', href: href.competition(c.slug) }, c.name)))));
}

const th = (text, cls = '', title) => h('th', { scope: 'col', className: cls, title }, text);

// Zones come from ESPN's notes; the hand-written UEFA zones in config.js are the fallback.
const CONFIG_KIND = { r16: 'top', playoff: 'europe' };
const zoneOf = (r, zones) => {
  if (r.note) return r.note;
  const z = zoneFor(r.rank, zones);
  return z ? { kind: CONFIG_KIND[z.kind] ?? 'europe', label: z.label } : null;
};

function rankCell(r, zones) {
  const z = zoneOf(r, zones);
  const move = r.move > 0 ? h('span', { className: 'move up', title: `Up ${r.move}` }, '+' + r.move)
    : r.move < 0 ? h('span', { className: 'move down', title: `Down ${-r.move}` }, '−' + -r.move) : null;
  return h('td', { className: 'num muted' + (z ? ` zone zone-${z.kind}` : ''), title: z?.label },
    r.rank, z && h('span', { className: 'sr-only' }, `, ${z.label}`), move);
}

// One legend entry per distinct zone, in table order.
function legend(rows, zones) {
  const seen = new Map();
  for (const r of rows) { const z = zoneOf(r, zones); if (z && !seen.has(z.label)) seen.set(z.label, z.kind); }
  return seen.size > 0 && h('ul', { className: 'zone-legend' }, [...seen].map(([label, kind]) =>
    h('li', {}, h('span', { className: `swatch zone-${kind}`, 'aria-hidden': 'true' }), label)));
}

function tableView(rows, zones, slug) {
  if (!rows.length) return emptyNote('No table available.');
  return [h('table', { className: 'standings' },
    h('thead', {}, h('tr', {},
      th('#', 'num'), th('Team', 'team-col'), th('P', 'num', 'Played'),
      th('W', 'num wide', 'Won'), th('D', 'num wide', 'Drawn'), th('L', 'num wide', 'Lost'),
      th('GF', 'num wide', 'Goals for'), th('GA', 'num wide', 'Goals against'),
      th('GD', 'num', 'Goal difference'), th('Pts', 'num', 'Points'))),
    h('tbody', {}, rows.map(r => h('tr', { className: r.live ? 'is-live-row' : '' },
      rankCell(r, zones),
      h('td', { className: 'team-col' }, h('a', { className: 'team', href: href.team(slug, r.teamId) }, crest(r), h('span', { className: 'name' }, r.team))),
      h('td', { className: 'num' }, r.played),
      h('td', { className: 'num wide' }, r.won), h('td', { className: 'num wide' }, r.drawn), h('td', { className: 'num wide' }, r.lost),
      h('td', { className: 'num wide' }, r.gf), h('td', { className: 'num wide' }, r.ga),
      h('td', { className: 'num' }, r.gd),
      h('td', { className: 'num pts' }, r.points))))),
  legend(rows, zones)];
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
  shell.action(starButton(comp.name, () => getPrefs().comps.includes(comp.slug), () => updatePrefs(p => toggleComp(p, comp.slug))));
  const body = h('div', { 'aria-busy': 'true' }, emptyNote('Loading…'));
  el.append(tabs([['table', 'Table'], ['scorers', 'Scorers'], ['assists', 'Assists']]
    .map(([k, label]) => [k, label, href.competition(route.slug, k)]), route.tab), body);

  let live = true, season = null; // null = current season
  const show = (r, view, toolbar) => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    body.replaceChildren(...[toolbar, r.stale && staleNote(r.savedAt), view].flat().filter(Boolean));
  };
  const fail = () => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    body.replaceChildren(emptyNote("Can't reach ESPN right now."),
      h('p', { className: 'empty' }, h('button', { className: 'btn', type: 'button', onclick: shell.rerender }, 'Retry')));
  };

  // Today's live matches in this competition, from the scoreboard the Matches screen already cached.
  const liveMatches = () => {
    const key = `sb:${route.slug}:${dayKey()}`;
    if (!keysWithData(key).length) return [];
    try { return JSON.parse(localStorage.getItem('cs1:' + key)).data.filter(m => m.state === 'in'); } catch { return []; }
  };

  function loadTable() {
    const key = 'tbl:' + route.slug + (season ? ':' + season : '');
    // A past season never changes, so it is kept a day; the current one five minutes.
    cached(key, season ? TTL.day : TTL.table, () => fetchStandings(route.slug, season)).then(async r => {
      const inPlay = season ? [] : liveMatches();
      const rows = inPlay.length ? liveTable(r.data, inPlay) : r.data;
      const seasons = await cached('seasons:' + route.slug, TTL.day, () => fetchSeasons(route.slug)).then(x => x.data, () => []);
      const toolbar = h('div', { className: 'table-tools' },
        seasons.length > 1 && h('label', { className: 'season' }, h('span', { className: 'sr-only' }, 'Season'),
          h('select', { onchange: e => { season = e.target.value === String(seasons[0].year) ? null : +e.target.value; loadTable(); } },
            seasons.map(s => h('option', { value: String(s.year), selected: (season ?? seasons[0].year) === s.year }, s.label)))),
        inPlay.length > 0 && h('span', { className: 'live-note', role: 'status' },
          `As it stands · ${inPlay.length} live match${inPlay.length > 1 ? 'es' : ''}`));
      show(r, tableView(rows, comp.zones, route.slug), toolbar);
    }, fail);
  }

  if (route.tab === 'table') loadTable();
  else {
    cached('lead:' + route.slug, TTL.stats, () => fetchStatistics(route.slug)).then(r =>
      show(r, route.tab === 'scorers' ? leadersView(r.data.scorers, 'Goals') : leadersView(r.data.assists, 'Assists')), fail);
  }
  return () => { live = false; };
}
