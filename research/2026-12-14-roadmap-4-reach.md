# CompactSports roadmap 4: more reasons to come, more languages, still light

Date: 14 Dec 2026. Written for the owner and for Claude Code.
Status: suggestions. Nothing here is decided until the owner picks it.
Follows roadmaps 1 and 2 (built) and roadmap 3 (`research/2026-12-09-roadmap-3-from-reviews.md`, parked, nothing built). Items here are V1 to V40.

The brief: more features, more users through the product itself, support, languages. Always free, customisable, lightweight, easy, fast.

Effort sizes (S, M, L) are Claude's estimates.

## What I checked today

Repo at `6612023`. ESPN and TheSportsDB were called from a real browser on the owner's computer on 14 Dec 2026.

| Finding | Evidence |
|---|---|
| **The app is full.** About 370 KB of code against a 380 KB cap, and the cap has been raised several times. | Sum of the `.js`, `.css` and `.html` files under `app/`; comment in `tests/budget.test.js` |
| **Every screen is downloaded on first open.** `app.js` imports all views at the top, and the Hebrew text is bundled for English users too. There is no `import()` anywhere in `app/`. | `app/app.js` lines 1–27, `app/lib/i18n.js` line 2 |
| **ESPN has no current Israeli league.** `isr.1` stops at 24 May 2025 (season 2024). November 2026 returns no matches, `standings?season=2026` is empty, and `isr.cup` and `isr.2` return HTTP 400. The league is not in the catalogue the app offers. | ESPN calls; `tests/fixtures/espn/leagues-soccer.json` |
| **TheSportsDB has it, in basic form.** With the free public key, from the browser: round 13 of 2026–27 returned all 7 matches with scores, and a fixture for today. The table call returns only 5 rows, "next" and "last" return 1 match each, and lineups, stats and timeline are empty. Team records include Hebrew names. | TheSportsDB calls, league id 4644 |
| **National teams are fully covered by ESPN.** A Nations League match from 17 Nov had 28 team stats, both lineups with formations, 122 commentary lines and 93 plays with pitch positions. Israel (team id 461) has 8 coming fixtures. | ESPN calls |
| **Coming tournaments are already in ESPN:** Asian Cup (first match 7 Jan 2027), Euro 2028 qualifying (26 Mar 2027, 12 groups), Women's World Cup (24 Jun 2027). | ESPN calls |
| **Group tournaments show one group only.** The football table reads the first group and drops the rest. Group tables exist only for the NBA. | `app/providers/espn.js` line 197 and `parseStandingsGroups` |
| **ESPN answers in Spanish and Portuguese.** With `lang=es` or `lang=pt`, commentary, event names, stat labels and table headings come back translated. German, French, Italian, Arabic, Hebrew, Dutch and Turkish come back in English. | ESPN calls on a La Liga match |
| **Text sizes are fixed in pixels** (`--fs-base: 15px`), so the browser's default text size does not change them. | `app/styles/tokens.css` |
| **No help page, no "what's new", no "updated at" time, no `robots.txt` or sitemap.** An Install button exists in Settings; there is one iPhone hint. Home-screen shortcuts are Matches, Competitions and Settings. | `app/`, `app/manifest.webmanifest` |
| **Other sports answer too:** Formula 1, ATP tennis, NFL, NHL, MLB, WNBA, UFC and PGA golf scoreboards all returned events. Depth was not checked. | ESPN calls |

## A. Make room first

Nothing below fits until this is done.

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V1 | **Load screens on demand.** | Keep the shell and Matches in the first download. Load every other screen with `import()` when it is opened. The service worker fetches the rest quietly after the first screen is shown, so the app still works offline. Replace the single size cap with two: a small one for the first screen and a larger one for the whole app. | M | Nothing |
| V2 | **Load one language, not all.** | Each language is its own file, fetched only when chosen. English users never download Hebrew. Required before adding languages. | S | V1 |
| V3 | **A speed check that fails.** | Extend `npm run check-layout` to record, per screen, the number of requests and the bytes downloaded, and the time until the first match row appears on a slowed connection. Fail when a screen gets worse than its recorded figure. | M | Nothing |
| V4 | **Lite mode.** | Grow today's data saver into one switch: no crests, system font instead of Rubik, no charts, 60-second refresh. Offer it once when the browser reports a data-saving setting. | S | Nothing |

