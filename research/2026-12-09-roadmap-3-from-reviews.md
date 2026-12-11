# CompactSports — roadmap 3: what users of other score apps ask for

Date: 9 Dec 2026, late evening. Written for the owner and for Claude Code.
Status: suggestions. Nothing here is decided until the owner picks it.
Follows roadmap 1 and roadmap 2 (both built) and `review/2026-12-09-phone-review-findings.md` (open; fix those first).

## How this was researched

- **What I read:** App Store and Play Store review summaries, Trustpilot pages, AppleVis accessibility reviews, comparison articles and reviewer write-ups for FotMob, Sofascore, Flashscore, Forza Football, OneFootball, 365Scores, LiveScore and Apple Sports.
- **How far to trust it:** most of this is secondhand. Review aggregators summarise small samples, comparison sites paraphrase Reddit threads, and two sources are companies that sell review-analysis tools. I could not read Reddit threads directly. Treat each theme as "people do ask for this", not as a measured ranking.
- **Data checks:** where a suggestion depends on ESPN data, I called the endpoint from a real browser on the owner's computer on 9 Dec 2026.

## What the reviews say

| Theme | Who says it | Source |
|---|---|---|
| Alerts spoil the match for people watching a stream; they want a delay | FotMob reviewers ("delayed score notifications for live viewing" is a listed request); streaming runs 30 to 60 s behind live; a rival watch app sells "alert only after the TV picture" as its headline feature | 3, 9, 10 |
| Notification settings are overwhelming, hard to find, or reset after updates | FotMob (too many options), Flashscore (users couldn't find kickoff and half-time switches), several apps (settings change after updates) | 3, 5, 8 |
| Alerts for matches nobody followed | Sofascore, 365Scores | 4, 8 |
| A notification you must open to learn what happened | Forza Football, after it combined notifications | 7 |
| The home screen can't be trimmed; favourites get cluttered | FotMob (can't hide leagues on the main screen), Sofascore (finished matches reappear in Favourites; customisable start screen removed) | 2, 3, 4 |
| Past matches and past seasons are hard to reach | FotMob (scroll a team "all the way up"; wants year-by-year player stats, career totals, easier season comparison) | 1, 3 |
| Women's football gets less data | FotMob's most consistent complaint; Sofascore and Forza are praised for it | 2, 3, 6 |
| Thin or wrong data in smaller competitions; wrong lineups; slow roster updates | Sofascore, FotMob, Flashscore, Forza | 1, 2, 4, 5 |
| Widgets, lock-screen Live Activities and watch apps are loved, and hated when they freeze | FotMob (loved), Sofascore (freeze), Forza (watch alerts stopped), Apple Sports (missing at launch) | 2, 6, 11, 12 |
| Screen-reader users hit unlabelled buttons; one redesign broke an app for blind users | FotMob (AppleVis), Forza (praised, then a complaint after its redesign), Apple Sports (praised) | 7, 13 |
| Swipe gestures | Flashscore, Apple Sports | 5, 11 |
| A week-by-week view of a competition | Apple Sports | 11 |
| Ads on live screens; stats behind paywalls | Flashscore, OneFootball, 365Scores, FotMob, Sofascore | 3, 5, 8 |
| Transfers, coaching history, free agents | Sofascore (removed, users want them back), FotMob (transfer news called inaccurate) | 1, 2, 4 |
| Chat and messaging | A few FotMob reviewers ask for it; Sofascore's chat draws complaints about spam and abuse | 2, 14 |
| Player ratings feel biased | FotMob and Sofascore | 1, 2 |

## What CompactSports already answers

No ads, no paywall, no betting content. Scores visible without following anything. Competitions can be hidden and reordered. Team and player comparison. Spoiler-free mode. Follow teams and players. Calendar files. Search. These came up as wishes in the reviews and are already built.

## Suggestions

Effort sizes are Claude's estimates.

