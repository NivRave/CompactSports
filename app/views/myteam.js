// T1 "My team": one page for the primary team. With no primary team it shows the team picker (T2, T16).
import { t } from '../lib/i18n.js';
import { isInternational } from '../config.js';
import { fetchTeamSchedule, fetchStandings, fetchRoster, fetchLeagues, fetchPlayerOverview, sourceName } from '../providers/index.js';
import { headToHead, runIn } from '../lib/team.js';
import { cached, TTL } from '../lib/cache.js';
import { getPrefs, updatePrefs, primaryTeam, setPrimary, refreshTeam, findCompetition, allCompetitions, orderedCompetitions, countryTeam } from '../lib/prefs.js';
import { seasonSummary, nextAndLast, mainLeague, tableSlugs, countdown, topBy } from '../lib/team.js';
import { dayKey, dayLabel, formatDate } from '../lib/day.js';
import { href } from '../lib/router.js';
import { h, crest, emptyNote, staleNote, formChips, put, fill, failNote } from './dom.js';
import { matchRow } from './matches.js';
import { teamForm } from './team.js';
import { seasonView, sliceView, h2hView, runInView } from './teamparts.js';
import { zoneOf } from './competitions.js';
import { searchBox } from './search.js';

const schedules = id => Promise.allSettled([
  cached('tsch:' + id, TTL.stats, () => fetchTeamSchedule(id, false)),
  cached('tfix:' + id, TTL.stats, () => fetchTeamSchedule(id, true)),
]);
const compName = (slug, leagues) => findCompetition(slug)?.name ?? leagues.find(l => l.slug === slug)?.name ?? slug;

export function render(el, route, shell) {
  shell.header({ title: t('My team') });
  const team = primaryTeam(getPrefs());
  if (!team || route.pick) return picker(el, shell);
  shell.header({ title: team.name });
  let live = true;
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, body);

  schedules(team.id).then(async ([res, fix]) => {
    if (!live) return;
    const results = res.status === 'fulfilled' ? res.value.data : null, fixtures = fix.status === 'fulfilled' ? fix.value.data : null;
    const info = results?.team ?? fixtures?.team;
    body.removeAttribute('aria-busy');
    if (!info) { fill(body, failNote(t("Can't load this team right now.")), changeLink()); return; }
    const all = [...new Map([...(results?.matches ?? []), ...(fixtures?.matches ?? [])].map(m => [m.id, m])).values()];
    const league = mainLeague(all);
    if (info.color !== team.color || info.logo !== team.logo || league !== team.league) updatePrefs(p => refreshTeam(p, { ...info, altColor: team.altColor, league }));
    const { next, last } = nextAndLast(all);
    const today = dayKey();
    const note = (m, extra) => h('p', { className: 'season-line' }, [m.comp, dayLabel(dayKey(new Date(m.date)), today)].filter(Boolean).join(' · '), extra && [' · ', extra]);
    const form = teamForm(results?.matches ?? [], info.id);
    const stale = [res, fix].find(r => r.status === 'fulfilled' && r.value.stale);
    const tables = h('div', {}), scorer = h('div', {}), h2h = h('div', {}), run = h('div', {}), stars = h('div', {}), nation = h('div', {});
    fill(body, ...[
      h('div', { className: 'team-head' },
        h('div', { className: 'team-id' }, crest(info), h('a', { href: href.team(mainLeague(all) ?? 'all', info.id) }, h('strong', {}, info.name))),
        h('p', { className: 'team-meta' }, h('span', { className: 'muted' }, info.standing), form.length > 0 && formChips(form))),
      stale && staleNote(stale.value.savedAt),
      next && h('section', {}, h('h2', { className: 'group-title' }, next.state === 'in' ? t('Live now') : t('Next match')), matchRow(next),
        note(next, next.state === 'pre' && countdown(next.date) && h('span', { className: 'countdown', 'data-date': next.date }, t('in {time}', { time: countdown(next.date) })))),
      last && h('section', {}, h('h2', { className: 'group-title' }, t('Last result')), matchRow(last), note(last)),
      nation,
      h2h,
      tables,
      run,
      seasonView(seasonSummary(results?.matches ?? [], info.id), info.id),
      scorer,
      stars,
      changeLink(),
    ].filter(Boolean));

    // V5: club and country. A followed national team besides my team gets its next match here.
    const country = countryTeam(getPrefs(), isInternational);
    if (country) cached('tfix:' + country.id, TTL.stats, () => fetchTeamSchedule(country.id, true)).then(r => {
      const { next: m } = nextAndLast(r.data.matches);
      if (live && m) fill(nation, h('section', {}, h('h2', { className: 'group-title' }, t('My country: {name}', { name: country.name })), matchRow(m), note(m)));
    }, () => {});

    // Every table the team is in, in schedule order; competitions without a table are skipped.
    const leagues = await cached('leagues', TTL.day, fetchLeagues).then(r => r.data, () => []);
    const slugs = tableSlugs(all).filter(s => findCompetition(s) || leagues.find(l => l.slug === s)?.standings).slice(0, 4);
    const standings = {};
    const views = await Promise.all(slugs.map(slug => cached('tbl:' + slug, TTL.table, () => fetchStandings(slug)).then(r => {
      standings[slug] = r.data;
      return sliceView(r.data, info.id, { slug, name: compName(slug, leagues), zoneOf: x => zoneOf(x, findCompetition(slug)?.zones) });
    }, () => null)));
    if (live) fill(tables, ...views.filter(Boolean));

    // T9: the record against the next opponent over this season and the two before (all competitions).
    const opp = next && (next.home.id === info.id ? next.away : next.home);
    const season = results?.season ?? fixtures?.season;
    if (opp?.id && season) {
      Promise.allSettled([1, 2].map(n => cached(`tsea:${info.id}:${season - n}`, TTL.day, () => fetchTeamSchedule(info.id, false, league, season - n))))
        .then(rs => { if (live) fill(h2h, h2hView(headToHead([all, ...rs.filter(r => r.status === 'fulfilled').map(r => r.value.data.matches)], info.id, opp.id), opp, 3, info.id)); });
    }

    // T8: the next five fixtures with each opponent's position (from the tables above) and form (from its results).
    const coming = runIn(fixtures?.matches ?? []);
    Promise.all(coming.map(async m => {
      const home = m.home.id === info.id, them = home ? m.away : m.home;
      const sched = await cached('tsch:' + them.id, TTL.stats, () => fetchTeamSchedule(them.id, false, m.slug)).then(r => r.data.matches, () => []);
      return { match: m, opponent: them, home, rank: standings[m.slug]?.find(r => r.teamId === them.id)?.rank ?? null, form: teamForm(sched, them.id) };
    })).then(rows => { if (live) fill(run, runInView(rows) ?? ''); });

    // T13: followed players' numbers in their current competition (the first split ESPN lists).
    const players = getPrefs().players.slice(0, 5);
    if (players.length) {
      Promise.all(players.map(x => cached(`pov:${x.slug}:${x.id}`, TTL.day, () => fetchPlayerOverview(x.slug, x.id)).then(r => [x, r.data], () => [x, null])))
        .then(rows => {
          if (!live) return;
          const pick = (s, label) => s?.stats.find(v => v.label === label)?.value ?? '0';
          fill(stars, h('h2', { className: 'group-title' }, t('Players you follow')), h('ul', { className: 'plain-list' }, rows.map(([x, ov]) => {
            const s = ov?.seasons?.[0];
            return h('li', {}, h('a', { className: 'away-row', href: href.player(x.slug, x.id) }, x.name,
              h('small', { className: 'muted' }, s ? ` · ${s.name}: ${t('{g} goals, {a} assists in {n} apps', { g: pick(s, 'Total Goals'), a: pick(s, 'Assists'), n: pick(s, 'Appearances') })}` : '')));
          })));
        });
    }

    // Top scorer and assists in the league, from the squad's season numbers.
    if (!league) return;
    const squad = await cached(`ros:${league}:${info.id}`, TTL.day, () => fetchRoster(league, info.id)).then(r => r.data.players, () => []);
    const goals = topBy(squad, 'totalGoals'), assists = topBy(squad, 'goalAssists');
    if (!live || !goals) return;
    const who = p => h('a', { href: href.player(league, p.id) }, p.name);
    fill(scorer, h('h2', { className: 'group-title' }, t('{comp} top scorers', { comp: compName(league, leagues) })),
      h('p', { className: 'season-line' }, t('Top scorer: '), who(goals), ` (${goals.stats.totalGoals})`,
        assists && [' · ', t('Most assists: '), who(assists), ` (${assists.stats.goalAssists})`]));
  });

  // The countdown stays current while the page is open.
  const tick = setInterval(() => {
    for (const c of body.querySelectorAll('.countdown')) c.textContent = countdown(c.dataset.date) ? t('in {time}', { time: countdown(c.dataset.date) }) : '';
  }, 60_000);
  return () => { live = false; clearInterval(tick); };
}

