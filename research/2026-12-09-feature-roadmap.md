# CompactSports — feature research and roadmap

Date: 9 Dec 2026. Written for the owner and for Claude Code.
Status: research and suggestions. Nothing here is decided until the owner picks it.

## Implementation status

Updated by the unattended roadmap run on 9 Dec 2026; details, calls and the checklist are in `docs/roadmap-run-log.md`.

| Item | Status | Item | Status | Item | Status |
|---|---|---|---|---|---|
| A1 Favourites | done | B5 Commentary | done | C5 Install guidance | done |
| A2 Settings | done | B6 Team pages | done | C6 Languages | done (English, Hebrew, RTL) |
| A3 Day navigation | done | B7 Player pages | done | C7 Export/import | done (file; no QR code) |
| A4 Choose competitions | done | B8 Better tables | partly done: no form column (ESPN standings carry no form) | D0 Spike | blocked: needs a deployed Worker (owner, 5 minutes) |
| B1 Match preview | done | B9 Brackets | done | D1 Alert controls | done (needs the owner to run the relay) |
| B2 Pitch lineups | done | C1 Live alerts | done | D2 Badge | done |
| B3 Shot map | done | C2 Floating scoreboard | done (desktop Chrome/Edge/Firefox) | E1 Second provider | blocked: interface built, no provider whose terms allow device-direct use |
| B4 Momentum | done (experimental) | C3 Share card | done | E2 Change detector | done |
| | | C4 Calendar | done | E3 Open source | done (MIT) |
| | | | | E4 Budget | done |
| | | | | E5 Other sports | done (NBA, off by default) |

## How this was researched

- **Competitors:** store listings, vendor pages and comparison articles for FotMob, Sofascore, Flashscore, OneFootball, 365Scores and Apple Sports.
- **User complaints:** one analysis of low-star store reviews across five score apps (source 6). It comes from a company that sells review-analysis tools and gives no sample size, so treat it as directional.
- **Data:** ESPN's endpoints were called from a real browser on the owner's computer on 9 Dec 2026. Everything in "What ESPN's free data can power" was seen in a live response. Most items were checked on one or two matches only, so coverage across all eight competitions is unverified.
- **Platform:** current browser documentation for web push, background limits and picture-in-picture.
- **Code:** the repo at commit `24a729f`.

Effort sizes (S, M, L) are Claude's estimates, not measurements.

## What "pro" should mean here

The big apps already win on breadth: hundreds of leagues, news, video, ratings. CompactSports can't and shouldn't chase that. Its edge is the opposite list:

1. No ads, no paywall, no betting, no tracking. Every competitor's free tier has at least one of these.
2. Compact and fast. One screen answers "what's the score".
3. Yours. It shows your teams first and alerts only on what you chose.

The complaint analysis lines up with this. The five recurring complaints were:

| Complaint | What it means for CompactSports |
|---|---|
| Scores and alerts arrive after the TV | Measure ESPN's lag; show "updated N s ago"; never claim real time |
| Notification spam, weak controls, settings that reset | Alerts must be opt-in per team and per event type, and must persist |
| Ads on live screens | Already solved; keep it an anti-goal |
| Stats and follows moved behind paywalls | Keep everything free; shot maps and form are possible at no cost |
| Crashes and wrong data on big match days | No backend to overload; keep the last-good cache and stale markers |

## What the leading apps offer

| App | Known for | Free-tier catch |
|---|---|---|
| FotMob | xG, shot maps, heatmaps, player ratings, TV schedules, transfer centre, audio commentary, widgets, 400+ competitions | Ads; paid tier removes them |
| Sofascore | Attack Momentum graph, heatmaps, shot maps, player ratings, 20+ sports, live chat | Ads; some data behind premium |
| Flashscore | Speed, 30+ sports, alerts configurable per event type | Ads and betting content |
| OneFootball | News and video alongside scores | Heavy ads, news crowds out scores |
| 365Scores | Speed, broad coverage, custom feeds | Full-screen ads, unsolicited alerts |
| Apple Sports | Clean and fast, Live Activities, widgets, shareable game cards, no ads | iPhone only, closed |

Features worth borrowing: shot map, momentum graph, form guide, team and player pages, per-event alert controls, shareable match cards.
Features to leave alone: news, video, ratings, xG, transfers, chat, odds.

## What ESPN's free data can power

All verified from a browser on 9 Dec 2026. Paths are relative to `https://site.api.espn.com/apis/site/v2/sports/soccer/` unless a full URL is given.

