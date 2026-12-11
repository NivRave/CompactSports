---
version: 1
slug: "app-index-html"
primary_target: "app/index.html"
related_targets: ["app/styles/tokens.css","app/styles/app.css","app/styles/more.css"]
---

# App shell and every screen (CompactSports)

Scope: the whole installed web app (every route in `app/`), visitor mode **Operate**. Visual-world replacement only: layouts, density, pinned bars, behaviour, copy and the WCAG 2.2 AA bar stay. User named the old tells: stock slate/navy palette, template feel, uppercase tracked section headers and outline-box buttons, plain system type. One self-hosted font allowed (same origin, Latin + Hebrew).

## Direction contract

THESIS: CompactSports is the scarf you check between chants: your teams wear their colours as woven bars, everything else is quiet wool and ink. It refuses the category's charcoal-card-plus-green-chip arrangement and the slate-and-blue dashboard starter.

OWN-WORLD: Wool-white ground (#F3F3EF light) and warm charcoal (#141416 dark), charcoal ink, claret (#8A1538 / light claret in dark) as the one interaction colour. Rubik (Latin + Hebrew, self-hosted) carries every label by weight and size alone: no uppercase tracked labels, no outline boxes; buttons are filled wool-grey tabs or solid claret. The woven bar (team colour / alt colour, 4 px) is the only ornament.

STORY: A fan opens the app, sees their teams' matches marked by their own colours before reading a word, reads live minutes and scores in one tight numeral column, and taps into depth.

FIRST VIEWPORT: Matches screen at 360-390 px: a 6 px woven band in my team's colours (claret and white bars with no team) on top of the white title bar; the day bar; sentence-case bold competition headers on the ground; white rows with hairline dividers; every row involving a followed team carries that team's two-colour bar on its leading edge; bottom nav whose active item sits under a short woven bar in claret.

FORM: Bar Scarf, position 5 on my ordered list (pink sports daily, teletext 302, half-time scoreboard, matchday programme, bar scarf, groundsman's chalk, sticker album). seed:9dbb6bc8da8512ca. Raises: one bar system drawn identically everywhere (from transit diagram); hierarchy by weight and size alone, no boxes or tracked caps (from type specimen); postponed and cancelled print in grey (from character catalog).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Team colours that fail contrast on the ground are drawn with a hairline outline rather than adjusted.
