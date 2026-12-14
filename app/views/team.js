import { formatDate } from '../lib/day.js';
import { locale, t } from '../lib/i18n.js';
import { fetchTeamSchedule, fetchRoster, fetchStandings, fetchTeamStats, sourceName } from '../providers/index.js';
import { cached, TTL } from '../lib/cache.js';
import { kickoffTime } from '../lib/day.js';
import { href } from '../lib/router.js';
import { getPrefs, updatePrefs, isFollowed, toggleTeam, findCompetition, setPrimary } from '../lib/prefs.js';
import { seasonSummary, mainLeague, teamStatGroups, squadLeaders, sortSquad, pastSeasons } from '../lib/team.js';
import { seasonView } from './teamparts.js';
import { spoilerHidden } from '../lib/spoilers.js';
import { h, crest, staleNote, emptyNote, tabs, starButton, formChips, put, fill, teamName, rowMark, failNote, credit } from './dom.js';
import { competitionBySlug } from '../config.js';
import { statusLines, finished } from './matches.js';
import { ordinal } from './match.js';
import { addToCalendar } from './extras.js';

const POSITIONS = [['G', 'Goalkeepers'], ['D', 'Defenders'], ['M', 'Midfielders'], ['F', 'Forwards'], ['', 'Squad']];
const shortDate = { format: d => formatDate(d, { day: 'numeric', month: 'short' }) };

// Results from this team's point of view, newest last, for the form chips.
export function teamForm(matches, teamId, n = 5) {
  return matches.filter(finished).sort((a, b) => a.date.localeCompare(b.date)).slice(-n).map(m => {
    const home = m.home.id === teamId, us = home ? m.home : m.away, them = home ? m.away : m.home;
    return {
      result: us.score > them.score ? 'W' : us.score < them.score ? 'L' : 'D',
      score: `${us.score}-${them.score}`, opponent: them.name, home, date: m.date, comp: m.comp ?? '',
    };
  });
}

const row = m => h('a', { className: 'match team-match' + rowMark(m.home.id, m.away.id), href: href.match(m.slug, m.id) },
  h('span', { className: 'status' },
    h('span', {}, shortDate.format(new Date(m.date))),
    h('span', {}, m.phase === 'scheduled' ? kickoffTime(m.date) : statusLines(m)[0])),
  h('span', { className: 'teams' },
    m.comp && h('span', { className: 'comp-caption' }, m.comp),
    ...[m.home, m.away].map(s => h('span', { className: 'team' }, crest(s), teamName(s.id, s.name),
      spoilerHidden(m, getPrefs()) ? h('span', { className: 'score hidden-score', 'aria-hidden': 'true' }, '•') : h('span', { className: 'score' }, s.score ?? '')))));

function matchesView(results, fixtures, team) {
  const season = seasonView(seasonSummary(results, team.id), team.id);
  const upcoming = fixtures.filter(m => !finished(m)).sort((a, b) => a.date.localeCompare(b.date));
  const played = results.filter(finished).sort((a, b) => b.date.localeCompare(a.date));
  if (!upcoming.length && !played.length) return emptyNote(t('No matches available.'));
  return h('div', {},
    season,
    upcoming.length > 0 && h('h2', { className: 'group-title split' }, t('Fixtures'),
      h('button', { type: 'button', className: 'mini-btn', onclick: () => addToCalendar(upcoming, `${team.short || 'team'}-fixtures.ics`) }, t('Add to calendar'))),
    upcoming.map(row),
    played.length > 0 && h('h2', { className: 'group-title' }, t('Results')),
    played.map(row));
}

const SORTS = [['', 'Position'], ['totalGoals', 'Goals'], ['goalAssists', 'Assists'], ['appearances', 'Apps'], ['yellowCards', 'Cards']];
let squadSort = ''; // kept while moving between team pages

function squadView({ players }, slug) {
  if (!players.length) return emptyNote(t('Squad not available.'));
  const box = h('div', {});
  const draw = () => fill(box, squadList(players, slug));
  const leaders = squadLeaders(players);
  const sorter = players.some(p => p.stats) && h('div', { className: 'segmented switch squad-sort', role: 'group', 'aria-label': t('Sort squad by') },
    SORTS.map(([key, label]) => h('button', { type: 'button', 'aria-pressed': String(squadSort === key),
      onclick: e => { squadSort = key; for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b === e.target)); draw(); } }, t(label))));
  draw();
  return h('div', {},
    leaders.length > 0 && h('p', { className: 'season-line' }, leaders.map((l, i) => [i > 0 && ' · ', t(l.label) + ': ',
      l.player.id ? h('a', { href: href.player(slug, l.player.id) }, l.player.name) : l.player.name, ` ${l.value}`])),
    sorter, box);
}

