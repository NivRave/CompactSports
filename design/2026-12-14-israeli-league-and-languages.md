# Israeli Premier League, and Spanish, Portuguese and Arabic

14 Dec 2026, revised the same afternoon. Spec for Claude Code. Builds roadmap 4's V6 (items I1 to I12) and V2, V12, V13, V14 (items G1 to G10).

## Owner decisions, 14 Dec

- The Israeli league is in, **read from FIFA's public API**. The earlier plan (TheSportsDB through a scheduled job) is dropped: no workflow, no data file.
- Link previews (V25) are parked.
- Languages to add now: Spanish, Portuguese, Arabic.

## Needed first

The app is at about 370 KB of a 380 KB cap. Build roadmap 4's **V1 (screens on demand), V2 (one language per download) and V3 (speed check)** before anything here. G1 below is V2.

---

# Part 1. Israeli Premier League

## Why FIFA's API

| Source | Result of the checks on 14 Dec |
|---|---|
| ESPN | `isr.1` stops at 24 May 2025 |
| TheSportsDB | Results only, 5 of 14 table rows, blocks after about 11 quick calls |
| Israel Football Association | Official, but other sites cannot call it and it is not live |
| A commercial score app's private API | Complete, but its terms forbid using its data without written permission |
| **FIFA (`api.fifa.com`)** | Any site may call it, no key. Season, line-ups, events, full table, crests. Its terms allow non-commercial display on your own website with credit. |

## What was verified on 14 Dec

Called from a browser on the owner's computer, from an unrelated page. Base `https://api.fifa.com/api/v3/`.

| Fact | Detail |
|---|---|
| Ids | Competition `2000000137` ("Ligat Ha'al"), season `cbr00ay9uda1ju0ooqvb1ufbo` (2026/2027), stage `cco1xmhdns4i9ztqigia3irdg` (Regular Season) |
| Season | `calendar/matches?idCompetition=2000000137&from=2026-08-01T00:00:00Z&to=2027-06-30T00:00:00Z&count=500&language=en` returned 182 matches: 26 match days of 7, 14 teams, 96 with scores, last on 6 Mar 2027 |
| Times not set | 63 fixtures have `TimeDefined: false` and a date ending `T00:00:00Z` |
| Match status | `0` finished, `1` not started, `3` in play (seen on another league), `9` on one 0–3 result (probably awarded) |
| Match detail | `live/football/{competition}/{season}/{stage}/{match}?language=en`. Eight finished matches each had 20 players a side, a formation (4-3-3, 5-4-1, 4-2-3-1, 4-1-4-1, 4-4-2), goals, bookings and substitutions |
| Players | `IdPlayer`, `PlayerName`, `ShortName`, `ShirtNumber`, `Status` (1 and 2 seen), `Position` (0, 1, 2, 3, 5, 6 seen), `Captain`, `LineupX`, `LineupY` |
| Events | Goals: `Type` (1 and 2 seen), `Minute`, `IdPlayer`, `IdAssistPlayer`, `Period`, `IdTeam`. Bookings: `Card` (1 and 2 seen), `Minute`, `IdPlayer`, `Reason`. Substitutions: `IdPlayerOff`, `IdPlayerOn`, their names, `Minute` |
| Other match facts | Coach, referee and assistants, attendance, stadium, overall possession (56.4 to 43.6 in the match checked) |
| Missing | `timelines/…` was empty. No shots, no commentary, no match stats beyond possession |
| Table | `calendar/{competition}/{season}/{stage}/standing?language=en&count=50`: 14 rows with home and away records, `PreviousPosition`, `QualificationStatus` and `IsLive`. The top three matched the Football Association's table |
| Live list | `live/football/now` returned two matches of another league in play, with `MatchTime` ("24'"), `Period` 3 and line-ups |
| Crests | `picture/teams-sq-{size}/{teamId}` returns a PNG other sites can read |
| Languages | `language=ar` gives team names in Arabic. `es` and `pt` return the English names. `he` is rejected. Player names stay English |
| Load | 8 match calls took 0.9 s in sequence; 20 calls at once all returned 200. Standings carry `s-maxage=2400` |
| Access | Every origin is allowed; no key or token |
| Other Israeli competitions | Toto Cup Ligat Al `cj30195079sdep2imeyt7y47p`, Super Cup `1d2x62ioikj25ukwz7xmoh6`. No State Cup or second division |

Teams (id, name, abbreviation):
`1885529` Maccabi Tel Aviv MTA · `1885526` Hapoel Tel Aviv HTA · `1903435` Hapoel Beer Sheva HBS · `1882973` Maccabi Haifa MHA · `1885521` Beitar Jerusalem BJM · `1885524` Hapoel Haifa HHA · `1885530` Maccabi Petah Tikva MPT · `1900961` Maccabi Netanya MNT · `400194722` Hapoel Jerusalem HJM · `2147481912` Hapoel Kiryat Shmona IKS · `2147481913` Bnei Sakhnin BNS · `8k3kbfzfqi2senhosaaimvgjm` Ironi Tiberias ITB · `1f4f869ya31jh0biwiipqxpj2` Hapoel Petah Tikva HPT · `4kgyjhvmaywlqqpi2kwxjwjge` Hapoel Ramat Gan HRG

