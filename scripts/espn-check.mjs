#!/usr/bin/env node
// ESPN change detector. Run from a home connection (ESPN refuses datacenter and headless traffic):
//   npm run check-espn                      check every endpoint the app uses, exit 1 on a problem
//   npm run check-espn -- --update          also refresh the saved fixtures in tests/fixtures/espn/
// For each endpoint it runs the app's own parser on a fresh response and checks the result makes sense,
// then lists fields that existed in the saved fixture but are gone now.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  parseScoreboard, parseStandings, parseSummary, parseStatistics, parseTeamSchedule, parseRoster,
  parseLeagues, parseAthlete, parsePlayerOverview,
} from '../app/providers/espn.js';

// Every key path in a JSON value; array items are merged under "[]", so lengths don't matter.
function paths(value, prefix = '', out = new Set()) {
  if (Array.isArray(value)) value.forEach(v => paths(v, prefix + '[]', out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      const p = prefix ? `${prefix}.${k}` : k;
      out.add(p);
      paths(v, p, out);
    }
  }
  return out;
}

// Fields present before and missing now (additions are fine).
export function shapeDiff(before, now) {
  const have = paths(now);
  return [...paths(before)].filter(p => !have.has(p)).sort();
}

const need = (ok, msg) => (ok ? [] : [msg]);

// Sanity checks on what the app's parsers make of a response; an empty list means fine.
export const CHECKS = {
  scoreboard: json => {
    const ms = parseScoreboard(json, 'x');
    return [
      ...need(Array.isArray(json?.events), 'no events list'),
      ...ms.flatMap(m => need(m.id && m.home.name && m.away.name && ['pre', 'in', 'post'].includes(m.state), `match ${m.id || '?'} lost its id, teams or state`)),
    ];
  },
  standings: json => {
    const rows = parseStandings(json);
    return [...need(rows.length > 0, 'no table rows'), ...rows.flatMap(r => need(r.team && Number.isFinite(r.points) && r.rank > 0, `row ${r.rank} incomplete`))];
  },
  summary: json => {
    const d = parseSummary(json, 'x');
    return [...need(d.match.id && d.match.home.name && d.match.away.name, 'match header missing'), ...need(Array.isArray(d.form), 'form missing')];
  },
  statistics: json => {
    const { scorers, assists } = parseStatistics(json);
    return [...need(scorers.length > 0, 'no scorers'), ...need(assists.length > 0, 'no assists'), ...need(scorers.every(s => s.name), 'scorer without a name')];
  },
  schedule: json => {
    const { team, matches } = parseTeamSchedule(json);
    return [...need(team?.id, 'team missing'), ...need(matches.length > 0, 'no matches'), ...matches.flatMap(m => need(m.slug, `match ${m.id} without a competition`))];
  },
  roster: json => {
    const { players } = parseRoster(json);
    return [...need(players.length > 10, 'squad too small'), ...need(players.every(p => p.name), 'player without a name')];
  },
  leagues: json => need(parseLeagues(json).length > 100, 'competition catalogue shrank below 100'),
  athlete: json => need(parseAthlete(json)?.name, 'player profile missing'),
  overview: json => {
    const o = parsePlayerOverview(json);
    return need(Array.isArray(o.seasons) && Array.isArray(o.games), 'overview shape changed');
  },
};

async function main() {
  const update = process.argv.includes('--update');
  const list = JSON.parse(readFileSync(new URL('./espn-fixtures.json', import.meta.url), 'utf8'));
  const dir = new URL('../tests/fixtures/espn/', import.meta.url);
  let failed = 0;
  for (const { file, url, check } of list) {
    let json;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      json = await res.json();
    } catch (e) {
      failed++;
      console.log(`FAIL  ${file}: ${e.message}`);
      continue;
    }
    const problems = CHECKS[check](json);
    const gone = shapeDiff(JSON.parse(readFileSync(new URL(file, dir), 'utf8')), json);
    if (problems.length) { failed++; console.log(`FAIL  ${file}: ${problems.slice(0, 5).join('; ')}`); }
    else console.log(`ok    ${file}${gone.length ? `  (${gone.length} fields no longer present, e.g. ${gone.slice(0, 3).join(', ')})` : ''}`);
    if (update && !problems.length) writeFileSync(new URL(file, dir), JSON.stringify(json));
  }
  console.log(failed ? `\n${failed} endpoint(s) need attention.` : '\nAll endpoints look as expected.');
  process.exitCode = failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