function squadList(players, slug) {
  if (squadSort) {
    return h('ul', { className: 'players' }, sortSquad(players, squadSort).map(p => playerRow(p, slug, p.stats?.[squadSort] ?? '–')));
  }
  const sections = POSITIONS.map(([pos, title]) => [title, players.filter(p => p.position === pos)]).filter(([, list]) => list.length);
  return h('div', {},
    sections.map(([title, list]) => [
      h('h2', { className: 'group-title' }, t(title)),
      h('ul', { className: 'players' }, list.sort((a, b) => (+a.jersey || 99) - (+b.jersey || 99)).map(p => playerRow(p, slug))),
    ]));
}

const playerRow = (p, slug, value = null) => h('li', { className: 'player' },
  h('span', { className: 'jersey' }, p.jersey),
  p.id ? h('a', { className: 'pname', href: href.player(slug, p.id) }, p.name) : h('span', { className: 'pname' }, p.name),
  p.injury && h('span', { className: 'tag tag-alert' }, p.injury),
  value != null ? h('strong', { className: 'pos num' }, value) : h('span', { className: 'pos' }, [p.age, p.nationality].filter(Boolean).join(' · ')));

// T5: season totals in one competition. ESPN gives no league ranks, so none are shown.
function statsView(stats, compName) {
  const groups = teamStatGroups(stats);
  if (!groups.length) return emptyNote(t('Season stats not available.'));
  return h('div', {},
    h('p', { className: 'season-line' }, t('{comp} · {n} matches', { comp: compName, n: stats.appearances })),
    groups.map(g => [h('h2', { className: 'group-title' }, t(g.title)),
      h('table', { className: 'standings team-stats' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col', className: 'team-col' }, t('Stat')), h('th', { scope: 'col', className: 'num' }, t('Total')),
          h('th', { scope: 'col', className: 'num' }, t('Per match')))),
        h('tbody', {}, g.rows.map(r => h('tr', {}, h('th', { scope: 'row', className: 'team-col' }, t(r.label)),
          h('td', { className: 'num pts' }, r.value), h('td', { className: 'num muted' }, r.perMatch ?? '')))))]));
}

// T2: one followed team is "my team"; this page can make it so.
function mineButton(team) {
  const btn = h('button', { type: 'button', className: 'mini-btn' });
  const sync = () => {
    const mine = getPrefs().primary === team.id;
    btn.textContent = mine ? t('My team') : t('Make my team');
    btn.disabled = mine;
  };
  btn.addEventListener('click', () => { updatePrefs(p => setPrimary(p, team)); sync(); });
  sync();
  return h('div', { className: 'team-actions' }, btn);
}

