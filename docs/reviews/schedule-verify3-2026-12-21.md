# Schedule: third fresh verification, 2026-12-21

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5, fresh agent. Brief: `docs/briefs/app-verifier-brief.txt`. I checked commit `900dc02` (fix round 2), at HEAD `7928266`. The commit after it only touches DECISIONS.md, which records that the CEO approved the P-1 list. I did not change app code and did not commit.
The GitHub snapshots also carried other builders' uncommitted shell and time edits from the shared tree, such as `engines/time/civil.js`. Nothing under `features/schedule` or `engines/schedule` differs from `900dc02`.
Evidence:
- GitHub runs in `/tmp/ci/sv3-*/`.
- My click script is `/home/claude/work/review/schedule/v3/scripts/v3.js`, with its output in `v3/clicks.log`.
- Shots are in `v3/shots/`, and the rules output is in `v3/rules-check.txt`.

## Verdict: FAIL

Five of the six fails from verify 2 are fixed, and every test and check is green. Fix round 2 brought in one new regression, and it fails the app: Settings now shows **"NaN"**, and the **Your places** section is gone. Place names can no longer be added or removed. There is also one small layout fail.

## The verify-2 fails, re-checked

| # | Was | Now | Evidence |
|---|---|---|---|
| A | Review card text runs under Yes | **Fixed.** The text box ends before the button: 296 vs 302 px at 390, and 399 vs 405 at 1440. This holds in long, Larger and after See, Move. clip-check now runs at `&time=06:50` and after Move: 51/51 PASS in light and in dark. The text is cut with an ellipsis, though, see new fail H. | `clicks.log` FIX-A/C lines. `sv3-clicks/2.log`, `3.log` |
| B | SCH-066 zero-length block saves | **Fixed.** Setting end = start and pressing Save shows "Monday: "Morning run" needs a start and a different end time." with no toast. An overnight block (22:00 to 06:00) still saves ("Morning run saved", with Undo). The break bites: dropping `b.start === b.end` fails 2 tests. | `clicks.log` FIX-B. Scratch break at `/tmp/sv3b` (restored, `cmp` OK) |
| C | Review job left out of the run | **Fixed, and it really runs.** `ui-check …L&time=06:50 --jobs schedule-review.json` gives jobs:PASS(1) at 390/820/1440 with Larger, light and dark. The README command `training-taps.js … --page …&time=06:50` gives 3/3 passed. Job 40 (See, Move, Yes = 3 taps) passes in schedule-l.json. My own taps: Yes is 1 tap, and after missed blocks it is 3. Both say "Have a good day". | `sv3-clicks/4-6.log`, `clicks.log` |
| D | Add a task or chore takes 3 taps | **Fixed.** With real touch taps at 390: + then typing "task Renew passport" then Add is **2 taps**, and the toast says "Renew passport added to To-Do", with Undo. The chore version is 2 taps: "Clean the windows added to Chores, in Tidy up". Jobs 38 and 39 pass. | `clicks.log` FIX-D |
| E | U-10 hints and dead switches in Settings | **The words are fixed, but the change broke the sheet** (new fail G). The hint lines and the subtitle are gone, and the four dead switches are now one line, "Coming later: …". | `v3/shots/v3-settings-390.png` |
| F | Reminder card cuts the time | **Fixed.** At 390 it reads "12:30 Lunch…", and the time is never cut. Only the title is cut, to "Lunch". | `v3/shots/v3-banner-390.png`, `clicks.log` FIX-F |
| small | `blocksRange` last-day break not caught | **Fixed.** Changing `r.date <= to` to `< to` now fails round6 "blocksRange … same blocks and ticks". | scratch break, restored |

## New fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| G | **Settings shows "NaN" and has lost "Your places".** `features/schedule/sheets2.js:137` reads `const b = trav + +` followed by a backtick string. The second `+` is a unary plus, so it turns the whole Places section into `NaN`. As a result: <ul><li>"NaN" is the first thing in the sheet, at 390 and 1440.</li><li>The place list, the place-name input (`#pl-n`) and its Add and Remove buttons are gone, so `s.pl.add` and `s.pl.del` can't be reached (a lost function, against the standing rule).</li></ul> With `?travel=1` the Travel section shows, but the Places section is still lost. Job 41 only looks for "Coming later" and "Morning review", so it misses this. | `clicks.log`: "FIX-E settings @390 \| NaN true \| "Your places" false \| place input 0", and "add a place \| NO place input". Shot `v3-settings-390.png` | Delete the extra `+` on line 137. In job 41, add `expect "Your places"`, plus a check that "NaN" is not there. |
| H | **The morning review card shows only "Deep work 09:00–11:00, Team c…" at 390.** The other items and the question "Looks right?" are cut by the ellipsis: 499 px of text in a 253 px box, and 519 px with Larger text. So Yes answers a question that isn't on screen. The standing rule says text is never clipped. ui-check warns `ellipsis Deep work 09:00–11:00, Team` at every width. | `v3/shots/v3-review-390_time_06_50.png`. `sv3-clicks/4.log` warns | Allow 2 lines (`-webkit-line-clamp:2`) at ≤ 700 px, or put "Looks right?" first and the items after it. |

