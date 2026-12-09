# Tier A Implementation Plan

> Executed inline (superpowers:executing-plans) during the unattended roadmap run. Steps use checkbox syntax.

**Goal:** Favourites, settings and day navigation (A1–A3, step 1); competition catalogue (A4, step 5).
**Architecture:** `app/lib/prefs.js` (pure, Node-tested) owns stored preferences; views read it. `espn.js` gains `parseCalendar`/`fetchCalendar`. `day.js` gains match-day helpers and a configurable time format.
**Spec:** `docs/superpowers/specs/2026-12-09-tier-a-personal.md`

## Global constraints
Plain JS modules, no dependencies; tokens only; no `innerHTML`; nothing new on the Matches list by default; everything personal in `localStorage` key `csp:prefs`.

### Task A1+A2: prefs module
- Create `app/lib/prefs.js`: `DEFAULTS`, `loadPrefs(store)`, `savePrefs(p, store)`, `getPrefs()`, `updatePrefs(fn)` (writes and fires a `prefs` event on `window`), `isFollowed(p, teamId)`, `toggleTeam(p, team)`, `toggleComp(p, slug)`, `moveComp(p, slug, dir, slugs)`, `toggleHidden(p, slug)`, `orderedCompetitions(all, p)`.
- Tests `tests/prefs.test.js`: defaults for empty/junk/throwing storage; round trip; follow/unfollow; move up/down at the edges; hidden competitions removed; followed first.

### Task A1: Matches screen and follow buttons
- `orderGroups(groups, {teams, comps})`: builds the "My matches" group, followed competitions first. Tests in `tests/day.test.js`.
- Star buttons (match header per team, competition top bar) with `aria-pressed`.

### Task A2: Settings screen
- `app/views/settings.js`, route `settings`, bottom-nav item. Theme via `data-theme`; time format via `setTimeFormat`; refresh and data saver read by the polling views.
- Tests: `kickoffTime` in 12-hour mode; router `#/settings`.

### Task A3: day picker
- `parseCalendar(json)` → `YYYYMMDD[]` (day calendars only); `fetchCalendar(slug)` cached `TTL.day`.
- `day.js`: `nextMatchDay(days, from)`, `prevMatchDay(days, from)`, `monthGrid(yyyymm)`.
- Tests against `scoreboard-eng.1.json` (83 days) and `scoreboard-uefa.champions.json` (none).

### Verification
`npm test`; browser checks at 375 px in light and dark (fixtures harness); live site loads after deploy.
