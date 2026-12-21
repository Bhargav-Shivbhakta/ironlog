# Pledge: fresh verifier review, round 4 (after fix round 3), 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this or the fixes. Brief: `docs/briefs/app-verifier-brief.txt`. Round 3: `docs/reviews/pledge-verify3-2026-12-18.md`. Fix commit: `29d6ae3`. Approved mockup: `design/pledge-10.html`.
Evidence is in `/home/claude/work/review/pledge4/` (probe scripts, `ci-shots/`, `rules-check.txt`). The remote runs are `pledge-v4-app-mxxb8ln7`, `pledge-v4-wid-mxxb8rud` and `pledge-v4-misc-mxxb8xiy` (logs in `/tmp/ci/`, branch `ci-results`), and each `request:` line matches its run. Layout verdicts come from the remote runs, which use the real Inter font. Local browser runs went through `tools/ci/lock.sh`. No app code was changed and nothing is committed. The temporary probe `tools/test/zz-verifier4-shots.js` was only in the remote snapshot and is now deleted.
The snapshot also held other agents' uncommitted work, including `tools/test/ui-check.js` and `tools/test/lib/taps.js` (the new real tap counter). The Pledge files matched HEAD (`git diff HEAD -- features/pledge engines/pledge` is empty).

## Verdict: FAIL

All three round-3 fails are fixed, and the lost-tap fix holds under real taps. Every layout check passes on GitHub. Three small new fails remain:
- the prize photo cannot be removed (P-1);
- Today's recap card no longer links to the recap before 8 pm;
- "Change a pledge" is marked once-only to dodge the 3-tap limit.

## Round 3 fails: are they fixed?

| # | Round 3 fail | Now | Evidence |
|---|---|---|---|
| 1 | A tap right after typing a title is lost | **Fixed** | The suggestion now fills a slot that always keeps its height (`sheets-edit.js` `slotHtml` and `data-sug-slot`; `suggest` sets only `slot.innerHTML`). My own probe (`pledge4/tap0.js`) used real taps (touch at 390, mouse at 1440) 0, 20, 100, 350 and 400 ms after the last key of "Do my cardio", on "Times a week", "It ticks itself" and the Sat chip: **0 lost of 60**. The suggestion showed every time, the title stayed whole, and there were 0 JS errors. The builder's `tools/test/pledge-form-tap.js` passes locally and remotely (misc #2). |
| 1a | Does the builder's test catch the old code? | **Yes** | (a) The full tree at `29d6ae3^` with the new test: exit 1, with lost taps (`tap landed: false`) at 50 and 150 ms and "Times a week" moving from 522 to 600 (390) and from 390 to 468 (1440). Its "no suggestion shown" lines are only there because the old code has no slot. (b) To keep the slot and test only the redraw, I used HEAD with only `suggest` put back to `ctx.redraw()`: exit 1, with 28 lost taps at 50, 150 and 300 ms at both widths. Two weak spots in the test (notes, not fails): it never taps at 0 ms, and one condition is dead code (`&& false`). |
| 2 | Last week's recap counted a weekly pledge that had not started | **Fixed** | `stats.js:33` now caps the target at the days in the week. The new golden case passes. My break that took the cap out made it fail. Taking out `if (!days.length) continue` changes nothing, because the cap already gives `total 0`, so that line is redundant. |
| 3 | Recap had no action button and no second column | **Fixed, one gap** | Remote, 3 looks × light/dark × 390/1440: "Remind me at 8 pm" is the primary button (44 px), its toast reads "Reminder set for 8 pm · Undo", and the reminder goes to `ports.notify` (engine test; my break of Undo makes it fail). The laptop second column starts at x 895 with 5 New pledge ideas, and tapping one opens the form filled in. Gap: the mockup's ideas come from 5 different apps, but here 4 of 5 are Training (`ideas()` removes repeats by source type, not by app; `ci-shots/light-almanac-1440-recap.png`). See new fail 4. |

## The tap counts the builder marked once-only (asked to judge)

