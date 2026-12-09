# Roadmap 2, step 1 plan

Spec: `docs/superpowers/specs/2026-12-09-r2-1-fixes-schedule.md`. Tests: `tests/r2-schedule.test.js`, `tests/sw.test.js`, `tests/depth.test.js`, `tests/router.test.js`.

1. **X1.** RED: `parseRoster` has no `coach` key, and `team.js` has no "Coach". GREEN: remove both.
2. **X2.**
   - RED: in the sw test, a cached file with ETag `a` is refreshed with ETag `b`, and after the put resolves every client receives `{type:'updated'}`. With the same ETag, no message.
   - RED: `updateAction({startedAt, interacted, now})` returns `'reload'` within 10 s without interaction, else `'bar'`.
   - GREEN: a `pending` counter in `sw.js` and `lib/update.js`. Wire it in `app.js`, show the bar in `#toasts`, and bump CACHE.
3. **G12 data.**
   - RED: `parseCurrent` gives `{day:'20261212', rounds:[]}` for eng.1 and six rounds for uefa.champions. `monthTtl` gives day, table or stats by month. `groupByDay` groups the fra.1 month into local days in date order. `roundOf(date, rounds)` gives "League Phase".
   - GREEN: `espn.js` gets `parseCurrent` and `fetchCurrent`; `lib/day.js` gets `monthTtl`, `addMonths` and `groupByDay`.
4. **G12 view.**
   - Router: `matches` is the first and default competition tab, with an optional YYYYMM segment; `href.competition(slug, tab, month)`. RED first in `router.test.js`.
   - `views/schedule.js` gets `renderSchedule(body, route, shell, isLive)`; `competitions.js` mounts it. Strings go in `he.js`.
5. Update README features, then run the full suite and a browser check of the Matches tab (LTR and RTL) through the harness.
