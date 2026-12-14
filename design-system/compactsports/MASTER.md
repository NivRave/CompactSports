# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** CompactSports
**Generated:** 2026-12-09 17:11:58
**Category:** Analytics Dashboard
**Tokens:** `app/styles/tokens.css` (the generated `tokens.json`, `tokens.css` and `preview.html` that sat beside this file were removed on 14 Dec 2026).
**Design Dials:** Variance 3/10 (Centered / Minimal) | Motion 2/10 (Subtle) | Density 9/10 (Dense / Dashboard)

---

## CompactSports overrides (take precedence over everything below)

> **Superseded in part (11 Dec 2026):** the palette, fonts and component styling are now the Bar Scarf world in `DESIGN.md` (wool-white and charcoal grounds, claret, Rubik self-hosted from `app/fonts/`, woven team-colour bars). Where this file and `DESIGN.md` disagree on how something looks, `DESIGN.md` wins. The layout, density, pinned-navigation, zone, icon and settings-row rules below still hold.

Generated with `search.py "calm minimal data dashboard" --design-system --density 9 --motion 2 --variance 3`. A first query ("live sports scores app") returned a team-red and gold palette with Bebas Neue: loud and ad-like, so it was rejected. The palette, Swiss style and dense spacing below are kept; these rules adapt the rest to the product.