- **"A rest day and its Undo" (4 taps), marked `once`: not honest, but the app is fine.** The 4th tap is the toast's Undo, and the tap counter already leaves Undo out when the step is marked `"undo": true` (`tools/test/lib/taps.js:1,5`). Taking a rest day by hand is 3 taps (ticket, Reminders and rest days, Rest today), which is within the weekly limit of 3. After a miss, Today also offers it in 1 tap (`app.js:14`, "Rest day"), which matches pledge-ten #16 ("Offered, one tap"). Rest days come up to 2 a month, so `once` is the wrong label. Fix the job file (`taps: 3`, mark the Undo step), not the app.
- **"Change a pledge" (4 taps: ticket, Change it, a field, Save), marked `once`: not honest. The app should take 3 or fewer.** People change a pledge more than once in its life: they move the days, change how many misses are allowed, or rename it when life changes. That is an occasional job, not a one-time setup. `once` exists for prerequisites, and here it turns off the weekly limit (remote misc #3: "real max … weekly 4 (limit 3)", which passes only because of `once`). The mockup's "Phone · One pledge: settings" opens a pledge's settings straight from the Pledges tab, so it needs no extra step. See new fail 3.

## New fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **PLG-029: the prize photo cannot be removed (P-1, a lost control).** The old app had a preview and "Remove" (`apps/pledge.html:471,607`). The new form only switches "Add a photo" to "Change photo". There is no preview and no remove button in the new form, in the edit form or on the ticket. `eng.clearPhoto` exists, but nothing calls it (`grep clearPhoto features/pledge` finds nothing). | Real taps at 390 (`pledge4/photo.js`): add photo, label "Change photo", Save; then the edit form has no photo control apart from Change photo. | Show a small preview and a "Remove photo" button when `f.prize.image` is set (clear it in the form; for a saved pledge call `eng.clearPhoto`). Add a job for it. |
| 2 | **Today's "Last week" card lost "Open this week's recap" before 8 pm.** `recapCard` (`app.js:24`) shows "Remind me at 8 pm" *in place of* the link to the recap sheet, and "More about this week" is only on the Recap tab. From Today the recap sheet can no longer be reached from that card. | `pledge4/today.js`: on Today at 390 and 1440, with Why? closed or open, `[data-act="p.sheet|recap"]` count 0 and remind count 1. | Keep both: Remind as the primary button and "Open this week's recap" as a secondary one (or under Why?). |
| 3 | **"Change a pledge" takes 4 taps and is marked `once` to get past the weekly limit** (see the judgement above). | `tools/test/jobs/pledge-setup.json:72-94`; remote misc #3 "weekly 4 (limit 3)". | Let a row on the Pledges tab open the change form directly (or put a pencil button on the row). That makes it 3 taps: row, field, Save. The mockup already shows settings one tap from the list. Then remove `once`. For the rest-day job: `taps: 3`, Undo step `"undo": true`, no `once`. |
| 4 | **The laptop Recap ideas do not match the mockup's spread across apps** (4 of 5 are Training). Low. | `ci-shots/light-almanac-1440-recap.png` vs `design/pledge-10.html` Laptop · Weekly recap. | In `ideas()`, remove repeats by `SRC[type].app` (Training, Water, Skin, Clock, You tick it). |

## Passed (with evidence)

- **Tests**: 59 pass, 0 fail (local and remote misc #1). My own breaks: removing the part-week cap made 1 test fail, and making `remindRecap`'s Undo do nothing made 1 fail. Two did **not** bite (notes): `canRemind` `<` changed to `<=` (no test at exactly 8 pm), and the redundant `continue` noted above. All restored, `git diff engines/pledge` empty.
- **Parity, 10 new seeded-random ids** (seed 20261221, none from round 3), real taps at 390 and clicks at 1440, 0 JS errors:
  - PLG-004: the empty state reads "No pledges yet." and New pledge opens the sheet.
  - PLG-005: the "Resting today" group shows, and its ticket says "Nothing due today".
  - PLG-020: an edit saves with the toast "… saved · Undo".
  - PLG-024: 7 source groups and 24 sources.
  - PLG-026: the day chips toggle; "Times a week" 4 saves and shows "0 of 4 this week".
  - PLG-029: name and link save, and the ticket shows the prize. **Remove photo is missing** (fail 1).
  - PLG-054: Skin "Full routine" saves and shows on the widget.
  - PLG-080 and PLG-100: a tick on the widget goes false to true with "Checked in · 12-day streak · Undo", and Undo puts it back.
  - PLG-101: not clickable on the dev page. `insightInput()` gives `days, byWeekday, now, before, weeks`.
- **Look, remote, real fonts, 3 looks** (all PASS):
  - App: 390/820/1440 × Larger, with jobs 10/10, in light and dark: 18 of 18 combinations PASS each. Taps are at most 2 daily and 3 weekly.
  - The Recap tab, light and dark, and long content (`many=30`): 18 of 18 combinations each.
  - Widgets with jobs, light and dark: S (390/820/1440 × Larger) 18 of 18; M 18 of 18, with 1 overlap warning (1 px rounding, daylight 390); Tall (820/1440 × Larger) 12 of 12.
  - Setup jobs on L: 12 combinations PASS.
- **Dark widget screenshots** (the round-3 gap): S, M and Tall × 3 looks, `ci-shots/dark-w*.png`. Contrast is 0 low everywhere. Recap in light and dark × 3 looks × 390/1440: 0 low of 24. `contrast.js` on Recap, light and dark: PASS.
- **Speed**: `build.js` gives `pledge (peek) 3.3 KB` gz (budget 8 KB).
- **Privacy**: the new code sends the reminder only through `ports.notify`. No `fetch(`, keys or personal data in the changed files.
- **Words (U-10)**: plain and short: "Remind me at 8 pm", "Reminder set for 8 pm", "If another app can tick it, it shows here.", "That time has passed today.", "Colour shows which app ticks it."

## rules-check (full run on this tree, `pledge4/rules-check.txt`)

No finding names a file in `features/pledge/`, `engines/pledge/` or `tools/test/pledge-form-tap.js`. No Pledge file is over 400 lines. The Pledge lines are only about the old app, as in round 3: C-1 `load`/`save` in `apps/pledge.html` and D-2 `apps/pledge.html 84`. P-1 WARN (5 UNHOMED, none are Pledge). Q-1: 1551/1552, and the one fail is a To-Do test (another agent's uncommitted work). The tree-wide FAILs (P-9, R-1 precache, K-2, K-5, A-2 and others) do not name Pledge.

## Could not test

- Removing a photo from a saved pledge, because there is no control for it.
- The chore picker chips by click (the dev store has no chores).
- PLG-089 sync, and the Hub Insights page (PLG-101) by click.
- Reminders delivered on a real phone: only the port call is checked.
- A real Firestore project, offline on a device, native items, and two real accounts.
- `rules-check` ran against a tree with other agents' uncommitted changes, so its tree-wide numbers are not Pledge's alone.