## B. More football

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V5 | **National teams and tournaments.** | An "International" section in the competition picker. Follow a country as well as a club ("club and country" on My team). All group tables for group tournaments, not only the first. During an international break, Matches leads with internationals. The Asian Cup on 7 Jan 2027 is the first real test; then Euro 2028 qualifying in March, the Africa Cup of Nations on 19 Jun and the Women's World Cup on 24 Jun. | M | ESPN data verified |
| V6 | **Israeli Premier League, basic.** | A second provider file for TheSportsDB. Fixtures and results by round, a table worked out from the results (the free table call is cut to 5 rows), Hebrew team names. Marked plainly as "results only": no live minute, no lineups, no stats. This is also the first real step of roadmap 1's E1 (a second data provider). | M-L | Owner decision 1. One round verified, not the season; live behaviour not seen |
| V7 | **Women's football, first class.** | Roadmap 3's R11 and R12: women's competitions in the picker, search and first run, with a label showing what data each competition has. | M | Verified on 9 Dec |
| V8 | **Matchweek view.** | Roadmap 3's R8: fixtures by round with previous and next, and a "This week" page across followed competitions. | M | Rounds derived from match days |
| V9 | **"What my team needs".** | On My team and the table: points needed to secure the title, a European place or safety, and whether each is still possible. Worked out from the table and the remaining fixtures. Plain statements, no percentages, so nothing reads like odds. | M | Table and fixtures, already fetched |
| V10 | **Corrections and VAR.** | Roadmap 3's R4: a disallowed goal is struck through and announced; penalty missed and saved. | M | Play types seen on 8 Dec |
| V11 | **History.** | Roadmap 3's R9 and R10: a player's seasons at a glance, and filters to find a past match. | M | Earlier seasons unverified |

## C. Languages

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V12 | **Language groundwork.** | Dates, numbers, plurals and "in 3 hours" through the browser's own `Intl` functions, which cost no download. A test that every language file has every text. A layout check run with artificially long text, to catch overflow before a real language does. | M | V2 |
| V13 | **Spanish and Portuguese.** | The two languages where ESPN translates the data as well: pass `lang` and `region` in `providers/espn.js`, so commentary and stat names match the interface. | M | V12. Verified on one match |
| V14 | **Arabic.** | Right-to-left layout is already built for Hebrew. Data stays in English. Timely for the Asian Cup in Saudi Arabia in January. Check whether the Rubik font's Arabic file is worth its size, or use the system font. | M | V12 |
| V15 | **French, German, Italian.** | The home languages of three of the five default leagues. Interface only. | S each | V12 |
| V16 | **Honest translations, improved by users.** | New languages start as machine translation and say so in Settings until a native speaker has reviewed them. A "Help translate" page lists every text with the English beside it, lets the user correct it, and sends the result through the existing report flow or a GitHub issue. Nothing is uploaded by the app. | M | V12 |
| V17 | **Club and competition names in the user's language.** | ESPN's names are English. A small name list per language for the default competitions and their clubs, used in lists and matched by search (so "ארסנל" finds Arsenal). Hebrew first, reviewed by the owner. | M | V2 |

## D. Make it yours

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V18 | **Choose what Matches shows.** | Roadmap 3's R5 (Live, Mine, All chips; groups that stay collapsed; finished matches folded away), plus choosing which sections appear and in what order. | S-M | Nothing |
| V19 | **Choose the bottom bar.** | Pick and order its items from Matches, My team, Competitions, Goal ticker, Search and Settings. | S | Nothing |
| V20 | **Look and size.** | Roadmap 3's R15 (true-black theme, accent colours), plus text size in three steps and a compact or comfortable row height. Move font sizes from pixels to relative units so the browser's text-size setting is respected. | M | Design tokens |
| V21 | **Setups.** | Three ready-made setups offered at first run and in Settings: "Just my team", "Everything live", "Stats". Each sets several settings at once and can be changed afterwards. | S | Nothing |
| V22 | **Share my setup.** | A link (and QR code) that carries followed teams, competitions and language. A friend who opens it is asked whether to start with that setup. The data sits after the `#`, so it never reaches any server. Roadmap 1's run chose "no QR code for settings export"; this reopens that call for a much smaller payload. | S-M | V26's QR code |
| V23 | **Gestures and smart start.** | Roadmap 3's R7 (swipe between days and tabs, pull to refresh) and R6 (open on my team's match when it is live). | S | Nothing |