## FIFA's terms

From `inside.fifa.com/terms-of-service` (updated 27 Jan 2026), read as a summary of a stored copy. Claude is not a lawyer.

- **6.4:** FIFA content may be displayed on your own website, non-commercially, with credit to FIFA, without implying FIFA's endorsement and, where possible, with a link back.
- **6.5:** commercial use needs FIFA's prior written consent.
- **6.2 and 7:** FIFA's names, logos and marks are restricted.
- **6.1(i):** no framing of FIFA's sites. **6.6:** no automated programs that get around the sites' intended functionality.
- **5.1:** FIFA and its licensors own the content, and the "FIFA API" is listed among it. Whether 6.4 covers data read from the API is an interpretation.

I9 below is how the app meets 6.4.

## Approach

The browser calls FIFA directly, exactly as it calls ESPN. FIFA becomes the app's second provider.

## Items

- **I1. Provider.** `app/providers/fifa.js` is the only file that knows FIFA's addresses and JSON, as `espn.js` is for ESPN. A competition in `config.js` can name its provider and ids. `providers/index.js` routes by competition. The app's own slug for the league is `isr.1`. Views keep using the app's own model.
- **I2. Statuses.** `0` finished, `1` not started, `3` in play, `9` finished and marked "awarded" if the live check confirms it. Any other code shows the kick-off time with no state. The app never shows "Live" on a guess.
- **I3. Season and fixtures.** One season call feeds the competition's Matches tab (by round, with previous and next), the day lists and team pages. Cache it for 10 minutes on a day with matches and for a day otherwise. A fixture with `TimeDefined: false` shows its date and "time to be confirmed".
- **I4. Table.** From the standing call: 14 rows, movement from `PreviousPosition`, and the home and away tables in Insights. Show zones or the split line only if `QualificationStatus` carries them; do not invent them.
- **I5. Match page.**
  - Header: teams, score, minute or state, date, stadium.
  - Events: goals with scorer and assist (joined through the player list), cards, substitutions, with the icons already used.
  - Lineups: on the pitch from `LineupX`, `LineupY` and the formation, with the bench, captain and coach.
  - Stats: possession only. Shot map, commentary, momentum and replay show "not available for this league".
  - Referee and attendance where given.
- **I6. Live.** While a match of this league is in play, or within 15 minutes of kick-off, refresh at the app's normal interval from the match call or `live/football/now`. In-app alerts for goals, red cards, kick-off and full time work from the same data. This has not been seen on an Israeli match yet: build it, then check it on the next match (I12). If the score does not move during play, show "Awaiting result" until full time and say so in the run log.
- **I7. Teams.** A team page has fixtures, results and place in the table. Following a club, My matches, highlights and choosing it as My team all work. Squad, player pages, head-to-head and top scorer show "not available" unless they can be built from data already fetched.
- **I8. Hosts.** Add `https://api.fifa.com` to `connect-src` and to `img-src` (crests) in `app/_headers`. That is the only policy change. Data saver hides these crests like the others.
- **I9. Credit and link.** On the competition page and every match page of this league: "Data: FIFA", as plain text, linking to FIFA's own page for that match or competition if its address can be derived, otherwise to fifa.com. No FIFA logo or marks, and nothing that suggests FIFA endorses the app. About, PRIVACY, README, `docs/FEATURES.md` and `PRODUCT.md` (which says data comes only from ESPN) are updated: the app now talks to ESPN and FIFA, and FIFA sees the device's IP address when this league is shown.
- **I10. Names and defaults.** Hebrew names for the league and its 14 clubs come from the app's Hebrew file and are listed in the run log for the owner to check. Arabic names come from the API with `language=ar`. Search finds these clubs locally, in every language they have a name in. The league is shown by default when the language is Hebrew or the device's time zone is `Asia/Jerusalem`; otherwise it is under Add competitions.
- **I11. Independence.** A FIFA failure never affects ESPN competitions, and the reverse. The failed-requests log in reports labels FIFA calls in the app's own terms. Add `npm run check-fifa`, like `check-espn`, and note in the README whether FIFA answers a headless browser.
- **I12. Check a live match.** On the next match of this league, record the calendar entry, the match call and the standing every two minutes from kick-off to full time. Log which status and period codes appeared (half time especially), how the minute is reported, and how long a goal took to appear. Fix I2 and I6 from what was seen.

**Tests:** saved FIFA responses under `tests/fixtures/fifa/` (season, standing, a finished match, the awarded match, a fixture with no time, and a live match once I12 has one); every status and state; events joined to players; the pitch layout from coordinates; provider routing; the credit line present on every screen of this league; the new screens in the layout check in English and Hebrew.

