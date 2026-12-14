# CompactSports

Football scores, tables and match stats without ads, betting or an account.

Live site: <https://compactsports.pages.dev>. Licence: [MIT](LICENSE).

<p>
  <img src="docs/screenshots/matches.png" width="170" alt="Matches: today's Champions League games with two live scores at 42 minutes, and Arsenal against Real Madrid at 22:00 under My matches">
  <img src="docs/screenshots/table.png" width="170" alt="Premier League table with zone colours for the leader, Champions League, Europa League and relegation">
  <img src="docs/screenshots/shot-map.png" width="170" alt="Match page for Everton 2, Fulham 2: the Stats tab with a replay slider and a shot map">
  <img src="docs/screenshots/my-team.png" width="170" alt="My team for Arsenal: next match with countdown, last result, head-to-head and the top of the table">
  <img src="docs/screenshots/matches-hebrew.png" width="170" alt="The Matches screen in Hebrew, laid out right to left">
</p>

Score apps are free, but full of ads, betting offers and trackers, and many want an account; CompactSports shows the football and nothing else. It is a static site with no backend: your browser calls ESPN's public API directly (and FIFA's, for the Israeli Premier League). ESPN's API is unofficial and undocumented, so it can change or stop working without notice. This is a personal, open-source project, not a commercial product.

## What you get

