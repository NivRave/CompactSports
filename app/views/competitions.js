import { t } from '../lib/i18n.js';
import { zoneFor } from '../config.js';
import { fetchStandings, fetchStatistics, fetchSeasons, fetchLeagues, fetchMonth, fetchStandingsGroups, sourceName, providerOf } from '../providers/index.js';
import { liveTable, buildBracket, freshLive } from '../lib/pitch.js';
import { zoneRows, seasonGames } from '../lib/zones.js';
import { cached, TTL, scoped } from '../lib/cache.js';
import { dayKey, monthTtl } from '../lib/day.js';
import { renderSchedule } from './schedule.js';
import { renderInsights, renderWhatIf } from './insights.js';
import { href, compTabs, hasTable } from '../lib/router.js';
import { h, crest, staleNote, emptyNote, tabs, starButton, put, fill, teamName, rowMark, playerStar, failNote, credit } from './dom.js';
import { competitionBySlug, isInternational } from '../config.js';
import { getPrefs, updatePrefs, toggleComp, allCompetitions, orderedCompetitions, findCompetition } from '../lib/prefs.js';

export function renderList(el, route, shell) {
  shell.header({ title: t('Competitions') });
  const p = getPrefs();
  // V5: national-team competitions in their own section.
  const shown = orderedCompetitions(allCompetitions(p), p), list = cs => h('ul', { className: 'comp-list' }, cs.map(c =>
    h('li', {}, h('a', { className: 'comp-row chev-right', href: href.competition(c.slug) }, c.name))));
  const intl = shown.filter(c => isInternational(c.slug));
  put(el, list(shown.filter(c => !isInternational(c.slug))), intl.length > 0 && [h('h2', { className: 'group-title' }, t('International')), list(intl)],
  h('p', { className: 'empty' }, h('a', { href: href.settings() }, t('Add or hide competitions in Settings'))));
}

const th = (text, cls = '', title) => h('th', { scope: 'col', className: cls, title }, text);

// Zones come from ESPN's notes; the hand-written UEFA zones in config.js are the fallback.
const CONFIG_KIND = { r16: 'ucl', playoff: 'uel' };
export const zoneOf = (r, zones) => {
  if (r.note) return r.note;
  const z = zoneFor(r.rank, zones);
  return z ? { kind: CONFIG_KIND[z.kind] ?? 'other', label: z.label } : null;
};

const zoneName = label => (label === 'Leader' || label === 'Champion' ? t(label) : label);

function rankCell(r, z) {
  const move = r.move > 0 ? h('span', { className: 'move up', title: t('Up {n}', { n: r.move }) }, '+' + r.move)
    : r.move < 0 ? h('span', { className: 'move down', title: t('Down {n}', { n: -r.move }) }, '−' + -r.move) : null;
  return h('td', { className: 'num muted' }, r.rank, z.label && h('span', { className: 'sr-only' }, `, ${zoneName(z.label)}`), move);
}

// P3: each row's zone, as classes: a coloured block with a divider where the zone changes, named in the row's title.
export const zoneRowProps = z => ({
  className: (z.kind ? `zone-row zone-${z.kind}` : '') + (z.start ? ' zone-start' : ''),
  title: z.label ? zoneName(z.label) : null,
});
export const zonesFor = (rows, zones, slug) => zoneRows(rows, r => zoneOf(r, zones), seasonGames(slug, rows.length));

// One chip per distinct zone, in table order, above the table so it is seen without scrolling.
export function zoneLegend(zr) {
  const seen = new Map();
  for (const z of zr) if (z.kind && !seen.has(z.label)) seen.set(z.label, z.kind);
  return seen.size > 0 && h('ul', { className: 'zone-legend', 'aria-label': t('Zones') }, [...seen].map(([label, kind]) =>
    h('li', {}, h('span', { className: `swatch zone-${kind}`, 'aria-hidden': 'true' }), zoneName(label))));
}

