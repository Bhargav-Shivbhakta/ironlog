# Clock: fresh verification, round 2, 2026-12-18

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`. Checked the fix commit `6741315` against round 1 (`docs/reviews/clock-verify-2026-12-18.md`), then ran the full check again.
App code was not changed and nothing was committed. Evidence is in `/home/claude/work/review/clock2/`: remote ui-check logs in `ci/` (run `clock-v2-ui-mxseonvb`) and `ci2/` (run `clock-v2-dark-long-mxsfxcc5`), screenshots `*.png`, scripts in `scripts/`, and `rules-check.txt`.

## Verdict: FAIL

8 of the 9 round-1 fails are fixed, and #9 is fixed apart from four stale home-map rows. The goldens now catch both timer breaks, every jobs file passes on its default page, and there are 0 JS errors anywhere.
The verdict is FAIL for two reasons:
- The fix round added new clipped text: the automation titles in Settings, and the L header with the 12-hour clock on.
- In Daylight M, a running timer pushes every reminder out of view, so three daily M jobs can't be done there.

## Round-1 fails, re-checked

| # | Round 1 | Now | Evidence |
|---|---|---|---|
| 1 | Daylight M hides Timer/Focus 25; L hides "Focus on a block" | **Fixed as asked.** Footer `data-fit="1"`, so the buttons always show. In L, "Block or task" now sits next to Start focus. The M jobs pass in all 3 looks × 390/820/1440 × Larger on the default page. **But see new fail A.** | `ci/1.log`, `ci/2.log`; `dlM-390.png` |
| 2 | AUT-006 text | Fixed (`rules.js:8`). | `p1-settings.png` |
| 3 | Hint lines and paragraphs | Fixed. Settings shows names and modes, and the explanation sits behind an info button (checked: it opens and closes). More rows have no subtitles. The Sounds section is gone. The reminder sheet has no note. The only paragraph left is the push error after tapping Notifications (3 sentences, on purpose). | `p1-settings-info.png`, `p1-more.png`, `p2-alsheet.png` |
| 4 | "Alarms" in More/History/Settings | Fixed on every screen I opened. One string is left: the push body for a snoozed reminder still says **"Snoozed alarm."** (`engines/clock/push.js:26`). | grep of the user-facing strings |
| 5 | Clipped tabs, S line, More subtitle | Fixed. Tabs wrap and S shows "Tmrw 6:30". At 390 in 3 looks, normal and Larger text, my scan finds nothing truncated in L, S or More. **New clipping elsewhere, see fail B.** | `scripts/clip.js` output, `S-*-large.png` |
| 6 | "1 things", repeated time, 12-hour toast and chips | Fixed: "1 thing", "Ring test / 07:42" with no repeat, toast "Reminder set 7:00 AM", chips 6:00 AM to 7:30 AM. Still open: the History tile reads **"1 reminders"**. | `p5-hist1.png`, `p2-toast.png`, `p2-alsheet.png` |
| 7 | Timer goldens missed 2 breaks | Fixed. `tools/mutation/clock-break-proof.mjs`: 5/5 caught and restored. My own `floor→ceil` and `<=0 → < -5` breaks are now caught. | `scripts/mybreaks.mjs` |
| 8 | Jobs need `running=0`; W/T at 390 | Fixed. dev.html defaults `running` per size. README says W/T are laptop/tablet jobs (820/1440). All 7 jobs files PASS remotely. | `ci/summary.txt` |
| 9 | P-1 drops without a decision; home-map rows | Mostly fixed. DECISIONS 2026-12-18 (CTO) says CLK-001..003/008 move to the shell, so nothing is dropped. CLK-006 now points to S and M. Left over: CLK-001, 002, 007 and 011 still point to "Clock app: Sign-in, profile… (Setup)", although 011 and 007 are in Settings and 001/002 belong to the shell. The feature README still has an unticked "[ ] CEO sign-off" for these. | `docs/features/home-map-pledge-clock-checklist.md:68-77`, `features/clock/README.md:39` |

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| A | **Daylight M with a running timer shows no reminder row** (390 and 820, normal and Larger). Three daily jobs can't be done from M: turning a reminder off and Undo (core job 2, "M and L switches"), editing a reminder, and deleting one. From M the route becomes: tap the timer, then the Reminders tab in the sheet, then the switch. That is 3 taps against a daily limit of 2 (route read from the sheet's actions, not timed). Precision (210 px) and Almanac (217 px) show the timer, one reminder and the buttons. A running timer is an ordinary daily state, and the dev page draws it by default on W/T. My verdict on the builder's note: the core jobs **don't** hold in Daylight while a timer runs. | `ci2/6.log`: `M&running=1`, Daylight jobs FAIL(3/6) "element is not visible" ×4 runs; Precision/Almanac PASS(6). `dlM-390-running-1.png` (about 30 px left between the row and the buttons) | Either give Daylight M the 210 px that Precision uses (a kit size), or, when a timer runs in M, fold it into the footer (its Pause/time replaces the "Timer" button) so a reminder row fits. |
| B | **New clipped text with normal content.** (1) Settings automation titles are now one line with an ellipsis: "Wake reminder from tomorrow's first block" 350>282 and "Stop and Snooze on the lock screen" 293>282 at 390 in all 3 looks; with Larger text "Timer for a step that names a time" is cut too. The longer wording from fix #4 made this worse. (2) With the 12-hour clock on, the L header "Mon 14 Dec · London 7:40 AM" is cut at 390 (185>174 normal, 196>168 Larger). ui-check doesn't catch either one: Settings is behind 2 taps, and 12-hour is off on the dev page. | `scripts/clip.js` output; `p1-settings-info.png` ("Wake reminder from tomorrow's…") | (1) `features/clock/sheets2.js` settings: drop `class="ell"` on the title `<b>` and let `.rh` wrap (`white-space:normal`). (2) Let the L date line wrap to 2 lines, or leave out the home city's time when it equals the local time ("London 7:40" repeats the hero clock). |
| C | Small wording leftovers: "Snoozed alarm." (push body), "1 reminders" (History tile). | `push.js:26`; `p5-hist1.png` | "Snoozed." / "Reminder snoozed."; make the tile label singular when n = 1. |

Notes that are not fails:
- My extra engine breaks: `timers.left` with `ceil→floor` and `tripZone` with `date >= from → >` (the first day of a trip) are **not** caught (37/37 still pass). The timer display edge and the travel automation's first day have no test. Worth one case each.
- CLK-006: S shows the date in every look. M's new date line (`data-fit="20"`) is hidden at 390 in all 3 looks, and in Daylight at 1440 as well. It only shows on laptop Precision and Almanac. So the home map's "S and M" really means S on the phone.
- The Clock sheet's subtitle still says "Reminder tomorrow 6:30" (fine, not clipped).
- Only the Reminders tab in L opens the Clock sheet (Settings, More). On the other tabs it is the frame's "open" button. This is the same as round 1.
- The look at 1440 still matches the mockup (`new-1440.png`). S with a running timer leaves a large gap above Pause.

## Checks run

**1. Parity.** rules-check P-1: 1226 ids, 0 lost (5 unhomed are other apps' open CEO decisions). I proved these by real pointer clicks this round:
- CLK-011: the 12/24 h switch gives "7:40 AM", 12-hour chips and the toast.
- CLK-021/022: new reminder, 7:00 AM chip, Save, "Reminder set 7:00 AM".
- CLK-024: switch off and Undo.
- CLK-025: the ring sheet's Stop.
- CLK-040/041: 5-min timer, pause shows "4:57 paused", delete and Undo.
- CLK-100: stopwatch Start and Lap ("Lap 1 00:03.2").
- CLK-110..113: History shows 1 thing; delete one and Undo; Clear and Undo.
- CLK-015: the World list in the Clock sheet.
- CLK-007: Notifications explains itself when push isn't available.
- Settings: an automation's info button opens and closes it.

The remote jobs files also cover reminders, timers, focus, the stopwatch, world add/remove, the map pin, sleep, focus on a block, snooze and Wide/Tall.

**2. Correctness.**
- `node --test "engines/clock/test/*.test.js"`: 37/37.
- `tools/mutation/clock-break-proof.mjs`: 5/5 caught, restored.
- My own breaks: 3 of 5 caught (the two round-1 timer breaks, plus `presetOf` weekends). 2 missed (see notes). All files were restored, `git status engines/clock` is clean, and the goldens pass 37/37 again.
- 0 JS errors in every run. Tap counts match the README in Precision and Almanac. Daylight with a timer running does not (fail A).

**3. Look.**
- Remote ui-check, 3 looks × 390/820/1440 × Larger, all PASS (overlap, text13, targets, scroll, contrast, toast, jobs, js): M, L, S, sheets (7 jobs). W and T PASS at 820/1440. Ring PASS at 390/1440.
- Dark L and M PASS at 390/1440 × Larger.
- Long content: L `long=1&big=1` now runs and PASSes (round 1 crashed). M (timer running) and S PASS too. The only ellipsis warnings are on the test's 90-character names.
- Contrast: 0 low in every ui-check run (5–22 pairs per run).

**4. Words (U-10).** Fixed apart from fail C. Settings, More, the reminder sheet and History are now short and plain.

**5. Privacy and security.**
- No names, emails or health data in `features/clock` or `engines/clock` (grep; only a test assertion names the owners, to forbid them).
- `innerHTML` writes in `widget.js` take templates that escape user text (`esc()`).
- No AI or paid calls. Data kinds are unchanged since round 1.

**6. Speed.**
- 5-year hot paths (7,304 sessions, ×4 phone): minutesOn 3.2 ms, week 9.5 ms, streak 13.4 ms, byLabel 2.9 ms, csv 13.3 ms. `grove()` has been removed.
- `tools/release/build.js` still has no budget line for Clock (Clock is not in the build yet).
- `profile.js` and `taps.js` were not run, because Clock has no door.

**7. rules-check.** Overall FAIL from other apps (Q-1 passes: 1493/1493). For Clock:
- A-2: no Clock file is over 400 lines.
- U-2: `clock.css` drops from 5 to 2 hand-written values (rgba shadows on lines 21 and 22).
- K-5: the `widget.js` writes are escaped.
- C-1 (new code), O-1, R-1 cache bump and DATA all PASS. P-9 and K-2 hits are in other apps.

## What I could not test
- A real phone or browser with push, the native iPhone app, offline behaviour and sync.
- The Firestore rules emulator: this was not run this round.
- The 36/36 mockup-parity action script was not re-run.
- `buttons.js` in dark mode.
- Focus together (no rooms transport).
- Insights with real data.
- The 3-tap route in fail A is read from the sheet's actions; I did not click it through.
- CEO and owner sign-off.
