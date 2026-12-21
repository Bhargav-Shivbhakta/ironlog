# Schedule: fourth fresh verification, 2026-12-21

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5, fresh agent. Brief: `docs/briefs/app-verifier-brief.txt`. Checked fix round 3, `d1b4e30`, at HEAD `1115b5e`. Nothing under `features/schedule` or `engines/schedule` changed after `d1b4e30` (`git diff --quiet` is clean). The P-1 list is approved (DECISIONS). I did not change app code and did not commit. The GitHub snapshots also carried other builders' uncommitted edits (`tools/test/buttons.js`, `tools/check/rc-data.js`, docs).

Evidence:
- Click scripts: `/home/claude/work/review/schedule/v4/scripts/v4.js`, `v4b.js` and `v4c.js`. Output: `v4/clicks.log`. The same `v4.js` also ran on GitHub: `/tmp/ci/sv4-buttons-*/2.log`.
- Screenshots: `v4/shots/`. Sweep: `v4/sweep.log`. Rules: `v4/rules-check.txt`. GitHub runs: `/tmp/ci/sv4-*/`.

## Verdict: FAIL

Both verify-3 fails are fixed, and every test, job and layout run is green. The fail is a parity gap that the earlier rounds did not catch. Two controls of the original routine editor have no home, and neither is in the P-1 list:
- the "Discard your unsaved changes?" prompt (SCH-067);
- the category picker on each block (SCH-063).

Fix round 3 makes the first gap worse: the new "Edit categories" link in the block editor throws away what you typed, with no way back.

## The verify-3 fails, re-checked

| # | Was | Now | Evidence |
|---|---|---|---|
| G | Settings shows "NaN" and has lost Your places | **Fixed.** No "NaN" at 390 or 1440. "Your places" and `#pl-n` are back. Add "Gym" shows the toast "Gym saved… Undo" and Gym is listed. Remove Gym shows "Gym removed" with Undo, and Undo brings it back. 0 JS errors. `sheet-sweep.js`: 10/10 PASS locally and on GitHub (390/1440 × default, travel, empty, long, 06:50). Job 41 now expects "Your places", `#pl-n` and Add. | `clicks.log` G lines, `v4/sweep.log`, `sv4-misc/8.log`, `shots/v4-settings-390.png` |
| H | The review card hid "Looks right?" at 390 | **Fixed.** The card reads "Looks right? Deep work 09:00–11:00, Team call 14:00, Dentist…" on 2 lines. The question is always shown, also with Larger text and long names. Only the end of the list is cut at 390, and tapping the text opens the full review. Yes is 1 tap and says "Have a good day". The text box ends 6 px before Yes. | `shots/v4-review-390_time_06_50.png`, `clicks.log` H lines |
| Job 42 | Run by itself | **PASS.** I ran only jobs 42 and 43, at 390/820/1440 with Larger in 3 looks, and in dark at 390/1440: jobs:PASS(2), 0 FAIL, js PASS. My own clicks: menu, Routine, block, Edit categories = 4 taps (marked `once`), and it opens the real editor (11 controls). This week, then Categories = 3 taps, and it shows "Show all". | `sv4-j42/1.log`, `2.log`, `clicks.log` J42/J43 |

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| I | **SCH-067: unsaved block edits are lost without asking.** The original asks "Discard your unsaved changes?" with Keep editing and Discard, and Escape asks too (`apps/schedule.html:2308`, `:2331`, `:2336`). In the new block editor, Escape or × closes the sheet at once and the typed change is gone. The new "Edit categories" link (`sheets2.js:76`) replaces the block editor with the category editor. That sheet has no way back (`ce.back` only leaves a category edit), so a name typed in the block editor is lost. The home map gives SCH-067 a home in the routine editor (`docs/features/home-map-schedule-calendar.md:44`), but no code backs it, and it is not in P-1. | `clicks.log`: "J42 return \| back 0 \| after: (closed) \| name field: (no editor) (typed "Morning run X")"; "unsaved block edit, Escape \| (nothing open)", same for Close | When the block form is dirty, Escape, × and Edit categories show one line, "Discard changes? Keep editing / Discard". Or make Edit categories return to the block editor with the draft kept. Add a job for it. |
| J | **SCH-063: you can't choose a block's category.** The original editor has a category select on each block (`re-cat`, `apps/schedule.html` around line 2255). The new editor has Name, Starts, Ends, Link and Links to, but no category (`sheets2.js:74-76`). The engine still honours `b.category` (`engine.js:58`), so only the control is missing. The only workaround is adding words to a category. Not in P-1. | `sheets2.js:74-76`, `engine.js:58` | Add a "Category" chip row under "Links to", the same pattern as `rt.link`, saving `category`. Or list it in P-1 with the words workaround and get the CEO's OK. |

## Smaller things, not fails
- **Two of my deliberate breaks were not caught** (scratch copy `/tmp/sv4b`, restored, re-run 87/87):
  - `timeline.overlapping` with `cand.start <= x.end` makes blocks that only touch count as overlapping. 0 tests fail.
  - `CAN_MOVE.meal = true` lets a missed-blocks replan move meals (AUT-050). 0 tests fail, because the replan tests build `movable` by hand and never go through categories.
  - Fix: one assert for back-to-back blocks in `units.test.js:94`, and one engine test that a meal block is never offered as a move.
