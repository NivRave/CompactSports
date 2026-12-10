# Report a problem and contact

10 Dec 2026. Spec for Claude Code. Items B1 to B9.

## Why

People using CompactSports have no way to tell the owner that something is broken. The owner wants a contact route in the app that points to his own email and to GitHub.

## What exists today (repo at `5d1a2e7`)

- `app/views/about.js` and `app/views/settings.js` (line 134) each hard-code `https://github.com/NivRave/CompactSports`.
- `PRIVACY.md` and `CONTRIBUTING.md` both say "open an issue".
- **The repository is private.** An anonymous request to it and to `/issues` returned 404 on 10 Dec, while `github.com/NivRave` returned 200. So every GitHub link in the app is a dead end for everyone except the owner.
- There is no email address anywhere in the app or the docs.
- The app has no version a user can read out. The service worker's cache name (`cs-shell-v20`) is the nearest thing.
- A failed load shows "Couldn't load {name}." or "Can't reach ESPN right now." with nowhere to go next. An unknown address shows "This page does not exist."

## Goals

- A way to report a problem within two taps of any screen.
- A report arrives with what is needed to reproduce it, without the reporter typing any of it.
- The app itself sends nothing. The reporter sends the message from their own mail app or GitHub account, after seeing all of it.

## Not doing

- No form that posts to a server, no third-party form service, no automatic crash reporting, no chat.
- No new host in the Content-Security-Policy. `app/_headers` must not change in this batch.
- Nothing personal in a report: no followed teams, players or competitions by name, no relay address, no push subscription.

## Approaches considered

| | How | Trade-off |
|---|---|---|
| **A (chosen)** | A `mailto:` link and a prefilled GitHub "new issue" link. The details are put together on the device. | No backend, no new host, nothing sent by the app. Email depends on the device having a mail app, so the address is also shown as text to copy. |
| B | A form in the app that posts to a Worker or a form service. | Works without a mail app, but needs a backend or a third party, a CSP change and spam handling, and breaks "the app talks only to ESPN". |
| C | GitHub issues only. | Most football fans have no GitHub account, and the repository is private today. |

## B1. One place for contact details

Add to `app/config.js`:

```js
export const CONTACT = {
  email: ['local-part', 'domain'],   // joined with "@" at run time; value comes from the prompt
  repo: 'https://github.com/NivRave/CompactSports',
  issues: false,                     // true once the repository is public
};
```

- The address is stored in two parts and joined only when used, so it is not sitting in the file as one string for scrapers.
- `about.js` and `settings.js` take the repository address from here. No other file in `app/` contains it.
- No email given in the prompt: hide the email channel and log it.

## B2. The "Report a problem" page

New route `#/report`. Title "Report a problem". Back returns to the page the user came from (`shell.from()`), or Settings.

```
‹  Report a problem
------------------------------------------
Something broken, wrong data, or an idea?
It goes straight to the person who builds
CompactSports.

[  Send an email  ]
[  Open a GitHub issue  ]      only when CONTACT.issues is true

name@example.com   [Copy address]

[x] Include these details
+----------------------------------------+
| App: cs-shell-v21                      |
| Page: #/competition/eng.1/table        |
| ...                                    |
+----------------------------------------+
[Copy details]

The app sends nothing itself. You see the
whole message before you send it.
```

- Buttons are full width on a phone, 44 px or taller, in the order above.
- The details box is read-only, monospaced, left-to-right even in Hebrew, and scrolls inside itself rather than widening the page.
- Unticking "Include these details" removes the block from the email and the issue, and greys the box.
- "Copy address" and "Copy details" confirm with the same status line pattern Settings uses for import and export.

## B3. The details block

A pure function in a new `app/lib/report.js`: `reportDetails(env)` returns the lines below. It takes everything as arguments so it can be tested in Node.

| Line | Source |
|---|---|
| App | the shell cache actually serving the page (`caches.keys()`, the `cs-shell-` entry); "unknown" if none |
| Page | the address the user came from (`shell.from()`), else the current one |
| Time | local time in ISO form, plus the time zone name |
| Language, theme | language code; theme as chosen and as resolved (for example `system → dark`) |
| Display | installed app or browser tab (`display-mode: standalone`); viewport width × height; pixel ratio |
| Browser | `navigator.userAgent` |
| Online | yes or no |
| Settings | only the ones that change behaviour: data saver, refresh interval, spoiler-free mode, team colours, time format, other sports on or off |
| Followed | counts only: "3 teams, 2 players" |
| Recent failed requests | from B7 |
| Error | only when the user arrived from a crash screen (B6): the message and the first three stack lines |

Labels and values are in English in every language, so the owner can always read them.

## B4. Email

`mailto:` link built by `mailtoLink(contact, details, lang)` in `app/lib/report.js`.

