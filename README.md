# CompactSports

A compact football score app with no ads, no tracking, no betting content and no account. It runs in the browser and installs to the home screen on phones and desktops. Live site: <https://compactsports.pages.dev>.

There is no backend. Your browser fetches data directly from ESPN's public API. That API is unofficial and undocumented, so it can change or stop working without notice. This is a personal, open-source project, not a commercial product.

Open source under the [MIT](LICENSE) licence. [PRIVACY.md](PRIVACY.md) says what the app does with data (nothing leaves your device except requests to ESPN and, if you set one up, your own push relay). [CONTRIBUTING.md](CONTRIBUTING.md) explains how to help.

<p>
  <img src="docs/screenshots/matches.png" width="200" alt="Matches: today's Champions League games with two live scores at 42 minutes, and Arsenal against Real Madrid at 22:00 under My matches">
  <img src="docs/screenshots/table.png" width="200" alt="Premier League table with zone colours for the leader, Champions League, Europa League and relegation">
  <img src="docs/screenshots/shot-map.png" width="200" alt="Match page for Everton 2, Fulham 2: the Stats tab with a replay slider and a shot map">
  <img src="docs/screenshots/my-team.png" width="200" alt="My team for Arsenal: next match with countdown, last result, head-to-head and the top of the table">
  <img src="docs/screenshots/matches-hebrew.png" width="200" alt="The Matches screen in Hebrew, laid out right to left">
</p>

The screenshots come from the layout check below, on saved ESPN data at 360 × 800, with crests replaced by grey circles.

## Report a problem

In the app: the **Help and feedback** buttons at the top of Settings (**Report a problem**, **Suggest a feature**, About); Report a problem is also in About and on any page that fails to load. It prepares an email with the details needed to reproduce the problem; you see all of it, can change it, and send it from your own mail app. The same page also has **Open a GitHub issue**, which opens this repository's bug or idea form with the details filled in. That prefilled form has not been tried: it needs a signed-in GitHub account, and the check here had none.

## What it does

