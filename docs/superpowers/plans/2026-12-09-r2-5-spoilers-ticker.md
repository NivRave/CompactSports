# Roadmap 2, step 5 plan

Spec: `docs/superpowers/specs/2026-12-09-r2-5-spoilers-ticker.md`. Tests: `tests/r2-ticker.test.js`.

1. RED tests:
   - `spoilerHidden` for each mode, with before-kick-off and revealed cases.
   - `minuteOf` with stoppage time.
   - `tickerFeed` on `scoreboard-uefa.champions-20261208.json`: every goal on the board is in the feed, newest first.
   - `bigList`.
   - The `#/ticker` and `#/big` routes.
2. GREEN: `lib/spoilers.js`, `lib/ticker.js`, prefs `spoilers`, router.
3. Views:
   - `matches.js`: `fetchDay` extracted, spoiler-aware rows, the ticker button.
   - Spoiler handling in team rows, the match page gate, alerts, the floating scoreboard and the away strip.
   - `views/ticker.js`, `views/big.js`, the Settings choice, Hebrew.
4. The M3 untranslated-text check was narrowed to bare literals passed as an element's text (it flagged `spoilers !== 'off')`).
5. Browser check, desktop and phone width, with a live fixture as today's scoreboard.
