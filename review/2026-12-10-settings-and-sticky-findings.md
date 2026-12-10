# CompactSports — findings: Settings layout and pinned navigation

Date: 10 Dec 2026, 08:54 to 08:58 Asia/Jerusalem. Written for Claude Code.
Source: the owner used the live app on an Android phone (dark theme) and reported two problems with screenshots. Claude then read the code at commit `d4092d5` to find causes.
Screenshots: `review/screenshots/2026-12-10/`.

Items S1 to S3 are the owner's reports: fix them. N1 is something Claude noticed in the same screenshots. L1 is a process change Claude recommends, because this is the third round of layout bugs found by hand on a phone.

## S1. Settings is broken: the push-alert section runs off the screen

Screenshots: `02-settings-english.png`, `01-settings-hebrew.png`.

**What the owner said:** Settings are off.

**What's wrong**
- English: under "Push alerts → Alert me about", the checkboxes sit at the far right edge, cut in half, one per line, and their labels are not visible at all.
- Hebrew: the same block runs off the left edge. The whole page is wider than the screen, so everything else is cut off too: sentences end mid-word at the right edge, a dark empty strip fills the left third, and the checkbox labels float in that strip.
- In both screenshots the bottom navigation is missing and the top bar is missing or shifted. Those are pinned to the layout viewport, which is now wider than the screen.

**Cause:** `app/styles/app.css`, around line 259:

```css
.setting legend { float: inline-start; width: 100%; … }
.segmented { display: flex; clear: both; … }   /* clears the float */
.checks { display: flex; flex-wrap: wrap; … }   /* line 449: no clear */
```

The legend is floated at full width. `.segmented` clears it, so the segmented controls further up the page are fine. `.checks` does not, and a flex container can't overlap a float, so the browser places it beside the float, where there is no room. It lands past the edge of the fieldset and overflows the page. All three `.checks` blocks in `app/views/settings.js` (lines 192 to 199) are affected: "Alert me about", "Quiet hours" and "Competitions with alerts".

**What to build**
- Drop the float trick. Lay each setting out with normal flow or flex (`.setting { display: flex; flex-direction: column; }` does not work on a `fieldset` in every browser, so put the legend text and the control in an inner wrapper, or use a `div` with `role="group"` and `aria-labelledby`). At minimum, add `clear: both` to `.checks`, but prefer removing the float so the next control added can't repeat this.
- `app/views/settings.js` line 191 puts a `legend` inside a `div`. A `legend` is only valid as the first child of a `fieldset`. Use a `label` tied to the input.
- The checkbox list should wrap into two columns on a phone, with each label beside its box.
- Add a guard so one overflowing element can never shift the whole app again: `html, body { overflow-x: clip; }`. This is a safety net, not the fix.
- Check every other screen for horizontal overflow at 360 px, in English and Hebrew (see L1).

**Done when:** at 360 px wide, in both languages, Settings has no horizontal scroll, every checkbox has its label beside it, and the top bar and bottom navigation are where they are on every other screen.

## S2. Switching English to Hebrew moves the screen

Screenshot: `01-settings-hebrew.png`.

**What the owner said:** when changing from English to Hebrew it moves the screen.

**Cause:** the same overflow as S1. In a right-to-left page the overflowing block extends to the left, so the page becomes scrollable sideways and is shown shifted.

**What to build**
- S1 removes the cause. Verify it on the phone in Hebrew, not only in English.
- When the language changes, re-render the page in place and reset the horizontal scroll position (`scrollTo({ left: 0 })`), keeping the vertical position near the Language control so the user sees the result of their tap.
- Run the overflow check from L1 on every screen in Hebrew. Right-to-left is where an overflow shows up as a shifted page.

**Done when:** switching language on Settings leaves the page aligned to both edges, with the Language control still in view.

## S3. The tabs and the day bar scroll away

Screenshots: `03-competition-matches-top.png`, `04-competition-matches-scrolled.png`.

**What the owner said:** the top navigation bar moves and disappears when scrolling down. That is bad UX: you have to scroll all the way back up to see it and act. The two examples are from a competition's Matches tab, but it is the same on every screen.

**What's there now:** only the title bar is pinned (`.topbar { position: sticky; top: 0 }`, `app/styles/app.css` line 27). The tab row (`.tabs`, line 94) and the day and month bars (`.daybar`, line 114) are ordinary blocks, so they leave the screen as soon as the list scrolls. In `04-…-scrolled.png` the title "Premier League" is still there, but Table / Matches / Scorers and the month switcher are gone.

**What to build**
- **Tabs stay pinned** directly under the title bar on every page that has them: competition, match, team, player, My team.
- **Day and month bars stay pinned** under the tabs: the day bar on Matches, the month bar on a competition's Matches tab, the season picker on tables. On a phone, use a slimmer pinned form (about 36 px) so the list keeps its space.
- **Match page:** once the big score header has scrolled away, show the score and minute in the title bar (for example "ARS 2–4 RMA · 67'") in place of "ARS v RMA", so the score is never off screen.
- **Table column headings** (#, Team, P, GD, Pts) stay pinned under the tabs while a long table scrolls.
- **Height budget:** everything pinned at the top together is at most about 140 px on a phone. If a screen would exceed that, keep the tabs and collapse the secondary bar when scrolling down, showing it again on the first scroll up.
- **Offsets:** define the title bar height once as a CSS variable, including `env(safe-area-inset-top)`, and derive each pinned element's `top` from it. Give pinned elements a solid background and a clear stacking order below toasts and the update bar.
- **Jump targets:** the schedule scrolls to the current round, and day sections have anchors. Add `scroll-margin-top` equal to the pinned height, so the target isn't hidden under the bars.
- Keep the tabs' sideways scrolling and fades working while pinned, in both text directions.

**Done when:** on every screen with tabs or a day bar, scrolling to the bottom of a long list keeps them visible and tappable; on a live match page the score is visible at any scroll position; jumping to a day or round lands with the heading visible.

## N1. The month title is not centred in its bar

In `03-competition-matches-top.png`, "December 2026" sits noticeably higher than the two arrows beside it. Centre it vertically with them. Check the day bar on Matches as well, in both languages.

## L1. Add a real layout check (Claude's recommendation)

Every test in `tests/` runs in Node, so none of them lays out a page. That is why three rounds of phone screenshots have each found layout bugs the suite passed: stray text, squeezed columns, and now a page wider than the screen.

**What to build**
- A script (`npm run check-layout`) that serves `app/` locally with saved ESPN responses, opens every route in a real browser at 360 × 800, in English and Hebrew, light and dark, and fails when:
  - the page is wider than the viewport (`document.documentElement.scrollWidth > innerWidth`), or any element's box extends past it;
  - after scrolling to the bottom, the title bar, tabs or bottom navigation are not where they should be;
  - visible text contains `[object`, `undefined`, `null` or a stray `false`;
  - a tappable control is smaller than 40 × 40 px or has no accessible name.
- It also saves a screenshot per route, so a change can be reviewed by eye before it ships.
- A headless browser is a development-only tool. If it needs a package, add it as a dev dependency that never ships in `app/`, and say so in the README.
- Run it before every merge to `master`, alongside `npm test`.

## Rules for this batch

- Fix S1 first: it makes Settings unusable.
- Check every change at 360 px width, in light and dark, in English and Hebrew.
- Update `design-system/compactsports/MASTER.md` with the pinned-navigation rule and the settings-row pattern, so new screens follow them.
- Update README.md where behaviour or tooling changes (the layout check).
- Log calls and anything unverified in `docs/roadmap-run-log.md` under "10 Dec review".