### Alerts and spoilers

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| R1 | **TV sync.** | A delay of 0 to 120 seconds for alerts, so a goal alert never beats the picture. A "Goal just now on my TV" button during a match measures the gap and sets it. Applies to in-app alerts and, as a subscription setting, to push. Optionally delays the score on screen too. One setting per device, with a per-match override. | S-M | In-app: nothing. Push: relay |
| R2 | **Simple alert controls.** | Three presets (Goals only, Key moments, Everything) with the full switches under "Advanced". A "Send a test alert" button. An alert history screen listing the last 50 alerts. Stored settings carry a version and a tested migration, so an update can never reset them. | S | Device only |
| R3 | **One live notification per match.** | Every alert states scorer, minute and score in its text, so it never needs opening. An option keeps a single notification per followed match and updates it silently as the score changes, ending at full time. This is the web stand-in for a lock-screen Live Activity. | M | Relay |
| R4 | **VAR, penalties and corrections.** | When a goal is removed after review, show it struck through and alert "Goal disallowed". Add penalty missed and penalty saved. Never change a score silently. | M | Play types seen in the data: "VAR - Referee decision cancelled", "Deleted After Review" |

### Your home screen

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| R5 | **Quick filters on Matches.** | Three chips: Live, Mine, All. Groups collapse with a tap and stay collapsed. Finished matches fold under a "Finished" line on busy days. | S | Nothing |
| R6 | **Smart start.** | If a followed team is in play when the app opens, land on that match (or offer it in one tap). Otherwise open as now. A setting turns it off. | S | Nothing |
| R7 | **Swipe gestures.** | Swipe between days on Matches and between tabs on match, team and competition pages. Pull down to refresh. Respect right-to-left layout and reduced-motion settings. | S | Nothing |
| R8 | **Matchweek view.** | In a league's Matches tab, group fixtures by round with previous and next round, as an alternative to months. A "This week" page across followed competitions. | M | Rounds must be derived by clustering match days for domestic leagues |

### Depth and history

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| R9 | **Player history at a glance.** | At the top of a player page, a table with one row per season and competition (starts, goals, assists, shots, cards) and a totals row. Tap two rows to compare. | M | Current-season splits verified; earlier seasons need checking |
| R10 | **Find a past match fast.** | On a team page, filter results by competition, home or away, and opponent, and jump to a month or season without scrolling. | S-M | Team schedules, already fetched |
| R11 | **Women's football, first class.** | Feature women's competitions in the picker, search and first-run setup. Give them the same match pages (stats, lineups, shot map, commentary). Check each one's coverage and show it honestly (see R12). | M | Verified, see below |

### Trust

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| R12 | **Coverage labels.** | For each competition, show what data exists: lineups, match stats, shot map, commentary, table. Show it in the picker and as a quiet note where a section is missing. | S | The run log's coverage table, kept current by the change detector |
| R13 | **"Something wrong?" link.** | On every match page, a link that opens a prefilled issue (or email) with the match id, the app version and the time of the last update. Show "updated at hh:mm" and say plainly that alerts usually trail live play by a minute or two. | S | A public issue tracker or an address |

### Comfort and access

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| R14 | **Screen-reader and low-vision pass.** | A label on every control. Crests never read as file names. Goals announced through a polite live region. A "plain view" setting: larger text, higher contrast, no charts, events as sentences. Zones and form readable without colour (letters or shapes). | M | Testing with TalkBack and VoiceOver |
| R15 | **Themes.** | A true-black theme for OLED screens and a small choice of accent colours. | S | Design tokens |
| R16 | **"Where I watch" shortcut.** | The user sets a link once per competition (their broadcaster or streaming app). Match pages then show a Watch button. No listings data needed. | S | Device only |

## Wanted, but not recommended

| Wish | Why not |
|---|---|
| Home-screen widgets, lock-screen Live Activities, watch apps | Not available to web apps. R3 is the closest substitute. |
| Transfers, free agents, coaching history | ESPN's free data is empty or wrong for these. Reviewers punish inaccurate transfer news. |
| TV listings | ESPN's broadcast data is US-only. R16 covers the need without data. |
| Chat, comments, messaging | Needs a backend and moderation. The one big app that has it draws complaints about spam and abuse. |
| Betting odds | Wanted by bettors; an anti-goal here. |
| Player ratings | The most disputed feature in both big apps. |
| Video highlights | Rights. |
| Fantasy points | Minutes played are not in the free data. |

