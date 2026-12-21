# Schedule: second fresh verification, 2026-12-21

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5, fresh agent. Brief: `docs/briefs/app-verifier-brief.txt`. Checked at `525cf28` (Schedule fix round) on top of `d4eeafc` (peek imports in `lazy.js`). I did not change app code and did not commit.
Evidence: GitHub runs `/tmp/ci/sv2-*/` (summary.txt, n.log, shots/); my scripts and notes in `/home/claude/work/review/schedule/v2/` (`scripts/`, `taps.txt`, `hotpaths.txt`, `rules-check.txt`, crops in `m/`).
Layout verdicts come only from GitHub runs, which use real fonts. My local browser run went through `tools/ci/lock.sh`. The lock was busy for a long time, so I ran the rest of my click scripts on GitHub too.

## Verdict: FAIL

The fix round worked. All 8 fails from 2026-12-18 are fixed or properly re-scoped (table below). The widget at rest now looks like the mockup. The tests and checks are green: 86/86 tests, clip-check, ui-check, axe, buttons and drag 3/3, 0 JS errors, and no 404 on dist.
It is still FAIL for 3 reasons:
- the morning review card breaks its layout;
- a lost validation (SCH-066);
- the morning review job was taken out of the test run instead of being fixed.

## The 2026-12-18 fails, re-checked

| # | Was | Now | Evidence |
|---|---|---|---|
| 1 | Banners take 60% of the widget, rows cut, no progress bar or + on Wide, Tall Tasks cut | **Fixed** at the sample time (09:40). There is one compact card, then whole rows, the progress bar and the full summary line. Wide shows 4 items plus a + per day, and Tall shows Tasks and Chores. It matches the mockup. A new card state breaks, see new fail A. | `clip-check.js` 33/33 PASS light and 33/33 dark (`sv2-clip-*`). Shots `sv2-shots-*/shots/new-{L,W,T,Lbanner1}-*`. Crops `v2/m/new1440.png`, `v2/m/new390.png` |
| 2 | Automations "undefined" ×6, hints one rule off | **Fixed.** The rows show their titles ("Workout from your Training plan", "Timed tasks in your day" and so on). The switch names are right, and the hint lines are gone. | `taps.txt` "undefined x0". a11y-check "automations: axe 0, undefined text: false" at 390/1440 × 3 looks (`sv2-a11y-*/1.log`). `sheet-am2-L-precision-390-light.png` |
| 3 | U-10 hints and paragraphs | **Mostly fixed.** Free time, the empty block text ("Nothing linked yet."), the timeline hint ("Hold a block, then drag it."), the Insights subtitle and the repeated "Your day:" are fixed. Still there: see new fail E. | `taps.txt` (settings, timeline). `sheets2.js:139` |
| 4 | Linked items one block off | **Fixed.** Every pair matches the mockup: Deep work has 2 tasks, Lunch has the lentil soup, Tidy up has 3 chores (with "1 day late"), Dinner has the tofu stir-fry, Morning skin has 3 steps and Wind down has 2. | `sv2-ids2-*/1.log` "PAIRS" |
| 5 | Wide/Tall jobs fail at 390 | **Re-scoped and fair.** The README now says Wide and Tall are laptop-only, because a phone draws them as L. Their jobs pass at 820/1440 in light and dark, Larger text included. | `sv2-rest-{light,dark}-*` #3 and #4 PASS |
| 6 | Speed | **Schedule's part is fixed.** `insightData` at 5 years is 11.2 ms node / 45 ms phone (was 415). The dist door has **no 404** (the flag is gone, and the peek loads after `d4eeafc`), and the peek is 4.6 KB gz. Still over budget, and owned by the **shell**: the door is 186 KB gz against 80 KB (Pledge is the same 186), and the worst long task is 51 to 57 ms against 50. The source door with sample data is 1.98 s cold (dev only, not shipped). | `sv2-perf-*/1.log` (dist, seed=0, phone and laptop: Flags `BYTES LONGTASK`, no `404`), `2.log`. `v2/hotpaths.txt`. `node tools/release/build.js`: `schedule (peek) 4.6` |
| 7 | Press-and-hold check flaky | **Fixed.** The check runs on a fresh page and waits for the lift: 3 of 3 runs pass all 12 checks. | `sv2-a11y-*/2-4.log` |
| 8 | Budget subtitle "budget"; dark Events dot invisible | **Fixed.** The subtitle says "Budget", and the selected chip's dot has a ring that shows in dark. | `new-T-precision-1440-light.png`. Crop `v2/m/wdark.png` |

