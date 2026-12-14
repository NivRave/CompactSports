#!/usr/bin/env node
// FIFA change detector (I11), like espn-check.mjs: runs the app's own FIFA parsers on fresh responses for the
// competitions in config.js, and lists fields that the saved fixtures had and the fresh responses lack.
//   npm run check-fifa              exit 1 if an endpoint changed shape or broke
//   npm run check-fifa -- --update  also refresh the saved fixtures in tests/fixtures/fifa/
// FIFA answered plain Node and a headless browser on 14 Dec 2026, so unlike check-espn this can run anywhere.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { shapeDiff } from './espn-check.mjs';
import { FIFA_COMPETITIONS } from '../app/config.js';
import { toMatch, parseStanding, parseMatch } from '../app/providers/fifa.js';

const need = (ok, msg) => (ok ? [] : [msg]);
const { slug, fifa: c } = FIFA_COMPETITIONS[0];
const API = 'https://api.fifa.com/api/v3/';
export const ENDPOINTS = [
  { file: 'season.json', path: `calendar/matches?idCompetition=${c.competition}&from=${c.from}T00:00:00Z&to=${c.to}T00:00:00Z&count=500&language=en`,
    check: j => { const ms = (j?.Results ?? []).map(r => toMatch(r, slug)); return [...need(ms.length > 100, 'fewer than 100 matches'), ...ms.flatMap(m => need(m.id && m.home.name && m.away.name && m.date, `match ${m.id || '?'} lost its id, teams or date`))]; } },
  { file: 'standing.json', path: `calendar/${c.competition}/${c.season}/${c.stage}/standing?language=en&count=50`,
    check: j => { const rows = parseStanding(j); return [...need(rows.length === 14, `${rows.length} table rows, not 14`), ...rows.flatMap(r => need(r.team && r.rank > 0 && Number.isFinite(r.points), `row ${r.rank} incomplete`))]; } },
  { file: 'match-finished.json', path: `live/football/${c.competition}/${c.season}/${c.stage}/8k8u1bqwoqegexgt5l8m46784?language=en`,
    check: j => { const d = parseMatch(j, slug); return [...need(d.match.home.name && d.match.state === 'post', 'match header missing'), ...need(d.lineups.length === 2 && d.lineups.every(l => l.starters.length === 11), 'line-ups missing'), ...need(d.events.some(e => e.kind === 'goal' && e.players[0]), 'goals lost their scorers')]; } },
];

async function main() {
  const update = process.argv.includes('--update'), dir = new URL('../tests/fixtures/fifa/', import.meta.url);
  let failed = 0;
  for (const { file, path, check } of ENDPOINTS) {
    let json;
    try {
      const res = await fetch(API + path);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      json = await res.json();
    } catch (e) { failed++; console.log(`FAIL  ${file}: ${e.message}`); continue; }
    const problems = check(json), gone = shapeDiff(JSON.parse(readFileSync(new URL(file, dir), 'utf8')), json);
    if (problems.length) { failed++; console.log(`FAIL  ${file}: ${problems.slice(0, 5).join('; ')}`); }
    else console.log(`ok    ${file}${gone.length ? `  (${gone.length} fields no longer present, e.g. ${gone.slice(0, 3).join(', ')})` : ''}`);
    if (update && !problems.length) writeFileSync(new URL(file, dir), JSON.stringify(json));
  }
  console.log(failed ? `\n${failed} endpoint(s) need attention.` : '\nAll endpoints look as expected.');
  process.exitCode = failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