| Data | Where | Notes |
|---|---|---|
| Shot and play coordinates | `{slug}/summary?event={id}` → `commentary[].play` | 111 of 135 plays in the match checked carry `fieldPositionX/Y`. Play types include Shot On Target, Shot Off Target, Shot Blocked, Goal, Pass, Foul, Corner Awarded, Offside. Goals in `keyEvents[]` also carry `fieldPosition2X/Y` and `goalPositionY`. `header.competitions[0].shotMapAvailable` was `true`. |
| Player match stats | same → `rosters[].roster[].stats[]` | Per player: appearances, fouls committed and suffered, own goals, red and yellow cards, goals against, saves, shots faced, assists, shots on goal, goals, shots. |
| Formation positions | same → `rosters[].roster[].formationPlace` | With `rosters[].formation`, enough to draw a pitch view. |
| Form, last five | same → `lastFiveGames[]` | Present before kickoff. Each entry has date, score, result, opponent, competition. |
| Venue | same → `gameInfo.venue` | Officials and attendance were empty in the matches checked. |
| Text commentary | same → `commentary[]` | Already fetched by the app; not shown. |
| Knockout legs | scoreboard → `competitions[0].leg`, `.series`, `.notes` | Round of 16 first leg, 11 Mar 2026: `leg.displayValue` "1st Leg", `series.title` "Round of 16", `series.completed`, winner flags. Aggregate fields exist in `lastFiveGames` entries. |
| Season calendar | scoreboard → `leagues[0].calendar` | 83 ISO dates for the Premier League season: the days that have matches. |
| Team results | `{slug}/teams/{id}/schedule` | 14 played matches for Arsenal. |
| Team fixtures | `{slug}/teams/{id}/schedule?fixture=true` | 24 upcoming matches through May 2027. |
| Team, all competitions | `all/teams/{id}/schedule` | 26 matches across competitions. |
| Squad | `{slug}/teams/{id}/roster` | 33 players with age, height, citizenship, shirt number, position, injuries, statistics; plus coach. |
| Table zones | `https://site.api.espn.com/apis/v2/sports/soccer/{slug}/standings` → `entries[].note` | Description, colour and rank, e.g. Champions League, Europa League, Relegation. Could replace the hand-written zones in `config.js`. |
| Past seasons | same with `?season=2025` | Seasons 2023 to 2026 are listed. |
| Player profile | `https://sports.core.api.espn.com/v2/sports/soccer/leagues/{slug}/athletes/{id}` | Different host. |
| Player season and game log | `https://site.web.api.espn.com/apis/common/v3/sports/soccer/{slug}/athletes/{id}/overview` | Different host. Returns statistics, game log, next game. |
| Every competition in one call | `all/scoreboard?dates=YYYYMMDD` | 57 matches and about 600 KB on 8 Dec. Matches carry a league id (`uid` contains `l:775`), not a slug. |

Things that did **not** work or are not there:

- Date ranges (`?dates=20261205-20261212`) return HTTP 400 for football. Use team schedules or one call per day.
- `{slug}/teams` and `{slug}/teams/{id}` fail from a browser.
- Head-to-head lists were absent or empty in the matches checked.
- No xG, player ratings, win probability or heatmaps.
- Broadcast data is US-only (the Arsenal v Real Madrid entry listed one US streaming service), so TV listings would be wrong for most users.

Code impact: the app's Content-Security-Policy allows `connect-src` to `site.api.espn.com` only. Player pages need `site.web.api.espn.com` and `sports.core.api.espn.com` added in `app/_headers`.

## What an installable web app can and cannot do

| Capability | iPhone and iPad | Android (Chrome) | Desktop |
|---|---|---|---|
| Push notifications | Yes since iOS 16.4, only after "Add to Home Screen" | Yes | Yes |
| Simpler "declarative" push | iOS 18.4 and later | No | Don't rely on it |
| App icon badge | Yes for Home Screen apps | Not verified; Android normally shows a dot for a pending notification | Not verified |
| Keep screen awake | Yes for Home Screen apps since iOS 18.4 | Yes | Yes |
| Background polling while closed | No | Not at a useful frequency | No |
| Floating always-on-top window | No | No | Chrome and Edge 116+, Firefox 151+; not Safari |
| Lock-screen Live Activities, home-screen widgets | No | No | No |

Consequences:

- **Push needs something that sends it.** A closed web app can't poll, so a relay must watch the scores and send the push. See Tier D.
- **On iPhone, alerts only work after the user installs to the Home Screen.** The app has to explain that step.
- **Live Activities and widgets are out of reach** without a native app.

## Roadmap

Each item: what it is, why, effort, and what it depends on.

### Tier A — Make it yours (no server, small)