Smaller things, not fails:
- **A sentence starting with "Task" or "Chore" becomes a task or chore.** "Task force meeting Tue 3pm" turns into the task "force meeting Tue 3pm". The preview says "Adds a task" before Add, so it can be seen in time. A fix: only switch when the rest has no date or time, or need "task:" with a colon.
- **SCH-069 has only one way in.** The category editor opens from More › Categories and from Settings. The routine block editor and the week filters have no Categories link, though the feature map says "reachable from the editor and filters". It is 2 taps from anywhere, so this is a weak parity gap.
- **The missed-blocks card is cut by 10 px with long text.** In `&long=1` it shows "Study session with a very lo…" (ui-check WARN, 334>324). clip-check still passes.
- **The job tool reports "weekly 5 (limit 3)".** These are Setup jobs, the same as in verify 2, and they still aren't marked as setup for the tool.
- **buttons.js could not measure 54 controls** ("not shown: could not be brought into view uncovered"). 0 were below target among those it could measure.

## Full check

**1. Parity.**
- rules-check P-1: 0 lost or homeless, and no unhomed Schedule ids (the 5 unhomed are HUB-*). The CEO approved the P-1 "Not ported" list in `7928266`.
- I picked 10 ids at random (seed 20261224), leaving out the 22 proved before and the engine-only or shell ids, and checked each with real clicks (`clicks.log`, 0 JS errors). 9 pass, and SCH-069 has the small gap above:

| Id | What I saw |
|---|---|
| SCH-021 | The Now row moves: Deep work at 09:40, Lunch with Sam at 12:40. |
| SCH-062 | The summary line reads "2 tasks · 3 chores left, 5 h 45 min free, 0 min focus". The routine shows its blocks and times. |
| SCH-122 | Focus starts ("Focus started: 5 min on Study session", with Undo). The minutes show in the summary. |
| SCH-069 | Weak gap, see the smaller things. |
| SCH-081 | "Piano lesson Thu 5pm" previews as Thursday 17:00–17:30. There are 3 repeat chips, and the toast says "added to Thursday at 17:00", with Undo. |
| SCH-048 | The Lunch sheet shows Meals and Open Diet. |
| SCH-051 | The Deep work sheet shows its tasks and Open To-Do. |
| SCH-101 | Automations lists "Grocery trip". |
| SCH-025 | The Add sheet has a Day row (Today, Tomorrow, then weekdays). |
| SCH-141 | The reminder card shows "12:30 Lunch with Sam" with Done and 10 min. |

**2. Correctness.**
- `node --test engines/schedule/test/*.test.js features/schedule/peek.test.js`: 87/87.
- I broke two functions in a scratch copy and restored them:
  - `blocksRange` `<= to` changed to `< to`: 1 test fails.
  - `validateWeek` allowing equal times: 2 tests fail.
- Job runs on GitHub:
  - L: 40 jobs × 3 looks × 390/820/1440 with Larger: PASS(40) in all of them, and in dark (`sv3-l-*`, `sv3-ldark`).
  - S, M and banner: PASS. Wide and Tall at 820/1440: PASS, light and dark (`sv3-rest-*`).
  - Review: PASS.
- Real taps I counted myself:

| Job | Taps |
|---|---|
| review Yes | 1 |
| review behind missed blocks | 3 |
| add task, chore or event | 2 each |
| block sheet, then Focus | 2 |

- Undo showed on every change. There were 0 JS errors in every run.

**3. Look.**
- ui-check: 0 FAIL in every run (L, S, M, W and T × 3 looks × widths × Larger × light and dark), with text13, targets and contrast PASS.
- clip-check: 51/51 in light and in dark.
- `buttons.js` on L, W, T and L at 06:50, light and dark, 390/1440: 0 below target.
- a11y: axe 0, focus is trapped in the sheet and returns. drag-check: all PASS.
- Long content (`&long=1`): PASS with warnings (see the smaller things).
- Against the mockup: the layout matches as in verify 2. Fails G and H are new.

**4. Words.** Settings now reads plainly, apart from the "NaN" (G). The review card question is hidden at 390 (H).

**5. Privacy and security.** No emails, weights or money in `features/schedule` or `engines/schedule`. No direct outside calls were added.

**6. Speed.** `node tools/release/build.js`: the schedule peek is 4.7 KB gz, under 8 KB. The door budget is the shell's, as in verify 2, and I did not re-run it.

**7. rules-check** (`v3/rules-check.txt`). Overall FAIL from other areas; Q-1 now passes, 1553/1553. Schedule's own lines are the same as in verify 2:
- R-1: `apps/schedule-v2.css` is missing from the precache.
- A-2: `apps/schedule.html` is 3238 lines.
- S-1: the `apps/schedule.html` landing is over budget ×3.5.
- P-1: 0 SCH ids lost.

## What I could not test
- A real phone and real touch (touch was emulated), VoiceOver, push with the app closed, and the native widgets.
- In their own apps, that Diet, Skin, Chores and To-Do get the ticks and new items. I saw the toasts only.
- Offline use, the service worker, the Firestore rules emulator, and sharing on the server.
- Door perf and tap latency (I did not re-run them this round).
- Travel times with a real map service (`?travel=1` was not opened by my clicks).