**Out of scope, but log it:** FIFA's API also carries the Bundesliga and hundreds of other competitions. Note in the run log what it would take to use it as a fallback for ESPN (roadmap 1's E1).

---

# Part 2. Spanish, Portuguese and Arabic

## What was verified on 14 Dec

ESPN, one La Liga match (`401882849`), one table and two scoreboards, with `lang=es&region=es` and `lang=pt&region=br`.

| | Same in every language | Translated |
|---|---|---|
| Events and plays | `type.id` and `type.type` (70 `goal`, 94 `yellow-card`, 76 `substitution`, 137 `goal---header`) | `type.text` ("Gol", "Tarjeta amarilla", "Cartão amarelo") |
| Stats | `name` (`foulsCommitted`) | `label` ("Faltas") |
| Match status | `name`, `state`, `completed` | `description`, `detail`, `shortDetail` ("Finalizado", "F") |
| Positions | `name` ("Goalkeeper") | `displayName`, `abbreviation` ("Arquero", "A"; "Goleiro", "G") |
| Names | Club names | National teams ("Noruega", "Hungría", "Bósnia e Herzegovina") |
| Other | Zone notes for the top of the table ("Champions League") | Commentary text, table column names |

- ESPN's Spanish is Latin American ("Fuera de lugar", "Arquero", "Tiro de esquina"). Its Portuguese is Brazilian ("Escanteio", "Goleiro").
- German, French, Italian, Arabic, Hebrew, Dutch and Turkish requests come back in English.
- **The app reads English text today:** `providers/espn.js` lines 65 to 72 decide an event's kind from words such as "own goal" and "yellow", and lines 177 to 183 decide a zone from words such as "relegat". Both break the moment `lang` is passed.

## Items

- **G1. One language per download (V2).** Each language is its own file, fetched when chosen. `dir()` and `locale()` come from the language's own entry, not from a check for Hebrew.
- **G2. Plurals and numbers.** `t()` gains plural forms through `Intl.PluralRules`; Arabic has six. Dates and times through `Intl` with the chosen locale. Arabic uses Western digits (`ar-u-nu-latn`), so scores and minutes look the same in every language.
- **G3. Language-proof parsing.** Before any `lang` is sent: event kinds from `type.id` or `type.type`, stats from `name`, status from `name` and `state`, positions from `name`. Zones must not depend on translated words; save a Spanish and a Portuguese table that include relegation places and test against them. Every existing parser test also runs against Spanish and Portuguese copies of the same match.
- **G4. Spanish (`es`).** Interface text in Latin American Spanish, using ESPN's own football words so the interface and the data agree. ESPN calls carry `lang=es&region=es`.
- **G5. Portuguese (`pt-BR`).** The same, in Brazilian Portuguese, with `lang=pt&region=br`.
- **G6. Arabic (`ar`).** Interface only for ESPN competitions; data stays in English, as it does for Hebrew. FIFA competitions use `language=ar` for team names. Right-to-left throughout. Use Rubik's Arabic file if it has one and it loads only for Arabic text; otherwise the system font.
- **G7. Cache by language.** Provider answers now differ by language, so cached data is keyed by language and a language change never shows text in the old one.
- **G8. Choosing a language.** The picker lists each language in its own name (English, עברית, Español, Português, العربية). "Auto" follows the browser's language list. The `<html>` `lang` and `dir` attributes follow the choice.
- **G9. Say they are machine translated.** Spanish, Portuguese and Arabic are written by Claude Code, not by a native speaker. Settings says so under the picker, with a "Fix a translation" link that opens the report page with the language and the current page filled in. README, `docs/FEATURES.md` and `PRODUCT.md` list the five languages and which are reviewed.
- **G10. Tests.** Every language file has every text and every plural form. A layout check run with artificially long text. The layout check covers the three new languages on every screen in light theme and on five key screens in dark. A test that no parser reads `type.text`, `label`, `description`, `detail` or `displayName` to make a decision.

## Not verified

- An Israeli match in play on FIFA's API: status and period codes, the minute, and how quickly a goal appears (I12). A check from the owner's browser is planned for the evening of 14 Dec.
- What FIFA's status `9`, goal types 1 and 2, card types 1 and 2, player status 1 and 2 and the position codes mean. The names here are inferences from one or two matches; confirm each against a match whose facts are known.
- Whether FIFA limits request rates beyond the small bursts tried, and whether it answers a headless browser.
- The address of FIFA's public page for a match of this league (for the link in I9).
- FIFA's terms were read as a summary; section 6.4 should be read in full by the owner.
- ESPN's Spanish and Portuguese on competitions other than La Liga and the Nations League, and zone notes for relegation places.
- Rubik's Arabic coverage and file size.

## Sources

- FIFA terms of service: https://inside.fifa.com/terms-of-service
- ESPN and FIFA calls made from the owner's browser, 14 Dec 2026.