- **Competitions:** Premier League, La Liga, Bundesliga, Serie A, Ligue 1, Champions League, Europa League and Conference League. You can add more from ESPN's catalogue of about 220 (Settings → Competitions → Add competitions), and switch on basketball (NBA) under Settings → Other sports.
- **My team:** a tab for your primary team (the first team you follow, or any team you pick) with its next match and countdown, the head-to-head record with that opponent over three seasons, last result, its next five fixtures with each opponent's position and form, the table around it in every competition it plays in, a season summary, and its top scorer. The app takes on your team's colour where that colour is easy to read (Settings → Display → Team colours), its two colours run as a woven band along the top of every screen, and its crest marks the tab. Every match of a team you follow carries that team's colours on its edge in the match lists.
- **Your teams stand out everywhere:** followed teams are bold with a small star in match lists, tables, scorers and assists, brackets, the ticker, the big screen, search, insights, what-if and team pages; your own team's rows are also lightly tinted. Followed players get the star in lineups, scorers and assists.
- **Search:** teams, players and competitions from the search button in the top bar. On the very first open, the app offers a team picker with search.
- **Matches:** matches by day with live scores, a day picker with match-day dots, a "My matches" group for followed teams, a "Rival" mark on teams within three points of yours, and a short "While you were away" list of their results since your last visit.
- **Goal ticker and big screen:** every goal and red card of the day in one feed (with the live matches side by side on wide screens), and a full-screen scoreboard that cycles through live matches for a TV or second monitor.
- **Spoiler-free mode:** hide scores for your teams or for every match until you choose to see them (Settings → Display). It covers match rows, match pages, alerts (push too), head-to-head, the ticker and the big screen, not tables or form.
- **Navigation stays in reach:** the title bar, tabs, day or month bar and table column headings stay pinned while a list scrolls. On a table, the season bar slides away while you scroll down and comes back as soon as you scroll up, so the pinned bars never take more than about 140 px of a phone screen. Once a match page's score header has scrolled away, the title bar shows the score and minute ("ARS 2–4 RMA · 67'").
- **Match pages:** events with icons (ball, penalty, own goal, cards, substitution arrows) and the score after each goal, a preview before kick-off, lineups on a pitch with player stats, a shot map with "chance quality" (CompactSports' own experimental estimate of how good the chances were; not xG), a replay slider that shows the match up to any minute, a momentum chart (also CompactSports' own experimental measure), team stats and commentary.
- **Competition pages:** open on the table (cups without one open on their matches); every fixture and result by month, league insights worked out from the season's results (form, home and away tables, discipline, clean sheets), a what-if table where you enter scores for coming matches, opening at the next match day (UEFA rounds named), tables divided into colour-coded zones from ESPN's notes (leader or champion, Champions League, Europa League, Conference League, promotion, relegation play-off, relegation) with a legend above them, past seasons, a live table while matches are in play, top scorers and assists, and brackets for UEFA knockout rounds.
- **Compare:** two teams from the same table (from a team's Stats tab), or two players from the same league (from a player page opened in a league, not a cup or UEFA competition), side by side.
- **Desktop:** at 1100 px and wider, a match page keeps the day's match list beside it. Keyboard shortcuts work everywhere; press `?` to list them.
- **Team and player pages:** a season summary, season stats in the league (ESPN gives no league ranks, so none are shown), squad leaders with a sortable squad, earlier seasons' results, form, fixtures and results across competitions, squad, a calendar download, and player season stats.
- **Alerts while the app is open:** goals, red cards, kick-off, half time and full time, goals by players you follow, and a notice when a followed team's kick-off time changes, with optional sound and vibration.
- **Players:** follow a player from their page; they are marked in lineups and listed on My team with their season numbers.
- **Recap:** after full time, a followed team's match opens with a recap (scorers, key stats, shot map) that can be shared as an image.
- **Sharing:** a share card for a match, calendar (`.ics`) files, and a floating scoreboard window on desktop Chrome and Edge.
- **Report a problem** and **Suggest a feature** (buttons at the top of Settings; Report a problem also in About, a page that failed to load while online, a screen that crashed, or an unknown address): prepares an email to the developer with the details needed to reproduce the problem, shown in full and editable, which you send from your own mail app; the app sends nothing itself. Suggest a feature is the same page with idea prompts and the details switched off by default. The address and the details can also be copied. The page also offers a GitHub issue on the repository's bug or idea form (`.github/ISSUE_TEMPLATE/`), with the details in the form's Details field; `CONTACT.issues` in `app/config.js` switches it. The link was checked as text; the prefilled form on GitHub has not been tried while signed in.
- **Languages:** English and Hebrew, with right-to-left layout.
- **Settings:**
  - time format, theme (the phone's status bar follows it), language, team colours, spoiler-free mode and start screen
  - live refresh interval and data saver
  - in-app alert scope, sound and vibration
  - push alerts, followed teams (and which one is "my team") and competitions (show, hide, reorder, add)
  - export and import of settings to move them to another device

**Not working until you deploy something:** push alerts (alerts with the app closed), including lineups announced, one hour to kick-off, kick-off time changes and a morning digest of your teams' fixtures, need the relay in `relay/` running on a machine you own with a public HTTPS address. No relay is deployed, so push alerts do nothing on the live site. See [relay/README.md](relay/README.md).

**Never checked on a real device:**
- push notifications appearing on a phone, and the app badge
- the system share sheet
- importing the calendar files
- the floating scoreboard window
- wake lock and install prompts
- Safari and Firefox rendering

The run log ([docs/roadmap-run-log.md](docs/roadmap-run-log.md)) has the details.

## Hosts the app talks to

Enforced by the Content-Security-Policy in `app/_headers`:

- `site.api.espn.com`: scores, tables, teams, match details and the competition catalogue.
- `site.web.api.espn.com`: player season stats and search.
- `sports.core.api.espn.com`: player profiles and team season stats.
- `a.espncdn.com`: team crests.
- Your own relay, only if you add it to `connect-src` and turn on push alerts.

`app/_headers` also sets `Strict-Transport-Security`, so browsers only ever load the site over HTTPS. That includes a custom domain if you add one.

## Run locally

Browsers don't load JavaScript modules from `file://` pages, so serve the folder:

```sh
python -m http.server 8000 -d app
```

Then open <http://localhost:8000>. There is no build step, and the app has no dependencies. The only package in `package.json` is `playwright-core`, a development dependency for the layout check below; nothing from it ships in `app/`.

## Test

```sh
npm test
```

The tests use Node's built-in test runner (Node 20 or newer). They check the ESPN parsing against real responses saved in `tests/fixtures/espn/` and need no network access.

`npm test` also enforces a size and accessibility budget. It fails if:
- the app grows past 380 KB (132 KB gzipped), or any file grows past 40 KB (the font files in `app/fonts/` and the link preview image `app/og.png` are not counted; `og.png` has its own 150 KB limit)
- a text colour drops below 4.5:1 contrast in either theme
- the shell loses basic accessibility markers

## Check the layout in a real browser

```sh
npm install                          # once: installs playwright-core (development only)
npm run check-layout                 # every screen
npm run check-layout -- settings     # only screens whose route contains "settings"
npm run check-layout -- --live       # the deployed site instead of app/
```

Node tests can't lay out a page, so this opens 36 screens in headless Chrome (or Edge, if Chrome isn't installed) at 360 × 800, in English and Hebrew, light and dark. That's 144 loads. ESPN is answered from `tests/fixtures/espn/` and the clock is fixed at 9 Dec 2026, 18:30 UTC, so no network is needed except for `--live`. It exits 1 if:
- the page is wider than the screen, or any element sticks out past either edge
- after scrolling, the title bar, tabs, day or month bar, table headings or bottom navigation have moved; the pinned bars take more than about 140 px; or a match page's title has no score
- a match page shows the score in its title while the score header is still on screen, or a month opens with a day heading hidden under the bars
- a day or month bar's title is off its arrows' centre
- switching language on Settings shifts the page or loses the Language row
- visible text contains `[object`, `undefined`, `NaN`, `null` or `false`
- a control is smaller than 40 × 40 px (its label counts; links inside running text don't) or has no accessible name

It saves a screenshot of each load in `layout-shots/` (not committed) to review by eye. Run it with `npm test` before every merge to `master`. Screens reached only through a tap (dialogs, the player sheet, the day picker) aren't covered.

## Check ESPN still answers the way the app expects

```sh
npm run check-espn              # exits 1 if an endpoint changed shape or broke
npm run check-espn -- --update  # also refreshes the saved fixtures
```

Run it from a home connection: ESPN refuses datacenter and headless-browser traffic, so it won't work in CI.

## Deploy

The site is hosted on Cloudflare Pages through its Git integration:

- **Project:** `compactsports`
- **Production branch:** `master`
- **Build command:** none
- **Output directory:** `app`

Every push to `master` deploys, and other branches get preview URLs. When an open app notices a new version it reloads by itself if it was opened in the last 10 seconds, and otherwise shows "Updated · Tap to refresh".

## Push relay

`relay/` is a small Node server (no dependencies) that polls ESPN and sends Web Push to subscribed browsers. You run it yourself: [relay/README.md](relay/README.md) covers keys, running it, a Cloudflare Tunnel and the CSP change.

## Add a competition

Either:
- add one line to `app/config.js` with the competition's ESPN slug and display name, or
- add it in the app from Settings.

## Layout

- `app/`: the whole site, served as is
  - `index.html`, `app.js`: the shell and router wiring
  - `sw.js`: the offline cache and push handler
  - `heal.js`: recovers from a half-deployed update
  - `providers/espn.js`: the only file that knows ESPN's URLs and JSON
  - `lib/`: caching, polling, days, routing, settings, alerts, translation
  - `views/`: one module per screen, plus shared pieces
  - `i18n/he.js`: Hebrew text
  - `styles/`: `tokens.css` (colour, font and size tokens), `app.css` and `more.css`
  - `fonts/`: Rubik (Latin, accented Latin and Hebrew), served from the app itself under the SIL Open Font License (`fonts/OFL.txt`)
- `relay/`: the optional push relay
- `scripts/espn-check.mjs`: the ESPN change detector
- `scripts/check-layout.mjs`: the layout check (development only)
- `scripts/make-og.mjs`: renders the link preview image `app/og.png` (1200 × 630, linked from the Open Graph tags in `index.html`, not cached by the service worker) and GitHub's social preview `docs/social-preview.png` (1280 × 640) from the README screenshots, in the app's tokens and Rubik (development only; `node scripts/make-og.mjs`)
- `tests/`: tests and saved ESPN responses (`tests/fixtures/espn/`)
- `PRODUCT.md`: who the app is for, what it promises and its accessibility bar (read by the Impeccable design skill)
- `DESIGN.md`: the visual system (the "Bar Scarf" look: palette, type, the woven team-colour bars); `.impeccable/` holds the design skill's settings and working files
- `design-system/compactsports/MASTER.md`: the layout, density, pinned-navigation, zone, icon and settings-row rules (where it disagrees with `DESIGN.md` on looks, `DESIGN.md` wins)
- `docs/screenshots/`: the README's screenshots, copied from `layout-shots/` (each under 150 KB; `npm test` checks the size)
- `docs/superpowers/`: specs and plans for each step
- `docs/roadmap-run-log.md`: decisions, blockers and verification notes
- `research/`: the roadmaps
