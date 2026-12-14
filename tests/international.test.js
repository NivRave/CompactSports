// V5: national teams and tournaments. ESPN responses saved on 14 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStandings, parseCalendar, parseCurrent } from '../app/providers/espn.js';
import { isInternational, COMPETITIONS } from '../app/config.js';
import { inSeason, orderGroups } from '../app/lib/day.js';
import { countryTeam } from '../app/lib/prefs.js';
import { compTabs } from '../app/lib/router.js';
import { fx } from './helpers.js';

test('V5: national-team competitions are told apart from club ones in ESPN\'s catalogue', () => {
  const slugs = fx('leagues-soccer.json').leagues.map(l => l.slug);
  for (const s of ['fifa.friendly', 'uefa.nations', 'uefa.euroq', 'uefa.euro', 'afc.asian.cup', 'caf.nations', 'fifa.wwc', 'fifa.worldq.uefa', 'conmebol.america', 'concacaf.gold']) {
    assert.ok(slugs.includes(s) && isInternational(s), s);
  }
  for (const s of ['eng.1', 'uefa.champions', 'uefa.europa', 'uefa.europa.conf', 'fifa.cwc', 'afc.champions', 'conmebol.libertadores', 'concacaf.champions']) assert.equal(isInternational(s), false, s);
  assert.deepEqual(COMPETITIONS.filter(c => c.intl).map(c => c.slug), ['fifa.friendly', 'uefa.nations', 'uefa.euroq', 'afc.asian.cup', 'caf.nations', 'fifa.wwc']);
});

test('V5: a group tournament keeps every group\'s table, each row naming its group', () => {
  const rows = parseStandings(fx('standings-uefa.euroq.json'));
  const groups = [...new Set(rows.map(r => r.group))];
  assert.equal(groups.length, 12);
  assert.equal(groups[0], 'Group A');
  assert.ok(rows.filter(r => r.group === 'Group L').length >= 3);
  assert.equal(parseStandings(fx('standings-eng.1.json'))[0].group, undefined, 'a league has no group');
});

test('V5: a competition is in season on its match days and inside its rounds, and not otherwise', () => {
  const season = slug => { const j = fx(`scoreboard-${slug}.json`); return { days: parseCalendar(j), rounds: parseCurrent(j).rounds }; };
  const asia = season('afc.asian.cup');
  assert.ok(asia.rounds.length > 0);
  assert.equal(inSeason('20270110', asia), true, 'the group stage, 7 to 20 Jan');
  assert.equal(inSeason('20261214', asia), false);
  const friendly = season('fifa.friendly');
  assert.ok(friendly.days.length > 10);
  assert.equal(inSeason(friendly.days[0], friendly), true);
  assert.equal(inSeason('20261215', { days: [], rounds: [] }), false);
});

test('V5: on a day without top domestic leagues, internationals lead; otherwise followed and live come first', () => {
  const m = (id, state = 'pre') => ({ id, state, date: '2026-11-14T19:45:00Z', home: { id: 'h' + id }, away: { id: 'a' + id } });
  const intl = { comp: { slug: 'uefa.nations', intl: true }, matches: [m('1')] };
  const minor = { comp: { slug: 'usa.2' }, matches: [m('2', 'in')] };
  assert.deepEqual(orderGroups([minor, intl]).map(g => g.comp.slug), ['uefa.nations', 'usa.2'], 'break: internationals first, even before a live minor league');
  const league = { comp: { slug: 'eng.1' }, matches: [m('3', 'in')] };
  assert.deepEqual(orderGroups([intl, league]).map(g => g.comp.slug), ['eng.1', 'uefa.nations'], 'not a break: live first as before');
});

test('V5: club and country, and no Insights or What if for group tournaments', () => {
  const intl = slug => isInternational(slug);
  const p = { primary: '359', teams: [{ id: '359', league: 'eng.1' }, { id: '448', league: 'uefa.nations' }, { id: '360', league: 'eng.1' }] };
  assert.equal(countryTeam(p, intl).id, '448');
  assert.equal(countryTeam({ ...p, primary: '448' }, intl), null, 'my team is the country itself');
  assert.deepEqual(compTabs({ table: true, intl: true }), ['table', 'matches', 'scorers', 'assists']);
  assert.ok(compTabs({ table: true }).includes('whatif'));
});

test('V5: nobody is marked leader before a game is played', async () => {
  const { zoneRows } = await import('../app/lib/zones.js');
  const rows = [{ rank: 1, played: 0, points: 0 }, { rank: 2, played: 0, points: 0 }];
  assert.equal(zoneRows(rows, () => null, 6)[0].kind, null);
  assert.equal(zoneRows(rows.map(r => ({ ...r, played: 1 })), () => null, 6)[0].kind, 'champion');
});

test('review: a past day before the current calendar is still asked about; a quiet day in it is not', async () => {
  const { quietDay } = await import('../app/lib/day.js');
  const season = { days: ['20260117', '20261213'], rounds: [] }, today = '20261214';
  assert.equal(quietDay('20250610', season, today), false, 'an earlier season is not in this calendar');
  assert.equal(quietDay('20261214', season, today), true);
  assert.equal(quietDay('20261213', season, today), false, 'a match day');
  assert.equal(quietDay('20261214', { days: [], rounds: [] }, today), false, 'no calendar: ask');
  const asia = { days: [], rounds: [{ start: '2027-01-07T05:00Z', end: '2027-01-20T05:00Z' }] };
  assert.equal(quietDay('20261214', asia, today), true, 'before a tournament starts, today is quiet');
  assert.equal(quietDay('20261201', asia, today), false, 'a past day before it: an earlier edition, asked');
});

test('review: a live table is worked out within each group', async () => {
  const { liveTable } = await import('../app/lib/pitch.js');
  const row = (group, rank, teamId, points) => ({ group, rank, teamId, points, played: 1, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0 });
  const rows = [row('Group A', 1, 'a1', 6), row('Group A', 2, 'a2', 3), row('Group C', 1, 'c1', 1), row('Group C', 2, 'c2', 0)];
  const live = [{ state: 'in', home: { id: 'c2', score: 2 }, away: { id: 'c1', score: 0 } }];
  const out = [...new Set(rows.map(r => r.group))].flatMap(g => liveTable(rows.filter(r => r.group === g), live));
  const c = out.filter(r => r.group === 'Group C');
  assert.deepEqual(c.map(r => [r.teamId, r.rank, r.move]), [['c2', 1, 1], ['c1', 2, -1]]);
});
