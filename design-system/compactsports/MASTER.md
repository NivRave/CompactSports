# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** CompactSports
**Generated:** 2026-12-09 17:11:58
**Category:** Analytics Dashboard
**Token files:** `tokens.json` (W3C Design Tokens Community Group JSON).
**CSS variables:** `tokens.css` (`:root` custom properties).
Token files are master-level only; `--page` overrides do not emit tokens.
**Design Dials:** Variance 3/10 (Centered / Minimal) | Motion 2/10 (Subtle) | Density 9/10 (Dense / Dashboard)

---

## CompactSports overrides (take precedence over everything below)

> **Superseded in part (11 Dec 2026):** the palette, fonts and component styling are now the Bar Scarf world in `DESIGN.md` (wool-white and charcoal grounds, claret, Rubik self-hosted from `app/fonts/`, woven team-colour bars). Where this file and `DESIGN.md` disagree on how something looks, `DESIGN.md` wins. The layout, density, pinned-navigation, zone, icon and settings-row rules below still hold.

Generated with `search.py "calm minimal data dashboard" --design-system --density 9 --motion 2 --variance 3`. A first query ("live sports scores app") returned a team-red and gold palette with Bebas Neue: loud and ad-like, so it was rejected. The palette, Swiss style and dense spacing below are kept; these rules adapt the rest to the product.

- **Source of truth for values:** `app/styles/tokens.css`. It holds the light values below plus a dark set under `@media (prefers-color-scheme: dark)`. Components use tokens only, never raw hex.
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

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#1E40AF` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#3B82F6` | `--color-secondary` |
| On Secondary | `#000000` | `--color-on-secondary` |
| Accent/CTA | `#D97706` | `--color-accent` |
| On Accent/CTA | `#000000` | `--color-on-accent` |
| Background | `#F8FAFC` | `--color-background` |
| Foreground | `#1E3A8A` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#1E3A8A` | `--color-card-foreground` |
| Muted | `#E9EEF6` | `--color-muted` |
| Muted Foreground | `#475569` | `--color-muted-foreground` |
| Border | `#DBEAFE` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#1E40AF` | `--color-ring` |

**Color Notes:** Blue data + amber highlights [Accent adjusted from #F59E0B]

### Typography

- **Heading Font:** Fira Code
- **Body Font:** Fira Sans
- **Mood:** dashboard, data, analytics, code, technical, precise
- **Google Fonts:** [Fira Code + Fira Sans](https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&family=Fira+Sans:wght@300;400;500;600;700&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&family=Fira+Sans:wght@300;400;500;600;700&display=swap');
```

### Spacing Variables

*Density: 9/10 — Dense / Dashboard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `2px` / `0.125rem` | Tight gaps |
| `--space-sm` | `4px` / `0.25rem` | Icon gaps, inline spacing |
| `--space-md` | `8px` / `0.5rem` | Standard padding |
| `--space-lg` | `12px` / `0.75rem` | Section padding |
| `--space-xl` | `16px` / `1rem` | Large gaps |
| `--space-2xl` | `24px` / `1.5rem` | Section margins |
| `--space-3xl` | `32px` / `2rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #D97706;
  color: #000000;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #1E40AF;
  border: 2px solid #1E40AF;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #F8FAFC;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #1E40AF;
  outline: none;
  box-shadow: 0 0 0 3px #1E40AF20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Minimalism & Swiss Style

**Keywords:** Clean, simple, spacious, functional, white space, high contrast, geometric, sans-serif, grid-based, essential

**Best For:** Enterprise apps, dashboards, documentation sites, SaaS platforms, professional tools

**Key Effects:** Subtle hover (200-250ms), smooth transitions, sharp shadows if any, clear type hierarchy, fast loading

### Page Pattern

**Pattern Name:** App Shell (Sidebar + Filterable Data Table + Detail Panel)

- **Conversion Strategy:** Internal application workflow — optimize for scan speed, keyboard navigation, and data density rather than marketing conversion.
- **CTA Placement:** Toolbar action buttons (no marketing hero or trial CTA)
- **Section Order:** Sidebar / Top Navigation > Filter & Search Bar > KPI / Status Strip > Primary Data Table > Detail Panel

---

## Motion

**Scroll Reveal** (Subtle) — Trigger: scroll (viewport enter) | Duration: 300-400ms | Easing: `power1.out`

```js
gsap.from(el, { opacity: 0, y: 12, duration: 0.35, ease: 'power1.out', scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
```

**Framework notes:** Requires the ScrollTrigger plugin registered once via gsap.registerPlugin(ScrollTrigger); Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Keep the y offset small (8-16px) so it reads as a fade, not a slide
- ❌ Don't reveal below-the-fold content needed for SEO/crawlers as invisible-by-default without a no-JS fallback
- ⚡ toggleActions 'play none none reverse' avoids re-triggering on every scroll direction change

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