## Data verified on 9 Dec 2026

Women's competitions, one finished match each, from `site.api.espn.com`:

| Competition | Slug | Team stats | Lineups | Commentary lines | Plays with pitch position | Table rows |
|---|---|---|---|---|---|---|
| Women's Super League | `eng.w.1` | 28 | 19 + 20, formation given | 114 | 89 | 14 |
| Women's Champions League | `uefa.wchampions` | 28 | 23 + 22, formation given | 115 | 95 | 18 |
| NWSL | `usa.nwsl` | 28 | 20 + 20, formation given | 136 | 110 | 16 |
| Liga F | `esp.w.1` | 23 | 22 + 19, formation given | 14 | 0 | 16 |

The Liga F match had finished the same day, so its commentary may still fill in; check an older match before labelling its coverage.

Player page: `https://site.web.api.espn.com/apis/common/v3/sports/soccer/{slug}/athletes/{id}/overview` returns one row per competition for the current season with starts, fouls, cards, goals, assists, shots, shots on goal and offsides (six rows for the player checked, including national-team competitions). `.../athletes/{id}/stats` returned 404, so a season-by-season career table needs another source or is not available.

Play types that support R4 were seen in a Champions League match on 8 Dec 2026: "VAR - Referee decision cancelled" and "Deleted After Review".

## Suggested order

1. **The phone review fixes** (`review/2026-12-09-phone-review-findings.md`).
2. **R1, R2, R5, R7.** Small, and they answer the loudest complaints: spoilers, alert controls, a home screen you can trim.
3. **R11 and R12.** Women's football with honest coverage labels.
4. **R10 and R9.** Past matches and player history.
5. **R14.** The accessibility pass.
6. **R4 and R3.** Corrections and the live notification; R3 waits for the relay.
7. **R6, R8, R13, R15, R16**, as interest dictates.

## Sources

1. Trustpilot, fotmob.com reviews: https://uk.trustpilot.com/review/fotmob.com
2. footyapps, "FotMob vs SofaScore (2026)": https://footyapps.com/guide/fotmob-vs-sofascore
3. AppsHunter, FotMob review summary: https://appshunter.io/ios/app/488575683
4. mwm.ai, Sofascore review summary: https://mwm.ai/apps/sofascore-live-sports-scores/1176147574 ; justuseapp, Sofascore reviews: https://justuseapp.com/en/app/1176147574/sofascore-live-score-app/reviews ; Trustpilot, sofascore.com: https://es.trustpilot.com/review/sofascore.com
5. App Store, Flashscore reviews: https://apps.apple.com/gh/app/id766443283?l=en-gb ; https://apps.apple.com/bg/app/id766443283?l=en-gb ; Flashscore FAQ on ads: https://www.flashscore.com/faq/ads
6. App Store, Forza Football: https://apps.apple.com/gb/app/forza-football/id500138120
7. unitQ, Forza Football quality reports: https://www.unitQ.com/unitq-scorecards/forzafootball/
8. Unstar, "5 Soccer Apps Ranked (2026)": https://unstar.app/blog/fotmob-onefootball-espn-365scores-sofascore-football-score-apps-ranked-2026
9. Plume, "Watching Sport on a Stream": https://shop.plume.com/blogs/news/watching-sport-on-streams
10. WatchFootball, spoiler mode: https://watchfootball.breakfinder.surf/en ; HarkDigital score-app, "Spoiler delay" pull request: https://github.com/HarkDigital/score-app/pull/40
11. App Store, Apple Sports reviews: https://apps.apple.com/us/app/-/id6446788829 ; https://apps.apple.com/gb/app/apple-sports/id6446788829
12. mwm.ai, FotMob review summary: https://mwm.ai/apps/fotmob-soccer-live-scores/488575683
13. AppleVis: FotMob https://applevis.com/comment/8917 ; Forza Football https://www.applevis.com/comment/47190 ; Apple Sports https://applevis.com/apps/ios/sports-activities/apple-sports
14. Chartoo, FotMob App Store reviews: https://www.chartoo.co.uk/itunes/app/488575683-football-scores-fotmob
