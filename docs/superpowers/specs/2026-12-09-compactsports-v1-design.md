# CompactSports v1 — design

Name: the app is called **CompactSports**. "Not365" was the working title; older notes may still use it.

Date: 9 Dec 2026. Status: handed to the coding agent for planning, development and deployment. The owner chose the web-app approach, the v1 scope below and Cloudflare Pages for hosting; the detailed calls marked "builder's" have not been individually reviewed.

Companion doc: `research/free-sports-data-apis.md` (why ESPN, and what the alternatives are).

## Intent

A compact, convenient, ad-free football score tracker that is free for everyone, starting with something the owner can use personally right away. It is a reaction to apps like 365Scores, which are free but cluttered with ads and betting content.

## Goals

- Follow eight competitions: Premier League, La Liga, Bundesliga, Serie A, Ligue 1, Champions League, Europa League, Conference League.
- See matches by day with live scores.
- See each competition's table.
- See a match page: goals and cards, lineups, match stats.
- See league stats: top scorers and assists.
- Cost nothing to run: no server, no paid data.
- Work on phone and desktop from one codebase, installable to the home screen.

## Non-goals (v1)

- Goal alerts or any notification. The owner said to start without them.
- Accounts, sync, favourites across devices.
- News, video, odds, predictions.
- Other sports or other leagues. Adding a league should be a one-line change, but none are added in v1.
- Knockout brackets for the UEFA competitions. Fixtures and tables only.

## Anti-goals

- Ads, trackers, analytics of any kind.
- Any backend the owner has to run or pay for.
- Betting content. The data source returns odds; the app drops them.

## Constraints

- The data source is ESPN's unofficial site API. It is free and needs no key, but it is undocumented and unlicensed for third parties. It can change or block the app without notice. This is acceptable for a personal and open-source project; it is not a base for a commercial product.
- ESPN rejects proxy and datacenter traffic, so the app must call it from the user's own device. Expect the same from CI runners and cloud development sandboxes: test against saved responses there, and against the live API only from a real browser.
- Sandboxed chat-artifact pages cannot host this app: they block network calls to other hosts.

## Verified on 9 Dec 2026 (from a browser on the owner's computer)

- All eight scoreboards answer with HTTP 200 from a normal web page with no key:
  `https://site.api.espn.com/apis/site/v2/sports/soccer/{slug}/scoreboard`
  Slugs: `eng.1`, `esp.1`, `ger.1`, `ita.1`, `fra.1`, `uefa.champions`, `uefa.europa`, `uefa.europa.conf`.
- `?dates=YYYYMMDD` returns a given day. Each match carries status, clock, score, team logos and a list of goals and cards.
- Tables: `https://site.api.espn.com/apis/v2/sports/soccer/{slug}/standings` (played, won, drawn, lost, goals for and against, goal difference, points, rank). Checked for the Premier League only.
- Match page: `.../{slug}/summary?event={id}` returns team stats (possession, shots, shots on target, passes, corners, fouls, offsides, saves, tackles and more), lineups with formation, key events and text commentary. About 400 KB per match.
- League stats: `.../{slug}/statistics` returns the top 50 scorers and top 50 assist providers. About 670 KB, so it must be cached.
- Calls also succeed from a page with no origin, so the app works when opened as a local file.
- Not available from a browser: `.../teams` and `.../leaders` (the fetch fails). Not needed for v1.
- Not yet measured: how far live scores lag behind real time, and whether UEFA league-phase tables come back in the same shape as domestic ones.

## Approaches considered

1. **Installable web app (chosen).** Static site calling ESPN from the browser. Runs everywhere, free hosting, no store fees. Weak spot: later alerts are limited, especially on iPhone.
2. **Native Android app.** Best feel and a path to alerts, but Android only.
3. **Cross-platform app (Flutter or similar).** Covers everything eventually, but heavy for four screens, and the iOS store fee still applies.

