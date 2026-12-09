# Roadmap 2, step 6 plan

Spec: `docs/superpowers/specs/2026-12-09-r2-6-rivals-archive.md`. Tests: `tests/r2-rivals.test.js`.

1. Save `team-all-359-schedule-2025.json`, then check `?season=2024` for one team per competition.
2. RED tests:
   - `headToHead`: Arsenal v Man City over two seasons, 5 meetings, 1-2-2, 7-7.
   - `runIn`.
   - `rivalIds` on `standings-eng.1.json`.
   - Team `league` stored.
   - `pastSeasons`, and the `seasons` route.
3. GREEN: `lib/team.js`, prefs `league`, router, and a season parameter for `fetchTeamSchedule`.
4. Views: `h2hView` and `runInView` in `teamparts.js`; the hub; the rival tag in `matches.js` (`loadRivals` alongside `fetchDay`); the team Seasons tab. Hebrew.
5. Browser check: rival tag for Man City's rivals, hub sections, Seasons tab (after fixing an unflattened list).
