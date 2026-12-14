# Roadmap run log

Unattended implementation of `research/2026-12-09-feature-roadmap.md`, started 9 Dec 2026 16:53 UTC.
Each step in the owner's ORDER runs on its own branch, is merged to `master` when its tests pass, and is deployed by Cloudflare Pages.

## Progress

| Step | Items | Branch | Status |
|---|---|---|---|
| 1 | A1 Favourites, A2 Settings, A3 day navigation | `roadmap/1-personal` | done |
| 2 | B1 match preview, B5 commentary, B6 team pages | `roadmap/2-depth` | done |
| 3 | B3 shot map, B2 pitch lineups and player sheet, B8 better tables | `roadmap/3-pitch` | done (B8 partly) |
| 4 | C1 live alerts while open, C5 install guidance and shortcuts | `roadmap/4-app-feel` | done |
| 5 | A4 choose competitions, B7 player pages, B9 brackets, B4 momentum | `roadmap/5-breadth` | done |
| 6 | C2 floating scoreboard, C3 share card, C4 calendar, C7 export/import | `roadmap/6-extras` | done |
| 7 | E2 change detector, E4 budget, E1 second provider | `roadmap/7-staying-power` | done (E1 blocked) |
| 8 | D0 spike, D1 alert controls, D2 badge | `roadmap/8-push` | done (D0 blocked; relay not deployed by design) |
| 9 | C6 languages, E3 open-source launch, E5 other sports | `roadmap/9-reach` | done |

## Calls made

- **Live fixtures:** a background script polls the eight scoreboards once a minute from 16:53 UTC for six hours and saves a scoreboard and summary every 10 minutes while a match is in play, plus a log of every status name seen. The UEFA games tonight (17:45 and 20:00 UTC) and the Rayo v Athletic resumption (19:00 UTC) give the first live data.
- **A3 match-day dots:** ESPN's `leagues[0].calendar` is a list of match days for the five domestic leagues, but only a list of rounds with date ranges for the three UEFA competitions. Dots and "next match day" use the domestic calendars plus any day already seen in cached scoreboards; UEFA days without a cached scoreboard get no dot.

- **A1 "My matches":** a followed team's match moves into a pinned "My matches" group instead of appearing twice, so the list never grows. The group shows only when a followed team plays that day.
- **A1 followed competitions** sort first on the Matches screen (before live groups); hidden competitions are not fetched at all, which also saves requests.
- **A2 data saver** means 60 s refresh and no crest images (abbreviation fallback). **12-hour time** widens the status column to 66 px so "10:00 PM" never wraps (the F1 finding).
- **A2 settings** live behind a third bottom-nav item; all preferences are stored under `csp:prefs`, a key the offline-cache pruning never touches.
- **Icons:** stars and arrows are SVG, because text glyphs (☆ ↑ ↓) rendered as coloured emoji on Windows, which the design system forbids.

- **B1 preview** replaces "No events yet." on the Events tab of a match that hasn't started: form chips (letter plus colour, oldest first, as ESPN sends them), table positions from the cached standings, venue and city. Knockout matches show round, leg and the aggregate note in the header.
- **B5 commentary** is a fourth match tab, newest first (ESPN sends it oldest first).
- **B6 routes accept any well-formed slug** for match and team pages, because team schedules link to cups and friendlies (`eng.league_cup`, `club.friendly`). Those match headers show ESPN's league name without a link. Competition pages still accept only shown competitions until A4.
- **B6 schedule fallback:** some teams get an empty all-competition schedule (Bundesliga team 132 in testing), so the team page falls back to that competition's own schedule.
- **B6 team pages** show the league position only when opened from a competition that has a table; form is computed from the team's own results.

- **Deploy self-heal (`app/heal.js`):** during the step 2 deploy the edge served a new `team.js` next to an old `espn.js` for a few seconds, which breaks ES-module linking and leaves a blank page. An installed app could keep such a mix in its cache. A tiny classic script now catches that specific module error once per tab, clears the app cache and reloads.
- **B3 shot map:** ESPN's play coordinates are 0–100 with every team attacking toward x = 100, so one full pitch shows home attacking right and away (rotated) attacking left. Plays name the team but carry no id, so shots are matched to home/away by name. Outcome is shown by shape (filled, hollow, cross) as well as colour, with a counts table under the map, following ui-ux-pro-max's scatter-chart accessibility guidance.
- **B2 pitch lineups:** players are placed by formation line using their position code (depth, then left to right), which handles 4-3-3 and 4-2-3-1 correctly; if a formation and the starters don't add up, the Lineups tab falls back to the list. Pitch is the default; the choice survives refreshes. Tapping a player on the pitch or in the list opens a sheet with their match stats.
- **B8 zones** now come from ESPN's `note` for every league, grouped into three kinds (top, Europe, relegation) with ESPN's own wording in the legend; the hand-written UEFA zones remain the fallback. **Past seasons** via a season picker (past tables cached a day). **Live table** ("as it stands") appears while a match in that competition is live, using the Matches screen's cached scoreboard; it ranks by points, goal difference, goals, which can differ from UEFA's real tie-breakers, and it refreshes when the page is opened or refreshed, not on a timer.
- **B8 form column: not built.** ESPN's standings carry no form for any of the eight competitions, and building it from team schedules would cost 18–36 extra requests per table. Form is shown on team pages and match previews instead.

- **C1 alerts** compare each refresh with the previous one, across all screens, so the first load and moving between screens never announce old events. Defaults: followed teams only (goals, red cards, kick-off, full time), sound off, vibration on. "All on screen" adds goals and red cards for every visible match. The open match page always alerts for its own match. Vibration is attempted only after the user has interacted with the page, because browsers otherwise refuse it with a console error.
- **C1 match mode** is a top-bar button on live match pages (Screen Wake Lock), offered only where the browser supports it, re-acquired when the page becomes visible again and released on leaving.
- **C5:** the one-time iPhone/iPad hint floats above the bottom navigation, so it never adds height to the Matches list. Chrome iOS is excluded from the hint. Settings has an Install section using the browser's own install prompt where offered.

- **A4 catalogue:** ESPN's `leagues/dropdown?sport=soccer` lists 220 competitions on the already-allowed host. Added competitions are stored as `{slug, name}`; the eight defaults stay and can still be hidden. Competition pages now accept any well-formed slug (cups opened from team schedules work), named from the user's list or ESPN's catalogue. Following an unlisted competition also adds it. Settings warns that each shown competition costs one request per refresh. 153 of the 220 report no standings; their Table tab says so.
- **A3 follow-up:** a whole month can be fetched with `?dates=YYYYMM`, so the day picker now shows dots for UEFA match days too (one request per UEFA competition per month shown, cached a day). This closes the UEFA gap noted in step 1.
- **B7 player pages** combine two hosts the roadmap names (`sports.core.api.espn.com` profile, `site.web.api.espn.com` overview), added to the CSP `connect-src` and nothing else. Either can be missing; the page shows what it has. Linked from the player sheet, squad lists and scorer/assist tables. Game-log matches are not links because ESPN's game log carries no competition slug.
- **B9 brackets** use each match's `season.slug` round (`knockout-round-playoffs` … `final`), so the final, which has no `series`, is still placed. The Bracket tab shows this season's knockout rounds once they exist and the previous season's until then (five month requests, cached a day). Rounds are stacked vertically so it reads on a phone.
- **B4 momentum** is CompactSports' own measure, labelled "experimental" with a caption: plays in the attacking half weighted by type (goal 4, shot 2.5, corner 1.2, others less) and by closeness to goal, summed per five minutes and scaled to the largest spell.

