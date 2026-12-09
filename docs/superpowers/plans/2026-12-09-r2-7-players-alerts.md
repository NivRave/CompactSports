# Roadmap 2, step 7 plan

Spec: `docs/superpowers/specs/2026-12-09-r2-7-players-alerts.md`. Tests: `tests/r2-players.test.js`.

1. RED tests:
   - prefs `players` and `togglePlayer`.
   - `scorer`.
   - `buildFilter` and `shouldNotify` for a followed player's goal.
   - `kickoffMoves`: a baseline, then a move.
   - `preMatchChanges`: hour and moved, each once.
   - The relay sends lineups once, with one summary request.
   - `recapLines` on `summary-eng.1-401879212.json`.
2. GREEN: prefs, `lib/alerts.js`, `lib/push.js` (new events and labels, and the kick-off time in the subscriber's time zone), the relay (`fetchSummary` injectable, the pre-match pass), `lib/share.js`.
3. Views:
   - Player star; lineup marks; the hub's followed players.
   - Alerts for player goals; a `notice` for kick-off moves on Matches.
   - Recap on the Events tab and `shareCard(m, recap)`.
   - Push event labels in Settings; Hebrew.
4. README and relay README. Browser check.
