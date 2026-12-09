# Free sports data APIs — research notes

Research for CompactSports (working title: Not365). Design doc: `design/compactsports-v1-design.md`.

Checked 9 Dec 2026. Most limits below come from third-party reviews and provider marketing pages, not from reading each provider's terms in full. Verify terms before shipping.

## Summary

No single free API offers live, multi-sport data that is also officially sanctioned for redistribution in a public app. Free sources fall into three groups, each with a different catch:

1. Official free tiers: sanctioned, but capped so they can't run a live app.
2. Keyless endpoints run by ESPN and the leagues: live and broad, but undocumented and not licensed for third parties.
3. Attribution-based or community sources: free and permitted, with narrower coverage or conditions.

## 1. Official free tiers (API key required)

| API | Sports | Free limit | Live on free tier? | Cheapest paid step |
|---|---|---|---|---|
| football-data.org | Football, 12 competitions | 10 calls/min | No, scores delayed | EUR 12/mo: live scores, 20 calls/min |
| API-Football (API-Sports) | Football, 1,200+ leagues; sister APIs for other sports | 100 requests/day, 10/min | Listed, but reports say current season is blocked on free | USD 19/mo: 7,500 requests/day |
| TheSportsDB | Multi-sport, crowd-sourced | 30 requests/min, capped results, shared key "123" | No | USD 9/mo: 2-minute livescores |
| Sportmonks | Football | 2 leagues (Danish Superliga, Scottish Premiership) | Yes, for those 2 | EUR 29/mo: 5 leagues |
| BALLDONTLIE | US sports | 5 requests/min, one sport | Too slow to poll | USD 9.99/mo: 60 requests/min |
| Highlightly | Multi-sport | 100 requests/day | Listed | USD 12.49/mo: 7,500 requests/day |

Notes:
- TheSportsDB's free plan reportedly does not allow publishing to an app store; paid plans require crediting the source.
- football-data.org blocks token requests from browsers (broken CORS preflight), so it needs a server.

## 2. Keyless endpoints (no sign-up, not licensed for third parties)

| Source | Sports | Notes |
|---|---|---|
| ESPN site API (site.api.espn.com) | NFL, NBA, MLB, NHL, soccer leagues, college, more | Undocumented. No published rate limit. Returns 403 to proxies and headless browsers, so direct calls from a user's device work better than calls from a server. Can change without notice. |
| MLB Stats API (statsapi.mlb.com) | Baseball | Live game feed. Copyright terms allow individual, non-commercial, non-bulk use only. |
| NHL Web API (api-web.nhle.com) | Ice hockey | Scores, standings, play-by-play. Undocumented, no published rate limit. |
| NBA.com (cdn.nba.com, stats.nba.com) | Basketball | Refuses outside callers. Use ESPN's scoreboard instead. |

## 3. Attribution-based and community sources

| Source | Sports | Terms | Notes |
|---|---|---|---|
| SportScore | Football, basketball, cricket, tennis | Free with a visible "Powered by SportScore" link on every page using the data; about 10,000 requests/day per IP, no key | Responses cached 60 s at the edge. Single small vendor, no SLA. |
| OpenLigaDB | Mostly German football | Open Database License, no key | Volunteer-entered; updates can lag. Run by one person on donations. |
| OpenF1 | Formula 1 since 2023 | CC BY-NC-SA 4.0 | Historical data free; live session data needs a paid tier (EUR 9.90/mo). |
| Jolpica F1 | Formula 1 since 1950 | Free, volunteer-run | 4 requests/sec, 500/hour; limits expected to drop. |

## Implications for CompactSports

- Request caps on keyed free tiers are per key, so they only work behind a shared cache: one backend polls, all users read.
- Keyless sources (ESPN, NHL, MLB, SportScore) can be called straight from each user's device. That means no backend and no running cost, which fits the "distributed" idea and keeps the app free.
- A provider abstraction layer is needed either way: every free source can disappear or change terms.
- Decision (9 Dec 2026): v1 uses ESPN's site API for football, called from the browser. The ESPN football endpoints were verified from a real browser; details are in the design doc.

## Sources

- https://cors.dev/guides/free-sports-api
- https://sportsapis.dev/apis/thesportsdb
- https://sportsapis.dev/apis/sportscore
- https://sportsapis.dev/apis/football-data-org
- https://docs.football-data.org/general/v4/policies.html
- https://www.api-football.com/pricing
- https://www.sportmonks.com/faq/
- https://highlightly.net/sport-api/
- https://freeapihub.com/apis/nhl-web-api
- https://freeapihub.com/apis/openligadb-api
- https://saugki1773.github.io/data-engineering-blog/2026/04/25/switching-api-providers.html
