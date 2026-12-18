# Pledge: fresh verifier review, round 2 (after the fix round), 2026-12-18

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this or the fixes. Brief: `docs/briefs/app-verifier-brief.txt`. First review: `docs/reviews/pledge-verify-2026-12-18.md`. Fix commit: `583b59a`. Approved mockup: `design/pledge-10.html`.
Evidence (screenshots, scripts, raw output) is in `/home/claude/work/review/pledge2/` on the review machine, and the remote runs are in `/tmp/ci/pledge-v2-*` (branch `ci-results`). No app code changed. Nothing committed. Two temporary probe files (a rules probe and an 820 px probe) were only in the remote snapshots, and I deleted them afterwards.

## Verdict: FAIL

All 8 fails from round 1 are fixed. Fail 4 (the privacy one) is fixed for reading, but the write side is wider than the docs say (new fail 2 below). The remote runs use the real Inter font, which the local machine cannot load, and they found two layout failures at 820 px. My own clicks found two form bugs and a gap in how weekly pledges are shown. The Recap tab does not match the mockup.

## Round 1 fails: are they fixed?

| # | Round 1 fail | Now | Evidence |
|---|---|---|---|
| 1 | Laptop layout did not match the mockup | **Fixed** | `app-today-1440.png`: side list (Today, Pledges, Recap, Partner) and two columns, no tab bar at 1440. |
| 2 | Phone Today did not match | **Fixed** | `app-today-390.png`: coloured source tag ("Skin" in Skin colour with its icon), no 7-stamp strip, "New pledge" under the list, Pledge tile in the header. |
| 3 | "Show names: Off" was not honoured | **Fixed** | `share.js:9` shows the title only when `titles && !p.hideTitle`. `privacy.test.js` 6/6 pass. My break (`open = !p.hideTitle`) made 3 of 6 fail, and my second break (a `notes` field in `shareRecord`) made 6 of 6 fail. Both restored (`cmp` identical). |
| 4 | Hiding was done in the client only | **Fixed for reads** | `pledges` is in `neverShareable` (`firestore.rules:82`) and `data/kinds.js:47` says `never`. Partners read only `pledgeShares`. Remote emulator `--preset rules`: 155/155 pass, including "pledges: owner only… even with an old share doc at edit" and the pledgeShares test. The write side is too open: see new fail 2. |
| 5 | Door speed | **Fixed for time; bytes still over** | Remote (clean runner), `--root dist --query seed=0` (a shipped door): pledge 109 KB gz, cold 0.82 s, warm 0.13 s, 0 long tasks. With the sample data seeded: 285 KB, cold 2.98 s, warm 0.41 s. Bytes are over 80 KB, but Skin is 181 and Chores 123 on the same run, so the extra is the shared shell, not Pledge. (The local machine was overloaded: 1.37 s / 0.70 s / 263 ms there.) |
| 6 | U-10 in Settings | **Fixed** | `sheet-app-390.png`: Pledge reminders, Show pledge names, Rest days a month. No hint lines (0 small lines). Health is hidden and off by default (`DEFAULTS.health: false`). AI and photo are hidden without `ready.*`. |
| 7 | Note placeholder cut off | **Fixed** | "Add a line": needs 80 px, has 96 px at 390 (fallback font). |
| 8 | "How it is going" said the same thing 3 times | **Fixed** | It now opens on one sentence ("You are keeping it up.") and a Why? button. The Kept, 4-week and best-streak numbers show only after Why?. Behind Why? there are still two near-repeat lines ("You keep this one almost every day." / "Most of your recent days were kept."), which is a note, not a fail. |