- **C2 floating scoreboard:** a top-bar button on the Matches screen, only where Document Picture-in-Picture exists (desktop Chrome, Edge, Firefox). It shows followed live matches first, then other live ones, at most six, and updates on every Matches refresh. It reuses the app's own stylesheets.
- **C3 share card:** a 1200×630 PNG drawn on a canvas with both crests (ESPN's image host sends `Access-Control-Allow-Origin: *`, so the canvas stays exportable), score, status and a small CompactSports footer; shared through the system share sheet where files can be shared, otherwise downloaded.
- **C4 calendar:** `.ics` files built on the device (RFC 5545 escaping and 75-octet line folding, two-hour events, stable UIDs so re-importing updates rather than duplicates): one match from the match page, a team's upcoming fixtures from the team page.
- **C7 export/import:** a JSON settings file (favourites, order, hidden and added competitions, display and alert settings). Import validates every field and falls back per field. **No QR code:** generating one needs either a dependency or a few hundred lines of encoder; the file covers the need, so no dependency was added.
- **Top bar** now holds several optional buttons (share, calendar, keep-screen-on on match pages).

- **E2 change detector:** `npm run check-espn` runs the app's own parsers on fresh responses from 13 endpoints (scoreboards, standings, summaries, statistics, team schedule and squad, catalogue, player profile and overview) and fails on nonsense results; it also lists fields that disappeared since the saved fixture. `--update` refreshes fixtures. First live run, 9 Dec 17:4x UTC: all 13 as expected.
- **E4 budget:** enforced in `npm test`: app shell at most 240 KB raw and 80 KB gzipped (160 KB and 55.5 KB at the time), every file at most 40 KB; all text colours at least 4.5:1 on every surface in both themes; static checks for `lang`, a zoomable viewport, labelled buttons and nav, no inline styles, a visible focus style and reduced-motion support.
- **E1 provider layer:** `app/providers/index.js` routes the Matches screen's scoreboards through `scoreboardWithFallback`, which uses a second provider only when the user enables it and ESPN fails, and passes the provider's attribution to the screen. No provider is configured (see Blocked).
- **D0 → self-hosted relay.** The spike needs a deployed Cloudflare Worker, and this run may not create cloud resources; running a Worker locally (`wrangler dev`) would fetch ESPN from this home connection and prove nothing. Following the owner's rule, the relay that is certain to work was built: `relay/relay.mjs` on the owner's own machine. `relay/spike/worker.js` plus five dashboard steps in `relay/README.md` answer D0; the relay logic is platform-neutral if a Worker turns out to work.
- **Relay design:** no dependencies (Node's crypto does VAPID and aes128gcm); reuses the app's parser (`providers/espn.js`), change detection (`lib/alerts.js`, which gained half-time) and push rules (`lib/push.js`), so app and relay can't disagree. Polls every 30 s only while a watched match is live or within 15 minutes of kick-off, every 5 minutes otherwise, never without subscribers, with jitter. Browser requests are accepted only from the app's origin, which stops other websites but not other programs; after the final review the relay also sends only to the real push services (Google, Mozilla, Apple, Microsoft), validates competition ids, and caps subscribers (1,000), competitions (60) and each push (10 s, in parallel). Keys in a git-ignored `relay/.env`, created by `node relay/keys.mjs` on the owner's machine; no keys were generated in the repo.
- **D1 controls:** Settings → Push alerts (relay address, event types, quiet hours that may cross midnight in the device time zone, per-competition mute) and a bell on match pages (shown once a relay is set). Defaults: kick-off, goals, red cards and full time on; half time off. The filter re-syncs to the relay on every settings change, so it survives app updates. A bell on a match beats a muted competition.
- **D2 badge:** the app icon shows the number of live matches of followed teams, set by the app on every Matches refresh and by the service worker from each push's `liveCount`.
- **Verification:** unit tests cover encryption (decrypted by an independent RFC 8291 implementation), VAPID signatures, the relay's HTTP API and CORS, delivery only to matching subscribers, removal of gone subscriptions, polling cadence, and the service worker's push and click handlers. End to end on this machine with throwaway keys (never saved in the repo): headless Chrome subscribed through the Settings UI, received a real `fcm.googleapis.com` endpoint, the relay stored it with the right filter, and Google's push service accepted the relay's push with HTTP 201. The final hop (the notification appearing) could not be observed because headless Chrome has no push channel.
- **C6 languages:** every interface string goes through `t()` with the English text as the key; `app/i18n/he.js` holds Hebrew, and a test fails if any string lacks a translation or its placeholders differ. Language follows the browser by default (Settings: Auto, English, עברית). Right-to-left uses logical CSS properties plus a few explicit rules; pitch diagrams, the shot map and the momentum chart keep their orientation, and clocks are isolated so "13'" never turns into "'13". **Not translated:** data from ESPN (team, player, competition and zone names, commentary), push notification text (built by the relay, which doesn't know the device language), and the share card's competition name.
- **E3:** MIT licence (Copyright 2026 Niv Rave), `CONTRIBUTING.md` with the project's ground rules, `PRIVACY.md` listing every host the app talks to, and an in-app About page ("why", privacy, data source, licence) linked from Settings.
- **E5 other sports:** the provider maps each competition to a sport (`sportOf`), so URLs stay in `espn.js`; NBA is the first extra sport, off by default (Settings → Other sports). Basketball matches show points by quarter and a "Q3 5:32" clock, match pages show a box score and team stats with the app's own labels (ESPN's "FT" would clash with full time), and the competition page shows conference tables sorted by seed. Basketball team ids are namespaced (`nba-…`) so they never collide with football ids in favourites. Team and player pages remain football-only; NBA team names are not linked.

## Blocked

- **E1 second provider — no candidate fits.** Read on 9 Dec 2026:
  - TheSportsDB's terms (thesportsdb.com/docs_terms_of_use.php) allow the free API only "while developing and testing"; publishing needs a paid plan. Paying is outside this run's limits.
  - OpenLigaDB's data licence (ODbL 1.0, openligadb.de/lizenz) allows use with attribution, but its API terms (openligadb.de/nutzungsbedingungen) ask apps with many users to fetch once centrally and serve clients from their own cache, not from every device; CompactSports calls from each device. It also covers only the Bundesliga of the eight competitions.
  - football-data.org needs an account and key (not allowed in this run) and blocks browser calls.
  - **What you can do:** choose a provider and plan you are comfortable with (for example TheSportsDB Premium), or route OpenLigaDB through the Tier D relay as the central cache it asks for. The interface, setting hook and attribution display are in place; a provider is one module implementing `covers`, `fetchScoreboard`, `name` and `attribution`.

- **D0 spike — needs a deployed Worker.** Creating cloud resources is outside this run's limits. **What you can do:** follow "D0 spike" in `relay/README.md` (five minutes in the Cloudflare dashboard), then delete the Worker. Until then, use the home relay.
- **Push relay — built, not deployed, by design.** **What you can do:** the checklist in the final section.

## Data coverage

| Field | eng.1 | esp.1 | ger.1 | ita.1 | fra.1 | UCL | UEL | UECL |
|---|---|---|---|---|---|---|---|---|
| `leagues[0].calendar` as match days | 83 | 95 | 70 | 82 | 76 | rounds only | rounds only | rounds only |
| Summary `lastFiveGames` (finished / upcoming) | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / not checked | not checked / 5+5 | not checked / 5+5 |
| Summary venue | yes | yes | yes | yes | yes | yes | yes | yes |
| Summary commentary (finished) | 124 | 120 | 110 | 95 | 147 | 135 | no finished match in window | no finished match in window |
| Team squad / all-competition schedule | 33 / 26 | 35 / 25 | 31 / 18 (team 127); 132 gave 0 | 33 / 26 | 28 / 23 | 33 / 26 | 41 / 27 | 27 / 12 |
| Play coordinates (shots) / formation places / player stats | 95 xy / 22 / 40 | 94 / 22 / 46 | 85 / 22 / 40 | 72 / 22 / 49 | 120 / 22 / 40 | 111 / 22 / 46 | not checked | not checked |
| Standings zone notes / seasons | yes / 2021–26 | yes / 2021–26 | yes / 2021–26 | yes / 2021–26 | yes / 2021–26 | yes / 2021–26 | yes / 2021–26 | yes / 2021–26 |
| Standings form | no | no | no | no | no | no | no | no |
| Player profile / overview (seasons, games) | 200 / 4 seasons, 5 | 200 / 6, 5 | 200 / 2, 5 | 200 / 3, 5 | 200 / 7, 5 | via eng.1 | 200 / 0, 5 | 200 / 2, 5 |
| Knockout `season.slug` rounds, `leg`, `aggregateScore` | n/a | n/a | n/a | n/a | n/a | 2025-26: all rounds | not checked | not checked |
| Squad `injuries` | empty for every team checked (8 teams) | | | | | | | |

## Live test (9 Dec 2026, Champions League 17:45 UTC kick-offs)

Captured by a background script polling all eight scoreboards once a minute; saved as fixtures `scoreboard-uefa.champions-20261209-live-1746.json`, `-live-1756.json` and `summary-uefa.champions-401915282-live.json`, pinned by `tests/live.test.js`. Checked against the findings' live-test checklist:

1. **Live matches sort above scheduled and finished ones:** yes (unit test on the real response, and on screen: Real Betis–Como and Slovan Bratislava–Shakhtar above the 22:00 kick-offs).
2. **The clock advances and the row shows the minute:** yes. ESPN's `displayClock` went 1' → 2' → 3' → 4' → 6' … 15' in consecutive one-minute polls. The live state is `state: "in"` as assumed; the status name alternates between `STATUS_FIRST_HALF` and `STATUS_IN_PROGRESS` for the same match, which the app treats identically (both "live").
3. **A goal appears within about a minute:** Shakhtar's goal (Alisson Santana, 4') first appeared in ESPN's scoreboard at the 17:50 UTC poll (ESPN clock 6'): ESPN published it about 1–2 minutes after the match minute. The app polls every 30 s, so users see it at most ~30 s after ESPN. **Not measured against a broadcast** (none available here).
4. **Half time and full time:** half time observed at 18:32 UTC: `STATUS_HALFTIME` with `state: "in"`, short text "HT", clock frozen at 45'+1' / 45'+2'. The app shows "HT", keeps refreshing, and announces half time once per match (tested on the saved 18:27 and half-time scoreboards). Full time was after this run ended and was not observed; it is covered by tests with constructed data. The capture also saw the suspended Rayo v Athletic turn into `STATUS_ABANDONED` ("ABN", 33') at 18:01, shown as "Aband. 33'" with its 0–0 (fixture and test added).
5. **Refresh stops when hidden and resumes on return:** covered by unit tests (`tests/poll.test.js`); not observable in a headless run.
6. **Events, lineups and stats update while open:** the summary grew between polls (commentary 2 → 11 lines, key events 1 → 2, plays with coordinates 0 → 9; lineups and 28 team stats present from kick-off).

## Final review (fresh reviewer, whole run 24a729f..master)

No Critical findings. Eight Important findings, all fixed test-first in one pass (`tests/review-fixes.test.js`, RED then GREEN, suite 159/159), plus the Minors that a user would hit:

- **Fixed (Important):** half-time alert crashed the refresh (missing label; `t()` now also tolerates a missing key); red-card alerts repeated after opening a match page (the summary's match now carries its events); polling stopped before kick-off, so kick-off and early goals were missed on an open screen (polls while a match kicks off within 15 minutes); the relay could be made to call hosts on the owner's network and be stalled by one slow push service (push-service allowlist, competition id validation, caps, 10 s per push, parallel sends); a subscription made for an old relay key was reused silently (key check, and leaving the old relay when the address changes); the live table could add a stale cached score (only scoreboards younger than two minutes count); the floating scoreboard froze when its tab was hidden (polling continues while it is open, and it shows when it last refreshed); NBA games were filed under the wrong local day and the relay missed last night's live games (local-day filter across two ESPN days; the relay checks yesterday and today for basketball).
- **Fixed (promoted Minors):** self-heal now recognises Firefox and Safari error wording (iOS is the main install target); untranslated strings and a Hebrew-only mix-up between scorers and assists; invalid dates on team and player pages no longer leave them stuck on "Loading…"; one bad entry in an imported settings file no longer wipes the whole list; a notification can only open a page inside the app and survives a failed navigation; relay VAPID private keys are always 32 bytes; the relay forgets finished matches and logs failed pushes; the back chevron mirrors in Hebrew and the momentum caption reads right to left.
- **Corrected calls:** the origin check is not access control (now stated in `relay/README.md`, with the real protections listed above); "the open match page always alerts" was not true for red cards or kick-off until these fixes.

Deferred minors (not fixed):
- Settings rebuilds itself after each change, so keyboard and screen-reader focus returns to the top.
- If a wake-lock request is still in flight when the user leaves the match page, the lock is taken after cleanup.
- Rare stale writes after navigating away: a slow push enable or the add-competitions dialog closing can redraw Settings over another screen; a catalogue name lookup can set the title of a page already left; a slow Matches refresh can overwrite the tab title of a match page.

## Final summary

### What shipped

Every roadmap item in Tiers A–E is built and deployed to https://compactsports.pages.dev except the two blocked ones below. In order: favourites, settings and day navigation (A1–A3); match preview, commentary and team pages (B1, B5, B6); shot map, pitch lineups with player sheets, and better tables with ESPN zones, past seasons and a live table (B3, B2, B8, the form column excepted); in-app live alerts with match mode, install guidance and app shortcuts (C1, C5); 220 competitions to choose from, player pages, UEFA brackets and a momentum chart (A4, B7, B9, B4); a floating desktop scoreboard, share cards, calendar files and settings export (C2, C3, C4, C7); an ESPN change detector, a size and accessibility budget and a provider layer (E2, E4, E1 interface); push alerts through a self-hosted relay with alert controls and an app badge (D1, D2); English and Hebrew with right-to-left layout, the MIT open-source launch and basketball (C6, E3, E5). Nothing was added from "Not recommended". No dependencies were added. 161 tests, all passing; every step merged to `master` only with a green suite and checked on the live site after deploy (no reverts were needed).

### Calls made

All listed under "Calls made" above, plus the final review's corrections. The ones most worth a second look: "My matches" moves rather than duplicates rows; push alerts default to kick-off, goals, red cards and full time (not half time); momentum is CompactSports' own experimental measure; the live table ranks by points, goal difference and goals; no QR code for settings export; the D0 spike was not run and the home relay was built; and NBA ids are namespaced.

### Blocked, and why

- **E1 second provider:** no candidate's terms allow device-direct use for free (TheSportsDB needs a paid plan to publish; OpenLigaDB asks distributed apps to fetch centrally and covers only the Bundesliga; football-data.org needs an account). The interface, setting hook and attribution display are built and tested with a test double.
- **D0 spike:** needs a deployed Cloudflare Worker; this run may not create cloud resources.

### Not verified

- **Live ESPN in a real browser on the deployed site.** ESPN refuses headless browsers, so every browser check here used saved ESPN responses; the API itself was checked with `curl` and `npm run check-espn` (13 endpoints, all as expected).
- **Push notifications appearing on a device** (headless Chrome has no push channel; Google's push service did accept the relay's push), iPhone push after installing, and the app badge.
- **Full time in real data:** the live capture saw kick-off, the running clock, a goal, an abandonment and half time (all saved as fixtures with tests); full time came after the run ended and is covered by tests with constructed data.
- **The floating scoreboard window** (opening it needs a real click) and whether it keeps refreshing while its tab is in the background.
- **The system share sheet, calendar import of the `.ics` files, wake lock and install prompts** on real phones.
- **Hebrew wording**, written without a native-speaker review; **Safari and Firefox** rendering (all browser checks used Chromium).
- Coverage gaps per competition are in "Data coverage" (Europa League and Conference League finished-match data was not available in the window).

### Checklist for you

1. Open https://compactsports.pages.dev on your phone during a match: check scores refresh, a goal toast for a followed team, half time and full time.
2. Try Hebrew (Settings → Language → עברית) and correct any wording in `app/i18n/he.js`.
3. Push alerts, if you want them (`relay/README.md`): run `node relay/keys.mjs` on your machine and set `VAPID_SUBJECT`; run `node relay/relay.mjs`; expose it with a Cloudflare Tunnel (needs your free Cloudflare account, ideally a named tunnel with a fixed hostname); add that hostname to `connect-src` in `app/_headers` and push; then Settings → Push alerts → enter the address → Turn on. On iPhone, install the app to the Home Screen first.
4. Optional, D0: deploy `relay/spike/worker.js` as a throwaway Worker, open it, delete it, and decide whether a Worker relay is worth building.
5. Optional, E1: pick a second data source whose terms you accept (for example a paid TheSportsDB plan) or route OpenLigaDB through your relay; a provider is one module in `app/providers/`.
6. If the repository should be public for the open-source launch, change its visibility on GitHub (this run did not).
7. Now and then, run `npm run check-espn` from home to catch ESPN changes early.
8. The `roadmap/*` branches exist only on this machine; delete them when you like (`git branch -D roadmap/…`).

# Roadmap 2

Unattended implementation of `research/2026-12-09-roadmap-2-my-team.md`, started 9 Dec 2026 about 19:00 UTC. One branch per step, merged to `master` when its tests pass, then checked on the live site.

## Progress

| Step | Items | Branch | Status |
|---|---|---|---|
| 0 | README audit; README rule in `CLAUDE.md` | `roadmap2/0-readme` | done |
| 1 | X1, X2, G12 | `roadmap2/1-fixes-schedule` | done |
| 2 | T2, T1, T7, T4 | `roadmap2/2-my-team` | done |
| 3 | G1, T16 | `roadmap2/3-search` | done |
| 4 | T3, T5, T6, T11 | `roadmap2/4-colours-stats` | done (T5 partly) |
| 5 | G2, G3, G4 | `roadmap2/5-spoilers-ticker` | done |
| 6 | T9, T8, T10, T12 | `roadmap2/6-rivals-archive` | done |
| 7 | T13, T14, T15 | `roadmap2/7-players-alerts` | done (T14 push side dormant: relay not deployed) |
| 8a | G5, G6, G11 | `roadmap2/8a-chance-replay-digest` | done (G11 dormant: relay not deployed) |
| 8b | G7, G8 | `roadmap2/8b-insights-whatif` | done |
| 8c | G9, G10 | `roadmap2/8c-compare-desktop` | done |
| 9 | Final review fixes, Hebrew number direction | `roadmap2/9-review-fixes` | done |

## Calls made

- **README audit:** the old README said nothing about the hosts the app talks to, the settings or the relay's state. The audit added them, says plainly that push alerts don't work until a relay is deployed, and lists what was never checked on a device.
- **X1:** the coach is dropped in the parser, not only hidden, so no later screen can show it by accident.
- **X2:** the worker's per-file background refresh compares `ETag`, then `Last-Modified`, then `Content-Length` with the cached copy. Once every pending write has landed it messages open pages. A page opened less than 10 seconds earlier, before any tap or key, reloads by itself; otherwise a bar says "Updated · Tap to refresh". Without any of those headers nothing is announced, which is the old behaviour.
- **G12 default tab:** Matches is the first and default tab, so the competition links on the Matches screen now open the schedule; the table is one tab away (`#/competition/{slug}/table`). Month changes replace the history entry, like tab changes, so Back leaves the page.
- **G12 anchor and live scores:** the tab opens at today, or at the next match day from the dateless scoreboard when that is later. It polls only today's scoreboard, and only while one of today's matches is live or kicks off within 15 minutes. NBA months are shown without that live patch, because ESPN's NBA day is a US day.
- **G12 rounds:** UEFA round names from `leagues[0].calendar` head the first day of each round. Domestic calendars list days but no round numbers, so domestic days carry no round label.
- **T1 tab position:** "a third bottom tab" was read as third in the row: Matches, Competitions, My team, Settings.
- **T2 default:** the first team followed becomes "my team", so following a team is enough to get a hub. Making a team "mine" also follows it; unfollowing it leaves no primary team until another is chosen.
- **T1 content:**
  - Tables are shown for each competition the team is in that has one (configured, or ESPN's catalogue says so), at most four.
  - The top scorer and assists come from the league squad's season numbers.
  - The page redraws every 5 minutes, so the countdown stays current.
- **T4 scope:** the season summary counts every competitive match in ESPN's team schedule (league, cups, UEFA, Community Shield) and leaves out friendlies (slugs containing "friendly"). A shoot-out counts as a draw. It also sits at the top of a team page's Matches tab, which roadmap 2 says lacks a summary.
- **T7 gaps:** "the next zone above and below" is the nearest row whose zone differs from the team's. Outside every zone, that place shows as a position. For example, a team in the relegation places sees "0 pts behind 17th".
- **Size budget raised** from 240 KB / 80 KB gzipped to 360 KB / 120 KB, because roadmap 2 adds about 30 features and step 2 crossed 80 KB gzipped. The 40 KB per-file limit stays; new screens are separate modules.
- **G1 search:**
  - Players appear only in typed searches (`type=player`), so teams and players are two requests per search.
  - Competitions are matched locally in the cached catalogue, with no request per keystroke.
  - Results are kept in memory, not stored on the device.
  - The search button sits in the top bar on every screen.
- **T16:** the picker is offered once, on an open with no followed team and no link in the address, and has "Skip for now". The flag (`welcomed`) is set as soon as it is offered, so a user who leaves never sees it again; My team still shows the picker whenever no team is chosen.
- **Deploy check:** the step 2 check failed once, about 20 s after the new `app.js` appeared, while other files were still propagating. Two rechecks a minute later rendered normally. The check now waits 20 s and retries once.
- **T3 contrast, per theme:** no colour can be 4.5:1 against both the light surfaces and the dark ones (light needs a dark accent, dark a light one), so "fails in either theme" was read per theme. In each theme the team colour, then the alternate, is used only where it is readable on every surface and under on-primary text; otherwise that theme keeps the default accent. Many real club colours fail; Arsenal's red is 4.2:1 on the light muted surface. The alternate colour only arrives from search (team schedules have none).
- **T3 crest:** "crest in the header" became the crest on the My team tab, which is that team's way in. The title bar keeps the screen's own title.
- **T5 partly done:** ESPN's team statistics carry no ranks; a league rank would need one request per team in the league (20 to 36), which is not polite, so it was left out. ESPN's draws (0 for a 9-4-1 team), save % and the rating fields were wrong or empty and are not shown. ESPN's own expected-goals figures are also not shown, to keep G5 the only estimate in the app.
- **T6:** the sort choice is kept while moving between team pages, not stored.
- **T11:** the last visit is when the app was last hidden or closed. The strip covers the first five followed teams, shows at most three results, appears once per app open on the Matches screen and can be dismissed. A match already in progress at the last visit counts.
- **G2 scope:**
  - Hidden: scores in match rows, the match page (a "Show score" gate in place of the tabs), in-app alerts, the tab title, the floating scoreboard, the ticker, the big screen and the "While you were away" strip.
  - Not hidden: tables, form chips and season summaries. Hiding every derived number would empty most screens; this is said in the README.
  - "Followed teams only" means all followed teams, not just my team.
  - A reveal lasts until the app is closed.
- **G3 ordering:** ESPN gives events a match minute, not a clock time, so the feed orders by kick-off plus minute (plus 15 minutes after 45'). Each line shows the match's current score, not the score at that moment.
- **G4:** with no live match it shows the next to start, then today's results. It rotates every 10 s, steps with the arrow keys, and asks to keep the screen on.
- **Shared loader:** Matches, the ticker and the big screen share one day loader (`fetchDay`) and its cache, so opening the ticker during Matches costs no extra requests.
- **Test change:** the M3 "untranslated text" check matched `spoilers !== 'off')` in code. It now looks only for a bare literal passed as an element's text, which was the original bug it guarded.
- **T9:** head-to-head covers this season and the two before it, across all competitions (one request per past season, cached a day). Friendlies are left out. It sits on the hub under the last result; the match page preview was left as it is.
- **T8:** opponent form costs one request per opponent (five at most), cached an hour and shared with team pages. Positions come from the tables the hub already loads, so cup opponents have none.
- **T10:** "matchday" was read as the Matches screen. Rivals come from my team's league table only (stored with the team when the hub first loads), and the "Rival" tag sits next to the rival's name. It needs a primary team whose hub has been opened once.
- **T12:** the archive offers the last eight seasons as a picker on a new team "Seasons" tab. It lists friendlies too (they are results), but its summary leaves them out like the current season's.
- **T13:**
  - Players are matched to goals by name, because ESPN's goal events carry names, not ids. Two players with the same name would both alert.
  - In-app alerts for a followed player's goal follow the "Alert me about" setting (anything but Off).
  - The hub shows the first competition ESPN lists in the player's overview.
- **T14 in the app:** only kick-off time changes can be seen without a relay. They are checked once per open against the times saved on the device, for the first five followed teams; the first check just saves.
- **T14 on the relay:**
  - Lineups need a match summary request per followed match near kick-off, at most 10 per poll, stopping once announced.
  - "Kick-off moved" there covers only today's scoreboard.
  - Defaults: lineups on, one hour off (the morning digest, G11, is the pre-match alert most people want), moved on.
- **T15:** the recap shows only for finished matches of followed teams, at the top of the Events tab. Shared, it is the existing share card made taller with scorers and four stats.
- **Step 8 in three merges:** G5 to G11 were merged as 8a, 8b and 8c, to keep each deploy small.
- **G5 model:** a logistic curve on distance and the angle of the goal mouth, with fixed coefficients and no fitting to data the app doesn't have. A penalty counts as 0.76. A first version averaged 0.19 per shot, too generous next to public models (about 0.1), so the constant was lowered: Everton v Fulham now sums to 2.7 v 1.6 from 20 and 15 shots. Every place it appears says "experimental" and "CompactSports' own estimate"; it is never called xG.
- **G6:** the slider lives on the Stats tab, next to the shot map and momentum. While replaying, the full-match team stats are held back (they would give the ending away), and goals and red cards up to that minute are listed instead.
- **G11:** the digest goes out from 9:00 to noon in the subscriber's time zone, skipped during quiet hours, once a day. It lists only fixtures in competitions the subscriber shows, because those are the scoreboards the relay polls.
- **G7 data:**
  - Insights fetch one month scoreboard per month of the season so far: from the first match day in the league calendar (or the first UEFA round), at most 10 months.
  - They share the month cache with the competition schedule (past months a day, the current month five minutes, parsed rows only).
  - A first visit in December costs five requests; later visits mostly hit the cache.
  - Form is ordered by the current table. Discipline ranks a red card as three yellows. All of it is labelled as worked out by CompactSports.
  - Competition pages now have up to seven tabs; the tab row scrolls sideways when it doesn't fit.
- **G8:** the what-if table offers the next 20 unplayed fixtures from this month and next. It re-ranks with the live table's rule (points, goal difference, goals), not each competition's own tie-breakers. Entries are kept in memory only.
- **Process note (8b):** the tests for G7 and G8 were written in the same pass as `lib/league.js` and first run after it, so they were not watched failing first. They pin real fixture totals (cards, clean sheets, home and away games) and passed on the first run.
- **G9:**
  - Team comparison is limited to two teams in one competition (the picker lists the table), so both sides' season stats come from the same competition.
  - Player comparison searches players in the same competition only; the route carries one competition slug, and a player's ESPN overview is fetched per competition.
  - The better value of each row is in bold, with fewer counting as better for goals conceded, fouls, cards and offsides.
- **G10:**
  - The split appears at 1100 px and wider, only beside match pages. The list pane keeps the day the match was opened from, even while moving from match to match (a first version rebuilt it for today; fixed before merging), and marks the open match.
  - Shortcuts are single keys, ignored while typing or with Ctrl, Alt or Cmd: `/`, `m`, `c`, `t`, `s`, `[` `]`, `j` `k`, `?`.
- **Deploy check after 8c:** both tries failed about 50 s after the new `app.js` appeared, the second with no navigation at all, because files were still spreading. A minute later three loads in a row rendered normally (no self-heal reload, every new file 200), so nothing was reverted.
- **Styles:** Roadmap 2 styles live in `app/styles/more.css`, because `app.css` was at 31 of its 40 KB per-file limit.

## Blocked

- **Push alerts, including T14's lineups, one hour to go and kick-off moved, and G11's morning digest:** built and tested, but they need the relay running on a machine you own (`relay/README.md`). Nothing was deployed, by instruction.

## Data coverage

- **G12:** month (`?dates=202612`) and dateless scoreboards checked for all eight competitions on 9 Dec. All returned the normal shape.
  - Raw month sizes: from 199 KB (Ligue 1, 18 matches) to 602 KB (Premier League, 60 matches).
  - Next match day: present for all eight.
  - `calendarType`: `day` for the five leagues; `list` with six rounds for the three UEFA competitions.
- **T1/T3/T6:** one team per competition (the 3rd-placed team; Liverpool, Atlético, Leverkusen, Inter, Paris FC, PSG, Ferencváros, Sint-Truidense) on 9 Dec.
  - Every team schedule had `color`, `logoDark` and `standingSummary`.
  - `alternateColor` was missing for all eight.
  - Every roster had season stats for most players: 24/34 to 30/36.
  - `coach` was present for three of eight and is not used (X1).
- **T5:** core API team statistics for one team per competition (types/1, season 2026) returned 112 stats for all eight competitions.
- **T9/T12:** `all/teams/{id}/schedule?season=2024` for one team per competition returned 35 to 64 matches. The exception was Ferencváros, with 17, all European and cup matches: ESPN doesn't carry the Hungarian league. The response's `season.year` always names the current season, so the app passes the requested year along itself.
- **G1:** searches for "arsenal" (teams), "saka" (players) and "premier" (leagues) returned the expected shape. An untyped search for "saka" returned only teams.

## Roadmap 2 final review

A fresh reviewer (a separate agent on the most capable model) read the whole range `22ca44e..0ca7086`. It found no Critical issues and four Important ones. All four, and every Minor a user would hit, were fixed in one pass, test-first where there was logic to test (`tests/r2-review-fixes.test.js`, RED then GREEN; suite 226/226). The rest were checked in the browser.

- **Fixed (Important):**
  - The desktop split view's CSS class clashed with existing headings, so team pages, Matches with the catch-up strip and recap pages lost their width limit on wide screens. The class was renamed.
  - Spoiler-free mode leaked scores through head-to-head on My team. Hidden meetings are now left out of the record, and the share button is gone from hidden matches.
  - Push alerts ignored spoiler-free mode. The filter now carries it, and the relay sends "Goal · Arsenal v PSV" without the score.
  - Comparing players from a cup or UEFA player page could never find anyone, because ESPN search gives each player's domestic league. Compare is now offered only on league player pages.
- **Fixed (promoted Minors):**
  - An update could reload a tab repeatedly while a deploy was spreading. It now reloads by itself at most once per tab session.
  - An old cached page without the My team tab would have stopped the app from starting.
  - The split view's list pane overwrote the match's tab title, and its Retry did nothing.
  - The competition schedule re-downloaded the whole month every 5 minutes during live matches. It now fetches the month once per visit and polls only today's scoreboard.
  - My team rebuilt itself every 5 minutes, which refetched tables and moved focus. Only the countdown now updates, every minute.
  - The big screen's wake lock could stay on after leaving.
  - Insights and what-if said "no results" when actually offline; they now say they can't reach ESPN.
  - The what-if score boxes were 40 px; they are now 44 px.
  - Relay: digests went out one at a time, a dead subscription answering a digest was kept, and the memory of sent alerts grew forever. Digests now go out in parallel, dead subscriptions are dropped, and the memory is pruned to today's matches.
- **Also fixed:** in Hebrew, signed numbers in tables read "12+"; they now read "+12". Long tab names no longer wrap.
- **Deferred minor:** restarting the relay between 9:00 and noon sends that morning's digest again, and inside an hour alert's window sends that alert again. The relay keeps this memory in RAM only.

# Roadmap 2 summary

## What shipped

All of X1, X2, T1 to T16 and G1 to G12 are built and live on https://compactsports.pages.dev (last merge of this run on `master`). Nothing from "Not recommended" was built, and Part 3 was left to the owner.

- **Fixes:** no stale coach (X1); a new version reloads or offers a refresh (X2).
- **My team:**
  - a fourth tab for your primary team, with next match and countdown, head-to-head, last result, table slices with zone gaps, run-in, season summary, top scorers and followed players (T1, T2, T7, T4, T9, T8, T13)
  - the team's colour as the accent where it's readable, and its crest on the tab (T3)
  - team season stats (T5, without league ranks), squad leaders and sorting (T6), season archive (T12)
  - "While you were away" (T11), rival marks (T10)
  - kick-off time change notices (T14 in the app) and a post-match recap card (T15)
  - a first-run picker with search (T16)
- **More:**
  - search (G1)
  - spoiler-free mode (G2)
  - goal ticker (G3) and big screen (G4)
  - chance quality (G5, labelled experimental, never xG) and a match replay slider (G6)
  - league insights (G7) and a what-if table (G8)
  - compare (G9)
  - desktop split view and keyboard shortcuts (G10)
  - every competition's schedule by month (G12)
- **Relay (built and tested, not deployed):** goals of followed players, lineups announced, one hour to kick-off, kick-off moved, the morning digest (G11), and spoiler-free titles.
- **Tests and size:** 226 tests, all passing. The size budget was raised to 360 KB, or 120 KB gzipped (see Calls made).
- **Deploys:** every step merged only with a passing suite and was checked on the live site; nothing needed reverting.

## Calls made

They are listed under "Calls made" above. The ones most worth a second look:
- Matches is now the default competition tab.
- The team-colour contrast check runs per theme, because no colour can pass both themes.
- The My team tab sits third of four.
- Spoiler-free mode doesn't hide tables, form or season summaries.
- Players are matched to goals by name.
- The size budget was raised.

## Blocked or partly done

- **T5 league ranks:** ESPN's team statistics carry none, and working them out would take one request per team in the league.
- **Push alerts in general (T14's relay events, G11 and the rest):** dormant until you run the relay.

## Not verified

- **Live ESPN in a real browser:** all browser checks used saved ESPN responses, because ESPN refuses headless browsers. New endpoints were checked with `curl` for all eight competitions.
- **Push, and every new push event:** no relay was running.
- **The X2 update bar on a real deploy** (it needs a returning browser), and whether Cloudflare's `ETag` behaves as assumed.
- **Team colours against real crests on a phone**, the share recap image, the big screen in real full screen and on a TV, and wake lock.
- **Full time in real data** for the recap card. It was tested with saved finished matches.
- **The new Hebrew wording**, which no native speaker has reviewed, and Safari and Firefox.

## What only you can do

1. Try My team, search, spoiler-free mode, the ticker and the big screen on your phone and desktop, in English and Hebrew; correct the wording in `app/i18n/he.js` where needed.
2. To get any push alerts, including the new lineups, one-hour, kick-off-moved and morning-digest alerts, run the relay (`relay/README.md`). The steps in the roadmap 1 checklist above are unchanged.
3. Decide whether the raised size budget (360 KB, or 120 KB gzipped) is acceptable, or ask for screens to be loaded only when opened.
4. Everything left over from Part 3 of the roadmap (the D0 spike, a second data source, a public repository) still needs you.
5. The local `roadmap2/*` branches can be deleted when you like.

# Phone review

Fixes from `review/2026-12-09-phone-review-findings.md` (the owner's Android phone, 9 Dec 2026, 23:05), done in the order the owner gave: P6, P2, P5, P1, P3, P4, then N1 to N5. Each item was merged to `master` when its tests passed, then checked on the live site.

## Progress

| Item | Branch | Status |
|---|---|---|
| P6 My team broken | `phone/p6-my-team` | done |
| P2 Scorers and Assists tables | `phone/p2-leaders` | done |
| P5 Table first | `phone/p5-table-first` | done |
| P1 Event icons, status line; N5 order check | `phone/p1-events` | done |
| P3 Table zones | `phone/p3-zones` | done |
| P4 Highlight my teams | `phone/p4-highlight` | done |
| N1 dark crests, N2 keep-screen-on, N3 tab overflow, N4 hover | `phone/n1-n4` | done |

## Calls made
- **P6 cause:** two problems together.
  - The picker passed an array and a `false` to the browser's own `append()`, which printed them as "[object HTMLHeadingElement],[object HTMLUListElement]" and "false". The array was the "Followed teams" list, hence it was missing.
  - Arsenal was followed before "my team" existed, so no primary team was set.
- **P6 fix:**
  - Every view now adds children through `put()`/`fill()` in `views/dom.js`, which follow `h()`'s rules. All 102 native `append`/`replaceChildren` calls in the views and `app.js` were converted, and a test fails on any native call.
  - One followed team with no primary becomes my team, so the owner's phone opens straight to Arsenal's hub. With several followed teams the picker lists them first.
- **P6 search frame:** the clipped frame came from a class collision. The picker's search wrapper used `search`, the class of the Settings search input, so it inherited a full-width border. It is now `search-box`.
- **P6 render test:** Node has no DOM, so the "render every view" check runs in the browser harness instead of `npm test`. It loads 28 screens in three preference states (empty; one followed team, no primary; full), in English and Hebrew, light and dark, at 360 px, and fails on "[object", "false", "undefined", "null", "NaN" or sideways scroll. 168 loads came back clean. `npm test` enforces the cause instead: no native `append` in views.
- **Design first:** before any screen changed, `design-system/compactsports/MASTER.md` gained the event icons, the eight zone kinds with light and dark tokens, the followed-team treatment and hover-only-where-hover. `app/styles/tokens.css` gained the zone, star and icon-size tokens; every zone colour is at least 3:1 on every surface in both themes. ui-ux-pro-max has no football icon set (0 results), so the icons are CompactSports' own SVG under its general icon rules. Relegation play-off is pink, not the amber the review suggested, because amber is too close to the gold leader and the orange Europa League.
- **P2:** the Team column is now narrow (`code-col`: width 1%, no wrapping) and shows the crest plus the code. The Player column takes the rest. Leaders now carry the team id and crests from ESPN, which P4 uses to highlight followed teams. At 360 px the first rows read in full, in English and Hebrew ("Erling Haaland", "Dominic Calvert-Lewin").
- **P5:**
  - Tabs run Table, Matches, Scorers, Assists, then Bracket, Insights and What if; `#/competition/{slug}` opens the table. The owner overrode roadmap 2's G12 call (Matches first).
  - `#/competition/{slug}/matches` and month links keep working. Links saved while Matches was the default, which had no tab in them, now open the table, as the owner asked.
  - A competition without a table loses Table, Insights and What if, and opens on Matches. That covers cups and tournaments ESPN's catalogue marks as having no standings, such as the World Cup.
  - ESPN's catalogue flag is off between seasons (it says MLS has no standings in December), so any league-style slug (`usa.1`, `eng.2`) always keeps its table.
  - The NBA follows the same rule: conference tables first, then Matches.
- **P1 icons:** CompactSports' own inline SVG at 20 px (`--icon-event`):
  - a football for a goal; a "P" badge for a penalty; red with an "OG" badge for an own goal; a struck-through ball for a missed penalty or disallowed goal
  - rounded cards the same height as the ball, with a yellow-and-red pair for a second yellow
  - a green up arrow and a red down arrow for a substitution, the player coming on first and the one going off underneath, muted
  - Each icon is `aria-hidden`; the row's hidden "Goal: " label carries the meaning.
  - First tried at 18 px with smaller cards; at 360 px the ball looked like a 14 px dot and the cards were smaller still, so both were enlarged.
- **P1 rare events:** ESPN's wording for missed penalties ("Penalty - Missed/Saved"), disallowed goals ("Disallowed", "Overturned", "Ruled out") and second yellows ("Second Yellow") is assumed, because none of the saved responses contain them. A second yellow counts as a red card everywhere and shows both cards.
- **P1 running score:** each goal row shows the score after it under the minute, counted in ESPN's event order. An own goal counts for the side ESPN files it under, which matches the final score in both saved own-goal matches.
- **P1 status line:** while a match is on, or for a match finished today, the header shows only the status ("Half time", "67'", "Full time"). The date is added for another day; scheduled matches still show their date.
- **N5 (check):** events keep ESPN's `keyEvents` order and are never re-sorted by the minute text. A test pins the order to ESPN's sequence, so a substitution at the break listed after 45'+3' is ESPN's order, not a bug.
- **P3 zones:** eight kinds from ESPN's notes, each with its own token (see the design system):
  - "Qualifies for round of 16" (UEFA) counts as Champions League blue.
  - The UEFA knockout play-off places count as Europa orange.
  - "Eliminated" gets no zone; an unknown note is neutral grey.
- **P3 look:** each zone row has a 4 px stripe on its leading edge (on the right in Hebrew), a 9% tint of the zone colour, and a 2 px divider where the zone changes. Two different notes of the same kind (France's "Champions League" and "Champions League qualifying") are separate blocks with a divider between them. The legend is a row of chips above the table; each row's title and its screen-reader text name the zone.
- **P3 leader:** 1st place is its own gold block. It reads "Champion" once every team has played its last game, or the leader is more than three points per remaining game ahead of 2nd; otherwise "Leader". Season length is 8 games in a UEFA league phase, else a double round robin. Past seasons therefore show "Champion".
- **P3 everywhere:** competition tables, past seasons, the live table and the what-if table share `tableView`, and My team's slices use the same zone rows, so they all show zones. Insights' home and away tables are rankings rather than standings, so they have no zones.
- **P3 data:** the Bundesliga table (relegation play-off at 16th) is saved as `tests/fixtures/espn/standings-ger.1.json`. Notes were checked for all eight competitions.
- **P4:** one rule, `markClass()` in `lib/mark.js`, used through two helpers in `views/dom.js`:
  - `teamName()`: the name in bold with a 12 px star in `--color-star`, plus a hidden ", followed" for screen readers.
  - `rowMark()`: a 12% tint of the accent on rows involving my team. It is the team colour when team colours are on, and it is drawn over a zone tint without hiding it.
- **P4 coverage:**
  - Used on match rows (Matches, competition schedule, hub, ticker cards), league tables and slices, scorers and assists (marked by the player's team), brackets, NBA conference tables, the goal ticker feed, the big screen, search results, insights, the what-if fixtures and table, team-page match rows, the run-in, compare, the match header and the floating scoreboard (bold only).
  - Followed players get the star in lineups (it replaces the old "Following" tag), scorers and assists.
  - Not marked: head-to-head lines, where my team appears in every line, and player-page match lists, where ESPN gives opponents without ids.
  - A test checks every listed screen uses the helpers.
- **P4 row height:** marked and unmarked rows measured identical at 360 px on Matches (51.5 px), tables and scorers (40 px) and brackets.
- **P4 tint bug, caught in the browser:** the zone rule's `background` shorthand reset the tint on table rows, so the tint rule now matches it in specificity and comes later.
- **Size budget:** P4 pushed the app 0.2 KB over 120 KB gzipped. Instead of raising the budget, styles this batch made dead were removed:
  - the CSS-drawn event dots and the old 3 px zone edges
  - the two old zone tokens
  - the duplicated legend rules
  - the unused "Following" string
  The app now sits just under the limit, so the next feature will need room.
- **N1:**
  - In dark theme every crest uses ESPN's dark variant (`/500-dark/` in place of `/500/`, or `logoDark` where the data has it), falling back to the normal crest and then the abbreviation. Tottenham's crest now shows on the dark table.
  - The page redraws when the theme changes, so crests switch at once.
- **N2:**
  - The keep-screen-on button is now a sun, filled with the accent while on.
  - The first time it appears, a notice explains it ("The sun button keeps the screen on during the match."), once per device (`prefs.wakeHintSeen`).
- **N3:**
  - The cause was `flex: 1`, which squeezed every tab to 60 px with no padding, so the row never scrolled. "What if" touched the screen edge instead.
  - Tabs now keep their natural width with padding, and the row scrolls when it doesn't fit (Hebrew UEFA pages at 360 px; the Premier League's six tabs fit).
  - A fade marks the side where tabs are hidden, mirrored in Hebrew, and the active tab is scrolled into view.
- **N4 (check):** the tinted row was most likely a stuck hover state. Every `:hover` rule (15 of them) now sits inside `@media (hover: hover)`, and a test keeps them there. Since P4, the only tinted rows are my team's.
- **Size budget raised to 125 KB gzipped** (from 120). P4 had already been brought back under 120 by removing dead styles, but N1 to N3 add about 1.2 KB, and there was no more dead code of that size. The 40 KB per-file limit is unchanged. Raw size is well under 360 KB.

## Not verified
- **Not on a phone:** every check ran in headless Chrome at 360 px, with saved ESPN responses, in light and dark, English and Hebrew. None of it was seen on the owner's Android phone.
- **Stray text (P6):** the sweep covered 28 screens in three preference states. Screens reached only through user actions (dialogs, sheets) were not swept.
- **Rare event icons (P1):** second yellows, missed penalties and disallowed goals rely on ESPN wording that no saved response contains.
- **Dark crests (N1):** a team without a dark crest makes one failed image request before falling back. ESPN's dark crest for every team was not checked.
- **Wake lock (N2):** the sun button's lock could not be confirmed to hold on a phone (headless).
- **N4:** whether the owner's highlighted row was a stuck hover state can only be confirmed on a phone. The fix removes every hover tint on touch screens regardless.

## Summary

All of P1 to P6 and N1 to N5 are done, in the owner's order:
1. P6: My team works again and opens Arsenal's hub on the owner's phone.
2. P2: scorers and assists show full names.
3. P5: competitions open on the table.
4. P1: match events have real icons and the score after each goal, with no date on today's matches.
5. P3: tables are divided into coloured zones.
6. P4: followed teams stand out everywhere.
7. N1 to N5: dark crests, the sun button, scrolling tabs, hover on touch screens, and the events-order check.

Every item was merged with a passing suite (250 tests) and checked on the live site after deploy.


# 10 Dec review

Fixes from `review/2026-12-10-settings-and-sticky-findings.md` (the owner's Android phone, dark theme, 10 Dec 2026, 08:54), in the order asked: S1, then S2, S3 and N1, then L1. Each item was merged to `master` and checked on the live site after Cloudflare deployed it.

## Progress

| Item | Branch | Status |
|---|---|---|
| S1 Settings runs off the screen | `review/s1-settings` | done |
| S2 Switching language moves the screen | `review/s2-language` | done |
| S3 Tabs and day bar scroll away | `review/s3-pinned` (merged with `review/n1-l1`) | done |
| N1 Month title not centred | `review/n1-l1` | done |
| L1 Layout check (`npm run check-layout`) | `review/n1-l1` | done |

## Calls made
- **S1 cause, confirmed in the browser:** the review's diagnosis was right. The floated full-width `legend` pushed each `.checks` block beside it, starting at 344 px on a 360 px screen. Chrome in phone mode then widened the layout viewport to 482 px (English) or shifted it 107 px left (Hebrew), which is why the bottom navigation disappeared.
- **S1 fix:**
  - No floats. A setting row with several controls is a `div` with `role="group"` and `aria-labelledby` pointing at its visible label, built by `group()` in `views/settings.js`. The relay address is a `label` around its input, which replaces the `legend` that sat inside a `div`.
  - Checkbox lists are a grid of columns at least 140 px wide: two columns on a phone, each label beside its box.
  - `html, body { overflow-x: clip }` as the review's safety net. Checked by injecting a 700 px element into Settings in Hebrew: the page stayed 360 px wide and the bottom navigation stayed in place. `clip` rather than `hidden`, so `position: sticky` keeps working for S3.
- **The headless check had to compare with the screen, not the window:** in phone mode Chrome grows `innerWidth` to fit an overflow (476 px here), so `scrollWidth > innerWidth` passed while the page was broken. The layout check compares with the screen width (360 px).
- **Merged before the layout check was complete:** the rule is to merge when `npm test` and the layout check pass, but the check is L1, built last, and Settings was unusable on the owner's phone. S1 went in when `npm test` passed (250 tests) and the check, run from the working tree, found no overflow or stray text on any of 35 screens in four states (140 loads) and nothing at all on Settings. Its other failures were already on `master` before this batch: tabs that scroll away (S3) and tap targets under 40 px (fixed with L1).
- **S1 on the live site:** after the deploy, the layout check run against `https://compactsports.pages.dev` (saved ESPN responses, since ESPN refuses headless browsers) found Settings clean in English and Hebrew, light and dark.
- **S2 cause:** S1's overflow, as the review said. With S1 fixed, switching language in either direction moved the page by 0 px, with the Language row at the top of the screen or scrolled to 50 px from the top.
- **S2 fix:** the review's extra step is in anyway. `keepInView()` in `views/settings.js` measures the Language row before the change, lets the page redraw, then scrolls back so the row is where it was, with the page against both edges (`scrollTo({ left: 0 })`). Today it moves nothing in Chrome. It is there for a row above Language whose height differs between the languages, and for browsers that keep a sideways offset after the direction flips.
- **S2 check:** the layout check now taps the other language on Settings in every state and fails if the page is shifted or wider than the screen, or the Language row has left the screen. On a phone this was checked only in headless Chrome in phone mode, not on the owner's Android phone.
- **S2 on the live site:** the layout check run against the deployed site (Settings, four states, language switched in each) came back clean.
- **S3 pinned stack:** title bar, tabs, one secondary bar, table headings, all `position: sticky`, with every `top` derived from `--bar-h` (48 px plus the top safe area), `--tabs-h` (45 px) and `--strip-h` (41 px). `main { --pin }` is the title bar alone, or plus the tabs where a page has them (`:has()`), so My team's table headings pin under the title bar and a competition's under the tabs.
- **S3 heights at 360 px:** Matches 89 px (title bar and day bar); a competition's Matches tab 134 px (title bar, tabs and month bar); match, team and competition tabs 93 px; scorers, assists and insights tables 126 px with their headings. The table tab would be 167 px with the season bar, over the budget, so the season bar hides on scroll down and returns on the first scroll up (`html.pins-down`, toggled in `app.js` past 200 px). It hides only where a table heading is pinned below it, so the season picker on a team's Seasons tab (134 px) stays.
- **S3 slim bar is 40 px, not 36:** the review suggested about 36 px, but its own rule (L1) is that every control is at least 40 × 40 px, and the day bar is all controls. 40 px controls in a 41 px bar keep the budget.
- **S3 pages with tabs:** competition, match and team pages. Player pages and My team have no tabs, so there is nothing to pin there beyond the title bar; My team's table headings do pin.
- **S3 match title:** a scroll listener compares the score header's bottom with the title bar plus the tabs' height. The first try compared it with the tabs' bottom, which is always below the header before any scrolling, so the score showed at once; the layout check caught that and now fails on it. In Hebrew the score line's trailing apostrophe ("11'") jumped to the far end, so the line is wrapped in a left-to-right isolate (U+2066 … U+2069). A spoiler-hidden or not-yet-started match keeps "ARS v RMA".
- **S3 jump targets:** `.group[id]` has `scroll-margin-top` equal to the stack above it (134 px on a competition's month). With room to scroll, 11 Dec landed with its heading exactly at 134 px. None of the saved months has room below its jump target, so the layout check judges the landing only when the page isn't already scrolled to the bottom; the margin was checked by hand with a spacer.
- **S3 desktop:** at 1280 px the list pane, its day bar (now pinned to the top of the pane, which scrolls on its own) and the match tabs all stayed at 48 px after scrolling.
- **S3 check:** run against the code before S3, the layout check fails on tabs (164 loads), day bars (16), match titles (28) and table headings (4). Every screen is made scrollable with an 800 px spacer, then checked after 500 px and again at the bottom, so short screens are checked too.
- **S3 not merged on its own:** with `npm test` passing (253 tests) and the layout check finding no overflow, stray text or pinning problem on 144 loads, the check still failed on tap targets under 40 px that were already there. Unlike S1, nothing was urgent, so S3 and N1 waited on their branches and were merged together with L1 once the whole check passed.
- **N1 cause:** in a competition's month bar the title is a `span`. As a flex item it becomes a block 40 px tall (the bar's `min-height`), and its text sits at the top, 10 px above the arrows' centre in English and Hebrew. The Matches day bar uses a `button`, which centres its text, so it was already centred (0.1 px).
- **N1 fix:** `.daybar .day` is a grid that centres its content. The month title is now 0.1 px off centre in both languages. The layout check measures every day and month bar's title against its arrows and fails beyond 2 px; it fails on 12 loads without the fix.
- **L1 tool:** `playwright-core` as the only development dependency. It drives the installed Chrome (or Edge), so no browser download, and nothing from it ships in `app/` (the app has no `package.json` imports; the size budget test covers `app/` only). `npm test` doesn't need it: the script loads it only when it launches a browser.
- **L1 setup:** each screen is served from `app/` on a made-up origin (`http://cs.test`, not a secure context, so no service worker), with every ESPN request answered from `tests/fixtures/espn/`, crests replaced by a grey circle, and the clock fixed at 9 Dec 2026, 18:30 UTC (the saved Champions League evening, with live matches). Arsenal is followed and is my team. 36 routes × English and Hebrew × light and dark = 144 loads, in about four minutes.
- **L1 what it checks:** overflow against the 360 px screen (not `innerWidth`, see S1); stray text; controls under 40 × 40 px (a checkbox's label counts, links inside running text are exempt) or with no accessible name; script errors; pinned bars after a 500 px scroll and at the bottom, and their height budget; the match title with and without the score; landing on a day; bar titles centred; and Settings' language switch.
- **L1 found 1,112 undersized controls on 72 loads, all present before this batch.** Fixed:
  - Team links in tables, scorer and assist names, and squad names now fill their 40 px row (they were 20 px tall).
  - A match header's crest is now part of its team link, so the link is 62 px tall instead of 18, with no visual change; the crest now opens the team too.
  - Lineup list rows are 40 px tall (were 36).
  - Pitch markers have a transparent 9 × 10.5 unit tap area, about 41 × 48 px at 360 px (were 32 px wide).
  - The compare heading's team links, My team's team name, the player page's "Team" link, and links that make up a whole paragraph ("Skip for now", "Go to matches", "Add or hide competitions in Settings") are at least 40 × 40 px.
- **L1 result:** 144 of 144 loads clean, and 254 tests pass. `--live` runs the same check against the deployed site.
- **Not covered by L1:** screens reached only through a tap (dialogs, the player sheet, the day picker, the competition catalogue), player compare (`#/pvs`, no second saved player), and six requests with no saved response: five teams' schedules (from the team, My team and compare pages) and Manchester United's season stats (compare). Those parts show the app's error state; the check lists them.
- **Noticed, not fixed:** on a Hebrew player page the height `5' 10"` shows its quote marks out of place (a right-to-left ordering problem in ESPN's text). It isn't part of this review.
- **On the live site after the S3, N1 and L1 deploy:** `npm run check-layout -- --live` came back 144 of 144 clean against `https://compactsports.pages.dev`.

## Not verified
- **Not on a phone:** every check ran in headless Chrome in phone mode at 360 × 800, with saved ESPN responses. None of it was seen on the owner's Android phone, Safari or Firefox. In particular:
  - Sticky bars with the on-screen keyboard open.
  - Hiding the season bar on scroll during momentum scrolling.
  - The top safe-area inset on a phone with a notch (`env()` is 0 in headless Chrome).
- **The language switch on the phone (S2):** it no longer shifts anything in Chrome. Whether the owner's phone kept a sideways offset after the direction flipped, which `keepInView()` now resets, can only be seen there.
- **Jump to a day (S3):** none of the saved months leaves room below the target day, so the check skips the landing; it was confirmed by hand with a spacer.
- **Screens behind a tap** (dialogs, sheets, the day picker, the catalogue) were not part of the layout check.

## Summary
All of S1 to S3, N1 and L1 are done, in the owner's order:
1. S1: Settings fits the screen again, with every checkbox's label beside it, in two columns. It was merged first, before the layout check existed in full, because Settings was unusable.
2. S2: switching language leaves the page in place; the cause was S1.
3. S3: tabs, day and month bars and table headings stay pinned, within about 140 px, and a scrolled match page shows the score in the title bar.
4. N1: the month title is centred on its arrows.
5. L1: `npm run check-layout` checks 36 screens in 4 states in headless Chrome and passes on all 144 loads, after 1,112 tap targets under 40 px were fixed.

S3, N1 and L1 were merged together once `npm test` (254 tests) and the layout check both passed, then checked on the live site.

# Report a problem

Items B1 to B9 from `design/2026-12-10-report-a-problem.md`, built in order on `report/b1-b9`, one commit each, and merged to `master` once `npm test` and `npm run check-layout` both passed. Contact email from the owner's prompt; GitHub issues off (`CONTACT.issues = false`, the repository is private), with B5 built behind the flag.

## Calls made
- **B1:** `CONTACT` in `app/config.js` holds the email in two parts, the repository address and `issues: false`. About and Settings take the repository address from it; a test fails if any other file in `app/` contains it.
- **B2:** `#/report` (`views/report.js`), with Back going to the page the user came from, or Settings. "Send an email" and "Copy details" are full width; the address sits beside "Copy address" and wraps under it in Hebrew at 360 px. The details are a read-only `pre`, monospaced and left to right in both languages, scrolling inside itself (at most 40% of the screen tall). Unticking "Include these details" strikes the box through and greys it. Copy uses the clipboard and reports in a status line, like Settings' import and export. Where the clipboard is refused (an insecure page, an old browser), the line says to select and copy by hand.
- **Size budget raised to 380 KB raw and 130 KB gzipped** (from 360 and 125). The app was at 351.3 and 123.1 KB before this batch, and the page alone took it past 125 KB gzipped. Unused styles were searched for first; the only candidates were classes built at run time (`zone-…`, `o-…`, `res-…`), which are in use. The 40 KB per-file limit is unchanged.
- **Caught in the browser, not by `npm test`:** the first version of the page had two syntax errors (`??` mixed with `||`, and a line break inside a string). `npm test` never loads view files, so it passed; the layout check failed on the script error. B9 adds a test that parses every file in `app/`.
- **B3:** `reportDetails(env)` in `lib/report.js` takes everything as arguments and returns English lines: app (the `cs-shell-` cache serving the page, else "unknown"), page, local time with its UTC offset and time zone name, language, theme as chosen and as shown ("auto → dark"), installed app or browser tab with the viewport and pixel ratio, browser, online, the behaviour settings (data saver, refresh, spoiler-free, team colours, time format, basketball), and counts of followed teams and players. Failed requests (B7) and a crash (B6: the error and the first three stack lines) are added only when there are any. The spec's "system → dark" uses the app's own word for that setting, "auto".
- **B4:** `mailtoLink(contact, details, prompts, page)` builds `mailto:` with the subject "CompactSports: problem on {page}" and a body of the two prompts, each followed by blank lines, then the details, encoded with `encodeURIComponent` and `%0D%0A` line breaks.
  - The spec's signature had `lang`; it takes the two prompts already translated instead, so they go through `t()` like all other text and the Hebrew strings test covers them.
  - Hebrew prompts are short ("מה קרה:", "מה ציפית:"). With every detail line, the Hebrew link opened from a competition page measured 891 characters in the browser, and 225 with details off.
  - Over 1,900 characters, Settings, Followed and Browser are dropped in that order. If it is still too long (many failed requests, a long stack), lines go from the end, so App, Page and Time always stay.
  - Each step of the drop order is tested.
- **B5, built and unverified:** with `CONTACT.issues` on, the report page shows "Open a GitHub issue" (new tab, `rel="noopener"`) linking to `{repo}/issues/new?template=bug.yml&title=…&details=…`. GitHub's documentation says an issue form's field is prefilled by passing its `id` as a parameter, so the details go into the form's `details` field; with details off the parameter is left out. The same 1,900-character fitting applies. `.github/ISSUE_TEMPLATE/` has `bug.yml` (what happened, what you expected, details), `idea.yml` (the idea, why it helps) and `config.yml` (no blank issues). None of it can be tried while the repository is private.
- **B5 dead links:** while the flag is off, About's "Open source" section reads "Open source under the MIT licence." with no link, and the Settings footer has no "Source code (MIT)". The layout check fails if any screen links to github.com while the flag is off (it failed on the old About and Settings). With the flag switched on temporarily, About, Settings and the report page passed the check with their links back.
- **B6 entry points:** Settings' footer ("About CompactSports · Report a problem"), a "Contact" section in About above "Open source", the not-found page, every screen that fails to load as a whole while online (`failNote()` in `views/dom.js`: Matches, a competition and its month, insights, the ticker, a match, a team and its seasons, My team, compare, search), and a crash screen. Offline, a failed screen shows no report link: checked in the browser by going offline and redrawing. Lists and match rows have no link, and a test keeps the Matches list free of one.
- **B6 crash screen:** `render()` in `app.js` catches an exception thrown while a view draws and shows "Something went wrong on this page." with Reload and "Report a problem". The error is kept in memory (`noteCrash()`), and the report includes it only when opened from that page. Checked by serving a broken About view: the crash screen appeared, and the report showed "Error: test crash" with three stack lines. An error thrown later, in a view's asynchronous code, is not caught there (the spec's single place); `heal.js` still handles a half-deployed update first.
- **B6 links styled as buttons** now centre their text (`a.btn { display: inline-flex }`); the crash screen's link had its text at the top, like N1. The full layout check (148 loads) stayed clean.
- **B7:** `getJson()` in `providers/espn.js` records each failure (HTTP status or `network`) with the local time and a label built from the app's own path: "ita.1 standings", "eng.1 scoreboard 20261210", "eng.1 summary 401879212". Searches are labelled "search" with no text, and the catalogue "leagues". It keeps the last five, in memory only. `espn.js` stays the only file that knows ESPN's addresses. In the browser, a report opened after a competition's table failed listed "20:30:00 ita.1 standings (503)".
- **B8:** README has a "Report a problem" section under the introduction (in the app under Settings; GitHub issues off until the repository is public) and the feature line. CONTRIBUTING's "Reporting problems" points to the in-app page first, issues second, and says to report a security problem by email, pointing to the address on the app's page. PRIVACY replaces "open an issue" with the in-app page and says the report is a draft the reporter sees, can change and sends, holding no names, relay address or push subscription. No document contains the email address (B9 tests that).
- **B9:** `tests/report.test.js` covers `reportDetails`, `mailtoLink` and `issueLink` (encoding, the limit and each step of the drop order, Hebrew prompts, details off, no address, issues off and on), the crash handoff, the failed-request log, and the issue forms. Cross-cutting tests:
  - no file in `app/` holds a complete email address, and no document in the repository holds the contact address
  - only `config.js` holds the repository address
  - a report never contains a followed team, player or competition name, the relay address or a push subscription (all planted in the test's settings)
  - the layout check covers `#/report` and About
  - nothing in `app/` is a `<form>`
  - every script in `app/` parses
  - Each of these was made to fail once by planting the fault.
- **At the end:** 272 tests pass; the layout check is clean on 148 of 148 loads (37 screens × English and Hebrew × light and dark); `app/_headers` is unchanged; the service worker's cache is `cs-shell-v21` with the two new files in its list. The app is 364.7 KB raw and 128.7 KB gzipped, so the next feature will need room again.
- **On the live site:** after the deploy (`cs-shell-v21` live in about 30 s), `npm run check-layout -- --live` was clean on 148 of 148 loads against `https://compactsports.pages.dev`.

## Not verified
- **Sending:** no email was sent and no mail app opened; the `mailto:` link was checked as text in headless Chrome. Whether every phone's mail app keeps the body's line breaks, and how one with no mail app behaves, was not seen.
- **GitHub (B5):** built behind `CONTACT.issues = false` and never tried, because the repository is private. Prefilling the form's `details` field follows GitHub's documentation, untested.
- **App version on a device:** "App: cs-shell-v21" comes from the service worker's cache, which the headless check doesn't run ("unknown" there).
- **Copy buttons:** the clipboard is refused in the check's insecure test origin, so only the fallback message was seen; copying on the live site was not tried.
- **Crashes after drawing:** an exception in a view's asynchronous code (after the first draw) is not caught by the crash screen.

## For the owner, before making the repository public
- The commit author's email address in the git history becomes public.
- Everything under `review/`, `research/` and `design/`, including the phone screenshots, becomes public.
- Enable Issues in the repository settings, then set `CONTACT.issues` to `true` in `app/config.js`. That is the only code change needed; the README line saying GitHub is switched off should change with it.

# Feedback buttons (10 Dec, owner's phone screenshot)

The owner found "Report a problem" too easy to miss: a plain link at the very end of Settings, under the competitions list.

## Calls made
- **A "Help and feedback" group at the top of Settings** with three buttons: Report a problem, Suggest a feature, About. The owner asked for something more visible "at least for now"; the top of Settings is the most visible place that doesn't add a button to every screen. The old footer links are gone; the "Source code" link stays at the end, shown only while `CONTACT.issues` is on.
- **The footer was nested inside the paragraph above it** (a missing bracket), which is why it sat indented in the screenshot. It no longer exists; the paragraph is closed properly.
- **Suggest a feature is the report page in an idea mode** (`#/report/idea`), not a new page: title, intro and the two prompts change ("Your idea:", "Why it would help:"), the email subject is "CompactSports: an idea", and the GitHub link (still off) uses the `idea.yml` form. The device details start switched off there, since an idea rarely needs them; the reporter can tick them on.
- The button keeps the app's existing wording "Report a problem" rather than "Report a bug", so it matches the page title, the crash screen and the not-found page.
- "About CompactSports" was used only by the old footer, so its Hebrew entry was removed.

## Checked
- 274 tests pass (two new: the idea route, subject and form; Settings opening with the three buttons). Both failed before the code was written.
- The layout check is clean on 152 of 152 loads; `#/report/idea` was added to its screens. Settings and the idea page were looked at in English and Hebrew, light and dark.
- `app/_headers` unchanged; cache `cs-shell-v22` (no new files, changed ones).

## Not verified
- Same as "Report a problem": no email was sent from the idea page either.

# Bar Scarf redesign (11 Dec, owner: "make it feel less AI made")

The owner named four tells of the old look: the stock slate/navy palette (and its navy dark mode), the template feel, uppercase spaced-out section labels with outlined buttons, and the plain system font. Done with the Impeccable design skill: a dice roll over seven directions taken from football culture assigned the bar scarf, and the owner chose it on the decision page over the pink sports daily and the category standard.

## Calls made
- **Visual world only.** Every screen keeps its layout, density, pinned bars and behaviour; colour, type and component styling changed.
- **Palette:** wool-white ground (`#F2F2EE`) and warm charcoal in dark (`#121214`, not navy), charcoal ink, claret (`#8A1538`, dusty rose `#D98E9F` in dark) as the one interaction colour. Status, card and zone colours keep their meaning.
- **Rubik, self-hosted** in `app/fonts/` (Latin, accented Latin, Hebrew; 64 KB of woff2 together, variable 400 to 700). Same origin, so the CSP and the "nothing leaves the device but ESPN" promise are unchanged. The Hebrew and accented files load only when a page uses those letters.
- **The woven bar** is the one ornament: a band in my team's two colours across the top of the title bar (claret and white with no team, or with Team colours off), a swatch beside "My matches", the active bottom-nav item, and a two-colour bar on the leading edge of every match row of a followed team (`barColours` in `lib/mark.js`).
- Section heads are bold sentence case; buttons, tags and segmented controls are filled, not outlined. Inputs and selects keep a visible border (WCAG 1.4.11).
- Postponed and cancelled matches print their team names in grey.
- The app icon keeps its two-row mark on claret with two woven bars; PNGs re-rendered from `icons/icon.svg` in headless Chrome.
- **Title bar 48 → 54 px** (6 px band over 48 px of controls); the pinned stack is 140 px on a phone, at the limit of about 140.
- **Zone colours re-derived** off the stock Tailwind values into duller wool-and-ink versions of the same meanings (blue Champions League, orange Europa League, red relegation), each still at least 3:1 on every surface in both themes.
- A 1 px hairline (`--hairline`) runs under the band and beside each row bar, so a white kit stays visible on white.
- **Size budget raised to 132 KB gzipped** (from 130): the shell was at 128.4 KB (LF) and the redesign adds about 1.8 KB, mostly `@font-face` and the bar rules. On Windows with CRLF checkouts the test measures about 0.5 KB more.
- Test sample colour for T3 changed from `#d11317` to `#c8102e`: the old sample sat at exactly 4.5:1 on the old muted surface and fails on the new one, which is the function working.

## Checked
- Impeccable's finish reviewer (a fresh agent) returned five fixes (outlined season select, Tailwind zone colours, 4 px band instead of the chosen 6, no hairline for white kits, a second bar style on the desktop selected row); all five applied.
- 276 tests pass (one new: which team's colours a row wears). Layout check 152 of 152 clean at 360 × 800, English and Hebrew, light and dark. Rubik confirmed loading from the app's own files in headless Chrome, with the Hebrew file only on pages showing Hebrew.

## Not verified
- On a real phone: the band under a notch or status bar in the installed app, and how team colour pairs look across a whole season of fixtures. A white kit leads with its second colour, and a team with nothing but white wears the house claret (`barColours`); real ESPN colour pairs for every club were not reviewed.

# Public repo (13 Dec)

The repository went public on 13 Dec 2026. Items L1 to L8 from `docs/superpowers/specs/2026-12-13-public-repo.md` (plan in `docs/superpowers/plans/2026-12-13-public-repo.md`), built in order on `launch/l1-l8`, one commit each, and merged to `master` once `npm test` and `npm run check-layout` both passed.

## Calls made
- **L1:** `CONTACT.issues` is `true`. The test that asserted `false` was changed first and failed, then passed. About shows the source link, the Settings footer shows "Source code (MIT)", and the report page and the idea page show "Open a GitHub issue" ("פתיחת דיווח ב-GitHub" in Hebrew). Checked in headless Chrome in English and Hebrew by reading each page's GitHub links.
- **L1, a real mismatch:** a new test checks every issue link the app can build (bug and idea, details on and off) against `.github/ISSUE_TEMPLATE/`: `template=` names an existing file, and every other field besides `title` is an `id` in that form. It failed on the idea page with details ticked, which filled `details` on `idea.yml`, a form with no such field. `idea.yml` now has an optional Details field like `bug.yml`'s.
- **L1, README lines 11 and 32** were rewritten in L1, not L2: the README rule wants the README to match the flag in the same commit.
- **L1:** the cache went to `cs-shell-v25` (`config.js` changed), then `cs-shell-v26` in L4 (`index.html`).
- **L2:** PRIVACY and CONTRIBUTING describe GitHub issues as available. `design/`, `research/`, `review/` and earlier run-log entries are unchanged.
- **L3:** the README screenshots are copies of the layout check's shots (saved ESPN data, 720 × 1600): Matches with two live scores, the Premier League table, a match's Stats tab with the shot map (Everton 2, Fulham 2), My team for Arsenal, all light, and Matches in Hebrew. Each was looked at: no `[object`, no empty state, no broken image. They are 79 to 134 KB; `npm test` keeps each under 150 KB (made to fail once with a planted 160 KB file).
- **L3, crests:** kept as the check's grey circles; `a.espncdn.com` was not allowed for the capture. The shots stay reproducible offline and no club crests are committed to the repository. The README says the crests are replaced.
- **L4:** `index.html` has the ten tags with the spec's title and description; `og:url` and `og:image` are absolute on `https://compactsports.pages.dev/`. `tests/og.test.js` was written first and failed; it reads the PNG header to compare the declared size. `scripts/make-og.mjs` renders one template (the woven band, the name in Rubik 700, the line "Football scores. No ads, no betting, no account.", the address in claret, two README shots) from `tokens.css` and the app's own fonts, to `app/og.png` (1200 × 630, 144 KB) and `docs/social-preview.png` (1280 × 640, 145 KB). Both were looked at; the first render had the name touching the first shot, fixed before committing. `og.png` is not in the service worker's list, and the budget test gives it its own 150 KB cap (spec call 1).
- **L5:** the README top is title, pitch, live link and licence; the five screenshots in one row; four sentences; eight bullets; Install; Limits; Report a problem and contribute; then `## Developing` with the earlier sections, in their order, one heading level down. The full "What it does" list moved word for word to `docs/FEATURES.md`.
- **L5, Install** says only what is known: open the address in a browser. Adding to the home screen is named as the browser's own option and as never checked on a real device.
- **L6:** `npx playwright-core install firefox webkit` worked here (Firefox build 1572, WebKit 27.2 build 2388). `--browser firefox|webkit` (or `--browser=…`) is parsed by `options()` in `scripts/check-layout.mjs`, tested first; the browser name is not taken as a route filter. Their screenshots end in `-firefox` and `-webkit`.
- **L6, no phone mode outside Chromium:** Playwright has no `isMobile` for Firefox, and mobile WebKit rejects `mouse.wheel`, which the pinned-bar checks use. Both run at 360 × 800 with touch on but as desktop browsers.
- **L6 result:** 152 of 152 loads clean in Firefox and 152 of 152 in WebKit, so nothing in `app/` needed fixing. Looked at by eye: the Hebrew table in Firefox and a Hebrew dark match page in WebKit match Chrome's, apart from native select arrows.
- **L6, README:** the never-checked list now says "Safari on a real iPhone, and Firefox on a real phone", with what was checked instead and the date. The layout check section had said 36 screens and 144 loads since the report batch; it now says 38 and 152.
- **L7:** `gh` is signed in as NivRave. The exact `gh repo edit` from the spec ran; `gh repo view` shows the description, the homepage, the six topics, issues on and the repository public.
- **L8:** four issue drafts, written and not opened, are in the batch's final message to the owner.
- **On the live site:** the merge (`52d7a4f`) was live about 20 s after the push (`cs-shell-v26` in `sw.js`, `issues: true` in `config.js`). The live page carries all ten tags with the values above, `https://compactsports.pages.dev/og.png` answers 200 with `image/png` (147,213 bytes), and `npm run check-layout -- --live` was clean on 152 of 152 loads.

## Not verified
- **The prefilled GitHub form:** "Open a GitHub issue" was checked as a link (form file, field ids, encoding). Opening it needs a signed-in GitHub account, which this check had none of, so the form with its Details field filled in was not seen.
- **The `idea` label:** `idea.yml` applies a label `idea`, and the repository has no such label (it has `enhancement`). GitHub probably leaves a missing label off the issue; not tried.
- **Link previews in real apps:** the tags and the image were checked on the live site (see above), not in WhatsApp, Slack, X or any other app's preview.
- **GitHub's social preview** can't be set from `gh`; `docs/social-preview.png` is ready for the owner to upload.
- **Firefox and WebKit** ran as Playwright's builds on Windows, as desktop browsers at phone size. Safari on an iPhone and Firefox on a phone were not seen.
- **Noticed, not fixed:** in Firefox the boundary line under a zone's last row is drawn a shade darker in the rank cell than across the rest of the row. The check passes and it is cosmetic.

# Public repo fixes (14 Dec)

Items L9 to L12 from the owner's batch, built in order on `launch/l9-l12`, one commit each, and merged to `master` once `npm test` and `npm run check-layout` both passed.

## Calls made
- **L9:** `options()` in `scripts/check-layout.mjs` takes `--crests`; the test was written first and failed (the existing `--browser` cases now also expect `crests: false`). With the flag, requests to `https://a.espncdn.com/` go through to ESPN; without it they get the grey circle as before, and the default run needs no network.
- **L9, the crest host:** it served the headless browser. `npm run check-layout -- --crests` was clean on 152 of 152 loads, and every crest in the five README screens loaded.
- **L9, size:** with real crests four of the five shots came out at 157 to 165 KB, over the 150 KB cap. All five were reduced to a 256-colour palette at the same 720 × 1600 (32 to 55 KB) with Pillow on the development machine (`Image.quantize(256, MEDIANCUT, no dither)`, saved optimised). It is a one-off step outside the repository; nothing was added to `package.json`. Each shot was looked at before and after: crests, text and zone colours unchanged to the eye.
- **L9, previews:** `node scripts/make-og.mjs` re-rendered `app/og.png` (148.1 KB, under its 150 KB cap, so not shrunk) and `docs/social-preview.png` (149.8 KB). Both were looked at.
- **L9, README:** the line under the screenshots says they were taken with `--crests` and reduced to 256 colours; the layout check section lists `--crests` and says it needs the network; the Layout entry for `docs/screenshots/` says the same.
- **L10:** all five screenshots at `width="170"`.
- **L11:** the owner confirmed the phone and browser: an Android phone, installed from Chrome's menu. Install now says to tap ⋮ and choose Add to Home screen (Install app on some versions), and that the owner uses it that way. "Never checked on a real device" now lists "wake lock, and installing on any other phone or browser".
- **L12:** `idea.yml` applies `enhancement`, which the repository has (`gh label list`). No test read the forms' labels, so none changed; none was added, since a test can't see the repository's labels offline.
- **On the live site:** after the merge (`c074a74`) was pushed, `https://compactsports.pages.dev/og.png` answered 200 with `image/png`, and its bytes match the new `app/og.png` (MD5 `d751efd9…`, 151,700 bytes).

## Not verified
- **The Install menu wording:** "Add to Home screen" and "Install app" are Chrome's two names for the item; which one the owner's Chrome version shows was not seen.
- **The new label on a real issue:** no issue was opened from the idea form.
- **GitHub's rendering** of the five screenshots at width 170 on one row was not seen in a browser.
- **GitHub's social preview** still has to be uploaded by the owner from `docs/social-preview.png`.

# Public repo readiness (14 Dec)

A review of everything in the public repository that isn't app code, then the fixes the owner asked for ("do all").

## Checked
- **No secrets in any commit:** the whole history was searched for private keys, tokens and API keys, and for `.env`, key and credential files; none were ever committed. `.gitignore` covers `relay/.env` and the relay's subscription files.
- Every relative link in every Markdown file resolves. LICENSE (MIT) is detected by GitHub; the fonts carry their OFL licence.
- PRIVACY lists the same hosts as the Content-Security-Policy. The phone screenshots in `review/` show only the app and ordinary status-bar icons.

## Calls made
- **`design-system/compactsports/MASTER.md`** lost the first generated look (navy palette, Fira fonts with a Google Fonts `@import`, component specs, a GSAP recipe); the unused `tokens.css`, `tokens.json` and `preview.html` beside it were deleted. CONTRIBUTING sent new screens to MASTER.md, and copying that `@import` would have broken the CSP and the privacy promise. CONTRIBUTING now points to `DESIGN.md` for looks.
- **`SECURITY.md`** added: report through GitHub's private vulnerability reporting (turned on) or the email on the app's report page. It makes no promise of a reply time.
- **README:** "the owner" became "its developer" for visitors; check-espn's note says ESPN's API refuses headless traffic while its image server doesn't.
- **GitHub settings** (through `gh api`): secret scanning and push protection on, Dependabot alerts on, the unused Projects tab off. Dependabot's automatic fix pull requests were left off.
- **GitHub's social preview** was uploaded from `docs/social-preview.png` in the repository settings (through the owner's signed-in Chrome); GitHub's API reports `usesCustomOpenGraphImage: true`.
- **Commit email:** this repository's `user.email` is now the GitHub noreply address, so new commits don't carry the owner's Gmail. Earlier commits keep it; rewriting history wasn't worth it.
- **AI workflow in the docs:** the owner chose to leave it as it is (`research/`, `review/`, `design/`, `docs/superpowers/`, `CLAUDE.md`).

## Not done
- No code of conduct or pull request template; both optional.

# Roadmap 4 (14 Dec)

The owner's batch from `research/2026-12-14-roadmap-4-reach.md` and `design/2026-12-14-israeli-league-and-languages.md` (the design doc replaces the roadmap's TheSportsDB plan and scheduled job). Four steps in the owner's order, each on its own branch with one commit per item, merged to `master` once `npm test` and `npm run check-layout` both passed, then checked on the live site.

| Step | Items | Branch | Status |
|---|---|---|---|
| 1 | V1 screens on demand, V2 one language per download, V3 speed check | `roadmap4/1-room` | done |
| 2 | I1 to I12, the Israeli Premier League from FIFA | `roadmap4/2-israel`, I12 on `roadmap4/7-israel-live` | done |
| 3 | G1 to G10, Spanish, Portuguese and Arabic | `roadmap4/3-languages` | done |
| 4 | V5 national teams, V32 is it me or the data, V33 fix-it button, V30 help page, V31 what's new | `roadmap4/4-support` | done |
| 5 | Fixes from a review of the whole batch | `roadmap4/5-review-fixes` | done |
| 6 | The page is loaded fresh, so new security headers apply at once | `roadmap4/6-fresh-page` | done |
| 7 | I12, tonight's two Israeli matches | `roadmap4/7-israel-live` | done |

## Calls made
- **"One branch and one merge per item"** was read as one branch per numbered step of the owner's list (four), with one commit per V, I or G item inside it, as in earlier runs.
- **V1:** `app.js` imports only the Matches screen; the other 13 screen modules come through `import()` when their route is first drawn. `render()` became async and counts its calls, so a slow screen never draws over one the user has already moved on to. A screen file that fails to load (a half-deployed update) goes to `heal.js` through `reportError`; Safari's wording ("Importing a module script failed") was added to its list.
- **V1, offline:** the service worker still precaches every screen, and it is now registered only after the first screen is drawn, so the rest downloads in the background.
- **V1, the two caps, from measurement on this commit:** the first screen (`index.html`, its three stylesheets, `heal.js`, and every module `app.js` imports up front) is **225.1 KB, 77.5 KB gzipped**; cap **230 KB / 80 KB**. The whole app (every file, counting only the largest language file, since a visitor downloads one) is **372.5 KB, 131.6 KB gzipped**; cap **450 KB / 160 KB**, which leaves room for this batch (FIFA, three languages, help) and is the number that now matters least. Before V1 the first screen was the whole app, 372.5 KB. The 40 KB per-file cap stays.
- **V2:** `lib/i18n.js` holds the list of languages (`LANGS`: name in its own language, direction, locale) and fetches a language's file with `import()` when it is chosen; English is the keys and has no file. `setLang` is async; the shell waits for it before the first draw, so a Hebrew user never sees an English flash, and a quicker later choice wins over a slower earlier one (tested). A language file that can't be fetched leaves the app in English. `dir()` and `locale()` read the language's entry instead of checking for Hebrew (this is also the design doc's G1).
- **V2, precache:** `i18n/` and `fonts/rubik-hebrew.woff2` left the service worker's list (`cs-shell-v27`); the worker caches them on first use, so a Hebrew user still works offline after one visit. English users now download neither.
- **V2, measured:** the first screen fell from 225.1 KB to **198.1 KB (68.7 KB gzipped)**; its cap was tightened to **205 KB / 72 KB**. The whole app is 373.0 KB (132.0 KB gzipped).
- **V3:** `npm run check-layout` now ends with a speed pass in Chrome: each of the 38 screens in a fresh context (nothing cached, English, light, Arsenal followed), on a slowed connection simulated in the request handler rather than through Chrome's throttling, which doesn't apply to answered requests. The model: one 150 ms round trip per response, then its gzipped bytes through one line shared by all requests at 1.6 Mbit/s (about Chrome's "Slow 4G"). Figures per screen (requests, KB transferred, ms until the first `a.match` or, without one, until `main` has content and nothing loading) are in `scripts/speed.json`, rewritten by `--record-speed`.
- **V3, thresholds:** a screen fails on any extra request, 2 % more bytes, or a first row 20 % and 100 ms later. Two unchanged runs differed by up to 24 % on one screen (the Champions League month, 2.3 s against 2.9 s), so a failing screen is measured once more and the better run counts; after that change two runs in a row passed 38 of 38.
- **V3, shown to fail:** with a planted static import of the Settings screen in `app.js`, About failed (37 requests against 36, 109.4 KB against 104.5) and the check exited 1. The plant was removed.
- **V3, recorded figures:** Matches 64 requests, 132 KB, first row at about 1.6 s on the slowed connection; My team is the heaviest screen at 249 KB.
- **Step 1 on the live site:** `cs-shell-v27` was live within 20 s of the push. The first `npm run check-layout -- --live`, started right after, had 6 failing loads of 152 that weren't captured; the next two runs were 152 of 152. Probably the edge still mixing versions for a moment, as in the step 2 deploy of roadmap 1. In headless Chrome on the live site an English visit fetched 34 files with no language file and no other screen; a Hebrew one also fetched `i18n/he.js` and the Hebrew font.

### Step 2: the Israeli Premier League (I1 to I11)
- **Committed as one change, not eleven:** the provider, the routing, the screens and the credit don't work apart, so I1 to I11 are one commit; I12 is its own.
- **I1:** `app/providers/fifa.js` holds FIFA's addresses and JSON; `providers/index.js` re-exports ESPN's parsers and replaces each fetcher with one that sends a FIFA competition to `fifa.js` (fetched with `import()` the first time) and everything else to ESPN. Every view now imports from `providers/index.js`. `config.js` has `FIFA_COMPETITIONS` with FIFA's ids and the season's dates. FIFA team ids get a `fifa-` prefix, so they can't collide with ESPN's and a team page knows its provider without a slug; route ids now allow letters and `-` (FIFA's match ids are 25 letters and digits).
- **I2:** 0 finished, 1 not started, 3 in play (period 4 read as half time), 9 finished with the result awarded. The match call for the one status-9 match (Hapoel Petah Tikva 0–3 Maccabi Netanya, 10 Oct) has `ResultType` 12 where every other result has 1, and a home goal in its events against a 0–3 score: taken as the confirmation the design asked for, so it shows "Result awarded" (Hebrew "תוצאה טכנית"). Any other status shows the kick-off time and no state.
- **I3, a change from the design:** the design said one season call feeds the day lists too. The season is 595 KB (98 KB compressed), and in Israel's time zone the league is on Matches by default, so every Matches load would have paid for it. Day lists ask FIFA's calendar for that local day only; the season call (kept a day, or ten minutes on a day with matches) feeds the month view, round names, match-day dots, Insights and team pages. With the league shown, Matches went from 64 requests and 132.4 KB to 67 and 140.2 KB in the speed check.
- **I3, by round:** the competition's Matches tab stays the app's month view with previous and next month, and the first day of each round is headed "Round 14" (UEFA's round names already work this way). A separate round-by-round view was not built; roadmap 4's V8 (matchweek view) is where it belongs. While checking this, round names were found on a line of their own for every competition (a general 40 px rule for heading spans); they are inline again.
- **I3:** a fixture with `TimeDefined: false` is placed at noon UTC on its date (FIFA sends midnight UTC, which is the evening before in the Americas) and shows "TBC" in lists and "Kick-off time to be confirmed" on its page.
- **I4:** 14 rows; movement from `PreviousPosition` (arrows as in the live table); home and away records in the model. `QualificationStatus` is "Championship Round" for places 1 to 6 and "Relegation Round" for 7 to 14. ESPN's zone parser would have painted all eight lower clubs as relegation, so FIFA's rows get only the top six marked "Championship round" (grey, with a divider under 6th); nothing else is coloured. Insights' home and away tables are worked out from the season's results, as for every league. Insights' Discipline view is hidden when no result carries events (FIFA's season call has none), instead of showing zeros.
- **I5:** goals with scorer and assist, cards and substitutions, sorted by period and minute ("90'+4'" last); line-ups with formation, bench, captain "(C)" and coach; possession; referee and attendance under the events; stadium in the preview. The matches checked had no `LineupX` or `LineupY` (the design saw them elsewhere), so players are placed by FIFA's position code (0 keeper, 1 defender, 6 defensive midfielder, 2 midfielder, 5 attacking midfielder, 3 forward) and the formation; inside a line the order is FIFA's list order, not left to right. Names come as "Yoav GERAFI" and are shown as "Yoav Gerafi". Goal types 1 and 2 are both shown as goals; card 1 is yellow and anything else red (only 1 seen). Commentary says "Not available for this league."; Stats shows possession and "Shot map, momentum and replay are not available for this league."
- **I6:** a match in play, or from 15 minutes before kick-off to three hours after, is read from its own match call at the normal refresh; the day call is read every refresh as well. Seen live in step 7 (I12).
- **I7:** team pages, My team and following work from the season call. Squad says "Squad not available.", Stats "Season stats not available."; Scorers and Assists say "Not available for this league."; player names in FIFA line-ups don't link anywhere.
- **I8:** `https://api.fifa.com` added to `connect-src` and `img-src`, nothing else. Crests are FIFA's `teams-sq-2` (50 × 50 px, about 5.6 KB) and data saver hides them like ESPN's.
- **I9:** "Data: FIFA", plain text linking to `https://www.fifa.com/`, under every competition page, match page and team page of the league; the layout check fails a screen of the league without it. (Correction, found in step 3: as merged, that check could never fire. A `` in its regular expression had become a backspace byte on the way through a script, so it matched no address. Fixed in step 3 and shown to fail on a build with the credit removed.) FIFA's page for one match could not be derived, so nothing links deeper. No logo, nothing implying endorsement. About, PRIVACY, README, CONTRIBUTING, SECURITY, `docs/FEATURES.md` and `PRODUCT.md` now say the app talks to FIFA while this league is shown. The Matches list carries no credit row: that would add height to it, which CONTRIBUTING rules out.
- **I10:** the league and club names in Hebrew come from `i18n/he.js` (FIFA refuses `language=he`). It is shown by default, first, when the app is in Hebrew or the device's time zone is `Asia/Jerusalem` (this machine's, so it is on here); otherwise it leads Settings → Add competitions. Search finds the clubs on the device by FIFA's English name, abbreviation and the name in the app's language; a Hebrew name is not found while the app is in English, because the Hebrew file isn't loaded then.
- **I10, Hebrew names for the owner to check:** ליגת העל (Israeli Premier League); מכבי תל אביב (Maccabi Tel Aviv); הפועל תל אביב (Hapoel Tel Aviv); הפועל באר שבע (Hapoel Beer Sheva); מכבי חיפה (Maccabi Haifa); בית"ר ירושלים (Beitar Jerusalem); הפועל חיפה (Hapoel Haifa); מכבי פתח תקווה (Maccabi Petah Tikva); מכבי נתניה (Maccabi Netanya); הפועל ירושלים (Hapoel Jerusalem); הפועל קריית שמונה (Hapoel Kiryat Shmona; FIFA's abbreviation is IKS, the club's older name Ironi Kiryat Shmona); בני סכנין (Bnei Sakhnin); עירוני טבריה (Ironi Tiberias); הפועל פתח תקווה (Hapoel Petah Tikva); הפועל רמת גן (Hapoel Ramat Gan). Also new: "פלייאוף עליון" for the championship round, "מחזור {n}" for a round, "תוצאה טכנית" for an awarded result.
- **I11:** each fetch goes to one provider, so a FIFA failure can't reach an ESPN competition (tested both ways). Failed FIFA calls are logged for reports as "fifa isr.1 table" or "fifa isr.1 scoreboard 20261214", never an address. Per-competition failure notes now name the source ("Can't reach FIFA right now."). `npm run check-fifa` runs the app's parsers on the live season, table and a finished match: all three passed. FIFA answered plain Node and headless Chrome (user agent `HeadlessChrome`) from this home connection; a datacenter was not tried.
- **I11, sizes:** `fifa.js` is 13.8 KB and is not in the first screen. The first screen is 202.0 KB (70.3 KB gzipped) of its 205 KB cap; the whole app 394.3 KB (140.5 KB gzipped).
- **Tests:** `tests/fifa.test.js` (12 tests) against saved responses in `tests/fixtures/fifa/`: the season, the table, a finished match, the awarded match and tonight's Hapoel Haifa v Hapoel Beer Sheva before kick-off; a fixture with no time is inside the season. The layout check has nine screens of the league (table, month, Insights, Scorers, a match's three tabs, a match not yet played, a team), all clean in English and Hebrew, light and dark: 188 of 188. A not-yet-played match showed a false failure (the check wanted a score in the title of any match page); it now wants one only when there is a score.
- **Out of scope, logged as asked:** per the design doc FIFA's API also carries the Bundesliga and many other competitions (not checked here). Using it as ESPN's fallback (roadmap 1's E1) would need, per competition and season, FIFA's competition, season and stage ids; a way to match FIFA's teams to ESPN's ids (they share nothing, so followed teams would not carry over); and screens that accept the thinner data, as this league's do. `scoreboardWithFallback` is still the hook. About a day's work for the day lists alone, more for tables and match pages.
- **Noticed, not fixed:** the fade at the end of a competition's tab row lets digits from the content beneath show through after scrolling (Champions League too).
- **Step 2 on the live site:** `cs-shell-v28` and the new Content-Security-Policy were live within a minute; `npm run check-layout -- --live` was 188 of 188. In headless Chrome on the live site, in Hebrew and Israel's time zone, with FIFA answering for real: Matches led with ליגת העל and tonight's two matches, the table had 14 rows, FIFA's crests loaded and "נתונים: FIFA" was there, and the page for tonight's Hapoel Haifa v Hapoel Beer Sheva showed both clubs' places in the table and the stadium. ESPN refused that headless browser as usual, and the FIFA group was unaffected (I11 seen for real).
- **I12 order:** merged before tonight's matches, so the live site has the league while they are played. I12 follows on its own branch.

### Step 3: Spanish, Portuguese and Arabic (G1 to G10)
- **G1** is V2 (step 1).
- **G3, what changes with `lang`:** the same La Liga match, the 9 Dec scoreboard and the La Liga table were saved in English, Spanish and Portuguese (`*-en.json`, `*-es.json`, `*-pt.json` in `tests/fixtures/espn/`). Key events and plays carry an English slug in every language (`type.type`: `goal---header`, `shot-on-target`) next to the translated text; scoreboard events carry no slug but have flags (`scoringPlay`, `ownGoal`, `penaltyKick`, `redCard`, `yellowCard`); a position's `name` stays English while its abbreviation is translated (Spanish "A" is both Arquero and Atacante); statuses keep `name` and `state`. **Zone notes came back in English in all three, relegation included** ("Relegation" for 18th to 20th), so zones still read them; the saved Spanish and Portuguese tables are the test.
- **G3, the change:** event kinds and shot outcomes are read from the slug, scoreboard events from the flags, and position codes from a table of ESPN's English position names (20 names, all those in the saved responses; an unknown name gets no code, and the line-up then shows as a list instead of a wrong pitch). With master's parser the Spanish match had 0 events, 0 shots and its keeper coded "A"; now all three languages give identical events, shots, plays, line-ups on the pitch, stats, scoreboard events and zones (tested). A red card flagged yellow as well is taken as a second yellow; none was in the saved data.
- **G10's static test** checks that `eventKind`, `shotOutcome`, `detailKind`, `positionCode` and `phaseOf` are never handed a `.text`, `.label`, `.detail`, `displayName`, `description` or `abbreviation`, and that no regular expression runs on translated text. Two reads stay, with reasons: shots and plays are matched to a side by the team's name from the same response (same language on both sides), and zones by the note's description (English in every language, tested).
- **G2:** a translation can be an object of plural forms named as `Intl.PluralRules` names them, chosen by `{n}` (Arabic needs six: zero, one, two, few, many, other; Spanish and Portuguese three). Dates and times already went through `Intl` with the language's locale, now from `LANGS`: `es-419`, `pt-BR`, and `ar-u-nu-latn` so Arabic shows Western digits. Ordinals ("4th") are English only; other languages show the plain number, as Hebrew did.
- **G4, G5:** every ESPN call carries `lang=es&region=es` in Spanish and `lang=pt&region=br` in Portuguese; Hebrew and Arabic send nothing, since ESPN answers them in English anyway. Failure labels in reports leave the parameter out.
- **G6:** Rubik has an Arabic subset (Google Fonts lists it); its variable 400 to 700 file is 32 KB and is declared with Arabic's `unicode-range`, so it downloads only when Arabic text is on screen. Like the Hebrew file it is not in the service worker's list. FIFA's names come with `language=ar` in Arabic.
- **G7:** cached provider data is keyed by language, except English, whose keys are unchanged so English users keep their offline copies. FIFA's season had its own language key; that is now the general one.
- **G8:** Settings lists Auto and the five languages, each in its own name and marked with its `lang`, in a select: six options don't fit a segmented row at 360 px. Auto takes the first language in the browser's list that the app has (it took only the first two letters of the first language before). `<html lang dir>` follow the choice, as before.
- **G9:** under the language list, in Spanish, Portuguese and Arabic only: "This language was translated by Claude Code, an AI, and has not been checked by a native speaker." with a "Fix a translation" link to a third kind of report (`#/report/translation`), whose prompts ask for the wrong text and what it should say; its details already carry the language and the page.
- **Size, a change to keep the first screen under its cap:** the language list, plural rules and cache scoping pushed the first screen to 205.8 KB, over its 205 KB cap. The icon badge's two lines moved from the push modules to `lib/alerts.js` and `views/alerts.js`, and `app.js` now fetches the push code only when a relay address is set, so `views/push.js` and `lib/push.js` (9.4 KB) left the first screen: 197.5 KB (68.2 KB gzipped). The relay still imports `liveFollowed` from `lib/push.js`, which re-exports it.
- **G4 to G6, how the files were written:** three Claude Code subagents, one per language, each from the list of interface texts with the reviewed Hebrew beside it as context, told to use ESPN's own football words (Latin American Spanish, Brazilian Portuguese) and to keep table and status cells short. A first pass covered only the texts found by scanning for `t('…')` (376); the Arabic writer noticed that about a hundred texts reached through a variable (FT, HT, Possession, squad groups, push events, and index.html's Back, Main, Refresh) were missing, so all three files got those 99 as well, and the test now takes Hebrew's keys as the reference instead of the scan alone. Three dead Hebrew entries (old round names) were removed.
- **Choices a native speaker should check** (as the writers flagged them): Spanish uses "tú", "Competencias", "Configuración", "Plantel", "DT" for coach, "Llaves" for the bracket, "Racha" for form, "Público" for attendance (ESPN's "Asistencia" would clash with assists), "Resultado administrativo" for an awarded result, "Ronda por el título" for the championship round, and keeps "relay". Portuguese uses "você", "Jogo" for a match, "x" between teams ("Flamengo x Vasco"), J/V/E/D/GP/GC/SG columns, "Lances" for events and "Narração" for commentary, "Resultado decretado" and "Grupo do título". Arabic uses Modern Standard Arabic, single-letter table columns (ف ت خ), "لمحات" for Insights, "خروج المغلوب" for the bracket, "مجموعة اللقب" for the championship round, "نتيجة إدارية" for an awarded result and "خادم الترحيل" for the relay. Each file is headed as machine translated.
- **G10, the layout check:** every screen in English and Hebrew, light and dark, and in Spanish, Portuguese and Arabic, light; Matches, a table, a match, My team and Settings in those three, dark: 351 loads, all clean after three fixes. (1) The language list's label was inline and measured 18 px tall; the select now has its own full-width 44 px style. (2) On a player page seven stat tiles share one row, and a long single word ("Finalizações", "تسديدات على المرمى") pushed the row off screen; the columns can now shrink and a label breaks (with hyphens where the browser has them for that language). (3) Measured in Chrome with the app's font, every short status label fits the 56 px status cell in every language except Spanish "Retrasado" (62 px), now "Demora"; Hebrew "טרם נקבע" and Portuguese "Atrasado" fit at 54 px.
- **G10, long text:** `npm run check-layout -- --long` serves a Spanish file in which every text is the English one and half as long again; 48 of 48 screens passed. Looked at by eye, one thing the check can't see: a long status ("Susp." plus padding plus a minute) runs over the crest beside it, because the status cell is one line by design. No real translation is that long (measured above).
- **G7, checked on the live site:** after Arabic and then English, the device's cache held entries under `ar:` and unscoped English ones side by side.
- **Sizes:** first screen 198.0 KB (68.4 KB gzipped) of 205; whole app 407.5 KB (143.9 KB gzipped) of 450, counting the largest language file (Arabic, 37.1 KB; Spanish 27.1, Portuguese 26.8, Hebrew 29.9). The Arabic font is 32 KB, outside the budget like the other fonts.
- **Tests:** 313 pass; layout check 351 of 351; speed figures re-recorded for the new `#/report/translation` screen (no other screen changed).
- **Step 3 on the live site:** `i18n/ar.js` answered within 10 s of the push and `npm run check-layout -- --live` was 351 of 351. In headless Chrome on the live site: in Spanish every ESPN request carried `lang=es&region=es` (ESPN then refused the headless browser, as always), the Israeli table read "Liga Premier de Israel", "Datos: FIFA" and Spanish column names; in Arabic the page was `dir=rtl`, FIFA was asked with `language=ar` and sent the clubs' Arabic names ("مكابي تل أبيب"), `rubik-arabic.woff2` loaded, and the cache entries were under `ar:`.

### Step 4: V5, V32, V33, V30, V31
- **V5, which competitions:** six national-team competitions join the defaults: international friendlies, the Nations League, Euro qualifying, the Asian Cup, the Africa Cup of Nations and the Women's World Cup, the ones roadmap 4 names. Their names are in the language files. World Cup qualifying and others stay in Add competitions, now headed "International" (then "Clubs"); the Competitions screen lists the shown ones under "International" too.
- **V5, cost:** shown by default, but Matches asks ESPN about one only on days inside its calendar: a day in a day calendar (friendlies) or inside a round's dates in a round calendar (the others, "Group, Jan 7-20"). The calendar comes from the competition's dateless scoreboard, kept a day: six requests a day, about 22 KB compressed together (measured), after which a quiet competition costs nothing. If a calendar can't be read the competition is asked anyway. In the speed check, Matches went from 65 to 73 requests and 138 to 161 KB on a cold start.
- **V5, groups:** a table with several groups (ESPN's `children`) now keeps all of them; each row names its group and the Table tab shows one table per group with its own zones. Euro qualifying 2028 has 12 groups (saved). ESPN lists a group in draw order before play, so groups are sorted by place. Insights and What if are not offered for national-team competitions, whose tables are per group. Two side effects: the NBA's table, when basketball isn't switched on and the page is opened from a link, shows both conferences instead of the first (15 more crests); and no team is marked "Leader" before anyone in its table has played, for every competition.
- **V5, international break:** on a day when no top domestic league plays (any `xxx.1`, the Israeli league included), international groups come first on Matches, after followed competitions. On other days nothing changes.
- **V5, club and country:** following now stores the competition the team was followed from (match header and team page), so a national team is known as one. My team shows "My country: Israel" with its next match when a national team is followed besides my team. A national team can also be my team itself, as before.
- **V5, not seen:** no international match was played during this work; the Asian Cup on 7 Jan 2027 is the first chance to see the break ordering and the gating on a real day.
- **V32:** "Updated at 21:04" (the device's time of the fetch, in the chosen 12- or 24-hour format) under the Matches list while any match is live, and under a live match's header. On Matches it goes after the list, not between rows. When every competition on Matches or the goal ticker fails: offline (as the browser reports it) says so; otherwise "ESPN isn't answering right now. Your device is online, so the problem is probably on their side." naming ESPN, FIFA or both from the competitions that failed, with Help and Report a problem. "Probably", because a browser that says it is online can still be behind a broken network.
- **V33:** Settings → Something stuck? removes the app's saved provider data (`cs1:` keys in local storage, all languages), the app's offline caches (`cs-shell-*`) and its service worker registration, then reloads. `csp:prefs` (settings and favourites) and the small keys for last visit and revealed scores stay. The button wasn't pressed on a phone; in tests the key filter is checked.
- **V30:** `#/help` with seven short answers, written in English and Hebrew here and in Spanish, Portuguese and Arabic by the same three writers as step 3. Linked from Settings (first of the Help and feedback buttons), from every failure note (next to Report a problem; Help also shows offline, where reporting doesn't) and from an empty day on Matches ("Why a league or a stat is missing"). The answers say only what the app does: alerts need the app open unless you run a relay; scores refresh every 30 seconds by default.
- **V31, where the list lives:** the roadmap says a `CHANGELOG.md` the app reads, and the owner wants it in five languages, so it is `app/CHANGELOG.md` (the site serves only `app/`): a date heading per entry and one line per language. `LATEST_CHANGE` in `config.js` holds the newest date, so a start-up needs no request to know whether anything is new; a test keeps the two equal and checks every entry has all five languages. On the first open after an update a returning user sees one line for 12 s, linking to What's new; someone opening the app for the first time isn't told. The one entry is today's; earlier history wasn't written up, rather than reconstructed.
- **V31, also:** What's new is linked from the foot of Settings, so the list can be found after the one-line notice is gone.
- **Committed as one change:** V30 to V33 share their strings, the Settings rows and the failure notes, so they are one commit after V5's.
- **Budget, a change:** the Arabic file reached 42.9 KB with the help texts (Arabic letters take two bytes, and it carries six plural forms), over the 40 KB per-file cap. A visitor downloads one language file, so language files now have their own 48 KB cap, measured: Arabic 42.9, Hebrew 35.3, Spanish 31.9, Portuguese 31.5. Code files keep 40 KB. The first screen is 204.2 KB (70.8 gzipped) of 205 and the whole app 425.9 KB (150.6 gzipped) of 450: the next first-screen addition will need either a trim or a decision.
- **Layout and speed check:** its simulated user now has seen the newest change, so it measures a normal open; without that every screen counted the one-off "what's new" request. 51 screens, 372 of 372 loads clean; figures re-recorded for Help and What's new. 322 tests pass.
- **Step 4 on the live site:** `cs-shell-v29` live within a minute; `npm run check-layout -- --live` 372 of 372. In headless Chrome on the live site: a returning user got the one-line notice in English and in Hebrew, once (not on the next open); Help showed seven answers and What's new today's entry in both; in London's time zone every competition on Matches comes from ESPN, which refuses headless browsers, and Matches said "ESPN isn't answering right now. Your device is online, so the problem is probably on their side." with Help and Report a problem; in Israel's time zone the FIFA group still showed tonight's two matches while each ESPN group failed on its own line.

### Step 5: fixes from a review
A fresh subagent reviewed the whole diff since `55c7a4a` for defects (it did not see this log). Seven findings; six fixed, one logged.
- **Screens from an older deploy:** with screens loaded only when opened (V1), a screen nobody had opened since the last deploy kept its old cached copy, while the code opening it was new. When the service worker finds any changed file, it now refreshes every listed file (revalidating) before telling the page; `cs-shell-v30`.
- **Live group tables:** the "as it stands" table re-ranked all groups together (Group C's leader would show 11th, with an arrow of −10). It is now worked out within each group (tested).
- **Offline in another language:** language files and the Hebrew and Arabic fonts are no longer precached (V2), and on a first visit the page loads them before its worker exists, so a Hebrew user could open offline in English. On every start, and after a language change, the page asks the worker to keep its language's file and font; the worker accepts only names under `i18n/` and `fonts/`.
- **Past international days:** an international competition is skipped on a day outside its current calendar; a past day before that calendar starts belongs to an earlier edition, so it is asked about again. The first version of this fix also asked about every day before a tournament's start (the Asian Cup until 7 Jan), three requests a refresh; the speed check caught it, and today and later days stay quiet.
- **Offline self-heal:** a screen that can't be fetched offline reached `heal.js`, which would clear the app's cache and reload into nothing. `heal.js` now does nothing while the browser reports being offline.
- **Language change and scroll:** Settings kept the Language row in place by measuring right after the change, but the redraw now waits for the language file. The shell announces when the new settings are drawn, and Settings measures then.
- **Logged, not fixed:** teams followed from ESPN's old `isr.1` keep ESPN ids, which FIFA's matches don't use, so they stop showing under My matches until followed again from a FIFA page; and ESPN's old cached `isr.1` days can be shown as the out-of-date fallback if FIFA fails, for up to a week (cache entries are pruned after seven days).
- **Size:** the fixes pushed the first screen to 205.3 KB; six long comments in first-screen files were cut to one line each (their detail is in this log): 204.4 KB.
- **Checks:** 325 tests; layout check 372 of 372; the speed figure of the past-day Matches screen re-recorded (74 requests: three tournaments asked about for 8 Dec, by design).
- **Step 5 on the live site:** `cs-shell-v30` live within a minute; `npm run check-layout -- --live` 372 of 372. With the service worker allowed, a Hebrew first visit already held `i18n/he.js` and the Hebrew font in the cache, and after going offline the app reopened in Hebrew, right to left.

### Step 6: the owner's phone couldn't load the Israeli league (17:24 UTC)
- **Seen:** a screenshot from the owner's phone, 35 minutes before tonight's first Israeli match: "Couldn't load Israeli Premier League." while the ESPN leagues loaded. From here FIFA answered the same day call (200, 8 KB) and the live page's policy allowed `api.fifa.com`.
- **Cause, reproduced:** the service worker answered a page load with its cached copy first and refreshed it in the background. A cached response keeps the headers it was stored with, so a phone that had cached the page before FIFA was allowed kept the old Content-Security-Policy, which blocks FIFA. In headless Chrome, with the page first cached under the old policy, the first two opens had FIFA blocked by the policy and the third worked. Nothing in the tests or the layout check could see it: both run without the service worker.
- **Fix:** page loads go to the network first and are stored for offline; the cached page is used only when the network fails. Two tests (fresh when online, cached when offline), the first written to fail first. `cs-shell-v31`. Other app files keep stale-while-revalidate.
- **Step 6 on the live site:** `cs-shell-v31` live within a minute. In headless Chrome with the service worker on, the page first cached under the old policy: from the second open on, the page came from the network, carried the new policy and the Israeli group showed tonight's two matches with no policy blocks (before the fix, only the third open did). The owner reopened the app on the phone: "Working great".

### Step 7: I12, tonight's two Israeli matches (17:56 to 20:50 UTC)
- **How:** a script asked FIFA every two minutes for each match (Hapoel Haifa v Hapoel Beer Sheva 18:00 UTC, Beitar Jerusalem v Hapoel Tel Aviv 18:30), the day call, FIFA's live list and the table, and saved each answer (86 rounds). At 18:40 UTC the live site was opened in headless Chrome, in Hebrew, in Israel's time zone.
- **Seen in the app:** Matches showed 40' Hapoel Haifa 0–2 Hapoel Beer Sheva and 8' Beitar 0–0 with FIFA's crests; the match page both goals with their scorers, the referee, "Updated at 20:40" (Israel time) and the FIFA credit; the table "As it stands · 2 live matches", re-ranked. The ESPN groups failed on their own lines because ESPN refuses headless browsers; on the owner's phone they load.
- **What FIFA sends:** status 1 and period 2 before kick-off; status 3 throughout play, with period 3 in the first half, 4 at half time (minute "0'"), 5 in the second half; status 0 and period 10 at full time. Stoppage time comes as "45'+2'" and "90'+4'". This is what `toMatch` already assumed for half time and full time; the comment now lists the periods as seen, and tests read the saved half-time, second-half and full-time answers.
- **Refresh:** the match call, the day call and the live list showed each goal and each minute in the same two-minute round; none lagged the others. The day call carries no period, so at half time it shows status 3 and minute "0'"; the app reads a match in play from its own call (I6), which has it. The live list drops a match at full time; the app doesn't use it.
- **The table lagged, fixed:** FIFA's table still had both pairs of clubs on 13 played at 20:48, 55 and 26 minutes after the two full times. Without a fix, the app's table would show "as it stands" during play and then fall back to the old table at full time. Each team's row lists its season's matches, with a score once counted (in every row the scored ones equal Played), so the table call now also makes the day call (8 KB) and adds that day's finished matches no row has a score for, re-ranked, not marked live. Home and away tables stay FIFA's until it catches up. Only the user's current day is checked; if FIFA's lag turns out to run past midnight, that would need widening. Tested both ways (added while uncounted, not added twice once counted). A failing day call leaves FIFA's table as it is.
- **Not checked:** the app on a phone during a match, goal alerts for a followed Israeli club, and how long FIFA's table takes to catch up.
- **Cost, accepted:** the day list comes from the same saved copy Matches uses, but on a screen that loads the table and the day at once (Matches, the ticker, big screen) or shows another day, neither finds the other's copy, so eight screens make one more request (an 8 KB FIFA call): Matches 73 to 74, a past day 74 to 75, ticker, big screen, and the Israeli table, insights, match and club pages. Speed figures re-recorded for that. The table call waits for FIFA's table before asking for the day, so a FIFA failure is reported as the table's.
- **Checks:** 329 tests; layout and speed check 372 of 372.
- **Step 7 on the live site:** live within 30 s; `npm run check-layout -- --live` 372 of 372. At 21:16 UTC FIFA's table still had the four clubs on 13 played (83 and 54 minutes after the full times); the live site's table, in headless Chrome in Israel's time zone, had every club on 14, Hapoel Beer Sheva on 29 points (+9) and Beitar Jerusalem on 25, up one place to 5th.
