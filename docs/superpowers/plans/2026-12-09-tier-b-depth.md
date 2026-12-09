# Tier B Implementation Plan

> Executed inline (superpowers:executing-plans) during the unattended roadmap run.

**Goal:** match preview, commentary, team pages (step 2); shot map, pitch lineups, better tables (step 3); player pages, brackets, momentum (step 5).
**Architecture:** new parsers live only in `app/providers/espn.js`; views get plain model objects. Pure helpers (form chips, shot classification, pitch positions, momentum) are exported and Node-tested; rendering is checked in the fixtures browser harness.
**Spec:** `docs/superpowers/specs/2026-12-09-tier-b-depth.md`

## Step 2
### B1+B5: summary extensions
- `parseSummary` adds `form` (`[{teamId, results: [{result, score, opponent, date, comp}]}]`), `venue` (`{name, city}|null`), `commentary` (`[{minute, text}]`, newest first).
- `toMatch` adds `ko` (`{round, leg, aggregate: [home, away]|null, note}|null`) from `leg`, `series`, `aggregateScore`, `notes`.
- Tests: Viking–Feyenoord summary (form W/D/L, venue Viking Stadion, 135 commentary lines), upcoming Fulham–Brentford (form, no commentary), knockout scoreboards 11 and 17 Mar 2026 (1st leg; 2nd leg aggregate 3–1 with note).
### B6: team pages
- `parseTeamSchedule(json)` → `{team, matches}` (scores may be objects); `parseRoster(json)` → `{coach, players}`; fetchers for schedule, fixtures and roster.
- Router: `#/team/{slug}/{id}` and `/squad`; match and team routes accept any well-formed slug (team schedules link to cups and friendlies).
- Tests against `team-all-359-*.json` and `team-eng.1-359-roster.json`.

## Step 3
- B3: `shotsFrom(summary)` → `[{teamId, x, y, outcome, minute, player}]`; tests on the Viking–Feyenoord summary.
- B2: `pitchSlots(formation, count)` → slot coordinates; player `stats` parsed into `lineups[].starters[].stats`.
- B8: `parseStandings` keeps `note` (zone) and season; `?season=` fetch; form column; live table from live scores.

## Step 5
- B7 player pages; B9 brackets from knockout scoreboards; B4 momentum from play positions.

## Verification
`npm test` (all), fixtures browser harness at 375 px light and dark, deploy check after merge.