const changeLink = () => h('p', { className: 'empty' }, h('a', { href: href.my(true) }, t('Change my team')));

// Pick a team: followed teams first, then any team from a competition's table.
export function picker(el, shell, { onPick } = {}) {
  const p = getPrefs();
  const done = team => {
    updatePrefs(q => setPrimary(q, team));
    if (onPick) onPick(team);
    else if (location.hash === href.my()) shell.rerender();
    else location.hash = href.my();
  };
  const row = team => h('li', {}, h('button', { type: 'button', className: 'list-row pick-row', onclick: () => done(team) },
    crest(team), h('span', { className: 'grow' }, team.name), team.id === p.primary && h('span', { className: 'tag' }, t('My team'))));
  const teams = h('div', {});
  const comps = orderedCompetitions(allCompetitions(p), p).filter(c => c.sport !== 'basketball');
  const open = c => {
    fill(teams, emptyNote(t('Loading…')));
    cached('tbl:' + c.slug, TTL.table, () => fetchStandings(c.slug)).then(r => fill(teams, 
      h('h2', { className: 'group-title' }, c.name),
      r.data.length ? h('ul', { className: 'plain-list' }, r.data.map(x => row({ id: x.teamId, name: x.team, short: x.short, logo: x.logo })))
        : emptyNote(t('No table available.'))), () => fill(teams, emptyNote(t("Can't reach {source} right now.", { source: sourceName(c.slug) }))));
  };
  put(el, 
    h('p', { className: 'intro' }, t('Pick your team. CompactSports then shows its next match, results, tables and season here.')),
    searchBox({ onTeam: done }),
    p.teams.length > 0 && [h('h2', { className: 'group-title' }, t('Followed teams')), h('ul', { className: 'plain-list' }, p.teams.map(row))],
    h('h2', { className: 'group-title' }, t('Or choose from a competition')),
    h('ul', { className: 'chip-list' }, comps.map(c => h('li', {}, h('button', { type: 'button', className: 'btn', onclick: () => open(c) }, c.name)))),
    teams,
    !p.teams.length && h('p', { className: 'empty' }, h('a', { href: '#/' }, t('Skip for now'))));
}