export function tableView(rows, zones, slug) {
  if (!rows.length) return emptyNote(t('No table available.'));
  // V5: one table per group, each under its name (ESPN's "Group A"), with its own zones.
  const groups = [...new Set(rows.map(r => r.group).filter(Boolean))];
  if (groups.length > 1) return groups.flatMap(g => [h('h2', { className: 'group-title' }, g), oneTable(rows.filter(r => r.group === g).sort((a, b) => a.rank - b.rank), zones, slug)]); // ESPN lists a group in draw order
  return oneTable(rows, zones, slug);
}
function oneTable(rows, zones, slug) {
  const zr = zonesFor(rows, zones, slug);
  return [zoneLegend(zr), h('table', { className: 'standings zoned' },
    h('thead', {}, h('tr', {},
      th('#', 'num'), th(t('Team'), 'team-col'), th(t('P'), 'num', t('Played')),
      th(t('W'), 'num wide', t('Won')), th(t('D'), 'num wide', t('Drawn')), th(t('L'), 'num wide', t('Lost')),
      th(t('GF'), 'num wide', t('Goals for')), th(t('GA'), 'num wide', t('Goals against')),
      th(t('GD'), 'num', t('Goal difference')), th(t('Pts'), 'num', t('Points')))),
    h('tbody', {}, rows.map((r, i) => h('tr', { ...zoneRowProps(zr[i]), className: zoneRowProps(zr[i]).className + (r.live ? ' is-live-row' : '') + rowMark(r.teamId) },
      rankCell(r, zr[i]),
      h('td', { className: 'team-col' }, h('a', { className: 'team', href: href.team(slug, r.teamId) }, crest(r), teamName(r.teamId, r.team))),
      h('td', { className: 'num' }, r.played),
      h('td', { className: 'num wide' }, r.won), h('td', { className: 'num wide' }, r.drawn), h('td', { className: 'num wide' }, r.lost),
      h('td', { className: 'num wide' }, r.gf), h('td', { className: 'num wide' }, r.ga),
      h('td', { className: 'num' }, r.gd),
      h('td', { className: 'num pts' }, r.points)))))].filter(Boolean);
}

function leadersView(list, what, slug) {
  if (!list.length) return emptyNote(what === 'Goals' ? t('No goals yet.') : t('No assists yet.'));
  return h('table', { className: 'standings' },
    h('thead', {}, h('tr', {}, th('#', 'num'), th(t('Player'), 'team-col'), th(t('Team'), 'code-col'), th(t('MP'), 'num', t('Matches played')), th(t(what), 'num'))),
    h('tbody', {}, list.map(l => h('tr', { className: rowMark(l.teamId).trim() },
      h('td', { className: 'num muted' }, l.rank),
      h('td', { className: 'team-col' }, l.id && slug ? h('a', { className: 'name', href: href.player(slug, l.id) }, l.name, playerStar(l.id)) : h('span', { className: 'name' }, l.name)),
      h('td', { className: 'code-col muted' }, h('span', { className: 'team' }, crest({ short: l.team, logo: l.logo, logoDark: l.logoDark }), teamName(l.teamId, l.team))),
      h('td', { className: 'num' }, l.matches),
      h('td', { className: 'num pts' }, l.value)))));
}

// Knockout rounds of the season that starts in `year`: matches from February to June of the next year.
async function seasonKnockouts(slug, year) {
  const months = ['02', '03', '04', '05', '06'].map(m => `${year + 1}${m}`);
  const results = await Promise.allSettled(months.map(m => cached(`month:${slug}:${m}`, monthTtl(m), () => fetchMonth(slug, m))));
  return buildBracket(results.flatMap(r => (r.status === 'fulfilled' ? r.value.data : [])));
}