- **Source of truth for values:** `app/styles/tokens.css`. It holds the light values plus a dark set under `@media (prefers-color-scheme: dark)`. Components use tokens only, never raw hex.
- **Stack:** plain CSS custom properties. No Tailwind, no component framework, no GSAP. Ignore the Motion section's snippet.
- **Fonts:** the system stack (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`). No Google Fonts: the app sends no requests except to ESPN. Use `font-variant-numeric: tabular-nums` for scores, clocks, minutes and table numbers.
- **Type scale:** 12 / 13 / 15 / 17 / 20 px (`--fs-xs` … `--fs-xl`). Nothing under 12 px. Line height 1.35 in lists, 1.5 in prose.
- **Colour use:** one accent for interaction (`--color-primary`: links, active tab, focus ring). Status colours carry meaning only: `--color-live` (in play), `--color-yellow-card`, `--color-red-card`. Every status shown by colour also has text ("67'", "Yellow card"). No gradients, glows, promo badges, or odds-style pills.
- **Density:** list rows are at least 44 px tall (whole row is one tap target). On screens of 768 px and wider the content sits in one centred column of at most 720 px. Hairline 1px dividers instead of cards and shadows.
- **Motion:** transitions of 150 ms on colour and background only; none under `prefers-reduced-motion: reduce`. No hover lift or scale transforms, and no scroll reveals: content must be readable at once.
- **Pattern:** app shell = sticky top bar (title, back, refresh) + content + bottom nav with two items (Matches, Competitions). No sidebar.
- **Contrast:** text 4.5:1 or better against both `--color-bg` and `--color-surface` in both themes (checked in Task 4).

### Phone review additions (9 Dec 2026; take precedence too)

From the owner's phone review (`review/2026-12-09-phone-review-findings.md`). ui-ux-pro-max had no football icon set (search: "sports score icons svg", 0 results), so the icons are CompactSports' own inline SVG. They follow the skill's rules:
- Icon sizes are tokens.
- One stroke width per layer.
- Colour is never the only cue.
- An icon beside visible text is `aria-hidden`; an icon standing alone carries its own text alternative.

- **Match event icons** (`--icon-event`, 20 px; built with `svg()`, never emoji or remote images):
  - **Goal:** a football (circle with a pentagon), in the text colour.
  - **Penalty goal:** the ball with a small "P" badge.
  - **Own goal:** the ball in `--color-red-card` with an "OG" badge.
  - **Missed penalty or disallowed goal:** the ball, struck through.
  - **Yellow and red card:** rounded cards filling the icon's height in the card colours. A second yellow shows a yellow card overlapping a red one.
  - **Substitution:** an up arrow in `--color-live` for the player coming on, then a down arrow in `--color-red-card` for the player going off. The "on" name comes first; the "off" name sits under it in muted text.
  - Goal rows show the score after the goal (e.g. "1–3") beside the minute.
- **Table zones:** one token per zone kind. Each has a light and a dark value and is at least 3:1 against the background and surfaces in its theme (non-text UI).

  | Kind | Light | Dark | Used for |
  |---|---|---|---|
  | `--zone-champion` | `#A16207` | `#FACC15` | 1st: "Leader", or "Champion" when the season is complete |
  | `--zone-ucl` | `#1D4ED8` | `#60A5FA` | Champions League places, UEFA round of 16 |
  | `--zone-uel` | `#C2410C` | `#FB923C` | Europa League places, UEFA knockout play-off |
  | `--zone-uecl` | `#15803D` | `#4ADE80` | Conference League places |
  | `--zone-promo` | `#0F766E` | `#2DD4BF` | Promotion and promotion play-off |
  | `--zone-relpo` | `#BE185D` | `#F472B6` | Relegation play-off (pink, not amber: amber is too close to gold and orange) |
  | `--zone-down` | `#B91C1C` | `#F87171` | Relegation |
  | `--zone-other` | `#64748B` | `#7C8BA1` | Any other ESPN note |

  - A zone reads as a block: a 4 px stripe on the row's leading edge and a faint tint of its colour on the row (`color-mix`, 8%). A divider line goes where one zone ends and the next begins.
  - The legend is a row of chips above the table. Each row's title and screen-reader text name the zone.
- **Followed teams, one treatment everywhere** (`teamMark()` in `views/dom.js` returns the class; no screen invents its own):
  - `.is-followed`: the team name in bold, then a 12 px star in `--color-star`.
  - `.is-primary` (my team): the same, plus a faint row tint of the accent (`--tint-mine`, the primary colour at 10%), which follows the team colour when team colours are on.
  - Followed players get the same star.
  - The treatment never changes row height. The tint sits over a zone tint, and the zone stripe stays.
- **Hover** styles apply only under `@media (hover: hover)`, so a tap never leaves a row looking highlighted.

### 10 Dec review additions (take precedence too)

From `review/2026-12-10-settings-and-sticky-findings.md`.

- **Settings rows:** every row is one of three shapes, in normal flow. Never float a label beside a control.
  - A group (segmented control, checkbox list, time pair): `div.setting[role=group][aria-labelledby]` holding a `span.setting-label` on top and the control below. Built by `group()` in `views/settings.js`.
  - A single field: `label.setting` holding a `span.setting-label` and the input, so the label names it.
  - A switch: `label.setting.toggle`, with the text (bold title, muted line under it) at the start and the checkbox at the end.
  - Checkbox lists (`.checks`) are a grid of columns at least 140 px wide, two on a phone, each label beside its box.
  - `legend` only ever goes as the first child of a `fieldset`; settings use neither.
- **Pinned navigation:** what you act with never scrolls away. From the top:
  1. The title bar (`--bar-h`: 48 px plus `env(safe-area-inset-top)`).
  2. The tabs (`--tabs-h`, 45 px), on every page that has them.
  3. One secondary bar (`--strip-h`, 41 px): the day bar, a month bar or the season and compare bar (`.table-tools`). Its controls are 40 px tall, not the review's suggested 36, so they stay at least 40 × 40 px.
  4. A table's column headings (`.standings thead th`).
  - Every `top` is derived from these variables (`main { --pin }` is the title bar, plus the tabs when there are any). Never hard-code an offset.
  - Pinned elements have a solid surface background and `z-index: 1`, under the title bar and bottom navigation (2), the install hint (4), and toasts and the update bar (5).
  - The whole stack stays within about 140 px on a phone. Where it would not (tabs, season bar and table headings), the secondary bar hides on scroll down and comes back on the first scroll up (`html.pins-down`, set in `app.js`).
  - Jump targets (`.group[id]`) carry `scroll-margin-top` equal to the stack above them.
  - A match page's title bar shows the score ("ARS 2–4 RMA · 67'") once the score header has scrolled under the bars, isolated left to right so it reads correctly in Hebrew.
- **No sideways scroll, ever:** `html, body { overflow-x: clip }` is a safety net, not a fix. A screen that overflows at 360 px is a bug, and `npm run check-layout` fails on it.

---

## Global Rules

Colours, fonts, shadows and component styling are in `DESIGN.md`, with the values in `app/styles/tokens.css`. The fonts are self-hosted from `app/fonts/`; never load them from another host, which the Content-Security-Policy would block anyway. The spacing scale is `--space-xs` (2 px) to `--space-3xl` (32 px) in the same file.

The first version of this file held a generated palette (navy and amber), Fira fonts from Google Fonts, component specs and a GSAP motion recipe. None of them are used, so they were removed on 14 Dec 2026.

---

## Anti-Patterns (Do NOT Use)

- ❌ Ornate design
- ❌ No filtering

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