The owner picked 1: it is the shortest path to "free for everyone" and to using it personally right away. The data layer is kept separate so a native wrapper can reuse it later.

## Design

### Screens

```
+--------------------------------+   +--------------------------------+
| CompactSports < Tue 9 Dec >    |   | < Premier League               |
|--------------------------------|   | [Table] [Scorers] [Assists]    |
| CHAMPIONS LEAGUE               |   |--------------------------------|
| 67'  Arsenal      2            |   |  #  Team        P  GD  Pts     |
|      Real Madrid  1            |   |  1  Arsenal    14 +10   31     |
| FT   Benfica      0            |   |  2  ...                        |
|      Shakhtar     0            |   |                                |
| LA LIGA                        |   +--------------------------------+
| 21:00 Rayo  v  Athletic        |
|--------------------------------|   +--------------------------------+
| [Matches]  [Competitions]      |   | < Arsenal 2 - 1 Real Madrid 67'|
+--------------------------------+   | [Events] [Lineups] [Stats]     |
                                     | 12' Goal  Saka                 |
                                     | 31' Yellow  Rice               |
                                     +--------------------------------+
```

- **Matches.** One day at a time, with previous and next day. Matches grouped by competition, live ones first. Tapping a match opens its page.
- **Competitions.** The eight competitions. Each opens to Table, Scorers, Assists.
- **Match page.** Header with score and status, then Events, Lineups, Stats.

### Structure