- **The overlap note gives no name for routine blocks.** "Call bank today 12:45" says "This is during a routine block." rather than "during Lunch with Sam" (`sheets.js:113`, the fallback text).
- **The `&travel=1` sweep pass checks nothing extra.** The dev page passes `call: null`, so `travel.available()` is always off and the Travel section never shows (`dev.js:31`, `travel.js:45`). That is fine for users, because Travel is meant to stay hidden, but the sweep never checks that section.
- **The long missed-blocks card is still cut by 10 px.** ui-check warns `clipped Study session with a very lo 336>326` in `&long=1`. The README says this is fixed. clip-check still passes. The same 10 px warning shows on default L data at every width, as it did in verify 3.
- **"Task force meeting Tue 3pm" still becomes a task**, but the preview says "Adds a task: force meeting Tue 3pm" before Add.
- **Four categories share one dot colour.** Sleep, Free, Events and Other look the same in Edit categories (`shots/v4-j42-390.png`).
- **The tap tool still prints "weekly 5 (limit 3)".** Every job over 3 taps is marked `once` (jobs 26, 27, 33, 34, 37, 42).

## Full check

**1. Parity.**
- rules-check P-1: 1226 ids, 0 lost or homeless. The 5 unhomed are HUB-*.
- I picked 10 ids at random (seed 20261225), leaving out the ones proved before and the background, shell and server ids. Real clicks, 0 JS errors:

| Id | What I saw |
|---|---|
| SCH-008 | Add with an empty name shows "Type a name first." (role=alert). Every change has a toast with Undo. |
| SCH-040 | The rows show times, "Now · 1 h 20 min left" and "Time passed, not ticked". |
| SCH-047 | Morning skin shows "Skin steps 2 left": Cleanser 1 pump and the rest. Ticking gives "Vitamin C serum ticked in Skin" with Undo. |
| SCH-049 | Links to: Diet, then Save gives "Morning run saved" with Undo. The list shows "· diet". |
| SCH-052 | The add preview warns "This is during a routine block." Drag overlap passes `drag-check`. |
| SCH-061 | The routine has 7 day tabs, Mon to Sun, and they switch days. |
| SCH-086 | The summary shows "Tasks 2 left" with each task and its minutes. |
| SCH-102 | This week has List and Grid (both draw), and a day column opens that day. |
| SCH-121 | Focus starts (5 min, Undo). Pause becomes Resume, then Pause again. End says "Focus ended". |
| SCH-123 | Insights shows Last 7 days and Time by category (Sleep 40 h, Meals 10 h 30 min and so on). |

- Fails I and J come from comparing the original editor's controls with the new one.

**2. Correctness.**
- `node --test engines/schedule/test/*.test.js features/schedule/peek.test.js`: 87/87.
- Breaks: neither bit (see the smaller things).
- Real taps at 390 with touch: tick a block 1, add an event 2, add a task 2, review Yes 1. Categories from This week takes 3; from the block editor 4 (`once`).
- Undo was shown on every change. 0 JS errors in every run.

**3. Look (GitHub only).**
- ui-check L × 3 looks × 390/820/1440 × Larger: jobs PASS(42) and 0 FAIL. Dark L at 390/1440 gives the same.
- S, M, Wide and Tall, in light and dark: PASS. Review at 06:50: PASS.
- `&long=1` and `&time=06:50&long=1`: PASS, with warnings.
- clip-check: PASS in light and dark. a11y (axe and Tab): PASS. drag-check: PASS.
- buttons.js: 0 below target, 54 not measurable (as before).
- Against the mockup: the layout matches as in verify 3.

**4. Words.**
- Settings is plain.
- The review card leads with the question.
- The overlap note's "a routine block" should name the block.

**5. Privacy and security.**
- No emails, money or health data in `features/schedule` or `engines/schedule`.
- Owner first names appear only in the golden tests, as the names of the original's functions and profiles.
- No new outside calls.

**6. Speed.** `node tools/release/build.js`: the schedule peek is 4.7 KB gz, under 8 KB. I did not re-run door perf.

**7. rules-check** (`v4/rules-check.txt`). Overall FAIL from other areas. Q-1 passes, 1563/1563. Schedule's lines are the same as before:
- R-1: `apps/schedule-v2.css` is missing from the precache.
- A-2: `apps/schedule.html` is 3238 lines.
- S-1: the `apps/schedule.html` landing is ×3.4 over budget.
- P-1: 0 SCH ids lost.

## What I could not test
- A real phone, real touch (I used emulated touch) and VoiceOver.
- Push with the app closed, and the native widgets.
- Ticks and new items arriving in Diet, Skin, Chores and To-Do themselves. I saw the toasts only.
- Offline, the service worker, the Firestore rules emulator, and sharing on the server.
- Door perf and tap latency.
- Travel with a real map service.