- Subject: `CompactSports: problem on {page}`.
- Body: two prompts in the user's language ("What happened:" and "What did you expect:"), each followed by a blank line, then the details block.
- Encode with `encodeURIComponent`; line breaks are `%0D%0A`.
- Keep the whole link under 1,900 characters. Hebrew letters cost six characters each once encoded, so keep the Hebrew prompts short. If the link is too long, drop lines from the details in this order: Settings, Followed, Browser.
- A device with no mail app does nothing on tap, and that cannot be detected. That is why the address and the two Copy buttons are always visible.

## B5. GitHub

Shown only when `CONTACT.issues` is true.

- Link: `{repo}/issues/new` with the title and details prefilled, opened in a new tab with `rel="noopener"`.
- Add `.github/ISSUE_TEMPLATE/bug.yml` (what happened, what was expected, details) and `idea.yml` (the idea, why it helps), plus `config.yml`. Check GitHub's documentation for how query parameters prefill an issue form's fields; if that is unreliable, use a plain Markdown template and the `body=` parameter.
- GitHub rejects very long links. Use the same 1,900-character limit.
- While `CONTACT.issues` is false, remove the dead links: About's "Open source" section keeps the licence text without a link, and the Settings footer drops "Source code (MIT)". Both come back when the flag is true.
- This cannot be tested until the repository is public. Log it as built and unverified.

## B6. Where the page is reached from

- **Settings footer:** "About CompactSports · Report a problem" (and "Source code" when the flag is true).
- **About:** a new "Contact" section above "Open source", with one sentence and a "Report a problem" link.
- **"This page does not exist":** a "Report a problem" link under "Go to matches".
- **A whole screen that failed to load** ("Can't reach ESPN right now." and its equivalents): a "Report a problem" link, only when `navigator.onLine` is true. Offline is not a bug.
- **A screen that crashed:** today an exception while drawing a screen can leave it blank or half drawn. Catch it at the one place where the shell calls a view, and show "Something went wrong on this page." with Reload and "Report a problem". The error travels to the report page in memory, not in the address. `heal.js` keeps handling its own module-mismatch case first.
- **Not** in match rows, lists or the top bar. The Matches list stays compact.

## B7. Recent failed requests

- The provider layer keeps the last five failed requests in memory: time, what was asked for in the app's own terms (for example `scoreboard eng.1 20261210`), and the HTTP status or `network`.
- Memory only. Never written to storage, cleared on reload.
- `app/providers/espn.js` stays the only file that knows ESPN's addresses. The log holds labels, not full URLs.

## B8. Documents

- **README:** a short "Report a problem" section near the top: in the app under Settings, or an issue once the repository is public. Add the report page to the feature list. Do not write the email address in the README.
- **CONTRIBUTING, "Reporting problems":** point to the in-app page first, issues second. Add one line: report a security problem by email, not in a public issue.
- **PRIVACY:** replace "Questions: open an issue" with the in-app page, and add: reporting a problem opens a draft in your own mail app or on GitHub; you see and can edit all of it; the app sends nothing.
- **About text** in the app says the same in one sentence.

## B9. Tests

- Node tests for `reportDetails`, `mailtoLink` and the issue link: encoding, the length limit and the drop order, Hebrew prompts, details switched off, no email configured, `issues` false and true.
- A test that no file under `app/` other than `config.js` contains the repository address, and that no file under `app/` contains a complete email address as one string.
- A test that a report never contains a team, player or competition name from prefs, the relay address or a push subscription.
- The Hebrew strings test covers the new text.
- Add `#/report` and About to the layout check (`npm run check-layout`), English and Hebrew, light and dark.

## Rules for this batch

- Test first. Plain modules, no new dependency in `app/`.
- Every new text goes through `t('…')` with a Hebrew entry.
- Design tokens only, 44 px touch targets, AA contrast in both themes, right-to-left checked.
- `app/_headers` is unchanged at the end. No `<form>` that submits anywhere.
- Add new files to the service worker's shell list and bump the cache name.
- Update the README in the same commits as the change.
- Commit rules as in `CLAUDE.md`.

## Calls made in this spec (the owner can overrule any of them in the prompt)

1. Email and GitHub links, no backend (approach A).
2. GitHub is switched off until the repository is public, and the existing dead GitHub links are removed until then.
3. Details are included by default, shown in full, and can be switched off.
4. The email address appears in the app only, not in the README or other repository documents.
5. A crashed screen gets a plain error message with a report link.

## For the owner, before making the repository public

- The commit author's email address in the git history becomes public.
- Everything under `review/` and `research/`, including the phone screenshots, becomes public.
- Check that Issues is enabled in the repository settings, then set `CONTACT.issues` to `true`. That is the only code change needed.
