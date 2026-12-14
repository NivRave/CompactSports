import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseLeagues, parseAthlete, parsePlayerOverview, parseScoreboard, parseSummary } from '../app/providers/espn.js';
import { buildBracket, momentum } from '../app/lib/pitch.js';
import { allCompetitions, sanitize } from '../app/lib/prefs.js';
import { parseRoute, href } from '../app/lib/router.js';

test('A4: the football competition catalogue', () => {
  const leagues = parseLeagues(fx('leagues-soccer.json'));
  assert.equal(leagues.length, 220);
  assert.deepEqual(leagues.find(l => l.slug === 'eng.1'), { slug: 'eng.1', name: 'English Premier League', standings: true });
  assert.deepEqual(leagues.find(l => l.slug === 'fifa.world'), { slug: 'fifa.world', name: 'FIFA World Cup', standings: false });
  assert.deepEqual(parseLeagues({}), []);
});

test('A4: added competitions join the defaults once; junk entries are dropped', () => {
  const p = sanitize({ extra: [{ slug: 'usa.1', name: 'MLS' }, { slug: 'eng.1', name: 'dup' }, { slug: 'bad slug', name: 'x' }, 'junk'] });
  assert.deepEqual(p.extra, [{ slug: 'usa.1', name: 'MLS' }, { slug: 'eng.1', name: 'dup' }]);
  const all = allCompetitions(p);
  assert.equal(all.filter(c => c.provider !== 'fifa' && !c.intl).length, 9, 'the Israeli league joins only where it is local (I10)');
  assert.deepEqual(all.at(-1), { slug: 'usa.1', name: 'MLS', added: true });
  assert.equal(all.filter(c => c.slug === 'eng.1').length, 1);
});

test('A4: competition pages accept any well-formed slug', () => {
  assert.deepEqual(parseRoute('#/competition/usa.1'), { name: 'competition', slug: 'usa.1', tab: 'table', month: null });
  assert.deepEqual(parseRoute('#/competition/<x>'), { name: 'notfound' });
});

test('B7: player profile', () => {
  assert.deepEqual(parseAthlete(fx('athlete-eng.1-280555.json')), {
    id: '280555', name: 'Bukayo Saka', position: 'Forward', jersey: '7', age: 25,
    height: '5\' 10"', nationality: 'England', teamId: '359',
  });
  assert.equal(parseAthlete({}), null);
});

test('B7: season stats per competition, last matches and next match', () => {
  const o = parsePlayerOverview(fx('athlete-eng.1-280555-overview.json'));
  const pl = o.seasons.find(s => s.name === '2026-27 English Premier League');
  assert.deepEqual(pl.stats.slice(0, 2), [{ label: 'Starts', value: '7' }, { label: 'Fouls Committed', value: '5' }]);
  assert.equal(pl.stats.find(s => s.label === 'Total Goals').value, '3');
  assert.equal(o.games.length, 5);
  const g = o.games.find(x => x.id === '401915312');
  assert.equal(g.opponent, 'Bayern München'); assert.equal(g.result, 'D'); assert.equal(g.score, '2-2'); assert.equal(g.home, false);
  assert.equal(g.stats.Appearances, 'Started');
  assert.deepEqual(o.next, { id: '401878746', slug: 'eng.1', date: '2026-12-13T14:00:00.000+00:00', name: 'AFC Bournemouth at Arsenal' });
  assert.deepEqual(parsePlayerOverview({}), { seasons: [], games: [], next: null });
});

test('B7: player routes', () => {
  assert.deepEqual(parseRoute('#/player/eng.1/280555'), { name: 'player', slug: 'eng.1', id: '280555' });
  assert.equal(href.player('eng.1', '280555'), '#/player/eng.1/280555');
});

const knockouts = () => ['202602', '202603', '202604', '202605']
  .flatMap(m => parseScoreboard(fx(`scoreboard-uefa.champions-${m}.json`), 'uefa.champions'));

test('B9: bracket rounds and ties from a season of knockout matches', () => {
  const rounds = buildBracket(knockouts());
  assert.deepEqual(rounds.map(r => [r.title, r.ties.length]),
    [['Knockout play-offs', 8], ['Round of 16', 8], ['Quarter-finals', 4], ['Semi-finals', 2], ['Final', 1]]);
  const ars = rounds[1].ties.find(t => t.teams.some(x => x.short === 'ARS'));
  assert.equal(ars.legs.length, 2);
  assert.deepEqual(ars.aggregate, [3, 1]); assert.equal(ars.teams[0].short, 'ARS'); assert.equal(ars.winner, '359');
  const final = rounds[4].ties[0];
  assert.equal(final.legs.length, 1); assert.equal(final.winner, '160'); assert.equal(final.note, 'Paris Saint-Germain win 4-3 on penalties');
  assert.deepEqual(buildBracket(parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions')), [], 'league phase only: no bracket');
});

test('B4: momentum per 5 minutes, home positive, away negative, within -1..1', () => {
  const plays = [
    { team: 'home', x: 92, type: 'shot', minute: 3 }, { team: 'home', x: 85, type: 'corner', minute: 4 },
    { team: 'away', x: 90, type: 'shot', minute: 12 }, { team: 'home', x: 30, type: 'foul', minute: 13 },
  ];
  const m = momentum(plays, 90);
  assert.equal(m.length, 18);
  assert.ok(m[0] > 0); assert.ok(m[2] < 0); assert.equal(m[5], 0);
  assert.ok(m.every(v => v >= -1 && v <= 1));
  assert.deepEqual(momentum([], 90), Array(18).fill(0));
});

test('B4: plays from the summary feed the momentum chart', () => {
  const { plays } = parseSummary(fx('summary-uefa.champions-401915290.json'), 'uefa.champions');
  assert.ok(plays.length > 90);
  assert.ok(plays.every(p => (p.team === 'home' || p.team === 'away') && p.x >= 0 && p.x <= 100 && p.minute >= 0));
  assert.ok(momentum(plays, 90).some(v => v !== 0));
});
