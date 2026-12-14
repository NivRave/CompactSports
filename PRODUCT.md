# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

An installable web app (PWA) for phones and desktops, served as static files from Cloudflare Pages. Mobile web stays web: there is no native wrapper.

## Users

Football fans at large who want scores, tables and match detail without the ads, betting content and clutter of apps like 365Scores. The owner uses it daily and is the test bed, not the target. Fans check it in short glances (on the phone between other things, during a match on a second screen, on a TV via the big-screen mode) and occasionally dig into a match, team or competition in depth.

Languages: English and Hebrew (right-to-left), both first-class and reviewed. Spanish, Portuguese and Arabic (right-to-left) are machine translated by Claude Code and say so in Settings until a native speaker has checked them.

## Product Purpose

A compact, convenient football score tracker that is free for everyone and costs nothing to run. Success means a fan can open it, see what matters to them (their team, live matches, today's results) at a glance, and reach any deeper detail in a tap or two, with nothing trying to sell them anything.

## Positioning

Calm and compact comes first: fast, glanceable scores in dense lists where nothing shouts. Depth (shot maps, momentum, insights, what-if tables, comparisons) exists but never crowds the glance. Underneath that sit the hard lines no commercial score app can truthfully copy: no ads, no tracking or analytics, no betting content, no account, and no backend. The browser talks to ESPN directly (and to FIFA's public API for the Israeli Premier League, which ESPN no longer covers), and nothing else leaves the device unless the user runs their own push relay.

## Operating Context

- Opened from the home screen as an installed app, or in a browser tab; desktop at 1100 px and wider shows a match beside the day's list.
- Used live during matches: alerts while the app is open, a goal ticker, a full-screen big screen for a TV or second monitor, and spoiler-free mode for people watching delayed streams.
- Followed teams and players personalise every list; one followed team is "my team" with its own tab.
- Feedback goes through Report a problem / Suggest a feature, which prepare an email the user sends from their own mail app.

## Capabilities and Constraints

- Data comes from ESPN's public, unofficial and undocumented API, called from the user's device; the Israeli Premier League comes from FIFA's public API (`api.fifa.com`), whose terms allow non-commercial display with credit, so its screens say "Data: FIFA". It can change or block the app without notice; ESPN refuses datacenter and headless traffic.
- No build step and no runtime dependencies: plain HTML, CSS and ES modules in `app/`.
- Size budget enforced by `npm test`: 205 KB for the first screen (72 KB gzipped), 450 KB for the whole app (160 KB gzipped), 40 KB per file (48 KB for a language file). Screens other than Matches load when first opened.
- The Content-Security-Policy in `app/_headers` limits hosts to ESPN's and `api.fifa.com`; no third-party fonts, scripts or analytics.
- Push alerts with the app closed need a relay the user runs; none is deployed, so push does nothing on the live site.
- Several features have never been checked on a real device (push, share sheet, calendar import, floating scoreboard, wake lock, install prompts, Safari and Firefox). See `README.md`.
- Terminology: "My team", "Spoiler-free mode", "Big screen", "Goal ticker", "chance quality" and "momentum" (CompactSports' own experimental measures, never called xG).

## Brand Commitments

- Name: CompactSports ("Not365" was the working title; do not use it).
- Voice: plain, factual, short sentences. Says what is not working or not verified instead of overstating. No hype, no promo language.
- No promo badges, odds-style elements or anything that reads as betting or advertising.
- Open source under MIT; personal, non-commercial project.

## Evidence on Hand

- Live site: <https://compactsports.pages.dev>.
- App icons in `app/icons/`.
- Saved real ESPN responses in `tests/fixtures/espn/`.
- User-review research on other score apps in `research/2026-12-09-roadmap-3-from-reviews.md` (secondhand; treat themes as "people ask for this", not rankings).
- The owner's phone review in `review/`.
- No testimonials, user counts, press or ratings exist. Do not invent them.

## Product Principles

1. The glance comes first. Every screen answers "what's happening with my matches" before offering depth.
2. Nothing is for sale. No ads, betting, tracking, upsells or engagement tricks, ever.
3. Nothing leaves the device except requests to ESPN and FIFA (and the user's own relay, if they set one up).
4. Honest about limits. Experimental measures are labelled as such; unverified features are not presented as working.
5. Every language and both directions are equal. Every layout works right-to-left, in Hebrew and Arabic.

## Accessibility & Inclusion

WCAG 2.2 AA. Already enforced in tests: 4.5:1 text contrast in light and dark themes, controls at least 40 × 40 px with accessible names, no colour-only status cues, reduced-motion respected, full right-to-left support. Screen-reader users of other score apps complain about unlabelled buttons; this product must not repeat that.
