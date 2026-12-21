# Clock: fresh verification, round 4 (2026-12-21)

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`.
First I checked fix commit `4dc3769` against round 3 (`docs/reviews/clock-verify3-2026-12-18.md`), then ran the full check again.
The CEO's OK of 2026-12-21 (DECISIONS, top) covers the M footer and the map tap that adds at once with Undo, so neither counts as an unapproved change.
I did not change app code and did not commit anything.

Evidence is in `/home/claude/work/review/clock4/`:
- remote ui-check logs: `ci/clock-v4-{a,b,c,d,edge}-*/`
- my real-tap logs: `batch.txt` and `batch2.txt`
- screenshots: `*.png` (`grid-M.png` puts the M footer cases side by side)
- scripts: `scripts/` (`taps.js` makes one real mouse click per tap, at the control's centre, and refuses a control that is hidden, clipped or covered)
- `rules-check.txt`

## Verdict: PASS

All four round-3 fails are fixed. Every remote ui-check row passes. Every core job I ran with real clicks stays within its tap limit and has Undo where it should. There were 0 JS errors.
Under the verdict, six notes are left. None of them blocks the release.

## Round-3 fails, re-checked

| # | Round 3 | Now | Evidence |
|---|---|---|---|
| 1 | rules-check P-1: CLK-001/002 had the home `Shell` | **Fixed.** Both rows now say `Engine-only`. P-1 is a WARN with 1226 ids and 1226 rows, 0 lost. The WARN is the 5 UNHOMED ids of other apps that wait for the CEO. | `rules-check.txt:25`; `home-map-pledge-clock-checklist.md:68-69` |
| 2 | Daylight M with a timer and a focus, or two timers, had no reminder row | **Fixed.** Two or more running things fold into one "2 running" chip plus "+", so the reminder row stays. I tested "turn a reminder off" with real taps in 3 looks × 390/820 × normal and Larger, with both timer + focus and two timers: **1 tap** (+ Undo), 24 of 24 runs DONE. | `batch.txt` (first 24 runs); `grid-M.png` panel 2 |
| 3 | Jobs files failed under the real tap counter; the map took 4 taps | **Fixed.** Setup and Undo steps are now marked, and the chained jobs are split. 216 remote rows: 0 jobs FAIL. The map is World → Map → tap the map = **3 taps** (weekly limit 3). The tap adds the nearest city, a toast says "Added", and Undo works. I did this myself in Daylight and Almanac at 390, Larger text. | `ci/clock-v4-c-*/1.log`; `batch.txt` "map"; `map-*-added.png` |
| 4 | M footer had no OK, and the folded timer had no name | **Fixed.** The CEO gave the OK on 2026-12-21. The footer now shows the name: "Laundry · 44:57", and focus shows "Deep work · 25:00". | `views.js:79-84`; `M1-rest.png`, `MFo-focus.png` |

## Notes (not fails)

| What | Evidence | Smallest fix |
|---|---|---|
| **The golden tests miss 2 of my 3 engine breaks.** They catch "a one-time alarm stays on after it rings". They miss "a skipped day still rings" (`alarms.js:20`, the skip check removed) and "tomorrow and yesterday swapped" (`cities.js:35`). | `scripts/mybreaks.mjs`; files restored, `git status` clean | Add one golden case for each. |
| **With 2 things running, pausing a timer from M takes 3 taps:** "2 running", then the Timers tab, then Pause. The sheet opens on the Focus tab. The jobs file does not mark pausing a timer as daily, so this is within the weekly limit of 3. | `batch2.txt` "M2b"; `M2-sheet.png` | Open the Clock sheet on the tab of the newest running item, or list everything that runs at the top of the sheet. |
| **The folded name gets cut in Larger text, in 12-hour mode and in Almanac:** "Laun… · 44:56". A long name shows only "L.." (ui-check overlap WARN "ellipsis Laundry 58>46"). The full name is in the aria-label. | `grid-M.png` panels 3-4; `ci/clock-v4-edge-*/1.log`, `4.log` | Acceptable as it is. Or drop the "·" and let the time shrink first. |
| **Dead code with a build warning.** `engine.js:59` has `TM.dur ? '' : ''`, and `timers.js` has no `dur` export, so esbuild warns "import-is-undefined". It does nothing harmful. | `node tools/release/build.js` | Pass `''` and remove `TM.dur`. |
| **Clock's widget first paint is 38.1 KB gzip, against a budget of 8 KB per widget** (30.1 KB over). It is within its recorded debt, so the build does not fail. Clock is the only widget in the table that is not a peek. | build table | Lazy-load the sheets and Settings code. Track it in S-1. |
| **rules-check overall FAIL comes from other apps' files.** Q-1: 1551 of 1552 tests pass; the one failure is the Training "golden edits" test. R-1: the 8 missing precache entries are other apps' `-v2.css` files. The rest is existing debt with a baseline. | `rules-check.txt:15-24,137-140` | Not Clock. |

## Checks run

**1. Parity.** These 10 groups of feature ids work with my own real taps, at 390 in Daylight and Precision (normal and Larger text):

| Feature ids | What I did |
|---|---|
| CLK-024 | Switch off, then Undo (24 runs) |
| CLK-021, CLK-022 | New reminder and Save (2 taps); edit, delete and Undo (2 taps + Undo) |
| CLK-040 | Timers tab, then 10 min (2 taps) |
| CLK-041, CLK-042, CLK-013 | Pause and delete from the M footer (2 taps + Undo); countdown live on M |
| CLK-060, CLK-061 | Focus tab, the 50 preset, Start (3 taps, weekly) |
| CLK-014, CLK-062 | From the M footer: Focus, pause, resume, end (1 tap each) |
| CLK-100, CLK-101 | Stopwatch tab, then Start, Lap, Stop, Reset (1 tap each) |
| CLK-082 | Map tap adds the city with Undo |
| CLK-025 | Ringing: Stop, and Snooze (1 tap each) |
| CLK-006 | The date line on M |

The remote jobs also cover world add and remove, Settings, sleep, focus on a block, 12-hour mode, Wide and Tall.

**2. Correctness.**
- Goldens: `node --test "engines/clock/test/*.test.js"` 39/39 pass locally. On GitHub, the goldens plus `taps.test.js` give 48/48.
- `tools/mutation/clock-break-proof.mjs`: 10 of 10 caught and restored. That now includes the 2 sleep breaks that round 3 missed.
- My own breaks: 1 of 3 caught (see notes).
- 0 JS errors in every local and remote run.
- Core jobs, counted with my real clicks:
  - Daily: reminder off 1, quick timer 2, Focus start 1, focus pause/resume/end 1, ring Stop/Snooze 1, new timer from "+" 2.
  - Weekly: edit or delete a reminder 2, focus preset 3, map 3.

**3. Look.**
- Remote ui-check on GitHub, 15 commands and 216 rows: M, M running, S, L, sheets, W, T, ring, 12-hour, dark L and dark M, and long content for L, M and S. Looks × 390/820/1440 × normal and Larger.
- Results: overlap, text13, targets, scroll, contrast, toast, jobs and js are 0 FAIL. Contrast 0 low (9–19 pairs per row). The only overlap WARNs are the 3 name ellipses above.
- At 1440, L still matches the mockup. The M footer is the CEO-approved fold.

**4. Words (U-10).** The words are short and plain: "2 running", "Reminder off", "Added", "Undone", "Focus started". I found no jargon and no hint text under options.

**5. Privacy and security.**
- I found no names, emails or health data in `features/clock` or `engines/clock`. `units.test.js:78` guards this too.
- No `fetch`, keys or AI calls.
- The new footer chip escapes the name (`esc(name)`, `views.js:79`).

**6. Speed.**
- 5-year hot paths (×4 phone): minutesOn 2.6 ms, week 12.8, streak 31.4, byLabel 12.0, csv 15.8.
- Build budget line: 38.1 KB (see notes).
- I did not run profile.js or taps.js because Clock has no door.

**7. rules-check** (overall FAIL from other apps):
- Clock lines: P-1 WARN (other apps' UNHOMED only).
- A-2 new and grown files PASS: no Clock file is over 400 lines.
- C-1 new code PASS, O-1 PASS, DATA PASS, R-1 cache bump PASS.
- No Clock file is in the P-9, K-2 or R-1-missing lists.
- `apps/clock.html` (the old app) is only in the debt lists K-6 and S-1.

## What I could not test
- A real phone, Safari, real push, the native app, offline behaviour and sync.
- The Firestore rules emulator.
- The 36/36 mockup-parity action script, which I did not re-run.
- History with real entries.
- Focus together.
- Insights with real data.
- Process notes:
  - The first big remote batch hit GitHub's 60-minute job limit and was cancelled, so I split it into 4 batches, and those all passed.
  - The remote snapshot also carried other agents' uncommitted test-tool changes, for example the new `tools/test/lib/taps.js`, which is the real tap counter.
