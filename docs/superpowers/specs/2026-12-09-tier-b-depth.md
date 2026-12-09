# Tier B — Depth (spec)

Source: `research/2026-12-09-feature-roadmap.md`, Tier B. Approved by the owner as the design. Built in steps 2 (B1, B5, B6), 3 (B3, B2, B8) and 5 (B7, B9, B4).

Every item reads data ESPN already returns, verified across the eight competitions before use (see the run log's data-coverage table), and degrades to a plain "not available" note when a field is missing.

## B1 Match preview
On the Events tab of a match that hasn't started: form for both teams (last five results as W/D/L chips with score and opponent), table positions from the cached standings, venue and city, and for knockout ties the round, leg and aggregate. Finished and live knockout matches show the leg and the aggregate note in the header.

## B5 Commentary
A fourth match tab, "Commentary": minute and text, newest first, from `commentary[]`. Not available before kickoff.

## B6 Team pages (`#/team/{slug}/{id}[/squad]`)
Header: crest, name, follow star, league position and form. Tabs: Matches (upcoming fixtures, then results, across all competitions) and Squad (by position, shirt number, age, nationality, injuries; coach). Team names become links on the match page header, tables and lineups. Schedules are cached one hour, squads one day.

## B3 Shot map (Stats tab)
Every shot from `commentary[].play` with coordinates, drawn on a half-pitch per team, by outcome (goal, on target, off target, blocked), filterable by team.

## B2 Pitch lineups and player sheet (Lineups tab)
Formation drawn on a pitch from `formation` and `formationPlace`; a list view remains. Tapping a player opens a sheet with their match stats.

## B8 Better tables
Zones from ESPN's `entries[].note` for every league (the hand-written UEFA zones stay as a fallback), past seasons through `?season=`, a form column where the data allows, and an "as it stands" table while matches in that competition are live.

## B7 Player pages, B9 knockout brackets, B4 momentum chart (step 5)
Player profile and season stats from the two extra ESPN hosts (added to the CSP); UEFA brackets from knockout scoreboards (rounds stacked vertically on phones); a per-minute momentum chart computed from play positions, labelled experimental.

## Guardrails
Every new screen is one tap from an existing one; the Matches list does not change. Cache lifetimes: squads and player profiles a day, schedules an hour, standings five minutes.
