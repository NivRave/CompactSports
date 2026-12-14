// Part 1 of design/2026-12-14-israeli-league-and-languages.md: the Israeli Premier League from FIFA's API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toMatch, parseStanding, parseMatch, needsLive, findTeams, playerName, dayRange } from '../app/providers/fifa.js';
import * as providers from '../app/providers/index.js';
import { pitchRows } from '../app/lib/pitch.js';
import { fold } from '../app/lib/search.js';
import { isLocal } from '../app/lib/prefs.js';
import { FIFA_COMPETITIONS } from '../app/config.js';
import { setLang } from '../app/lib/i18n.js';
import { parseRoute } from '../app/lib/router.js';

const fifa = name => JSON.parse(readFileSync(new URL(`./fixtures/fifa/${name}.json`, import.meta.url), 'utf8'));
const season = fifa('season').Results;
const ISR = FIFA_COMPETITIONS[0];

test('I2: FIFA statuses become the app\'s states; an unknown code shows only the kick-off time', () => {
  const base = season.find(r => r.MatchStatus === 1);
  const as = (MatchStatus, extra = {}) => toMatch({ ...base, MatchStatus, Home: { ...base.Home, Score: 1 }, Away: { ...base.Away, Score: 0 }, ...extra }, 'isr.1');
  assert.deepEqual([as(0).state, as(0).phase, as(0).home.score], ['post', 'ft', 1]);
  assert.deepEqual([as(1).state, as(1).phase, as(1).home.score], ['pre', 'scheduled', null]);
  assert.deepEqual([as(3, { MatchTime: "24'", Period: 3 }).phase, as(3, { MatchTime: "24'" }).clock], ['live', "24'"]);
  assert.equal(as(3, { Period: 4 }).phase, 'halftime');
  assert.deepEqual([as(7).state, as(7).phase, as(7).home.score], ['pre', 'scheduled', null], 'never "Live" on a guess');
  const awarded = toMatch(season.find(r => r.MatchStatus === 9), 'isr.1');
  assert.deepEqual([awarded.phase, awarded.home.score, awarded.away.score, awarded.note], ['ft', 0, 3, 'Result awarded']);
});

test('I3: a fixture with no time keeps its day and says the time is to be confirmed', () => {
  const r = season.find(x => x.TimeDefined === false);
  const m = toMatch(r, 'isr.1');
  assert.equal(m.tbc, true);
  assert.equal(m.date, r.Date.slice(0, 10) + 'T12:00:00Z');
  assert.equal(toMatch(season.find(x => x.TimeDefined), 'isr.1').tbc, undefined);
});