- Live scores by day for the big five leagues and the three UEFA competitions, national teams (friendlies, Nations League, Euro qualifying, Asian Cup, Africa Cup of Nations, Women's World Cup) on the days they play, and about 220 more from ESPN's catalogue.
- The Israeli Premier League from FIFA's public data, in less depth (no commentary, shot map or top scorers); it is shown first when the app is in Hebrew or the device is in Israel's time zone. How it behaves while a match is in play is in Limits.
- League tables with qualification and relegation zones, fixtures by month, top scorers and assists, and UEFA brackets.
- Match pages with events, lineups on a pitch, a shot map, team stats and commentary.
- A My team tab with your team's next match, last result, fixtures and place in the table.
- A goal ticker and a full-screen scoreboard for a TV or second monitor.
- A spoiler-free mode that hides scores until you choose to see them.
- A help page, a one-line "what's new" after an update, "Updated at" on live screens, and a Something stuck? button in Settings that clears the app's saved data and reloads (settings and favourites stay).
- Alerts for goals, cards and kick-off while the app is open.
- English and Hebrew, and Spanish, Portuguese and Arabic (machine translated, not yet checked by native speakers), in light and dark themes.

The full list is in [docs/FEATURES.md](docs/FEATURES.md).

## Install

Open <https://compactsports.pages.dev> in a browser; there is nothing to download and no sign-up.
On an Android phone in Chrome, tap the ⋮ menu and choose Add to Home screen (Install app on some versions); it then opens from its own icon, without the browser's address bar. That's how its developer uses it.

## Limits

**Not working until you deploy something:** push alerts (alerts with the app closed), including lineups announced, one hour to kick-off, kick-off time changes and a morning digest of your teams' fixtures, need the relay in `relay/` running on a machine you own with a public HTTPS address. No relay is deployed, so push alerts do nothing on the live site. See [relay/README.md](relay/README.md).

**Israeli Premier League during a match: seen once, not on a phone.** On 14 Dec 2026 two matches were recorded from FIFA every two minutes, and the live site, opened during play in headless Chrome, showed the minute, the score, the goals with their scorers and the table as it stood. Half time and full time are tested from those recordings, not watched in the app. FIFA's table had not counted either result 55 minutes after full time, so until it does, the app adds that day's finished results to it itself. Goal alerts for a followed Israeli club are not checked. See the run log (I12).

**Never checked on a real device:**
- push notifications appearing on a phone, and the app badge
- the system share sheet
- importing the calendar files
- the floating scoreboard window
- wake lock, and installing on any other phone or browser (only Chrome on an Android phone has been tried)
- Safari on a real iPhone, and Firefox on a real phone. What was checked instead: on 13 Dec 2026 every screen of the layout check passed in Playwright's own Firefox and WebKit builds (WebKit is the engine behind Safari), on Windows at 360 × 800 without phone emulation, which Playwright doesn't offer for those two.

The run log ([docs/roadmap-run-log.md](docs/roadmap-run-log.md)) has the details.

## Report a problem and contribute

- **In the app:** the **Help and feedback** buttons at the top of Settings (**Help**, short answers to common questions; **Report a problem**, **Suggest a feature**, About); Report a problem is also in About and on any page that fails to load. It prepares an email with the details needed to reproduce the problem; you see all of it, can change it, and send it from your own mail app.
- **On GitHub:** [open an issue](https://github.com/NivRave/CompactSports/issues/new/choose) on the bug or idea form. The report page's **Open a GitHub issue** button opens that form with the details filled in; the prefilled form has not been tried, because it needs a signed-in GitHub account and the check here had none.
- [CONTRIBUTING.md](CONTRIBUTING.md) explains how to help, and [SECURITY.md](SECURITY.md) how to report a security problem privately.
- [PRIVACY.md](PRIVACY.md) says what the app does with data: nothing leaves your device except requests to ESPN and, if you set one up, your own push relay.

## Developing

The screenshots above come from the layout check below, run with `--crests`: saved ESPN data at 360 × 800, with the clubs' real crests from ESPN's image host, reduced to 256 colours to stay under 150 KB.

### Hosts the app talks to

Enforced by the Content-Security-Policy in `app/_headers`:

- `site.api.espn.com`: scores, tables, teams, match details and the competition catalogue.
- `site.web.api.espn.com`: player season stats and search.
- `sports.core.api.espn.com`: player profiles and team season stats.
- `a.espncdn.com`: team crests.
- `api.fifa.com`: the Israeli Premier League (fixtures, table, matches and crests), only while that league or one of its clubs is shown.
- Your own relay, only if you add it to `connect-src` and turn on push alerts.

`app/_headers` also sets `Strict-Transport-Security`, so browsers only ever load the site over HTTPS. That includes a custom domain if you add one.

### Run locally

Browsers don't load JavaScript modules from `file://` pages, so serve the folder:

```sh
python -m http.server 8000 -d app
```

Then open <http://localhost:8000>. There is no build step, and the app has no dependencies. The only package in `package.json` is `playwright-core`, a development dependency for the layout check below; nothing from it ships in `app/`.

### Test

```sh
npm test
```

The tests use Node's built-in test runner (Node 20 or newer). They check the ESPN parsing against real responses saved in `tests/fixtures/espn/` and need no network access.

`npm test` also enforces a size and accessibility budget. It fails if:
- the first screen grows past 205 KB (72 KB gzipped): `index.html`, its styles and scripts, and every module `app.js` imports up front. Every screen except Matches is fetched with `import()` the first time it is opened, and the service worker caches the rest after the first screen is drawn
- the whole app grows past 450 KB (160 KB gzipped), or any file grows past 40 KB, or a language file past 48 KB (the font files in `app/fonts/` and the link preview image `app/og.png` are not counted; `og.png` has its own 150 KB limit)
- a text colour drops below 4.5:1 contrast in either theme
- the shell loses basic accessibility markers

### Check the layout in a real browser

```sh
npm install                          # once: installs playwright-core (development only)
npm run check-layout                 # every screen
npm run check-layout -- settings     # only screens whose route contains "settings"
npm run check-layout -- --live       # the deployed site instead of app/
npm run check-layout -- --crests     # real crests from ESPN's image host instead of grey circles
npm run check-layout -- --record-speed   # save this run's speed figures as the new standard (scripts/speed.json)
npm run check-layout -- --long       # every screen once with every text half as long again (to catch overflow)
npx playwright-core install firefox webkit   # once, for the next line (development only)
npm run check-layout -- --browser firefox    # or webkit: Playwright's own build instead of Chrome
```

Node tests can't lay out a page, so this opens 51 screens (nine of them the Israeli Premier League's) in headless Chrome (or Edge, if Chrome isn't installed) in phone mode at 360 × 800: every screen in English and Hebrew, light and dark, and in Spanish, Portuguese and Arabic, light; five key screens (Matches, a table, a match, My team, Settings) also in those three languages, dark. That's 372 loads. `--long` instead runs every screen once with every text half as long again, served as the Spanish file. With `--browser firefox` or `--browser webkit` it uses Playwright's own builds of those browsers instead, at the same size but without phone mode (Firefox has none in Playwright, and WebKit's phone mode takes no scroll-wheel input, which the check uses); their screenshots end in `-firefox` or `-webkit`. ESPN is answered from `tests/fixtures/espn/`, FIFA from `tests/fixtures/fifa/`, and the clock is fixed at 9 Dec 2026, 18:30 UTC, so no network is needed except for `--live` and `--crests`. Crests are grey circles unless `--crests` lets the requests to `a.espncdn.com` through (that's how the README screenshots were taken). It exits 1 if:
- the page is wider than the screen, or any element sticks out past either edge
- after scrolling, the title bar, tabs, day or month bar, table headings or bottom navigation have moved; the pinned bars take more than about 140 px; or a match page's title has no score
- a match page shows the score in its title while the score header is still on screen, or a month opens with a day heading hidden under the bars
- a day or month bar's title is off its arrows' centre
- switching language on Settings shifts the page or loses the Language row
- visible text contains `[object`, `undefined`, `NaN`, `null` or `false`
- a screen of the Israeli Premier League has no "Data: FIFA" credit
- a control is smaller than 40 × 40 px (its label counts; links inside running text don't) or has no accessible name

In Chrome (not with `--live`) it then opens every screen once more, in English and light, in a fresh browser with nothing cached, on a slowed connection modelled in the script (one 150 ms round trip per response, then 1.6 Mbit/s shared by all of them, about Chrome's "Slow 4G"). For each screen it counts the requests and the gzipped bytes, and times how long the first match row takes to appear (or, on screens with no match rows, the first content). It exits 1 if a screen makes more requests than the figure saved in `scripts/speed.json`, downloads 2 % more, or shows its first row 20 % and 100 ms later; a screen that fails is measured once more and the better run counts, because timings wobble. After a change that is meant to add weight, run it with `--record-speed` and commit the new figures.

It saves a screenshot of each load in `layout-shots/` (not committed) to review by eye. Run it with `npm test` before every merge to `master`. Screens reached only through a tap (dialogs, the player sheet, the day picker) aren't covered.

### Check ESPN and FIFA still answer the way the app expects

```sh
npm run check-espn              # exits 1 if an endpoint changed shape or broke
npm run check-espn -- --update  # also refreshes the saved fixtures
```

Run it from a home connection: ESPN's API refuses datacenter and headless-browser traffic, so it won't work in CI.

```sh
npm run check-fifa              # the same for FIFA: the season, the table and a finished match
npm run check-fifa -- --update  # also refreshes tests/fixtures/fifa/
```

FIFA answered plain Node and headless Chrome on 14 Dec 2026 (checked from a home connection; a datacenter was not tried). (Its image server, `a.espncdn.com`, is more lenient, which is why `--crests` works in the layout check.)

### Deploy

The site is hosted on Cloudflare Pages through its Git integration:

- **Project:** `compactsports`
- **Production branch:** `master`
- **Build command:** none
- **Output directory:** `app`

Every push to `master` deploys, and other branches get preview URLs. The page itself is always loaded from the network when online (the service worker's copy is only for offline), so a change to the security headers in `app/_headers` applies on the next open; the app's other files are served from the cache and refreshed in the background. When an open app notices a new version it reloads by itself if it was opened in the last 10 seconds, and otherwise shows "Updated · Tap to refresh".

### Push relay

`relay/` is a small Node server (no dependencies) that polls ESPN and sends Web Push to subscribed browsers. You run it yourself: [relay/README.md](relay/README.md) covers keys, running it, a Cloudflare Tunnel and the CSP change.

### Add a competition

Either:
- add one line to `app/config.js` with the competition's ESPN slug and display name, or
- add it in the app from Settings.

### Layout

- `app/`: the whole site, served as is
  - `index.html`, `app.js`: the shell and router wiring
  - `sw.js`: the offline cache and push handler
  - `CHANGELOG.md`: what changed, one line per language per entry; the app reads it for What's new, and `LATEST_CHANGE` in `config.js` is the newest entry's date (a test checks)
  - `heal.js`: recovers from a half-deployed update
  - `providers/espn.js`: the only file that knows ESPN's URLs and JSON; `providers/fifa.js` the same for FIFA, loaded only when a FIFA competition is shown; `providers/index.js` picks one per competition, and views import only from it
  - `lib/`: caching, polling, days, routing, settings, alerts, translation
  - `views/`: one module per screen, plus shared pieces
  - `i18n/`: one file per language other than English (`he.js`, `es.js`, `pt.js`, `ar.js`), fetched only when that language is chosen; the list of languages is `LANGS` in `lib/i18n.js`. A translation can be a set of plural forms (`{ one, few, many, other }`, as `Intl.PluralRules` names them)
  - `styles/`: `tokens.css` (colour, font and size tokens), `app.css` and `more.css`
  - `fonts/`: Rubik (Latin, accented Latin, Hebrew and Arabic), served from the app itself under the SIL Open Font License (`fonts/OFL.txt`); each file is downloaded only when a page shows its script
- `relay/`: the optional push relay
- `scripts/espn-check.mjs`, `scripts/fifa-check.mjs`: the ESPN and FIFA change detectors
- `scripts/check-layout.mjs`: the layout and speed check (development only); `scripts/speed.json`: each screen's recorded requests, bytes and time to first row
- `scripts/make-og.mjs`: renders the link preview image `app/og.png` (1200 × 630, linked from the Open Graph tags in `index.html`, not cached by the service worker) and GitHub's social preview `docs/social-preview.png` (1280 × 640) from the README screenshots, in the app's tokens and Rubik (development only; `node scripts/make-og.mjs`)
- `tests/`: tests and saved ESPN and FIFA responses (`tests/fixtures/espn/`, `tests/fixtures/fifa/`)
- `PRODUCT.md`: who the app is for, what it promises and its accessibility bar (read by the Impeccable design skill)
- `DESIGN.md`: the visual system (the "Bar Scarf" look: palette, type, the woven team-colour bars); `.impeccable/` holds the design skill's settings and working files
- `design-system/compactsports/MASTER.md`: the layout, density, pinned-navigation, zone, icon and settings-row rules (looks are in `DESIGN.md`)
- `docs/screenshots/`: the README's screenshots, from `layout-shots/` after a `--crests` run, reduced to 256 colours (each under 150 KB; `npm test` checks the size)
- `docs/FEATURES.md`: the full feature list
- `docs/superpowers/`: specs and plans for each step
- `docs/roadmap-run-log.md`: decisions, blockers and verification notes
- `research/`: the roadmaps