- Plain HTML, CSS and JavaScript modules. No framework, no build step, no dependencies. (Builder's call: fastest to ship, nothing to maintain, deployable anywhere. The owner is free to pick a different stack during the build.)
- `providers/espn.js` is the only file that knows ESPN's URLs and JSON. It converts responses into the app's own small model: Competition, Match, MatchEvent, Lineup, TeamStats, TableRow, Leader. Views only see that model. A second provider can be added without touching views.
- `config.js` holds the list of competitions. Adding one is one line.
- Web app manifest and a small service worker that caches the app's own files, so it installs to the home screen and opens instantly. Data is not served stale from the service worker.

### Refresh and caching (builder's calls)

- Scoreboard: every 30 seconds while any match on screen is live and the page is visible; otherwise only on open, on day change and on manual refresh.
- Open match page: every 30 seconds while that match is live.
- Tables: cached 5 minutes. League stats: cached 1 hour.
- Polling stops when the page is hidden.
- Last good response is kept in the browser so the app shows something when ESPN is unreachable, marked with its age.

### Other calls (builder's)

- Times in the device's time zone. English only.
- Light and dark theme following the device setting.
- Team logos loaded from ESPN's image host, with the team abbreviation as fallback.
- No personal data collected or stored. Nothing leaves the device except requests to ESPN.

### Failure handling

- A failed request shows the cached data with "updated N min ago" and retries with backoff.
- A competition that fails does not block the others.
- Unknown fields from ESPN are ignored, never fatal.

### Testing

- The provider is tested against saved ESPN responses: scoreboard, summary, standings, statistics.
- A live check during a match night, comparing scores and timing against a broadcast.

## How to build it (owner's choices, 9 Dec 2026)

- **Process: the Superpowers plugin.** Treat this document as the spec. Copy it into the repo at `docs/superpowers/specs/2026-12-09-compactsports-v1-design.md`, confirm any of "builder's calls" the owner has not yet reviewed, then go to the plan (writing-plans), and build test-first with verification before anything is called done.
- **Visual design: the ui-ux-pro-max skill.** Before the first screen, use it to generate one design system for the product and persist it in the repo (its `--design-system --persist` mode writes `design-system/<project>/MASTER.md`). Every screen follows that file.
  - Brief for it: a live football scores app; compact and dense; mobile-first, also good on desktop; light and dark themes; fast to scan mid-match; calm, with no ad-like or betting-style visuals.
  - Stack constraint: plain CSS with the design tokens as CSS custom properties, no Tailwind and no component framework, unless the owner changes the stack decision above. The skill is stack-aware and may suggest otherwise.
  - It needs Python 3 for its search script.

## Build order

### Step 0: save sample ESPN responses into the repo first

The provider tests need them, and a cloud sandbox probably can't reach ESPN (the one used for this research got a 403 from its network proxy). If the coding agent runs locally on the owner's machine it can fetch them itself. Otherwise ask the owner to open the four URL types below in a browser and save the JSON.

Save them under `tests/fixtures/espn/`:

| File | URL |
|---|---|
| `scoreboard-eng.1.json` | `https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard` |
| `scoreboard-uefa.champions-20261208.json` | `https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard?dates=20261208` (a finished matchday with goals and cards) |
| `standings-eng.1.json` | `https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings` |
| `standings-uefa.champions.json` | `https://site.api.espn.com/apis/v2/sports/soccer/uefa.champions/standings` (league-phase shape is unverified) |
| `summary-eng.1-401879212.json` | `https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/summary?event=401879212` (Everton 2-2 Fulham, 6 Dec 2026) |
| `statistics-eng.1.json` | `https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/statistics` |

Also capture one scoreboard and one summary while a match is in play, when the chance comes. The live status values were not observed during research.

### Then

1. ESPN provider and its tests against the saved responses.
2. Design system with ui-ux-pro-max, saved in the repo.
3. Matches screen.
4. Match page.
5. Competitions: table, scorers, assists.
6. Installable shell: manifest and service worker.
7. Connect Cloudflare Pages.

## Delivery

1. Static files usable immediately by opening `index.html` locally.
2. The same files published so the app works on a phone and can be installed.

### Hosting: Cloudflare Pages (owner's choice, 9 Dec 2026)

- Free plan: unlimited bandwidth and requests, 500 builds a month, HTTPS included (required for installing to the home screen), a free `<project>.pages.dev` address.
- Deploy through Cloudflare's Git integration with the GitHub repository (builder's recommendation): every push to the production branch deploys, and other branches and pull requests get preview URLs. Public and private repositories both work.
- Build settings for the no-build stack: no build command, output directory is the folder holding `index.html`.
- One manual step for the owner: the first connection, which means signing in to Cloudflare and authorising its GitHub app on the repository.
- Known limits: a Git-integrated Pages project cannot be switched to Direct Upload later, and changing the connected repository means recreating the project.
- Alternative if more pipeline control is wanted: a Direct Upload project deployed from GitHub Actions with the Wrangler CLI and a Cloudflare API token stored as a repository secret.
- Keep asset, manifest and service worker paths relative, so the same files also work from a local folder or any other host.

Other hosts looked at: GitHub Pages (free, public repo required on the free plan, served under a `/RepoName/` subpath), Netlify (300 credits a month, sites pause when they run out), Vercel Hobby (non-commercial use only).

## Confirmed by the owner (9 Dec 2026)

All of "builder's calls" above were reviewed and kept as written:

- Stack: plain HTML, CSS and JS modules, no build, no dependencies. Tests run on Node's built-in test runner.
- Refresh and caching: 30 s live polling (scoreboard and open match page), tables 5 min, league stats 1 h, polling stops when hidden, last good response shown with its age.
- Device time zone, English only, theme follows the device (no toggle), ESPN logos with abbreviation fallback, no personal data.
- Cloudflare Pages via Git integration: project `compactsports`, production branch `master`.
- Local use: ES modules are kept. Browsers block module scripts on `file://` pages, so "opening `index.html` locally" means serving the folder with `python -m http.server -d app` and opening `http://localhost:8000`. This replaces Delivery item 1.

Fixture findings (saved 9 Dec 2026 into `tests/fixtures/espn/`):

- UEFA league-phase standings have the same shape as domestic ones: one `children[0]` ("League Phase") with 36 entries and the same stat names.
- The scoreboard without `?dates=` returns the league's current matchday (eng.1 returned 12 Dec), not today. The app always passes `?dates=`.
- No match was in play at fetch time, so the live `status.type.state` value is still unobserved.