## E. Features that bring people in

Growth through the product only. Channels and posts are out of scope here.

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V24 | **Shares that carry the app.** | Today only a match has a share card. Add a table snapshot, "my team's week" and a full-time result card, each with the app's address on it and a link that opens the same page. | M | Nothing |
| V25 | **A preview for every shared link.** | Every shared link shows the same picture today, because everything after `#` is invisible to the site that builds the preview. A very small Cloudflare Pages Function on `/s/…` only would write the title and description from the link itself (teams, score, date), call nobody, store nothing, and pass the visitor to the app. | M | Owner decision 2: this is the first code that runs on a server |
| V26 | **QR codes.** | On the big screen and the goal ticker, a small "open on your phone" code. In Settings, "Share CompactSports". The generator is a few KB of own code, loaded only when shown. | S | V1 |
| V27 | **Embeds for fan sites.** | A page at `/embed/` that shows one competition's table, today's matches or a team's next match inside another website, with a small CompactSports link. The visitor's browser fetches from ESPN as usual. Framing is allowed for `/embed/` only; the app itself stays unframeable. | M | A separate entry in `_headers` |
| V28 | **Install at the right moment.** | Offer Install once, after the user follows a team or on the third visit, instead of only in Settings. Replace the Settings shortcut on the home-screen icon with My team and Goal ticker. | S | Nothing |
| V29 | **Pages a search engine can read.** | The app is one page to a search engine. Add small static pages (features, help, privacy) in each language, plus `robots.txt` and a sitemap. They double as the help content in V30. | S | Nothing |