function bracketView(rounds, label, note) {
  if (!rounds.length) return emptyNote(t('No knockout matches available.'));
  const team = (side, tie, i) => h('div', { className: 'tie-team' + (tie.winner === side.id ? ' winner' : '') },
    crest(side), teamName(side.id, side.name),
    tie.legs.map(leg => h('span', { className: 'leg-score' }, leg.home.id === side.id ? (leg.home.score ?? '–') : (leg.away.score ?? '–'))),
    tie.aggregate && h('span', { className: 'agg' }, tie.aggregate[i]));
  return [
    h('p', { className: 'preview-line' }, h('strong', {}, label), note && h('span', { className: 'muted block' }, note)),
    ...rounds.flatMap(r => [
      h('h2', { className: 'group-title' }, t(r.title)),
      h('ul', { className: 'plain-list bracket' }, r.ties.map(tie => h('li', { className: 'tie' },
        h('a', { href: href.match(tie.legs.at(-1).slug, tie.legs.at(-1).id), 'aria-label': `${tie.teams[0].name} – ${tie.teams[1].name}${tie.note ? ', ' + tie.note : ''}` },
          tie.teams.map((x, i) => team(x, tie, i)),
          tie.note && h('small', { className: 'muted block tie-note' }, tie.note))))),
    ]),
  ];
}