## New fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| A | **The morning review card overflows: its text runs under the Yes button and past the card edge.** The text box is 499 px wide inside a card about 330 px wide, with no ellipsis, in every look at 390 and 1440. The card shows before the first missed block, and also right after you move missed blocks, so people do see it. clip-check misses it because it only runs at 09:40, when the missed-blocks card shows instead. | `ui-check '…schedule:L&time=06:50' --jobs schedule-review.json`: `overlap: FAIL "Deep work 09:00–11:00," over "Yes"` ×6 (`sv2-review-*/1.log`). Measured `textBox [43,542,499 wide]`, `yes [302,353]` (`sv2-rvshot-*/1.log`). Crop `v2/m/rv.png` | Give `.scard-t` `min-width:0; overflow:hidden` (the `<b>` ellipsis only works when its button can shrink), or allow 2 lines. Add `&time=06:50` (and the state after "Move") to `clip-check.js` RUNS. |
| B | **SCH-066 is lost: a routine block with end equal to start saves without a flag.** I set Morning run to 06:30–06:30 and pressed Save block, and it said "Morning run saved". The routine then lists "06:30 Morning run 06:30". `validateWeek` (`engines/schedule/blocks.js:56`, "needs a start and a different end time") is never called. | `sv2-ids2-*/1.log` and `sv2-ids3-*/1.log` "SCH-066". `grep -n validateWeek features/ engines/` finds only its definition. `widget.js:257` checks only the format. | In `'rt.save'`, reject `start === end` (or run `validateWeek` on the new day) and show its message in `D.err`. Add a job: edit a block, set end = start, expect "different end time". |
| C | **The morning review job was taken out of the test run, not fixed.** "L: 15 Morning review: Yes (one tap)" moved from `schedule-l.json` to a new `tools/test/jobs/schedule-review.json`, which nothing refers to (no README, no CI preset). On the default page it fails: the job tool reports `[real taps 0, declared 1]`, light and dark. When blocks are missed, the review sits behind the one-card rule: See, Move, Yes is 3 taps. That is fine, but no test or doc says so. | `sv2-rest-{light,dark}-*` #6 FAIL ×6. `grep -rn schedule-review` finds nothing. `sv2-ids2-*` "Review card after missed blocks…: taps 3, Have a good day" | Run the review job on `&time=06:50` (it passes there: jobs PASS(1)) and list it in the README with the other L jobs. Say in the README that missed blocks come first. |
| D | **Quick add of a task or chore is 3 taps, but this daily job's limit is 2.** The steps are + then Task (type the name) then Add, and the result is "Renew passport added to To-Do". An event is 2 taps. The mockup's core job 7 says 2 for all three kinds. Only the event path is tested (L job 10). | `sv2-ids3-*/1.log` "SCH-084 \| taps 3" | Remember the last kind used, or read "task …" or "chore …" from the sentence field, so a task is also +, type, Add. Add jobs for task and chore. |
| E | **U-10 leftovers.** Settings still has hint lines that describe the design or repeat the title: "Do it, Ask me or Off" under Automations, "Names, colours and words", "Who sees your plan", and the subtitle "Travel, places, reviews, data". The "Needs an outside service" section has 4 switches that are always off and can't be used, with tech words ("Needs the server. Use the .ics file for now.", "Needs the notification service…"). | `sheet-settings-L-precision-390-light.png` (crop `v2/m/sheets390.png`). `features/schedule/sheets2.js:136-141` | Drop the hint lines under Automations, Categories and Sharing, and the sheet subtitle. Replace the dead switches with a single line, "Coming later: phone reminders, Google/Outlook, feed link, timetable photo", or hide them until each one works. |
| F | **Phone reminder card cuts off the time.** "Lunch with Sam at 12:30" shows as "Lunch with Sa…" at 390, so the reminder loses the one fact it is there for. ui-check warns `ellipsis Lunch with Sam at 12:30`. | Crop `v2/m/new390.png` (2nd and 5th). `sv2-l-*/1.log` warns | At ≤ 700 px, show the time first ("12:30 Lunch with Sam"), or turn "10 min" into an icon button so the title gets the room. |

Smaller things, not fails:
- At 390 L the fit leaves up to one row height empty above the summary line. Daylight dark shows only 2 rows; the mockup's core job 1 says "four blocks around now". `fit.js` stops at `+8` px.
- The job tool now counts real taps and reports "weekly 5 (limit 3)". That comes from Setup jobs (job 33, adding a category, 5 taps; routine edits, 4). The README calls these "marked once", but the jobs aren't marked as setup for the tool.
- In round6's `blocksRange` test, my break that drops the last day's ticks (`r.date <= to` changed to `< to`) is **not caught**, because the test ticks only 10 to 12 Dec and `to` is 13 Dec. The code is right today. Fix: also tick on `to`.

## Full check