## F. Support

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V30 | **Help page.** | Short answers in every language: installing, alerts and why they need the app open, why a score can lag a minute or two, why a league or a stat is missing, moving to another device, spoiler-free mode. Linked from Settings and from failed or empty screens. | S | V1 |
| V31 | **What's new.** | After an update, one line saying what changed, linking to a short list. Kept in a `CHANGELOG.md` that the app reads. | S | Nothing |
| V32 | **Is it me or the data?** | "Updated at 21:04" on live screens (roadmap 3's R13). When every competition fails, one clear message that ESPN is not answering and the phone is fine, with the report link. | S | Nothing |
| V33 | **Fix-it button.** | Settings → "Something stuck?" clears the app's cached files and data and reloads. Settings and favourites are kept. | S | Nothing |
| V34 | **Screen-reader and low-vision pass.** | Roadmap 3's R14: labels everywhere, goals announced politely, a plain view. | M | TalkBack and VoiceOver testing |
| V35 | **First-run in three steps.** | Language, then team, then a setup (V21). Each step can be skipped. | S | V21 |

## G. Alerts

Alerts with the app closed are the largest gap against the native apps, and the loudest theme in roadmap 3's review research.

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V36 | **Run the Worker test (D0 from roadmap 1).** | One question decides the rest: can a Cloudflare Worker read ESPN? If yes, a free hosted relay is possible for every user within the free plan. If no, the relay has to run from a home connection. The test Worker is already written (`relay/spike/worker.js`, five dashboard steps in `relay/README.md`); the run log shows it was never run. | S | The owner's Cloudflare account |
| V37 | **Match-day reminder with no relay (experimental).** | For the installed app in Chrome on Android: a background check, at most about twice a day at a time the browser picks, that reads my teams' fixtures on the device and shows "Arsenal v Chelsea today, 22:00". Not goals, not on iPhone, not exact. Say so in Settings. | M | Proof on the owner's phone |
| V38 | **Alert comfort.** | Roadmap 3's R1 (TV delay), R2 (three presets, test alert, history) and R3 (one updating notification per match). R1 and R2 work in the open app today. | M | R3 needs a relay |

## H. More sports

| # | Feature | What to build | Effort | Needs |
|---|---|---|---|---|
| V39 | **Sport packs.** | Each sport is loaded only if switched on, so football users download nothing extra. The NBA moves into this shape first. | M | V1 |
| V40 | **One more sport.** | Formula 1 or tennis as the first addition. Check what ESPN gives beyond the scoreboard before promising anything. | M-L | Owner decision 4; depth unverified |

## Owner decisions

1. **A second data host (V6).** The app would also talk to TheSportsDB. That means a new host in the Content-Security-Policy, a line in PRIVACY and README, and a visible credit, which their terms ask for. The free key is shared and limited to 30 requests a minute. Their terms were not read in full here; a summary site says the free plan may not be used for app-store apps, which a web app is not. Read the terms before building.
2. **A server-side function (V25).** It stores nothing and calls nobody, but "no backend" would no longer be literally true. The honest wording becomes "no backend for your data". Cloudflare's free plan allows 100,000 function requests a day; the app's own files stay unlimited.
3. **Which languages, and machine translation (V13 to V16).** Suggested order: Spanish, Portuguese, Arabic, then French, German, Italian. Nobody on the project reads most of these, so they ship labelled as machine translated.
4. **Which sport next (V40),** or none.
5. **A predictions game.** Predict your team's scores, keep your record on the device, challenge a friend by link. No odds and no money, but it sits close to "no engagement tricks" in `PRODUCT.md`. Left out unless the owner wants it.

## Suggested order

1. **V1, V2, V3.** Room and a speed guard. Everything else depends on them.
2. **V5** before 7 Jan (Asian Cup), and **V6** if decision 1 is yes. A Hebrew-speaking fan will look for the Israeli league first.
3. **V32, V33, V30, V31.** Small support items that make the app feel looked after.
4. **V12, V17, V13**, then V14 to V16.
5. **V18, V19, V20, V21, V23, V35.** Customising.
6. **V24, V26, V22, V28, V29**, then V27 and V25.
7. **V36**, then V37 and V38.
8. **V7 to V11, V34, V4.**
9. **V39, V40.**

## Considered and left out

| Idea | Why not |
|---|---|
| Accounts and syncing between devices | Needs a backend and personal data. Export and import, and V22, cover moving a setup. |
| A calendar feed that updates itself | Needs a server that reads ESPN. Calendar files already exist. |
| Title and relegation percentages | Reads like odds. V9 states what is needed instead. |
| Comments, chat, news, video, odds | Anti-goals in `PRODUCT.md`. |
| A Play Store or App Store listing | A distribution channel, not a feature, and the store account costs money. |
| Home-screen widgets and lock-screen live scores | Not available to web apps. |

## Not verified

- **TheSportsDB:** one round and one table call. Whether every round of the season returns in full, how fast results appear, what a match looks like while it is being played, and whether the shared key holds up with many users.
- **Spanish and Portuguese data:** one La Liga match and one table. Other competitions and the scoreboard's team names were not compared.
- **Other sports:** only that the scoreboards answer.
- **V37:** Chrome's documentation says background checks need an installed app and enough use of it, and that the browser decides the timing. Whether a notification shown from that check reaches the phone reliably was not tried.
- **V25:** not built or measured; the limit is Cloudflare's published figure.

## Sources

- ESPN site API, called from the owner's browser, 14 Dec 2026: `isr.1`, `uefa.nations`, `uefa.euroq`, `afc.asian.cup`, `fifa.wwc`, `fifa.friendly`, `esp.1` with `lang` and `region`, team 461 schedule, search, and the F1, ATP, NFL, NHL, MLB, WNBA, UFC and PGA scoreboards.
- TheSportsDB v1 API with the public key, league 4644, called from the owner's browser, 14 Dec 2026. Documentation: https://www.thesportsdb.com/documentation . Free limits and terms summary: https://sportsapis.dev/apis/thesportsdb
- Tournament dates: https://www.fifaworldcupnews.com/?p=46624 ; international windows: https://www.sportsmole.co.uk/football/england/news/international-break-what-will-the-2027-calendar-look-like_608911.html
- Cloudflare Pages Functions pricing: https://developers.cloudflare.com/pages/functions/pricing
- Periodic background sync: https://developer.chrome.com/docs/capabilities/periodic-background-sync
- Web apps on iPhone: https://firt.dev/notes/pwa-ios/ ; https://www.mobiloud.com/blog/progressive-web-apps-ios
- Hosted Weblate's free plan for open-source projects (a later option for V16): https://weblate.org/try/