export function renderCompetition(el, route, shell) {
  // Any competition can be opened (cups from team schedules, catalogue entries); name from the list or ESPN's catalogue.
  const comp = findCompetition(route.slug) ?? { slug: route.slug, name: route.slug };
  shell.header({ title: comp.name, back: href.competitions() });
  const knockout = route.slug.startsWith('uefa.');
  const basket = comp.sport === 'basketball';
  const LABELS = { table: t('Table'), matches: t('Matches'), scorers: t('Scorers'), assists: t('Assists'), bracket: t('Bracket'), insights: t('Insights'), whatif: t('What if') };
  const tabRow = table => tabs(compTabs({ table, knockout, basket, intl: isInternational(route.slug) }).map(k => [k, LABELS[k], href.competition(route.slug, k)]), route.tab);
  let tabBar = tabRow(true);
  if (!findCompetition(route.slug)) {
    cached('leagues', TTL.day, fetchLeagues).then(r => {
      const l = r.data.find(x => x.slug === route.slug);
      if (l) { comp.name = l.name; shell.header({ title: l.name, back: href.competitions() }); }
      // P5: a competition without a table (a cup) has no Table tab and opens on Matches.
      if (!hasTable(route.slug, r.data) && live) {
        if (['table', 'insights', 'whatif'].includes(route.tab)) { location.replace(href.competition(route.slug, 'matches')); return; }
        const next = tabRow(false);
        tabBar.replaceWith(next);
        tabBar = next;
      }
    }, () => {});
  }
  // Following a competition that isn't in the list yet also adds it.
  shell.action(starButton(comp.name, () => getPrefs().comps.includes(comp.slug), () => updatePrefs(p => {
    const q = toggleComp(p, comp.slug);
    const listed = allCompetitions(p).some(c => c.slug === comp.slug);
    return listed || !q.comps.includes(comp.slug) ? q : { ...q, extra: [...q.extra, { slug: comp.slug, name: comp.name }] };
  })));
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, tabBar, body, credit(competitionBySlug(route.slug)?.source)); // I9

  let live = true, season = null; // null = current season
  const show = (r, view, toolbar) => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    fill(body, ...[toolbar, r.stale && staleNote(r.savedAt), view].flat().filter(Boolean));
  };
  const fail = () => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    fill(body, failNote(t("Can't reach {source} right now.", { source: sourceName(route.slug) })),
      h('p', { className: 'empty' }, h('button', { className: 'btn', type: 'button', onclick: shell.rerender }, t('Retry'))));
  };

  // Today's live matches in this competition, from the scoreboard the Matches screen already cached.
  const liveMatches = () => {
    const key = `sb:${route.slug}:${dayKey()}`;
    try { return freshLive(JSON.parse(localStorage.getItem('cs1:' + scoped(key)))); } catch { return []; }
  };

  function loadTable() {
    const key = 'tbl:' + route.slug + (season ? ':' + season : '');
    // A past season never changes, so it is kept a day; the current one five minutes.
    cached(key, season ? TTL.day : TTL.table, () => fetchStandings(route.slug, season)).then(async r => {
      const inPlay = season ? [] : liveMatches();
      // Within each group: a live re-ranking across groups would give Group C's leader 11th place (V5).
      const rows = !inPlay.length ? r.data : [...new Set(r.data.map(x => x.group))].flatMap(g => liveTable(r.data.filter(x => x.group === g), inPlay));
      const seasons = await cached('seasons:' + route.slug, TTL.day, () => fetchSeasons(route.slug)).then(x => x.data, () => []);
      const toolbar = h('div', { className: 'table-tools' },
        seasons.length > 1 && h('label', { className: 'season' }, h('span', { className: 'sr-only' }, t('Season')),
          h('select', { onchange: e => { season = e.target.value === String(seasons[0].year) ? null : +e.target.value; loadTable(); } },
            seasons.map(s => h('option', { value: String(s.year), selected: (season ?? seasons[0].year) === s.year }, s.label)))),
        inPlay.length > 0 && h('span', { className: 'live-note', role: 'status' },
          inPlay.length === 1 ? t('As it stands · 1 live match') : t('As it stands · {n} live matches', { n: inPlay.length })));
      show(r, tableView(rows, comp.zones, route.slug), toolbar.childElementCount ? toolbar : null); // no empty bar without seasons or live matches
    }, fail);
  }

  if (route.tab === 'matches') {
    const stop = renderSchedule(body, route);
    return () => { live = false; stop(); };
  }
  if (!basket && (route.tab === 'insights' || route.tab === 'whatif')) {
    const stop = (route.tab === 'insights' ? renderInsights : renderWhatIf)(body, route, comp);
    return () => { live = false; stop(); };
  }
  if (basket) {
    // Basketball: one table per conference, ranked by seed.
    cached('tblg:' + route.slug, TTL.table, () => fetchStandingsGroups(route.slug)).then(r => show(r, r.data.length ? r.data.flatMap(g => [
      h('h2', { className: 'group-title' }, g.name),
      h('table', { className: 'standings' },
        h('thead', {}, h('tr', {}, th('#', 'num'), th(t('Team'), 'team-col'), th(t('W'), 'num', t('Won')), th(t('L'), 'num', t('Lost')), th('PCT', 'num'), th('GB', 'num'))),
        h('tbody', {}, g.rows.map(x => h('tr', {},
          h('td', { className: 'num muted' }, x.rank),
          h('td', { className: 'team-col' }, h('span', { className: 'team' }, crest(x), teamName(x.teamId, x.team))),
          h('td', { className: 'num' }, x.won), h('td', { className: 'num' }, x.lost), h('td', { className: 'num' }, x.pct), h('td', { className: 'num' }, x.gb))))),
    ]) : emptyNote(t('No table available.'))), fail);
  } else if (route.tab === 'table') loadTable();
  else if (route.tab === 'bracket') {
    // This season's bracket once its knockout rounds begin; until then the previous season's.
    cached('seasons:' + route.slug, TTL.day, () => fetchSeasons(route.slug)).then(async r => {
      const now = r.data[0]?.year ?? new Date().getFullYear();
      let rounds = await seasonKnockouts(route.slug, now), label = r.data[0]?.label ?? '', note = null;
      if (!rounds.length && r.data[1]) {
        rounds = await seasonKnockouts(route.slug, r.data[1].year);
        note = t('This season\'s knockout rounds start in February {year}. Showing {season}.', { year: now + 1, season: r.data[1].label });
        label = r.data[1].label;
      }
      show({ stale: false }, bracketView(rounds, t('{season} knockout rounds', { season: label }), note));
    }, fail);
  } else if (providerOf(route.slug) === 'fifa') show({ stale: false }, emptyNote(t('Not available for this league.')));
  else {
    cached('lead:' + route.slug, TTL.stats, () => fetchStatistics(route.slug)).then(r =>
      show(r, route.tab === 'scorers' ? leadersView(r.data.scorers, 'Goals', route.slug) : leadersView(r.data.assists, 'Assists', route.slug)), fail);
  }
  return () => { live = false; };
}
