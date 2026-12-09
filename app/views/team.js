import { formatDate } from '../lib/day.js';
import { locale, t } from '../lib/i18n.js';
import { fetchTeamSchedule, fetchRoster, fetchStandings } from '../providers/espn.js';
import { cached, TTL } from '../lib/cache.js';
import { kickoffTime } from '../lib/day.js';
import { href } from '../lib/router.js';
import { getPrefs, updatePrefs, isFollowed, toggleTeam, findCompetition, setPrimary } from '../lib/prefs.js';
import { seasonSummary } from '../lib/team.js';
import { seasonView } from './teamparts.js';
import { h, crest, staleNote, emptyNote, tabs, starButton, formChips } from './dom.js';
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

const row = m => h('a', { className: 'match team-match', href: href.match(m.slug, m.id) },
  h('span', { className: 'status' },
    h('span', {}, shortDate.format(new Date(m.date))),
    h('span', {}, m.phase === 'scheduled' ? kickoffTime(m.date) : statusLines(m)[0])),
  h('span', { className: 'teams' },
    m.comp && h('span', { className: 'comp-caption' }, m.comp),
    ...[m.home, m.away].map(s => h('span', { className: 'team' }, crest(s), h('span', { className: 'name' }, s.name), h('span', { className: 'score' }, s.score ?? '')))));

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

function squadView({ players }, slug) {
  if (!players.length) return emptyNote(t('Squad not available.'));
  const sections = POSITIONS.map(([pos, title]) => [title, players.filter(p => p.position === pos)]).filter(([, list]) => list.length);
  return h('div', {},
    sections.map(([title, list]) => [
      h('h2', { className: 'group-title' }, t(title)),
      h('ul', { className: 'players' }, list.sort((a, b) => (+a.jersey || 99) - (+b.jersey || 99)).map(p => h('li', { className: 'player' },
        h('span', { className: 'jersey' }, p.jersey),
        p.id ? h('a', { className: 'pname', href: href.player(slug, p.id) }, p.name) : h('span', { className: 'pname' }, p.name),
        p.injury && h('span', { className: 'tag tag-alert' }, p.injury),
        h('span', { className: 'pos' }, [p.age, p.nationality].filter(Boolean).join(' · '))))),
    ]));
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
  el.append(head, tabs([['matches', t('Matches')], ['squad', t('Squad')]].map(([k, label]) => [k, label, href.team(route.slug, route.id, k)]), route.tab), body);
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
      head.replaceChildren(emptyNote(t("Can't load this team right now.")));
      if (route.tab === 'matches') body.replaceChildren();
      return;
    }
    shell.header({ title: team.name, back: shell.from?.() || '#/' });
    shell.action(starButton(team.name, () => isFollowed(getPrefs(), team.id), () => updatePrefs(p => toggleTeam(p, team))));
    const position = h('span', { className: 'muted' });
    const form = teamForm(results.matches, team.id);
    const stale = [res, fix].find(r => r.status === 'fulfilled' && r.value.stale);
    head.replaceChildren(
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
    if (route.tab === 'matches') { body.removeAttribute('aria-busy'); body.replaceChildren(matchesView(results.matches, fixtures.matches, team)); }
  });

  if (route.tab === 'squad') {
    cached(`ros:${route.slug}:${route.id}`, TTL.day, () => fetchRoster(route.slug, route.id)).then(r => {
      if (!live) return;
      body.removeAttribute('aria-busy');
      body.replaceChildren(...(r.stale ? [staleNote(r.savedAt)] : []), squadView(r.data, route.slug));
    }, () => { if (live) { body.removeAttribute('aria-busy'); body.replaceChildren(emptyNote(t('Squad not available.'))); } });
  }
  return () => { live = false; };
}