## New fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Recap tab does not match the mockup.** The mockup's Recap (phone and laptop) shows the recap in place: a headline ("Good week. Read earlier…"), Remind me at 8 pm, and kept-days rows per pledge. Built: one stretched "Open this week's recap" button on an empty page (`features/pledge/app.js:35`). Today's "Last week" card is also generic ("Your week / See how it went…"), where the mockup shows the recap headline and its action. | `recap-1440.png` vs mockup Laptop · Weekly recap | Draw the recap card inline on the Recap tab and in the "Last week" card. The sheet can stay for Why?. |
| 2 | **A partner can write any field of `pledgeShares`.** `DATA-MODEL.md:701` says a partner may write "the reply fields only". The rules treat `pledgeShares` as a generic shareable kind, so a partner at edit level can change `title`, `status`/`streak`, `active` and `supporter`, set `claimReply` while not the referee, and create new pledgeShares docs. Only delete is refused. Because of `pub.last` caching (`engine-extra.js:25`), a changed record stays wrong until the owner's pledge changes, and other circle members see it. No owner data leaks. | Remote emulator probe (temporary test, deleted): title ALLOWED, supporter role ALLOWED, claimReply ALLOWED, status ALLOWED, active ALLOWED, create ALLOWED, delete DENIED | Give `pledgeShares` its own match block. For a partner, allow update only when `affectedKeys().hasOnly(['reply','claimReply','updatedBy','updatedAt','lastChangeId'])`, and no create. In `syncShares`, accept `claimReply` only when the pledge's supporter is a referee. Add rules tests for this. |
| 3 | **The first tap after typing a title is lost when a suggestion appears.** The "This could tick itself from …" card is added when the title field loses focus. That pushes the form down about 78 px, and the tap on "It ticks itself" does nothing. Titles with a suggestion: 3 of 3 lost in one run ("Do my cardio"). Titles without one: 3 of 3 fine. | `parity6.js` output; `dbg-kind-Domycardio.png` | Work out the suggestion while typing (debounced), or keep its space from the start, so the form does not move under the finger. |
| 4 | **PLG-055 "One chore" cannot be saved.** The form shows a "Name of the chore" text field (`p.s.name`, `sheets-edit.js:10`), but `checkSource` needs `s.id` (`sources.js:64`). With "Dishes" typed, Save still says "Choose a chore". | `parity7.js` output, `dbg-chore3.png` | Offer a chore picker from the Chores port that sets `id`, or accept and match the name (the reader already looks at `'n:' + s.name`, `sources.js:108`). |
| 5 | **Weekly pledges (PLG-086) never show the week's count.** A "3 times a week" pledge after one tick: the row says "0-day streak · 21 days left", the toast says "Checked in · 0-day streak", and the ticket says "Every day · tap a past day…" with "Kept 1 of 7 needed". Nothing says "1 of 3 this week" or "this week's target is met", which the original app showed (`apps/pledge.html:519-522`). The engine does count weeks. | `parity-weekly-ticket.png` | For weekly pledges, show "n of N this week" (row and ticket) and "This week's target is met". Leave out "0-day streak", and say "This week" instead of "Every day" on the ticket. |
| 6 | **With the real font (Inter, remote runs), two checks fail at 820 px.** (a) `app.html` at 820 in all 3 looks, normal and Larger: "page is 22px / 33px wider than the screen" (during the job run; the page at rest does not overflow). (b) Wide widget at 820 in all 3 looks: job 4 "See progress in the ticket on the right" and job 8 "Start over" fail. In Daylight at rest, the Wide widget drops "Start over" altogether (probe: 0 visible). Both pass locally, where only the fallback font loads, so round 1 could not see this. They are probably older than the fix round. | `/tmp/ci/pledge-v2-ui-mxsdwuf2/summary.txt` (#1, #9); `/tmp/ci/pledge-v2-820-mxsfp53j/` (fonts: Inter) | Re-run ui-check remotely after each layout change. At 820, let the second column wrap (or start two columns at a wider width), and keep "Start over" in Wide (lower the priority of another row in `fit.js`). |

## Passed (with evidence)

- **Golden and feature tests**: `node --test engines/pledge/test/*.test.js features/pledge/*.test.js`: 55 pass, 0 fail, 0 skipped. Own breaks: `core.js:67` `>` changed to `>=` made golden-calc fail 3 of 4. The two privacy breaks are listed above. All restored, and `git diff engines/pledge` is empty.
- **Parity, 10 new seeded-random ids** (seed 20261218, none from round 1), with real pointer clicks on the app screen. PASS: PLG-004 (empty state on the app at 390 and 1440, and on widget L), PLG-006 (Pledges tab "Earned", All sheet "Earned (1)" opens to Walk 8,000 steps), PLG-025 (Steps, Water and Weight options open their own fields), PLG-044 Cardio, PLG-045 Lift more than last time, PLG-051 Protein target (each saved with the right `src`, Today row shows the Training or Diet tag), PLG-057 To-do all done (passes once the form bug in fail 3 is avoided), PLG-085 (Start over gives "Started again today · day 1 of 30 · Undo" and the pledge is back on Today). FAIL: PLG-055 (fail 4). PARTIAL: PLG-086 (fail 5). 0 JS errors.
- **ui-check, remote, real fonts**: App at 390 and 1440 in 3 looks, normal and Larger: all PASS, jobs 9/9. App long content (`long=1&many=30`), Pledges and Partner tabs: PASS. Widget L (jobs and setup 17), M, S at 390/820/1440 in 3 looks, normal and Larger: PASS. Tall at 820/1440: PASS. Wide at 1440: PASS. Long-content L: PASS. Fails only at 820 (new fail 6).
- **contrast.js** (remote): app.html at 390, 0 low of 30; at 1440, 0 low of 30.
- **Job file edits by the builder** (`pledge-app.json`, `pledge-setup.json`): reviewed. A past day is now 2 taps (still within daily ≤ 2), and a New pledge on Today job was added. No check was made weaker.
- **Privacy, repo**: no names, emails or keys in the Pledge files (grep, plus `structure.test.js`). No `fetch` in the client. Sample people are made up (Alex, Sam, Kim).
- **build.js**: `pledge (peek) 3.3 KB` gz, within 8 KB.
- **Words**: Settings, ticket, form and partner screens use plain words. Partner empty state: "Nobody helps with a pledge yet. Pick a pledge, then Partner…" (two sentences, but plain).

## rules-check (`node tools/check/rules-check.js`, whole repo: 6 PASS, 5 WARN, 2 SKIP, 10 FAIL)

No finding names a file in `features/pledge/` or `engines/pledge/`. Lines that name Pledge files are only about the old app: C-1 `load`/`save` duplicates including `apps/pledge.html`, and D-2 `apps/pledge.html 84` Firestore calls. DATA: 3 mismatches, all `pushSubscriptions` (not Pledge). Q-1: 1491/1491 pass. P-1: 0 lost or homeless. K-1 emulator: SKIP locally, but it ran remotely, 155/155.

## Could not test

- Dark theme: the kit has none (as in round 1).
- Real fonts locally: Google Fonts is blocked here. The remote runs had Inter, and they found fail 6.
- Firestore rules against the real project (only the emulator). Offline on a real device. Reminders on real phones. Native items (#22, #23, Health).
- Cross-app links both ways through the door's ports (the other apps' side is not wired in the dev page). Supporter and referee flows between two real accounts (only the engine tests with two fake devices).
- `taps.js` (Today and Diet only) and `buttons.js` (two fixed pages): not run for Pledge.
- Both owners using it, and re-rating.
