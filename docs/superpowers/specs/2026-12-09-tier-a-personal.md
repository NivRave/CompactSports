# Tier A — Make it yours (spec)

Source: `research/2026-12-09-feature-roadmap.md`, Tier A. Approved by the owner as the design.

## A1 Favourites
- Follow teams (star beside each team on the match page, later on team pages) and competitions (star in the competition page's top bar).
- Matches screen: a "My matches" group pinned first holds every match of a followed team that day; those matches move there instead of appearing twice. Followed competitions sort next, then the rest (live groups before others within each class), in the user's order.
- Settings lists followed teams (unfollow) and all competitions with follow, show/hide and move up/down. Hidden competitions are neither shown nor fetched.
- Stored on the device under `csp:prefs` (a prefix the offline-cache pruning never touches).

## A2 Settings (`#/settings`, third bottom-nav item)
- Time format 24-hour (default) or 12-hour. 12-hour widens the status column so "10:00 PM" never wraps.
- Theme: auto (default), light, dark. Sets `data-theme` on `<html>`; tokens cover all three.
- Refresh: 15 s, 30 s (default), 60 s, manual. Data saver: 60 s refresh and no crest images.
- Start screen: Matches (default) or Competitions; used when the app opens without a route.

## A3 Day navigation
- Tapping the day label opens a month picker (`<dialog>`), with dots on days that have matches in any shown competition, and today marked.
- An empty day offers "Next match day" (and "Previous match day") links.
- Match days come from each domestic league's `leagues[0].calendar` (cached one day). UEFA calendars list rounds only, so UEFA days get dots only from scoreboards already cached.

## A4 Choose your competitions (step 5)
- Pick any football competition from ESPN's catalogue, searchable, in Settings. The eight current ones stay the defaults.

## Guardrails
- Nothing adds height to the Matches list by default; "My matches" appears only when the user follows a team that plays that day.
- Junk or missing stored prefs fall back to defaults; storage being blocked leaves the app working with defaults.
