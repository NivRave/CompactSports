# Roadmap 2, step 4 plan

Spec: `docs/superpowers/specs/2026-12-09-r2-4-colours-stats.md`. Tests: `tests/r2-team.test.js`.

1. Save `team-stats-eng.1-359.json` (core API) and check the endpoint for all eight competitions.
2. RED tests:
   - `THEMES` match tokens.css.
   - `teamAccent` per theme with an alternate.
   - prefs `teamColours` and stored colours.
   - `parseTeamStats` and `teamStatGroups` (Goals 21 / 1.5, Possession 59%, Pass accuracy 86%, no draws or save %).
   - `squadLeaders` and `sortSquad`.
   - `awayResults`.
   - the `stats` team route.
3. GREEN:
   - `lib/colour.js`, prefs.
   - `espn.js`: `parseTeamStats`, `fetchTeamStats`, and the schedule season.
   - `lib/team.js`, router.
4. Views:
   - `app.js`: `teamLook`, and the last-seen tracking.
   - Settings switch; the hub refreshes the stored team.
   - Team Stats tab and Squad leaders and sort.
   - The Matches away strip, `lib/visit.js`, Hebrew strings.
5. Update the three older shape tests for the new fields. Browser check.
