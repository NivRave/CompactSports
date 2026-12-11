---
name: CompactSports
description: Football scores, tables and match detail for fans, worn like a bar scarf in their own team's colours.
colors:
  wool-white: "#F2F2EE"
  surface-white: "#FFFFFF"
  wool-grey: "#E7E6E0"
  charcoal-ink: "#17181B"
  muted-ink: "#56575C"
  stitch-line: "#DAD9D2"
  claret: "#8A1538"
  on-claret: "#FFFFFF"
  pitch-green: "#11703A"
  alert-amber: "#8A3D00"
  yellow-card: "#E9B10C"
  red-card: "#B0141C"
  star-gold: "#A15C07"
  night-charcoal: "#121214"
  night-surface: "#1B1B1F"
  night-wool: "#28282D"
  night-ink: "#ECEBE6"
  night-muted-ink: "#A5A4A0"
  night-stitch-line: "#323238"
  rose-claret: "#D98E9F"
  night-pitch-green: "#5BD68A"
  night-alert-amber: "#F2B544"
  zone-champion: "#946609"
  zone-ucl: "#2D53A0"
  zone-uel: "#B04E16"
  zone-uecl: "#3A7A46"
  zone-promo: "#22706A"
  zone-relpo: "#A33D6B"
  zone-down: "#A32828"
  zone-other: "#6B6B70"
typography:
  display:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(48px, 12vw, 180px)"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  section:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.35
  body:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.35
  prose:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.35
  caption:
    fontFamily: "Rubik, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.35
rounded:
  chip: "2px"
  segment: "3px"
  base: "4px"
spacing:
  xs: "2px"
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  2xl: "24px"
  3xl: "32px"
components:
  button-wool:
    backgroundColor: "{colors.wool-grey}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.base}"
    padding: "0 16px"
    height: "44px"
  segment-selected:
    backgroundColor: "{colors.claret}"
    textColor: "{colors.on-claret}"
    rounded: "{rounded.segment}"
    height: "40px"
  segment-track:
    backgroundColor: "{colors.wool-grey}"
    rounded: "{rounded.base}"
    padding: "2px"
  match-row:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.charcoal-ink}"
    padding: "4px 16px"
    height: "44px"
  list-row:
    backgroundColor: "{colors.surface-white}"
    padding: "0 8px 0 16px"
    height: "48px"
  text-field:
    backgroundColor: "{colors.wool-white}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.base}"
    padding: "0 8px"
    height: "44px"
  result-chip:
    backgroundColor: "{colors.wool-grey}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.segment}"
    height: "20px"
  result-chip-win:
    backgroundColor: "{colors.pitch-green}"
    textColor: "{colors.surface-white}"
  result-chip-loss:
    backgroundColor: "{colors.red-card}"
    textColor: "{colors.surface-white}"
  tag:
    backgroundColor: "{colors.wool-grey}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.base}"
    padding: "1px 4px"
  bottom-nav:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.caption}"
    height: "56px"
---

# Design System: CompactSports

## Overview

**Creative North Star: "The Bar Scarf"**

CompactSports is the scarf you check between chants. A fan's teams wear their own colours as woven bars, and everything else is quiet wool and ink: wool-white ground, white rows, charcoal type, one claret for interaction. The woven bar (a team's colour with its second colour stitched between the bars) is the only ornament, and it is drawn the same way wherever it appears: the band across the top of the title bar, the leading edge of a followed team's match row, the swatch beside "My matches", and the short bar over the current bottom-nav tab.

Density is dashboard-tight: 44 px rows, hairline dividers, no cards, no shadows on the page itself. Hierarchy comes from Rubik's weight and size alone. Section heads are bold sentence case on the ground, never uppercase tracked labels, and buttons are filled wool-grey tabs or solid claret, never outline boxes. The world replaced an earlier generated look (stock slate and navy, system font, uppercase tracked headers, outlined buttons); those are the confirmed anti-references.

This file owns how things look. Layout, density, pinned navigation, the qualification-zone stripes, the icon rules and the settings-row rules live in `design-system/compactsports/MASTER.md` and still hold; where the two disagree on appearance, this file wins.

**Key Characteristics:**
- Wool and ink grounds in both themes; warm charcoal in dark, never navy.
- One woven-bar device, in the team's own colours, as the only decoration.
- Hierarchy by weight and size; sentence case everywhere.
- Filled controls (wool-grey or claret); no outlined buttons.
- Flat page: hairlines separate, nothing floats except transient toasts and the install hint.
- Tabular numerals for every score, minute, clock and table figure.

## Colors

Neutral wool and ink carry the screen; claret is the single interaction voice; status colours appear only where they mean something, always with text beside them.

### Primary
- **Claret** (light) / **Rose Claret** (dark): the interaction colour. Links, the active segment, focus rings, the selected calendar day, the active tab underline, the current bottom-nav tab, stat bars and the home side in shot maps and momentum. When Settings > Team colours is on, the user's primary team's colour replaces it as `--color-primary`, but only if that colour reaches 4.5:1 against every surface of the current theme and under on-primary text (`app/lib/colour.js` `teamAccent`); otherwise claret stays.
- **On Claret**: text on a filled claret control (white in light, night charcoal in dark).

