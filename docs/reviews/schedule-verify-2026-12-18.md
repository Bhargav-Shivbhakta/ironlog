# Schedule: fresh verification, 2026-12-18

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`. I did not change app code and did not commit anything.
Evidence is in `/home/claude/work/review/schedule/`: the GitHub runs `schv-*/` (summary.txt, n.log, shots/), my own runs (`ids.txt`, `shows.txt`, `hold.txt`, `drag-local.txt`, `hotpaths*.txt`, `rules-check.txt`, `build.txt`, `engine-tests.txt`) and my scripts in `scripts/`.
Layout verdicts come only from GitHub runs, which use real fonts. Local runs went through `tools/ci/lock.sh` and were used for clicks only. I checked every CI summary's `request:` line after the submit-tool fix, and all of them match their own name and commands.

## Verdict: FAIL

The engine and the plumbing are strong: 83/83 tests pass, the goldens bite, there are 0 JS errors, every ui-check run passes in light and dark at 820/1440 (and L at 390), and axe, keyboard, buttons and contrast all pass. The verdict is FAIL for three reasons:
- the widgets at rest no longer look like the approved mockup, and normal content gets cut off;
- the Automations sheet shows "undefined" six times;
- there are U-10 word problems.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **At rest, L, Wide and Tall don't match the mockup, and content is cut mid-line.** On the sample day (09:40), two banners ("Study session missed" and "Your day … Looks right?") take about 60% of the widget. On L at 390 you see one row, and the "now" row (Deep work) is cut in half. On L at 1440 the "2 of 9 done" progress bar is gone and the summary line "2 tasks · 3 chores left" is cut in half. Wide at 1440 shows 1 item per day, with the 2nd cut and no + per day; the mockup shows 3 items plus a + per day. On Tall, the Tasks list is cut behind the summary line. ui-check only reports these as "clipped container" warnings, so they pass. | GitHub `schv-shots-*/shots/new-L-precision-390-light.png`, `new-L-precision-1440-light.png`, `new-W-daylight-1440-dark.png`, `new-T-precision-1440-light.png` against `mock-precision-1440.png`. ui-check warns `clipped Study session missedMove to … 364>354` (`schv-l-*/1.log`, `schv-smwt-*/3.log`) | Show at most one banner at a time, as one compact line (title plus one button; "Your day" goes behind the summary line). Fit whole rows only (Wide already does this for its items), so no row or summary line is ever cut. Check against the mockup at 390 and 1440 with the banners on. |
| 2 | **Automations › "Shown in your day" shows "undefined" six times.** The switches' screen-reader names are "Show undefined". The hint lines are also matched to the wrong rules: the engine's AUT-018 is "Timed tasks" but its hint says "Shows your workouts", and AUT-019 to AUT-022 are each one rule off. | `shows.txt`; `sheet-am2-L-precision-390-dark.png`. `features/schedule/sheets2.js:106` uses `x.label`, but `engines/schedule/rules.js:9-16` (SHOWS) has `title`. The `WHAT` map at `sheets2.js:101` doesn't match SHOWS. | Use `x.title` on line 106. Drop the `WHAT` hints for the shows (see #3), or rebuild them from `SHOWS[].about`. Add a job that opens Automations and expects "Workout from your Training plan". |
| 3 | **U-10: a hint line under every option, and paragraphs.** Each of the 10 rules has a second line that repeats its title ("Skin steps tick their skin block / Skin steps tick their block", "Ticking a block ticks what is linked to it" twice). Settings rows have hints ("For the free-time finder", "Do it, Ask me or Off"). Free time ends with 2 sentences (18 words). The empty block sheet says "Nothing is linked to this block yet. Link tasks, chores, skin steps or meals to it in the routine." The timeline help has 3 sentences. Insights' subtitle "Plain advice first, numbers under Why?" talks about the design, not to the user. The banner says "Your day" and then "Your day: …". | `ids.txt`, `shows.txt`; `features/schedule/sheets2.js:101` (`WHAT`), `:141` (settings rows); `grep "Ranked against\|Nothing is linked\|Hold a block" features/schedule/*.js` | Show only the name and the mode or switch. Keep one line of at most 12 words per sheet ("Fit a task into an open slot."). Remove the Insights subtitle and the repeated "Your day:". |
| 4 | **Wrong items under the wrong block on the dev page, so jobs pass on wrong data.** Each linked item sits one block too early: Deep work shows the lunch meal, Study session shows Deep work's tasks, "Gym, push day" shows "3 chores", "Tidy up" shows "560 kcal planned", and "Dinner" shows "0 of 2 steps". The mockup has them on Deep work, Lunch, Tidy up, Dinner and Wind down. This is dev data, not engine logic (real links go by id), but jobs 5 and 6 and the Tall jobs are proving the wrong pictures. | `shows.txt`, `ids.txt` (SCH-044), `new-T-precision-1440-light.png`; `features/schedule/dev.js` uses fixed `wk[3]`, `wk[4]` and `wk[6]` indexes after a Study session block was added to `sample.js:7` | Link by block title in `dev.js` (find the block named "Deep work" and so on), not by index. Make the jobs expect the mockup's pairs ("Lentil soup" under Lunch). |
| 5 | **Wide and Tall jobs fail at 390 in every look, light and dark.** At phone width those sizes draw as L, so Wide 2-6 and Tall 1-4 time out. That matches the Clock finding. | `schv-smwt-*/3.log`, `4.log`; `schv-dark-rest-*/3.log`, `4.log` (820/1440 PASS) | Run the Wide/Tall jobs at 820/1440 only, and say in the README that they are laptop-only. Prove the same jobs on L at 390 instead. The README's "390/820/1440" claim is wrong today. |
| 6 | **Speed is over budget.** The Schedule door (dist, seed=0) is 216 KB gzip against the 80 KB limit. The worst long task is 70 ms cold and warm (limit 50). With sample data and no build it is 1.87 s cold (limit 1.5 s). Insights computed at 5 years of data take 415 ms on the phone profile (limit 100). One file is missing (404) in the built Schedule door. Cold ready is 1.03 s and warm 0.21 s (both pass). | `schv-perf2-*/1.log`, `3.log` (flags `BYTES LONGTASK 404:1`, `COLD>1.5s`); `hotpaths2.txt` (`insightData` node 103.7 ms x4) | Cache the per-day reads inside `engines/schedule/insights.js` `insightData` (28 `day()` calls), or read the 4-week window once. Find the 404 (`profile.js --json` `missing`; my capture printed nothing). The bytes are mostly the shared shell (Pledge is 183 KB on the same run), so the shell owner has to fix those. |
| 7 | **The press-and-hold drag check is flaky.** `drag-check.js`'s last check ("press and hold, then drag, lifts and moves the block") failed 2 of 3 times on GitHub and 1 of 1 locally. The same gesture on a fresh page in my own probe lifted the block and moved it ("Deep work moved to 09:50"). So the feature works on a fresh page, but the check that proves it can't be trusted after the 50 swipes. | `schv-perf-*/5.log` FAIL, `schv-perf2-*/4.log` PASS, `5.log` FAIL; `drag-local.txt`; `hold.txt` | Reload the page (or close and reopen the timeline) before the hold test, and wait for `.tl-it.lifted` instead of a fixed 480 ms. The README marks must-pass 11 as passed, so re-run it after the fix. |
| 8 | **Smaller things.** A Budget item in the day shows the raw source id "budget" as its subtitle. In dark, the dot on the Events category chip sits on a violet fill and can't be seen. | `new-T-precision-1440-light.png` ("Internet bill due / budget"); `new-W-daylight-1440-dark.png` | Use the source's `label`. Give the selected chip's dot a ring, or use the chip's text colour for it. |

The P-1 list needs the owner's word. The README's "Not ported" list (SCH-087/088 chore list in Schedule, SCH-024 panel memory, the notification loop, the owners' Saturday swap) has no CEO entry in DECISIONS.md (`grep -n "SCH-\|Schedule" docs/DECISIONS.md` finds none). rules-check P-1 is still 0 lost, because the home map gives each of them a row. SCH-024 is marked "[CEO? Y: drop folding?]". Someone has to ask the CEO and log the answer.

## Checks run

**1. Parity.** rules-check P-1 gives 0 lost or homeless ids, and all 64 SCH rows are in `home-map-schedule-calendar.md`. I picked 10 ids at random (seed 20261218) and proved each with real clicks at 1440 and 390 (`ids.txt`), with 0 JS errors:
- **SCH-001** (whose schedule): the shell owns it. DECISIONS 2026-12-18 moved "who is this" to the shell for every app; not on the dev page.
- **SCH-003/123**: Insights sheet with "Last 7 days" and time by category.
- **SCH-043**: the Settings switch "Study blocks count as open time" toggles. Free time then shows a different result.
- **SCH-044**: the block sheet opens with Mark done, Open To-Do, Focus, Skip, time buttons and linked items (wrong pairing, see fail #4).
- **SCH-060/063**: Routine sheet with Mon-Sun tabs and 11 blocks; the edit sheet has Name, Starts, Ends, Link and Links to.
- **SCH-068**: legacy migration. `migrateOld({MonWed,…})` maps to Monday and Wednesday (node), and it is covered by the golden test.
- **SCH-100/101**: they live in Automations as AUT-019 "Workout from your Training plan" and AUT-020 "Grocery trip", but these rows show "undefined" (fail #2). The fixed grocery weekday picker from the old app is now Grocery's planned trip day. No CEO note was found for that change.
- **SCH-120**: Free time, then "Fit it in" gives the toast "Call the plumber fitted in at 11:00" with Undo.
- **SCH-141**: the reminder plan gives "Dentist at 16:00" at 15:45 and none in quiet hours or for done items (node). The banner shows on `banner=1`.

**2. Correctness.**
- `node --test engines/schedule/test/*.test.js features/schedule/peek.test.js`: 83/83 pass.
- My own breaks, made in a scratch copy (`/tmp/schedbreak`), never in the repo:
  - `currentIndex` with `<=` changed to `<`: caught by golden test 18.
  - `rankTasks` estimate default changed from 30 to 60: caught by golden test 20.
  - `eventOccursOn` with the `until` day made exclusive: **not caught by the goldens**. The other test files couldn't load in that first copy, so I don't know whether they catch it. A repeat run in a full copy was blocked by the environment's safety check (it included `rm -rf` of the scratch folder), so I could not finish it.
- Jobs on GitHub:
  - L: 34/34 in 3 looks × 390/820/1440 × Larger, light and dark.
  - S: 4/4 and M: 5/5 everywhere.
  - Wide: 7/7 and Tall: 5/5 at 820/1440 (390 fails, see fail #5).
  - Banner: 2/2.
  - Taps: daily ≤ 2, weekly ≤ 3, as the jobs declare. Undo works.
  - 0 JS errors in every run.

**3. Look.**
- ui-check RESULT PASS for L, S, M, the banner page and all long-content runs (L `long`, `big`, `empty`; W and T `long+big`; S and M `long`; dark L `long+big`). This holds in light and dark (dark set with `data-theme="dark"` on the dev page in the runner only), 3 looks, 390/820/1440, normal and Larger text.
- text13, targets and contrast: PASS everywhere. That is 0 low by real pixels, in dark too.
- `buttons.js` on L and W, light and dark, 3 looks, 390/1440, 5 states: 930 measurements, 0 below target.
- `a11y-check.js` (axe plus keyboard), 390/1440 × 3 looks: 0 violations, 0 unnamed stops, focus trapped and returned.
- The "undefined" switch names in fail #2 are not on the tested page, which is why axe passed.
- Mockup comparison: see fail #1. The sheets (block, add, menu, settings, insights, week) look clean in light and dark.

**4. Words.** See fails #2, #3 and #8.

**5. Privacy and security.**
- No owner names, emails or private data in `features/schedule` or `engines/schedule`. The only hit is the live function name `buildBhargavSaturday`, quoted in `engines/schedule/test/golden-core.test.js:57` as a lookup key.
- Kinds: `routines`, `blockDone` and `scheduleCategories` are U/S (follow the share level), `busySlots` is owner+grantee (`data/kinds.js`).
- No direct outside calls. Maps go through the server callable `mapsRoute`, and AI is off until the server task exists.
- K-5 flags 1 write in `features/schedule/widget.js`. The templates go through `esc()`.

**6. Speed.**
- Build budget: Schedule's first paint (peek) is 4.4 KB gz, under the 8 KB budget.
- Own code: features 42 KB gz, engine 57 KB gz.
- Door numbers: see fail #6.
- Hot paths at 5 years (12,485 records), phone ms:
  - `day(today)` 20 ms (13 reads), `eventsAll` 6 ms, `ticks` 6 ms, `freeWindows` 14 ms;
  - search 5-9 ms per keystroke;
  - a 7-day view 95-98 ms (close to the limit);
  - `insightData` 415 ms (OVER).
- `taps.js` has no Schedule scene, so tap feedback for Schedule was not measured.

**7. rules-check** (`node tools/check/rules-check.js`). Overall FAIL, from other apps and vendor files. Schedule's own lines:
- U-2: `engines/schedule/extras.js` 8 hex (the palette for your own categories), `features/schedule/schedule.css` 5 (lines 5, 130, 199), `engines/schedule/categories.js` 1.
- K-5: `features/schedule/widget.js` has 12 HTML writes, 1 flagged (escaped).
- C-1 duplicates: shared names only (`dayList`, `dayHead`, `longDate`, `toggle`, `pill`…).
- R-1 still lists the missing `apps/schedule-v2.css` (integration).
- A-2 and C-1 (toISOString) failures are in `vendor/firebase`, not Schedule.

## What I could not test
- A real phone and real touch (all touch was emulated), VoiceOver, push with the app closed, and the native widgets.
- The third deliberate break in a full scratch copy (blocked by the environment's safety check, see above).
- Tap latency for Schedule (no `taps.js` scene), offline use and sync on a real service worker, and the Firestore rules emulator (not run in this review).
- Cross-app links with the real other apps (fakes only), sharing enforced on the server, and Insights with real data.
- The name of the 404 file in the built door.
- The repeat L runs I split by look (`schv-l-*` and `schv-dl-*` per look) were still running when I wrote this. The full L runs had already passed, so they change nothing.
- CEO and owner sign-off.
