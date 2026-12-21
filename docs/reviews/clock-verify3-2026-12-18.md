# Clock: fresh verification, round 3 (run 2026-12-18 to 2026-12-21)

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`.
I checked the fix commits `06b3c06` and `592e912` against round 2 (`docs/reviews/clock-verify2-2026-12-18.md`), then ran the full check again.
I pulled at `6ef887a`: `git diff 592e912 origin/main` shows no change to `features/clock`, `engines/clock`, the clock jobs files, `core/` or the test tools, so the results below hold for main.
I did not change app code and did not commit anything.
Evidence is in `/home/claude/work/review/clock3/`:
- remote ui-check logs: `ci/` (run `clock-v3-ui-mxskk3g8`) and `ci2/` (run `clock-v3-edge-mxskk57k`)
- real-tap logs: `mjobs-running.txt`, `batch2.txt`, `clip.txt`, `clip-settings.txt`
- screenshots: `*.png`
- scripts: `scripts/` (`taps.js` makes one real mouse click per tap, at the control's centre, and refuses if the control is hidden, clipped or covered)
- `rules-check.txt`

## Verdict: FAIL

All three round-2 fails are fixed. With **one** running timer, Daylight M now does every reminder job in 2 taps or fewer, and a new timer takes 2 taps.
The verdict is FAIL for these reasons:
- The fix round broke rules-check P-1 (fail 1).
- Daylight M still hides the reminder row when two things run at once (fail 2).
- Clock's jobs files fail under the job tool's new real tap counter, and one weekly job really is 4 taps (fail 3).
- The new M footer is a layout change, and no approval of it is recorded (fail 4).

## Round-2 fails, re-checked

| # | Round 2 | Now | Evidence |
|---|---|---|---|
| A | Daylight M with a running timer has no reminder row | **Fixed for one timer.** The timer folds into the footer as pause, time, delete and "+" (New timer), so a reminder row fits. These pass with real taps in all 3 looks × 390/820 × normal and Larger (72 runs, 0 JS errors): reminder off 1 tap (+ Undo), edit 2 (tap the row, Save), delete 2 (+ Undo), **new timer 2 (+, Start: a 10-minute timer)**, pause and delete the folded timer 2, Focus 25 in 1. A chosen length is 3 taps (+, a chip, Start). **This does not hold when a focus session or a second timer is also running: see fail 2.** | `mjobs-running.txt`; `M-daylight-390-1-rest.png` |
| B | Clipped Settings titles; 12-hour L header | **Fixed.** Settings titles wrap, and nothing is clipped in 3 looks × normal and Larger at 390. The 12-hour L header "Mon 14 Dec · London 7:40 AM" wraps to 2 lines (36–38 px tall), with no clipping in any look. | `clip-settings.txt`, `clip.txt`, `set-settings.png` |
| C | "Snoozed alarm." and "1 reminders" | **Fixed.** `push.js:26` now says "Reminder snoozed." The History tiles take the singular when n = 1 (`sheets2.js:50`). I read this in the code only: History in the dev page has 0 entries. | diff `06b3c06` |
| — | Date line at 390 | **Fixed.** M's date line ("7:40 · Mon 14 Dec", "7:40 AM" with 12-hour on) shows at 390 in every look, normal and Larger, with and without a running timer. | `clip.txt` |
| — | Round-2 notes: timer-display and trip first-day breaks | **Fixed.** A new golden test covers both. `clock-break-proof.mjs` now catches 7 of 7 breaks. | below |

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **rules-check P-1 FAIL, caused by this fix round.** The home-map rows for CLK-001 and CLK-002 now say `Shell`, which is not an allowed home (`tools/check/rc-docs.js:46` allows Widget, Sheet, App, Automation, Engine-only, Retired, UNHOMED). Result: "CLK-001 unknown home: Shell FAIL" and the same for CLK-002. | `rules-check.txt:28-32`; `docs/features/home-map-pledge-clock-checklist.md:68-69` | Set the home to `Engine-only`, as CLK-003 and CLK-008 already have, and keep "The shell: sign-in (CTO 2026-12-18)" as the detail. |
| 2 | **Daylight M with a timer and a focus session, or with two timers, shows no reminder row** at 390 and 820. Then "Turn a reminder off" can't be done from M: my real tap reports NOT TAPPABLE in all 4 runs. Precision and Almanac still do it (2 or 3 taps, counting the setup taps). Starting a second timer from the "+" causes this straight away. | `batch2.txt` ("M: timer + focus running"); `grid-M390-larger.png` (panels 2 and 3) | In Daylight M, show at most one live row above the reminder (the focus row, or the second timer) and fold any others into "N more" in the Clock sheet. Or fold focus into the footer the same way as the timer. |
| 3 | **Jobs files vs the new real tap counter.** 11 of 15 remote ui-check runs FAIL on job counts only. overlap, text13, targets, scroll, contrast, toast and js all PASS. Three kinds of failure: **(a)** Undo and setup clicks now count ("Turn off and Undo" real 2 vs declared 1; "Pause a timer and delete it" real 5 vs 2). **(b)** Some jobs chain several jobs ("Focus: pause, +1, skip, end" 5; "Stopwatch: tab, Start, Lap, Stop, Reset" 5; "Pause and resume focus (S)" 3, daily). **(c)** One real breach: "World map: open, place a pin, add the city" is a single **weekly** job of **4 taps** (max 3). | `ci/1-4.log`, `ci2/1-5.log`; `tools/test/lib/taps.js` | (a) Mark Undo and setup steps `"setup": true`. (b) Split the chains into one job per control. (c) Cut the map route to 3 taps (for example, open the map straight from World time's search, or make the pin tap add the city with Undo), or get a decision that it is a once-only setup job (`"once": true`). |
| 4 | **M's footer layout changed without a recorded OK.** The mockup draws a running timer as a row in M (`design/widgets/clock.html:1022`). The fix puts it in the footer as icon buttons, with a new "+" button. I suggested this in round 2, but the standing rule needs a mockup and Bhargav's OK. I found no OK in DECISIONS, SIGNOFF or MEMORY. The folded timer also loses its name: the footer shows only "44:56". The name is in the aria-label only. | `views.js:78`; `M-daylight-390-0-rest.png` | Show Bhargav the before and after (`grid-M390-larger.png`) and record the OK. Give the folded time a short name ("Pasta 44:56"), or show the name when there is room. |

Notes that are not fails:
- My own engine breaks: 2 of 4 caught (`relText` hour carry, history cap). 2 were missed, both in `sleep.js`: the bedtime nudge sign (`toMin(bed) - windDownMin` → `+`), and the upper limit of `night()` (16 → 24 hours). The goldens don't check the wind-down nudge time or the night range. One case each would close this.
- The parity actions that my own selectors missed (the stopwatch tab, the quick-timer chip) are covered by the remote L jobs. Those ran with real clicks and failed only on tap counts.
- L at 820 shows 3 reminders in Daylight and 4 in Precision and Almanac. Nothing is clipped, and it looks like the mockup (`grid-L820.png`).
- One local batch (`clip.txt`, 30 short page loads) ran without `lock.sh` by mistake. Every other local browser run used the lock. That batch only measured clipping; no layout verdict rests on it alone, because the remote runs cover the same pages.

## Checks run

**1. Parity.**
- rules-check P-1: 1226 ids, 1226 rows. 2 FAIL (CLK-001 and 002: fail 1) and 5 UNHOMED (other apps, waiting for the CEO).
- Proved with real taps this round:
  - CLK-024: switch off and Undo.
  - CLK-021/022: reminder edit, Save, delete and Undo.
  - CLK-020/021: a new reminder from a time chip, then Save.
  - CLK-040/041/013: new timer, pause, delete, countdown on M.
  - CLK-060/061: the 50-minute preset, then Start.
  - CLK-062: pause and resume, then skip to the break and end.
  - CLK-015/080: the World time sheet.
  - CLK-006: the date line on M.
  - CLK-011: 12-hour mode (`h12=1`).
  - CLK-007: the Settings sheet and its Notifications row.
- The remote jobs also cover the stopwatch, world add and remove, the map, sleep, focus on a block, ring Stop and Snooze, and Wide and Tall.

**2. Correctness.**
- `node --test "engines/clock/test/*.test.js"`: 38/38 pass.
- `tools/mutation/clock-break-proof.mjs`: 7/7 caught and restored.
- Own breaks: 2 of 4 caught (see notes). Every file was restored, and `git status engines/clock features/clock` is clean.
- 0 JS errors in every run, local and remote.
- I counted taps with my own real clicks (above); the tool's counter is still changing.

**3. Look.**
- Remote ui-check, 3 looks × 390/820/1440 × Larger, for M, L, S and sheets: overlap, text13, targets, scroll, contrast and js PASS on every row. Only the jobs counts fail (fail 3).
- W and T PASS at 820 and 1440. Ring PASS at 390 and 1440.
- Dark L, and dark M with a running timer: PASS apart from job counts.
- Long content: L, M with a running timer, and S all PASS. The overlap WARNs come from the test's 90-character names.
- Contrast: 0 low (5–19 pairs per run).
- 1440 still matches the mockup (`L1440-rest.png`).

**4. Words (U-10).** Fixed, apart from the unnamed folded timer (fail 4).

**5. Privacy and security.**
- No names, emails or health data in `features/clock` or `engines/clock`.
- No `fetch`, keys or AI calls.
- `widget.js` writes are escaped, as in round 2.

**6. Speed.**
- 5-year hot paths (7,304 sessions, phone ×4): minutesOn 6.5 ms, week 11.7 ms, streak 35.3 ms, byLabel 1.8 ms, csv 20.3 ms.
- `tools/release/build.js` still has no budget line for Clock (Clock is not in the build).
- profile.js and taps.js were not run: Clock has no door.

**7. rules-check.** Overall FAIL. For Clock:
- P-1 FAIL (fail 1).
- Q-1: 1542 of 1543 pass. The one failure is `doors/doors.test.js` "ten doors", which is not a Clock file.
- A-2: no Clock file is over 400 lines (largest `widget.js` 143).
- `clock.css` has 0 hand-written colour values left: the shadows now use `--shadow-1`.
- C-1 new code PASS. O-1 PASS. DATA PASS.

## What I could not test
- A real phone, Safari, real push, the native iPhone app, offline behaviour and sync.
- The Firestore rules emulator, which was not run.
- The 36/36 mockup-parity action script, which was not re-run.
- History with exactly one entry in the browser: the singular wording was checked in code only.
- Focus together, which has no rooms transport.
- Insights with real data.
- CEO and owner sign-off, including the M footer layout (fail 4).