### Secondary
- **Alert Amber** / **Night Alert Amber**: the away side in shot maps, pitch lineups and momentum, suspended or delayed match status, pressed bell and rival tags.

### Status
- **Pitch Green** / **Night Pitch Green**: in play (live minute, live note), a win chip, a goal toast, a substitute coming on, a table move up.
- **Yellow Card**, **Red Card**: card events, red-card badges, loss chips, own goals, a table move down.
- **Star Gold**: the followed-team star.

### Neutral
- **Wool White** / **Night Charcoal**: the page ground. Section heads sit directly on it.
- **Surface White** / **Night Surface**: every row, bar and list. The title bar and bottom nav are this colour.
- **Wool Grey** / **Night Wool**: filled buttons, segmented tracks, chips and tags, hover tint, the live table row and my-team table row.
- **Charcoal Ink** / **Night Ink**: all primary text.
- **Muted Ink** / **Night Muted Ink**: secondary text, kickoff times, captions, postponed and cancelled teams.
- **Stitch Line** / **Night Stitch Line**: 1 px row dividers and bar borders.
- **Hairline** (`--hairline`, ink at 14% over transparent): the thin edge that keeps a near-white team colour visible on a white surface.

### Zone colours (pre-existing, owner mandated)
Eight qualification-zone colours (`zone-champion` through `zone-other`) mark standings rows with a 4 px leading-edge stripe, a 9% tint and a legend. They predate this world and keep their own rules in MASTER.md.

### Named Rules
**The Woven Bar Rule.** The only ornament is a team's two colours as a woven bar: `--bar-a` with `--bar-b` stitched between (`--weave`: 28 px of colour, then 5/4/5 px alternating). With no team it is claret and wool white. Nothing else decorates the screen.

**The Readable Accent Rule.** A team colour becomes the interaction colour only when it passes 4.5:1 on every surface of the theme. A team's colours may appear unadjusted in its bars, because bars carry identity, never text.

**The Kit Never Vanishes Rule.** A bar leads with a colour that shows on white. When a team's first colour is near white (under 1.5:1 against white), its other colour leads and white becomes the stitch; a team with only white, or no colours, wears the house claret (`app/lib/mark.js` `barColours`). Colours are swapped, never adjusted.

**The Colour Is Never Alone Rule.** Live, cards, zones and results always carry text or an icon beside their colour ("42'", "Susp. 33'", W/L, the zone legend).

## Typography

**Display Font:** Rubik (self-hosted variable, weights 400 to 700, Latin, Latin Extended and Hebrew subsets, SIL OFL) with system-ui fallback.
**Body Font:** the same Rubik.

**Character:** one rounded, sturdy grotesque that reads equally well in Latin and Hebrew, carrying every level of the hierarchy by weight (400, 500, 600, 700) and five sizes. The scale is fixed at 12 / 13 / 15 / 17 / 20 px plus two numeral sizes.

### Hierarchy
- **Display** (700, clamp(48px, 12vw, 180px), -0.03em, tabular): the big-screen score only.
- **Headline** (700, 32px, -0.02em, tabular): the match-page score.
- **Title** (700, 17px, -0.01em): the title bar.
- **Section** (700, 15px): competition and group heads in sentence case, on the ground.
- **Body** (400, 15px, line-height 1.35): team names, rows, controls. Winners, live status and selected controls step to 600; followed teams to 700.
- **Prose** (400, 15px, line-height 1.5): commentary, previews, help text.
- **Label** (13px): status column, setting labels, tabs, segmented options.
- **Caption** (12px): bottom-nav labels, table headings, second status line, chips, legends. Nothing smaller.

### Named Rules
**The Weight Not Case Rule.** Hierarchy is weight and size. No uppercase, no positive letter-spacing; the only tracking in the system is negative, on the title and the scores.

**The Numeral Column Rule.** Every score, minute, clock, date and table figure uses tabular numerals, so they line up in one column.

## Layout

A single centred column of at most 720 px (`--content-max`), full width on a phone. Rows are at least 44 px (`--row-h`) and the whole row is the tap target; every control is at least 40 x 40 px. Spacing steps are 2 / 4 / 8 / 12 / 16 / 24 / 32 px; 16 px is the side gutter for every row. Match rows use a 58 px status column (66 px in 12-hour time) and a flexible teams column. Section heads take more space above (8 px plus a 40 px block) than below (6 px).

At 600 px tables reveal their wide columns and lineups go two-up; at 1024 px the goal ticker becomes a two-column grid; at 1100 px matches split into a sticky list pane and a detail pane. The pinned stack (title bar, tabs, one secondary bar, table headings) and its budget are defined in MASTER.md. Hebrew flips through logical properties; pitch diagrams, the shot map and the momentum chart keep left-to-right.

## Elevation & Depth