test('I3: the season has 182 matches of 14 clubs in 26 rounds; ids are namespaced and crests come from FIFA', () => {
  const all = season.filter(r => r.IdSeason === ISR.fifa.season).map(r => toMatch(r, 'isr.1'));
  assert.equal(all.length, 182);
  assert.equal(new Set(all.flatMap(m => [m.home.id, m.away.id])).size, 14);
  assert.equal(new Set(all.map(m => m.matchDay)).size, 26);
  assert.match(all[0].home.id, /^fifa-/);
  assert.match(all[0].home.logo, /^https:\/\/api\.fifa\.com\/api\/v3\/picture\/teams-sq-2\//);
  for (const m of all) assert.ok(parseRoute(`#/match/isr.1/${m.id}`).name === 'match' && parseRoute(`#/team/isr.1/${m.home.id}`).name === 'team', m.id);
});

test('I4: the table has 14 rows, movement, home and away records, and only the split FIFA marks', () => {
  const rows = parseStanding(fifa('standing'));
  assert.equal(rows.length, 14);
  const mha = rows.find(r => r.short === 'MHA');
  assert.deepEqual([mha.rank, mha.move], [4, 2], 'up from 6th');
  assert.equal(mha.home.played + mha.away.played, mha.played);
  assert.equal(rows.filter(r => r.note).length, 6, 'the top six are in the championship round');
  assert.deepEqual(rows[0].note, { kind: 'other', label: 'Championship round' });
  assert.equal(rows[13].note, null, 'nothing is invented for the rest');
  assert.match(rows[0].gd, /^\+\d+$/);
});

test('I5: a finished match joins events to players, and its line-ups fit the pitch', () => {
  const d = parseMatch(fifa('match-finished'), 'isr.1');
  assert.deepEqual([d.match.home.name, d.match.home.score, d.match.away.score, d.match.away.name], ['Hapoel Haifa', 0, 2, 'Maccabi Haifa']);
  const goals = d.events.filter(e => e.kind === 'goal');
  assert.equal(goals.length, 2);
  assert.ok(goals.every(g => g.players[0] && g.players[1] && g.teamId === d.match.away.id), 'scorer and assist by name');
  assert.ok(d.events.some(e => e.kind === 'yellow') && d.events.some(e => e.kind === 'sub'));
  const order = d.events.map(e => e.minute);
  assert.equal(order.at(-1), goals[1].minute, "90'+4' comes last");
  assert.equal(d.lineups.length, 2);
  for (const l of d.lineups) {
    assert.equal(l.starters.length, 11);
    assert.ok(l.coach);
    assert.ok(pitchRows(l), `${l.formation} fits the pitch`);
  }
  assert.ok(d.lineups[0].starters.some(p => p.subbedOut) && d.lineups[0].subs.some(p => p.subbedIn));
  assert.deepEqual(d.stats.map(s => s.key), ['possessionPct']);
  assert.ok(d.referee && d.attendance > 0 && d.venue.name);
  assert.deepEqual(d.source, ISR.source);
  assert.deepEqual([d.commentary, d.shots, d.plays], [[], [], []]);
});

test('I5: player names lose FIFA\'s capitals; the awarded match is marked', () => {
  assert.equal(playerName('Yoav GERAFI'), 'Yoav Gerafi');
  assert.equal(playerName("Dor PERETZ-COHEN"), 'Dor Peretz-Cohen');
  assert.equal(playerName('J. Smith'), 'J. Smith');
  assert.equal(parseMatch(fifa('match-awarded'), 'isr.1').match.note, 'Result awarded');
  const pre = parseMatch(fifa('match-upcoming'), 'isr.1');
  assert.deepEqual([pre.match.state, pre.events.length], ['pre', 0]);
});

test('I6: a match is read live from 15 minutes before kick-off until it is over', () => {
  const ko = Date.parse('2026-12-14T18:00:00Z');
  const m = { state: 'pre', date: '2026-12-14T18:00:00Z' };
  assert.equal(needsLive(m, ko - 16 * 60_000), false);
  assert.equal(needsLive(m, ko - 14 * 60_000), true);
  assert.equal(needsLive({ ...m, tbc: true }, ko), false);
  assert.equal(needsLive({ ...m, state: 'in' }, ko + 9 * 3_600_000), true);
  assert.equal(needsLive({ ...m, state: 'post' }, ko + 60_000), false);
});

test('I3: a day list asks FIFA for that local day only', () => {
  const [from, to] = dayRange('20261214');
  assert.equal(Date.parse(to) - Date.parse(from), 86_400_000);
  assert.equal(new Date(from).getDate(), 14);
});

// Answers fetch from the saved responses and records every address asked for.
function fakeFetch(fail = false) {
  const asked = [];
  globalThis.fetch = async url => {
    asked.push(url);
    if (fail && url.includes('api.fifa.com')) return { ok: false, status: 503, json: async () => ({}) };
    const body = url.includes('/standing') ? fifa('standing') : url.includes('api.fifa.com') ? fifa('season') : { children: [{ standings: { entries: [] } }] };
    return { ok: true, status: 200, json: async () => body };
  };
  return asked;
}

test('I1, I11: competitions route to their own provider, and a FIFA failure never touches ESPN', async () => {
  assert.equal(providers.providerOf('isr.1'), 'fifa');
  assert.equal(providers.providerOf('eng.1'), 'espn');
  assert.equal(providers.sourceName('isr.1'), 'FIFA');
  let asked = fakeFetch();
  const rows = await providers.fetchStandings('isr.1');
  assert.equal(rows.length, 14);
  assert.ok(asked.every(u => u.startsWith('https://api.fifa.com/api/v3/')), asked.join(' '));
  asked = fakeFetch(true);
  await assert.rejects(providers.fetchStandings('isr.1'));
  assert.deepEqual(await providers.fetchStandings('eng.1'), []);
  assert.ok(asked.some(u => u.includes('espn.com')));
  const last = providers.failedRequests().at(-1);
  assert.deepEqual([last.what, last.status], ['fifa isr.1 table', 503], 'labelled in the app\'s own terms, no address');
  assert.equal(await providers.fetchTeamStats('isr.1', 2026, 'fifa-1882973'), null);
});

test('I7: a club\'s fixtures and results come from the season', async () => {
  fakeFetch();
  const done = await providers.fetchTeamSchedule('fifa-1882973', false);
  const next = await providers.fetchTeamSchedule('fifa-1882973', true);
  assert.equal(done.team.name, 'Maccabi Haifa');
  assert.equal(done.matches.length + next.matches.length, 26);
  assert.ok(done.matches.every(m => m.state === 'post') && next.matches.every(m => m.state === 'pre'));
});

test('I10: the league is local in Hebrew or in Israel\'s time zone; search finds its clubs in English and Hebrew', async () => {
  assert.equal(isLocal(ISR, 'he', 'Europe/London'), true);
  assert.equal(isLocal(ISR, 'en', 'Asia/Jerusalem'), true);
  assert.equal(isLocal(ISR, 'en', 'Europe/London'), false);
  await setLang('en');
  assert.deepEqual(findTeams('maccabi h', fold).map(x => x.name), ['Maccabi Haifa']);
  assert.deepEqual(findTeams('MHA', fold).map(x => x.id), ['fifa-1882973']);
  assert.equal(findTeams('m', fold).length, 0, 'two letters at least');
  await setLang('he');
  assert.deepEqual(findTeams('מכבי חיפה', fold).map(x => x.en), ['Maccabi Haifa']);
  assert.equal(findTeams('maccabi haifa', fold)[0].name, 'מכבי חיפה');
  await setLang('en');
});

test('I11: the FIFA change detector passes on the saved responses', async () => {
  const { ENDPOINTS } = await import('../scripts/fifa-check.mjs');
  for (const e of ENDPOINTS) assert.deepEqual(e.check(fifa(e.file.replace('.json', ''))), [], e.file);
  assert.notDeepEqual(ENDPOINTS[1].check({ Results: [] }), []);
});

test('I12: the recorded match reads as half time, then second half, then full time', () => {
  const ht = toMatch(fifa('match-halftime'), 'isr.1'), live = toMatch(fifa('match-live'), 'isr.1');
  assert.deepEqual([ht.state, ht.phase, ht.status], ['in', 'halftime', 'HT']);
  assert.deepEqual([live.state, live.phase, live.clock, live.home.score, live.away.score], ['in', 'live', "50'", 0, 3]);
  assert.equal(parseMatch(fifa('match-live'), 'isr.1').events.filter(e => e.kind === 'goal').length, 3);
  const ft = fifa('day-fulltime').Results.map(r => toMatch(r, 'isr.1'));
  assert.deepEqual(ft.map(m => [m.state, m.status]), [['post', 'FT'], ['post', 'FT']]);
});

test('I12: today\'s results FIFA\'s table has not counted yet are added to it', async () => {
  // Tonight's two results, uncounted (as FIFA's table was for 55 minutes and more after full time), then counted.
  const day = fifa('day-fulltime'), tonight = new Set(day.Results.map(m => m.IdMatch));
  const standing = scored => { const j = fifa('standing'); for (const r of j.Results) for (const x of r.MatchResults) if (tonight.has(x.IdMatch)) x.HomeTeamScore = scored ? 0 : null; return j; };
  const table = async scored => { globalThis.fetch = async url => ({ ok: true, status: 200, json: async () => (url.includes('/standing') ? standing(scored) : day) }); return providers.fetchStandings('isr.1'); };
  const before = Object.fromEntries(fifa('standing').Results.map(r => ['fifa-' + r.IdTeam, r]));
  const rows = await table(false), row = id => rows.find(r => r.teamId === 'fifa-' + id);
  const gained = id => [row(id).played - before['fifa-' + id].Played, row(id).points - before['fifa-' + id].Points];
  assert.deepEqual(gained(1885521), [1, 3], 'Beitar won 1-0 at home');
  assert.deepEqual(gained(1885526), [1, 0]);
  assert.deepEqual(gained(1903435), [1, 3], 'Beer Sheva won 3-1 away');
  assert.deepEqual(gained(1885524), [1, 0]);
  assert.ok(rows.every(r => !r.live), 'finished results are not marked live');
  assert.deepEqual(rows.map(r => r.rank), rows.map((_, i) => i + 1));
  const counted = await table(true);
  assert.ok(counted.every(r => r.played === before[r.teamId].Played), 'nothing added twice once FIFA counts them');
});
