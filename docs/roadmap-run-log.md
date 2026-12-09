# Roadmap run log

Unattended implementation of `research/2026-12-09-feature-roadmap.md`, started 9 Dec 2026 16:53 UTC.
Each step in the owner's ORDER runs on its own branch, is merged to `master` when its tests pass, and is deployed by Cloudflare Pages.

## Progress

| Step | Items | Branch | Status |
|---|---|---|---|
| 1 | A1 Favourites, A2 Settings, A3 day navigation | `roadmap/1-personal` | done |
| 2 | B1 match preview, B5 commentary, B6 team pages | `roadmap/2-depth` | done |
| 3 | B3 shot map, B2 pitch lineups and player sheet, B8 better tables | `roadmap/3-pitch` | todo |
| 4 | C1 live alerts while open, C5 install guidance and shortcuts | `roadmap/4-app-feel` | todo |
| 5 | A4 choose competitions, B7 player pages, B9 brackets, B4 momentum | `roadmap/5-breadth` | todo |
| 6 | C2 floating scoreboard, C3 share card, C4 calendar, C7 export/import | `roadmap/6-extras` | todo |
| 7 | E2 change detector, E4 budget, E1 second provider | `roadmap/7-staying-power` | todo |
| 8 | D0 spike, D1 alert controls, D2 badge | `roadmap/8-push` | todo |
| 9 | C6 languages, E3 open-source launch, E5 other sports | `roadmap/9-reach` | todo |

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

## Blocked

(none yet)

## Data coverage

| Field | eng.1 | esp.1 | ger.1 | ita.1 | fra.1 | UCL | UEL | UECL |
|---|---|---|---|---|---|---|---|---|
| `leagues[0].calendar` as match days | 83 | 95 | 70 | 82 | 76 | rounds only | rounds only | rounds only |
| Summary `lastFiveGames` (finished / upcoming) | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / 5+5 | 5+5 / not checked | not checked / 5+5 | not checked / 5+5 |
| Summary venue | yes | yes | yes | yes | yes | yes | yes | yes |
| Summary commentary (finished) | 124 | 120 | 110 | 95 | 147 | 135 | no finished match in window | no finished match in window |
| Team squad / all-competition schedule | 33 / 26 | 35 / 25 | 31 / 18 (team 127); 132 gave 0 | 33 / 26 | 28 / 23 | 33 / 26 | 41 / 27 | 27 / 12 |
| Squad `injuries` | empty for every team checked (8 teams) | | | | | | | |

## Live test

(filled in when the captured data is analysed)