The page is flat. Depth comes from ground against surface (wool white under white rows, charcoal under a lighter charcoal) and 1 px stitch-line dividers. Only elements that float over content cast a shadow.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 4px 16px rgb(0 0 0 / 0.18)`): toasts and the install hint, which sit over the list.
- **Scrim** (`rgb(0 0 0 / 0.45)`): the dialog backdrop behind the date picker and sheets.

### Named Rules
**The Flat Page Rule.** Rows, bars and lists never carry shadows. A shadow means the element is temporary and floating.

## Shapes

Gentle, almost square corners: 4 px on buttons, fields, segmented tracks, tags, dialogs and toasts; 3 px on segments and result chips; 2 px on red-card badges and swatches. Rows and bars are square and run edge to edge. Circles are reserved for crest fallbacks, the calendar's match dot, toast dots, jersey numbers and pitch markers. The woven bar is always a hard-stop stripe, never a soft gradient.

## Components

### Buttons
Filled wool tabs, confident and quiet.
- **Shape:** gently squared (4px).
- **Default:** wool-grey fill, charcoal text, weight 600, 44 px tall, 16 px side padding. No border.
- **Hover (mouse only):** wool grey darkened by 12% ink. Hover tints exist only under `(hover: hover)`, so a tapped row never stays tinted.
- **Focus:** 2 px claret outline, inset.
- **Icon buttons:** 44 px square, muted ink, transparent; wool-grey on hover. Pressed bell and keep-awake turn amber or claret-filled.
- **Mini buttons:** transparent, claret text, 44 px minimum.

### Segmented control
- **Track:** wool-grey, 2 px padding, 4px corners.
- **Selected:** solid claret (or the readable team colour), on-claret text, 600, 3px corners. Used for every multi-choice setting and view switch.

### Chips and tags
- **Result chips:** 20 px squares, 12 px bold. Win is pitch green, loss is red card, draw is wool grey.
- **Tags:** wool-grey fill, muted 12 px caption, 4px corners.

### Rows and lists
- **Background:** surface white on the wool ground, 1 px stitch-line divider below; no cards.
- **Match row:** status column (muted, live in pitch green 600, suspended in amber) then two team lines with crests and right-aligned tabular scores. Postponed and cancelled teams print in muted ink.
- **Hover:** wool-grey tint.

### Inputs / Fields
- **Style:** 1 px stitch-line border, 4px corners, 44 px tall; the search field sits on wool white at 16 px text to stop phone zoom.
- **Focus:** 2 px claret outline.
- **Checkboxes and ranges:** native, tinted with the primary colour.

### Navigation
- **Title bar:** white, 17 px bold title, a 6 px woven band across its top in my team's colours (claret and wool white with no team), a hairline under the band, a stitch-line border below.
- **Tabs:** 13 px muted; the current tab is ink 600 with a 3 px claret underline. Long rows scroll sideways with an edge fade.
- **Bottom nav:** four items, 56 px, 12 px captions in muted ink. The current item is claret 600 under a short 4 px woven bar drawn in the same claret.

### The Woven Bar (signature)
- **Title band:** 6 px tall across the title bar, `--weave` in `--bar-a`/`--bar-b`. Set to my primary team's colours when Team colours is on (`app/app.js` `teamLook`), else claret and wool white.
- **Row bar:** in match lists only, a match involving a followed team carries a 5 px bar on its leading edge, top half the team's colour, bottom half its second colour (white when the team has none), with a 1 px hairline on its inner edge. My team wins when both sides are followed (`app/lib/mark.js` `barColours`, `app/views/dom.js` `teamBar`). Standings tables do not get it; there the leading edge belongs to the zone stripe.
- **My matches swatch:** an 18 x 10 px woven swatch before the "My matches" head, ringed by the hairline.
- **Nav bar:** the 4 px woven bar over the current bottom-nav tab, in the current interaction colour.
- **One source:** the title band, the swatch and the row bar all take their colours from `barColours`, so a team looks the same in all three.

### Toasts
White, 4px corners, stitch-line border, Float shadow, 13 px weight 600, led by an 8 px dot in the event's colour (claret, pitch green for a goal, red card for a red). They slide 6 px in over 180 ms, and not at all under reduced motion.

## Do's and Don'ts

### Do:
- **Do** take every colour, size, space and radius from `app/styles/tokens.css`; components never use raw hex.
- **Do** draw a team's identity only as the woven bar, in its own two colours, with the hairline beside it.
- **Do** build hierarchy from Rubik's weight (400 / 500 / 600 / 700) and the 12 / 13 / 15 / 17 / 20 px scale.
- **Do** fill controls: wool grey at rest, claret when chosen.
- **Do** use tabular numerals for scores, minutes, clocks and table figures.
- **Do** pass every team colour used for text or controls through `teamAccent` (4.5:1 on all surfaces) before it replaces claret.
- **Do** keep transitions to 150 ms on colour and background, and none under reduced motion.

### Don't:
- **Don't** use uppercase or positively tracked labels.
- **Don't** draw outline-box buttons; a border belongs to fields only.
- **Don't** add a second ornament: no gradients beyond the woven bar's hard stops, no glows, no promo badges, no odds-style pills.
- **Don't** put shadows on rows, bars or lists.
- **Don't** return to slate and navy, or to system type; dark is warm charcoal.
- **Don't** add a team bar to a standings row; the zone stripe owns that edge.
