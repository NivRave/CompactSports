# CompactSports

A compact football score tracker with no ads, no tracking and no betting content. It follows eight competitions (Premier League, La Liga, Bundesliga, Serie A, Ligue 1, Champions League, Europa League, Conference League): matches by day with live scores, match pages (events, lineups, stats), tables, top scorers and assists. It installs to the home screen on phone and desktop.

There is no backend. Your browser fetches data directly from ESPN's public site API. That API is unofficial and undocumented, so it can change or stop working without notice. This project is for personal and open-source use, not a commercial product.

Open source under the [MIT](LICENSE) licence. See [PRIVACY.md](PRIVACY.md) for what the app does with data (nothing leaves your device except requests to ESPN and, if you set one up, your own push relay) and [CONTRIBUTING.md](CONTRIBUTING.md) to help.

## Features

Matches by day with live scores and in-app goal alerts; match pages with events, preview, lineups on a pitch, shot map, momentum, stats and commentary; tables with zones, past seasons and a live table; UEFA brackets; team and player pages; favourites; 220 competitions to choose from; push alerts through your own relay (`relay/`); share cards, calendar files, a floating desktop scoreboard; English and Hebrew (right to left); basketball (NBA) as an option.

## Run locally

Browsers don't load JavaScript modules from `file://` pages, so serve the folder:

```sh
python -m http.server 8000 -d app
```

Then open <http://localhost:8000>.

## Test

```sh
npm test
```

The tests use Node's built-in test runner. They check the ESPN provider against saved responses in `tests/fixtures/espn/` and need no network access.

## Check ESPN still answers the way the app expects

```sh
npm run check-espn            # exits 1 if an endpoint changed shape or broke
npm run check-espn -- --update  # also refreshes the saved fixtures
```

Run it from a home connection: ESPN refuses datacenter and headless-browser traffic, so it won't work in CI.

## Budget

`npm test` fails if the app shell grows past 240 KB (80 KB gzipped) or any file past 40 KB, if a text colour drops below 4.5:1 contrast in either theme, or if the shell loses basic accessibility markers.

## Deploy

The site is hosted on Cloudflare Pages through its Git integration:

- **Project:** `compactsports`
- **Production branch:** `master`
- **Build command:** none
- **Output directory:** `app`

Every push to `master` deploys. Other branches get preview URLs. `app/_headers` sets the Content-Security-Policy.

## Add a competition

Add one line to `app/config.js` with the competition's ESPN slug and display name.

## Layout

- `app/providers/espn.js`: the only file that knows ESPN's URLs and JSON
- `app/lib/`: caching, polling, days, routing
- `app/views/`: screens
- `design-system/compactsports/MASTER.md`: design rules (the token values are in `app/styles/tokens.css`)
- `docs/superpowers/`: the spec and the implementation plan