| # | Feature | Why | Effort | Depends on |
|---|---|---|---|---|
| A1 | **Favourites.** Follow teams and competitions; "My matches" pinned to the top of the day; reorder and hide competitions. | The base for everything personal, including alerts later. Stored on the device only. | M | Nothing |
| A2 | **Settings.** Time format, theme override, refresh rate (data saver), start screen. | Small, and several findings so far were really preferences. | S | Nothing |
| A3 | **Better day navigation.** Date picker with dots on days that have matches; jump to next match day. | Empty days are dead ends today. | S | `calendar` |
| A4 | **Choose your competitions.** Pick from ESPN's catalogue (about 219 football competitions): cups, internationals, women's leagues, leagues outside Europe. | The owner said not to limit it to Europe. The provider is already slug-driven. | M | A1; optionally `all/scoreboard` |

### Tier B — Depth (no server, data verified)

| # | Feature | Why | Effort | Depends on |
|---|---|---|---|---|
| B1 | **Match preview.** Form for both teams, table context, venue, knockout leg and aggregate. | An upcoming match page currently says only "No events yet." | S-M | `lastFiveGames`, `leg`, `series` |
| B2 | **Pitch-view lineups and player sheet.** Draw the formation; tap a player for match stats. | The data is already downloaded with every match page. | M | `formationPlace`, player `stats` |
| B3 | **Shot map.** Every shot on a pitch, by outcome, filterable by team. | A headline feature of the big apps, and free here. | M | Play coordinates |
| B4 | **Momentum chart.** A per-minute pressure graph computed in the app from play positions. | Sofascore's signature idea. This would be the app's own calculation, so label it plainly and treat it as experimental. | M-L | B3's data; a simple scoring rule to design |
| B5 | **Commentary tab.** Minute-by-minute text. | Already fetched, not shown. | S | Nothing |
| B6 | **Team pages.** Fixtures and results across all competitions, squad with injuries, form, league position. | Tapping a team currently goes nowhere. | M | Team schedule and roster endpoints |
| B7 | **Player pages.** Profile, season stats, game log. | Natural next step from scorers lists and lineups. | M | Two more hosts in the CSP |
| B8 | **Better tables.** Zones from ESPN for every league, past seasons, a live "as it stands" table during matches, form column. | Tables are the second most-used screen in this kind of app. | M | Standings `note`, `?season=` |
| B9 | **Knockout brackets** for the UEFA competitions. | The league phase ends in January; after that the table is not enough. | M-L | `leg` and `series`; only partly verified |

### Tier C — App feel (no server)

| # | Feature | Why | Effort | Depends on |
|---|---|---|---|---|
| C1 | **Live alerts while open.** Goal toast, optional sound and vibration, score in the tab title, "match mode" that keeps the screen awake. | Gives most of the value of push for someone watching, with no relay. | S-M | A1 helps |
| C2 | **Floating mini scoreboard on desktop.** A small always-on-top window with followed live matches. | Unusual and useful while working. Desktop Chrome, Edge and Firefox only. | S-M | Document Picture-in-Picture |
| C3 | **Share a match card.** Generate an image of the score and send it through the system share sheet. | Apple Sports added this in 2025; it also spreads the app. | S-M | Canvas, Web Share |
| C4 | **Add to calendar.** Download an `.ics` for one match or a team's fixtures. | No server needed; the file is built on the device. | S | B6 for team fixtures |
| C5 | **Install guidance and shortcuts.** A one-time hint for "Add to Home Screen" on iPhone; app-icon shortcuts. | Install is a precondition for push on iPhone. | S | Nothing |
| C6 | **Languages and right-to-left layout.** | "Free for everyone" eventually means not English-only. Claude's suggestion; not requested. | M | Text moved out of code |
| C7 | **Export and import settings.** A file or QR code to move favourites between devices. | Replaces accounts, which would need a backend. | S | A1, A2 |

### Tier D — Push alerts (needs a relay)

This is the one area that breaks "no backend". Something must poll scores and send pushes while the app is closed.

**D0. Spike first (about an hour).** Find out whether a Cloudflare Worker can fetch ESPN's scoreboard at all. ESPN is reported to reject proxy and datacenter traffic, and the cloud sandbox used for this research was blocked by its own network proxy, so this is unknown. The answer picks the design below.

