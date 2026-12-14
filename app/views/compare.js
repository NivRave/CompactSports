// G9: two teams, or two players, side by side. Uses the same data as team and player pages (and their caches).
import { t } from '../lib/i18n.js';
import { fetchTeamSchedule, fetchTeamStats, fetchAthlete, fetchPlayerOverview } from '../providers/index.js';
import { cached, TTL } from '../lib/cache.js';
import { seasonSummary, compareStats, comparePlayers } from '../lib/team.js';
import { findCompetition } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { h, crest, emptyNote, put, fill, teamName, failNote } from './dom.js';

const rowsTable = rows => h('table', { className: 'standings compare' }, h('tbody', {}, rows.map(r => h('tr', {},
  h('td', { className: 'num' + (r.lead === 'a' ? ' lead' : '') }, r.a),
  h('th', { scope: 'row' }, t(r.label)),
  h('td', { className: 'num' + (r.lead === 'b' ? ' lead' : '') }, r.b)))));

const heads = (a, b, link) => h('div', { className: 'compare-head' },
  ...[a, b].map(x => h('a', { className: 'compare-side', href: link(x) }, x.logo !== undefined && crest(x), x.logo !== undefined ? teamName(x.id, x.name, 'strong') : h('strong', {}, x.name))));

export function renderVs(el, route, shell) {
  shell.header({ title: t('Compare'), back: shell.from?.() || href.team(route.slug, route.a, 'stats') });
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, body);
  let live = true;
  const team = id => cached('tsch:' + id, TTL.stats, () => fetchTeamSchedule(id, false, route.slug)).then(r => r.data);
  Promise.all([team(route.a), team(route.b)]).then(async ([A, B]) => {
    if (!A.team || !B.team) throw new Error('no team');
    const season = A.season ?? B.season;
    const stats = id => (season ? cached(`tstat:${route.slug}:${season}:${id}`, TTL.stats, () => fetchTeamStats(route.slug, season, id)).then(r => r.data, () => null) : null);
    const [sa, sb] = await Promise.all([stats(route.a), stats(route.b)]);
    if (!live) return;
    const ya = seasonSummary(A.matches, route.a), yb = seasonSummary(B.matches, route.b);
    const line = (label, k, fewer = false) => ({ label, a: String(ya[k]), b: String(yb[k]), lead: ya[k] === yb[k] ? null : (ya[k] > yb[k]) !== fewer ? 'a' : 'b' });
    shell.header({ title: t('{a} v {b}', { a: A.team.short || A.team.name, b: B.team.short || B.team.name }), back: shell.from?.() || href.team(route.slug, route.a, 'stats') });
    body.removeAttribute('aria-busy');
    fill(body, ...[
      heads(A.team, B.team, x => href.team(route.slug, x.id)),
      h('h2', { className: 'group-title' }, t('Season so far (all competitions)')),
      rowsTable([line('Played', 'played'), line('Won', 'won'), line('Drawn', 'drawn'), line('Lost', 'lost', true),
        line('Goals for', 'gf'), line('Goals against', 'ga', true), line('Clean sheets', 'cleanSheets')]),
      ...compareStats(sa, sb).flatMap(g => [h('h2', { className: 'group-title' }, `${t(g.title)} · ${findCompetition(route.slug)?.name ?? route.slug}`), rowsTable(g.rows)]),
      !(sa && sb) && emptyNote(t('Season stats not available.')),
    ].filter(Boolean));
  }).catch(() => { if (live) { body.removeAttribute('aria-busy'); fill(body, failNote(t("Can't load this comparison right now."))); } });
  return () => { live = false; };
}

export function renderPvs(el, route, shell) {
  shell.header({ title: t('Compare'), back: shell.from?.() || href.player(route.slug, route.a) });
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, body);
  let live = true;
  const player = id => Promise.all([
    cached(`ath:${route.slug}:${id}`, TTL.day, () => fetchAthlete(route.slug, id)).then(r => r.data, () => null),
    cached(`pov:${route.slug}:${id}`, TTL.day, () => fetchPlayerOverview(route.slug, id)).then(r => r.data, () => null),
  ]);
  Promise.all([player(route.a), player(route.b)]).then(([[pa, oa], [pb, ob]]) => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    const rows = comparePlayers(oa, ob).map(r => {
      const x = parseFloat(r.a), y = parseFloat(r.b), fewer = /Cards/.test(r.label);
      return { ...r, lead: Number.isNaN(x) || Number.isNaN(y) || x === y ? null : (x > y) !== fewer ? 'a' : 'b' };
    });
    if (!rows.length) { fill(body, emptyNote(t('No season statistics available.'))); return; }
    const name = (p, id) => ({ id, name: p?.name ?? id });
    shell.header({ title: t('{a} v {b}', { a: pa?.name ?? '', b: pb?.name ?? '' }), back: shell.from?.() || href.player(route.slug, route.a) });
    fill(body, heads(name(pa, route.a), name(pb, route.b), x => href.player(route.slug, x.id)),
      h('p', { className: 'season-line' }, rows[0].season[0] === rows[0].season[1] ? rows[0].season[0] : rows[0].season.join(' · ')),
      rowsTable(rows));
  });
  return () => { live = false; };
}