**1. Parity.** rules-check P-1 shows no Schedule ids lost (the only FAILs are CLK-001/002). I picked 10 ids at random (seed 20261221, leaving out the 12 proved on 12-18) and checked each with real clicks on GitHub (`sv2-ids2-*`, `sv2-ids3-*`), with 0 JS errors:
- **SCH-103**: on Wide, the day header opens This week with all of that day's items.
- **SCH-161**: the Morning skin sheet shows its skin steps. Ticking one says "Vitamin C serum ticked in Skin" with Undo.
- **SCH-045**: the Tidy up sheet shows 3 chores, each with whose turn it is, and "1 day late · late". Ticking one says "Laundry ticked in Chores".
- **SCH-160**: the Lunch sheet shows the meal. Mark done says "Lunch with Sam done" with Undo. That the Diet entry gets ticked is covered by the engine tests (AUT-007), not seen in the UI.
- **SCH-084**: the task is added to To-Do, in 3 taps (fail D).
- **SCH-066**: **not kept** (fail B).
- **SCH-042**: "Time passed" shows on past blocks. Menu › Hide past says "Past blocks hidden", and the past rows go.
- **SCH-022**: the widget shows "2 of 11 done", Next, tasks, chores, free time and focus. The Your day sheet adds "No streak yet".
- **SCH-007**: with `data-theme` set to dark, the widget background goes from rgb(255,255,255) to rgb(23,24,26).
- **SCH-006**: the load-error banner belongs to the shell's sync pill (home map: Engine-only), so it is not on this page.

The P-1 "Not ported" list (SCH-087/088, SCH-024, the notification loop, the Saturday swap) still has no CEO entry in DECISIONS.md, as on 12-18.

**2. Correctness.**
- `node --test engines/schedule/test/*.test.js features/schedule/peek.test.js`: 86/86 pass.
- Breaks, made in a scratch copy at `/tmp/sv2b` and restored (`cmp` matches the repo):
  - `until` made exclusive: caught by round6 tests 1 and 2. On 12-18 this break went uncaught.
  - `freeWindows` event length changed from 45 to 30: caught by golden-core 37.
  - `blocksRange` with no ticks: caught by round6 test 3.
  - `blocksRange` with `< to`: **not caught** (see the smaller things above).
- Jobs on GitHub:
  - L: 35 jobs × 3 looks × 390/820/1440 × Larger, light and dark: all PASS.
  - S, M and banner: PASS. Wide and Tall at 820/1440: PASS.
  - The review job: FAIL (fail C).
  - The tool's real-tap count gives daily max 2.
- My own real clicks, counted by hand (`v2/taps.txt`, `sv2-taps2-*`, `sv2-ids*`), at 390 (touch) and 1440, are in the table below.
- Undo works on every change I made, and there were 0 JS errors in every run.

| Core job | Taps |
|---|---|
| tick a block | 1 (Undo is 1 more) |
| step to tomorrow / back | 1 / 1 |
| open the block and tick a linked task | 2 |
| Focus | 2 |
| open the block's link from the row | 1 |
| add an event | 2 |
| add a task | 3 |
| search and open | 2 |
| delete an event (via search at 390, where it isn't on screen) | 3 |
| find free time and fit a task | 3 |
| open a day from the week | 2 |
| Wide: hide a category / add to a day / open an item | 1 / 2 / 1 |
| Tall: tick a task / tick a chore | 1 / 1 |
| morning review behind missed blocks | 3 |

**3. Look.**
- ui-check PASS for L, S, M, W and T, light and dark, 3 looks, Larger text, and the long, big and empty runs (`sv2-long-*`). Only the review state fails (fail A).
- text13, targets and contrast: PASS everywhere. `buttons.js` on L and W, light and dark, at 390/1440: 0 below target.
- axe and keyboard: 0 violations, 0 unnamed stops, focus stays in the sheet and returns.
- Against the mockup (`mock-precision-1440.png`):
  - L, Wide and Tall now have the same layout and content.
  - The one compact card is not in the mockup, but it is a real state at 09:40 and is small.

**4. Words.** See fails E and F. Automations, Free time, the block sheet and the timeline now read well.

**5. Privacy and security.**
- No emails, weights or money in `features/schedule` or `engines/schedule`. The owners' first names appear only as live-code profile keys in `engines/schedule/test/golden-core.test.js:66,125,132`. They were there before, and are public in CLAUDE.md.
- No direct outside calls. Kinds are unchanged since 12-18.

**6. Speed.** See row 6 above. Hot paths at 5 years (12,485 records), phone ms:
- `day(today)` 39;
- `eventsAll` 8;
- `ticks` 7;
- `insightData` 45.

**7. rules-check** (`node tools/check/rules-check.js`, `v2/rules-check.txt`). Overall FAIL from other areas:
- Q-1: 1 failing test, "ten doors…entry page of at most 60 lines", not Schedule.
- P-9: diet files.

Schedule's own lines:
- R-1 `apps/schedule-v2.css` is missing from the sw.js precache (integration, as before).
- A-2 `apps/schedule.html 3238` lines (the original app, untouched by rule).
- S-1 `apps/schedule.html landing 274 KB, over x3.4` (the old page).
- P-1: 0 SCH ids lost.

## What I could not test
- A real phone and real touch (touch was emulated), VoiceOver, push with the app closed, and the native widgets.
- In the UI, that the Diet, Skin and Chores entries in their own apps get ticked. I saw only the toasts and the dev fakes.
- Offline use and sync on a real service worker, the Firestore rules emulator, and sharing enforced on the server.
- Tap latency (no Schedule scene in `taps.js`).
- That clip-check passes in the review state and after "Move" (it has no time option; fail A is from ui-check and my own measurement).
- CEO and owner sign-off, including the P-1 list.