export function render(el, route, shell) {
  shell.header({ title: t('Team'), back: shell.from?.() || '#/' });
  const head = h('div', { className: 'team-head' });
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, head, tabs([['matches', t('Matches')], ['squad', t('Squad')], ['stats', t('Stats')], ['seasons', t('Seasons')]].map(([k, label]) => [k, label, href.team(route.slug, route.id, k)]), route.tab), body,
    route.id.startsWith('fifa-') && credit(competitionBySlug(route.slug)?.source)); // I9
  let live = true;

  const schedule = Promise.allSettled([
    cached('tsch:' + route.id, TTL.stats, () => fetchTeamSchedule(route.id, false, route.slug)),
    cached('tfix:' + route.id, TTL.stats, () => fetchTeamSchedule(route.id, true, route.slug)),
  ]);

  schedule.then(([res, fix]) => {
    if (!live) return;
    const results = res.status === 'fulfilled' ? res.value.data : { team: null, matches: [] };
    const fixtures = fix.status === 'fulfilled' ? fix.value.data : { team: null, matches: [] };
    const team = results.team ?? fixtures.team;
    if (!team) {
      fill(head, failNote(t("Can't load this team right now.")));
      if (route.tab === 'matches') fill(body);
      return;
    }
    shell.header({ title: team.name, back: shell.from?.() || '#/' });
    shell.action(starButton(team.name, () => isFollowed(getPrefs(), team.id), () => updatePrefs(p => toggleTeam(p, { ...team, league: team.league ?? route.slug }))));
    const position = h('span', { className: 'muted' });
    const form = teamForm(results.matches, team.id);
    const stale = [res, fix].find(r => r.status === 'fulfilled' && r.value.stale);
    fill(head, 
      h('div', { className: 'team-id' }, crest({ ...team, logo: team.logo }), h('strong', {}, team.name)),
      h('p', { className: 'team-meta' }, position, form.length > 0 && formChips(form)),
      mineButton(team),
      ...(stale ? [staleNote(stale.value.savedAt)] : []));
    // League position from the competition the team was opened from, when it has a table.
    if (findCompetition(route.slug)) {
      cached('tbl:' + route.slug, TTL.table, () => fetchStandings(route.slug)).then(r => {
        const x = r.data.find(row => row.teamId === team.id);
        if (x) position.textContent = t('{rank} in {comp} · {points} pts', { rank: ordinal(x.rank), comp: findCompetition(route.slug).name, points: x.points });
      }, () => {});
    }
    if (route.tab === 'matches') { body.removeAttribute('aria-busy'); fill(body, matchesView(results.matches, fixtures.matches, team)); }
    if (route.tab === 'seasons') {
      // T12: an earlier season's results and summary, one season at a time.
      const years = pastSeasons(results.season ?? fixtures.season ?? new Date().getFullYear() - 1);
      const label = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
      const out = h('div', {});
      const show = year => {
        fill(out, emptyNote(t('Loading…')));
        cached(`tsea:${team.id}:${year}`, TTL.day, () => fetchTeamSchedule(team.id, false, route.slug, year)).then(r => {
          if (!live) return;
          const list = r.data.matches.filter(finished).sort((a, b) => b.date.localeCompare(a.date));
          fill(out, ...[seasonView(seasonSummary(list, team.id), team.id), ...(list.length ? list.map(row) : [emptyNote(t('No matches available.'))])].filter(Boolean));
        }, () => { if (live) fill(out, failNote(t("Can't reach {source} right now.", { source: sourceName(route.slug) }))); });
      };
      body.removeAttribute('aria-busy');
      fill(body, h('div', { className: 'table-tools' }, h('label', { className: 'season' }, h('span', { className: 'sr-only' }, t('Season')),
        h('select', { onchange: e => show(+e.target.value) }, years.map(y => h('option', { value: String(y) }, label(y)))))), out);
      show(years[0]);
    }
    if (route.tab === 'stats') {
      // The competition the page was opened from, else the team's league; the season from ESPN's schedule.
      const league = findCompetition(route.slug) && !route.slug.startsWith('nba') ? route.slug : mainLeague(results.matches);
      const season = results.season ?? fixtures.season;
      const none = () => { if (live) { body.removeAttribute('aria-busy'); fill(body, emptyNote(t('Season stats not available.'))); } };
      if (!league || !season) return none();
      cached(`tstat:${league}:${season}:${team.id}`, TTL.stats, () => fetchTeamStats(league, season, team.id)).then(r => {
        if (!live) return;
        body.removeAttribute('aria-busy');
        const pick = h('label', { className: 'season compare-pick' }, h('span', {}, t('Compare with')), h('select', {
          onchange: e => { if (e.target.value) location.hash = href.vs(league, team.id, e.target.value); } }, h('option', { value: '' }, '–')));
        cached('tbl:' + league, TTL.table, () => fetchStandings(league)).then(tb => {
          put(pick.querySelector('select'), ...tb.data.filter(x => x.teamId !== team.id).map(x => h('option', { value: x.teamId }, x.team)));
        }, () => pick.remove());
        fill(body, ...[r.stale && staleNote(r.savedAt), h('div', { className: 'table-tools' }, pick), statsView(r.data, findCompetition(league)?.name ?? league)].filter(Boolean));
      }, none);
    }
  });

  if (route.tab === 'squad') {
    cached(`ros:${route.slug}:${route.id}`, TTL.day, () => fetchRoster(route.slug, route.id)).then(r => {
      if (!live) return;
      body.removeAttribute('aria-busy');
      fill(body, ...(r.stale ? [staleNote(r.savedAt)] : []), squadView(r.data, route.slug));
    }, () => { if (live) { body.removeAttribute('aria-busy'); fill(body, emptyNote(t('Squad not available.'))); } });
  }
  return () => { live = false; };
}