| Option | How | Cost | Catch |
|---|---|---|---|
| Cloudflare Worker on a schedule | A scheduled Worker polls ESPN, compares with the last state, sends Web Push to stored subscriptions | Free plan: 100,000 requests a day, 10 ms CPU per run, 5 scheduled triggers per account, key-value store with 1,000 writes a day | Only works if ESPN answers Workers. Schedule granularity adds delay. The 10 ms CPU limit is tight for push encryption. |
| Relay on a machine the owner controls | A small script on a home machine polls ESPN from a residential connection and sends Web Push; subscriptions stored locally | Free | Depends on that machine and connection staying up. Needs a public endpoint for subscriptions, for example a tunnel. |
| Community relays | The relay is open source; the app lets the user choose a relay address | Free | Most work. Fits the "distributed" idea: nobody has to trust or pay for one central server. |
| A second data source for the relay | The relay reads a source that allows servers, such as football-data.org's paid live tier | About EUR 12 a month | Not free; covers 12 competitions |

**D1. Alert controls.** Per team and per match; per event type (kickoff, goal, red card, half time, full time); per-competition mute; quiet hours. Stored on the device and sent to the relay as a subscription filter. Must survive app updates.

**D2. App icon badge** for live followed matches.

### Tier E — Staying power

| # | Item | Why | Effort |
|---|---|---|---|
| E1 | **Second provider as fallback.** | ESPN can change or block without notice. The provider layer exists; nothing uses it yet. | M |
| E2 | **ESPN change detector.** A script, run from a home connection, that refreshes fixtures and fails loudly when the shape changes. | Every Tier B feature deepens the dependence on undocumented fields. | S |
| E3 | **Open-source launch.** Licence, contribution guide, privacy statement, a short "why" page. | The owner wants it free for everyone. | S |
| E4 | **Performance and accessibility budget.** A size cap for the app shell, keyboard and screen-reader checks, contrast in both themes. | "Compact" should be enforced, not hoped for. | S-M |
| E5 | **Other sports.** | ESPN's API covers many; the provider would need a per-sport model. Large, and off-mission for now. | L |

## Not recommended

- **News, video highlights, transfer rumours.** Rights problems and clutter; this is what users complain about elsewhere.
- **Odds, predictions, betting links.** An anti-goal.
- **xG and player ratings.** Not in the free data; they are the paid providers' products. Shots and shots on target tell most of the story.
- **TV listings.** ESPN's broadcast data is US-only.
- **Accounts and cloud sync.** Needs a backend and personal data. C7 covers the real need.
- **Widgets, Live Activities, a native wrapper.** Not possible from a web app, and a store presence brings fees and review.
- **Live chat, comments, polls.** Moderation burden with no backend to carry it.

## Risks and guardrails

- **Dependence on undocumented data grows with every feature.** Add a saved response and a test for each new field used. Every feature must degrade to "not available" and never to a broken page.
- **More endpoints means more requests.** Give each a cache lifetime: squads and player profiles a day, team schedules an hour, standings five minutes as now.
- **Terms.** The data is unlicensed. Staying non-commercial, open source and polite about request volume keeps the risk low but not zero.
- **Scope creep against "compact".** Each new screen must be reachable in one tap from an existing one and must not add anything to the Matches list by default.

## Suggested order

1. **A1 Favourites.** Everything personal builds on it.
2. **B1 Match preview and B5 Commentary.** Cheap, and they fix the emptiest screens.
3. **B6 Team pages.** Makes team names tappable everywhere.
4. **B3 Shot map**, then **B2 pitch lineups.** The visible "pro" step.
5. **C1 Live alerts while open.**
6. **D0 the Worker spike**, run early in parallel, because it decides how push is built.

## Sources

1. FotMob, App Store listing: https://apps.apple.com/app/488575683
2. Sofascore, "How Sofascore's Attack Momentum Changed Sport Analysis": https://www.sofascore.com/news/how-sofascores-attack-momentum-changed-sport-analysis
3. Sofascore, about page: https://corporate.sofascore.com/about
4. Apple Sports guide: https://support.apple.com/guide/apple-sports-app/apdc0cb7ad64/web
5. MacRumors, Apple Sports roundup: https://macrumors.com/guide/apple-sports
6. Unstar, "FotMob vs OneFootball vs ESPN: 5 Soccer Apps Ranked (2026)": https://unstar.app/blog/fotmob-onefootball-espn-365scores-sofascore-football-score-apps-ranked-2026
7. MobiLoud, "Do Progressive Web Apps Work on iOS?": https://www.mobiloud.com/blog/progressive-web-apps-ios
8. firt.dev, iOS PWA compatibility: https://firt.dev/notes/pwa-ios/
9. WebKit, "Meet Declarative Web Push": https://webkit.org/?p=16535
10. Chrome for Developers, Document Picture-in-Picture: https://developer.chrome.com/docs/web-platform/document-picture-in-picture
11. Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits
12. Cloudflare Workers KV limits: https://developers.cloudflare.com/kv/platform/limits
13. cors.dev, "Free sports API for a JavaScript project": https://cors.dev/guides/free-sports-api