## Left to the builder

- Visual design details within "compact": spacing, type, colours. Worked out with ui-ux-pro-max.
- Exact shape of the internal model.
- Service worker caching details.
- Cloudflare Pages project name and production branch.

## Appendix: ESPN response fields observed

Seen in live responses on 9 Dec 2026. Anything not listed here is unverified.

### Scoreboard

Top-level keys: `leagues`, `season`, `day`, `events`, `provider`.

Per event:
- `id`, `date` (ISO, UTC), `name`, `shortName` (e.g. `"RMA @ ARS"`, away first)
- `status.clock` (seconds), `status.displayClock` (e.g. `"90'+4'"`), `status.period`
- `status.type.name` (e.g. `STATUS_FULL_TIME`, `STATUS_FINAL_AET`), `status.type.state` (`pre` and `post` observed; a live value was not observed, presumably `in`), `status.type.completed`, `status.type.description`, `status.type.detail`, `status.type.shortDetail` (e.g. `"FT"`, `"Scheduled"`)
- `competitions[0].competitors[]`: `team.abbreviation`, `team.logo` (e.g. `https://a.espncdn.com/i/teamlogos/soccer/500/510.png`), `score`, `winner`, `form`, a home/away marker and a season record
- `competitions[0].details[]`: goals and cards, each with `type` (e.g. "Goal", "Goal - Header", "Yellow Card", "Red Card"), `clock`, `team`, `athletesInvolved`
- `venue`, attendance, broadcasts; an `odds` entry that the app should ignore

Sizes: about 15 KB for a one-match day, 110 to 220 KB for a UEFA matchday.

### Standings

Top-level keys: `uid`, `id`, `name`, `abbreviation`, `children`, `season`, `seasons`.

Rows: `children[0].standings.entries[]`, each with `team.displayName` and `stats[]` of `{name, displayValue}`. Stat names seen: `gamesPlayed`, `wins`, `ties`, `losses`, `pointsFor`, `pointsAgainst`, `pointDifferential`, `points`, `rank`, `rankChange`, `overall`, `deductions`, `ppg`, `advanced`.

### Match summary

Top-level keys: `boxscore`, `format`, `gameInfo`, `lastFiveGames`, `leaders`, `broadcasts`, `pickcenter`, `odds`, `hasOdds`, `rosters`, `news`, `article`, `videos`, `header`, `seasonseries`, `keyEvents`, `commentary`, `wallclockAvailable`, `meta`, `standings`.

- `boxscore.teams[].statistics[]` with `name` values: `foulsCommitted`, `yellowCards`, `redCards`, `offsides`, `wonCorners`, `saves`, `possessionPct`, `totalShots`, `shotsOnTarget`, `shotPct`, `penaltyKickGoals`, `penaltyKickShots`, `accuratePasses`, `totalPasses`, `passPct`, `accurateCrosses`, `totalCrosses`, `crossPct`, `totalLongBalls`, `accurateLongBalls`, `longballPct`, `blockedShots`, `effectiveTackles`, `totalTackles`, `tacklePct`, `interceptions`, `effectiveClearance`, `totalClearance`
- `rosters[]`: `team.displayName`, `formation` (e.g. `"4-2-3-1"`), `roster[]` (20 players per side in the match checked)
- `keyEvents[]` (22 in the match checked), `commentary[]` (103)
- Ignore `pickcenter`, `odds`, `news`, `article`, `videos`.

### League statistics

Top-level keys: `timestamp`, `status`, `season`, `league`, `stats`.

`stats[]` has two entries, `goalsLeaders` and `assistsLeaders`, each with `leaders[]` (50 entries) carrying `athlete.displayName` and `displayValue` (e.g. `"Matches: 14, Goals: 12"`). The same response is served from `site.web.api.espn.com`.
