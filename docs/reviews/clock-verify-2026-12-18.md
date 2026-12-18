# Clock: fresh verification, 2026-12-18

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`. App code was not changed and nothing was committed.
Evidence is in `/home/claude/work/review/clock/` (ui-check logs `ui-*.txt`, screenshots `*.png`, scripts under `scripts/`, `rules-check.txt`, `hotpaths.txt`).

## Verdict: FAIL

The engine is solid: the goldens catch real breaks, focus and stopwatch survive a reload, and there are 0 JS errors. The verdict is FAIL because of one daily job that breaks in one look, screens that break U-10, and clipped labels.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Daylight look, M widget at 390 and 820:** the whole footer (Timer, Focus 25) is hidden, which leaves an empty gap. The daily job "Start focus from M, 1 tap" can't be done there. The same cause hides "Focus on a block or task" on L's Focus tab (Daylight, 390). | `ui-M.txt`: Daylight 390/820 jobs FAIL(2/6) "element is not visible" (Precision and Almanac PASS). `m-daylight-390-large.png`, `dl-L-focus-390.png`. Trace: `.wfoot fit-hide` 0x0. | `features/clock/views.js:78`: the footer has `data-fit="8"`, which is above the first reminder row (7), so `fit.js` hides the footer first. Give the footer the lowest priority (for example `data-fit="1"`) and keep "Focus on…" in L the same way, or give Daylight M the height it needs. |
| 2 | U-10: the Settings screen shows the internal id "(the row of AUT-006 that Clock owns)". | `p5-settings2.png`; `engines/clock/rules.js:8` | Remove the parenthesis. |
| 3 | U-10: every automation and every More row has a hint line under it. Settings opens with a 3-line paragraph in the header, a status line and a 3-line info paragraph. "More sounds arrive when licensed audio is added. Until then every sound is made by the app itself." is internal talk. The reminder sheet's note has 20 words in 2 sentences. | `p1-settings-h24.png`, `p5-settings3.png`, `p5-settings4.png`, `p4-more.png`, `p1-alarm-sheet.png`; `features/clock/sheets2.js:24` (`<small>${r.about}`) | Show the name and the mode only, with the "about" text behind an info tap. Keep one line of at most 12 words in the sheet header ("Rings while Home Hub is open."). Drop the sounds paragraph. |
| 4 | Honest naming is broken: while the UI says "Reminder", the More, History and Settings screens still say "Alarms" ("Alarms, timers and focus that happened", "Nothing yet. Alarms, timers…", "Alarms follow your trip", "Skip alarms on days off", "Wake alarm from…"). | `p4-more.png`, `p6-history.png`, `p5-settings3.png` | Use `E.honest().noun` and `plural` in these strings and in the rule titles. |
| 5 | Clipped text with normal content. The L tab labels "Reminders" and "Stopwatch" are cut off at 390 with Larger text in all 3 looks (also on W and T, and in dark). The More row "Wake from tomorrow's first block, bedtime …" is cut at 390 with normal text. S shows "Reminder tomorrow 6:30" (153>139 px) cut at 390 in every look. | `ui-L.txt`, `ui-W.txt`, `ui-T.txt`, `ui-Ldark.txt` warns "ellipsis Reminders/Stopwatch 79>77"; `ui-r0-clock-s.txt`; `p4-more.png` | Let the tabs wrap or shrink (or label them "Remind"), let the More subtitles wrap (or remove them, see #3), and use "Tmrw 6:30" on S at phone width. |
| 6 | Wording bugs: "1 things" in History; a history row reads "Ring test 07:42 · 07:42"; with the 12-hour clock on, the toast still says "Reminder set 07:00" and the alarm sheet's chips say 6:00/6:30/7:00/7:30. | `p6-history.png`, run `p1`, `p2` | Make "thing" plural only when n ≠ 1; drop the repeated time; format toasts and chips with `v.disp`. |
| 7 | Some timer bugs would get past the timer golden: `timers.fromLive` with `floor→ceil` and with `r <= 0 → r < -5` still passes 10/10. The test only uses whole-second elapsed times and rarely hits the edge around 0. | My own breaks; see "Correctness" below | Add sub-second `startedAt` values and cases where `remainingAtStart - elapsed` lands in -5…+1. |
| 8 | Two jobs need the wrong page. `clock-s.json`, `clock-l.json` and `clock-sheets.json` only pass with `&running=0`, and the README's run line doesn't say so. On the default page they fail (S 3/4, L 1/9, sheets 4/7, in every look and width). The W and T jobs fail at 390 because those sizes draw as L on the phone, so on a phone "focus minutes vs goal" and "world list at a glance" aren't 0 taps from W or T. | `ui-S.txt`, `ui-L.txt`, `ui-sheets.txt`, `ui-W.txt`, `ui-T.txt` against the `ui-r0-*.txt` runs (S PASS, L PASS, sheets 1 FAIL = fail #1) | Put `running=0` in the README and the jobs, and say plainly which jobs are laptop-only. Show the focus meter on phone L, or count the taps honestly. |
| 9 | P-1: the README lists CLK-001, 002, 003 and 008 as "Not carried", but no CEO decision for them is in DECISIONS.md. The home map points CLK-001, 002, 007 and 011 to "Clock app: Setup". CLK-006 (date on S and M) isn't on S or M: only L, W and T show the date. | `grep CLK-00 docs/DECISIONS.md` finds nothing; `new-1440.png` | Get the CEO's yes on the drops, then fix the home-map rows (CLK-006 to L/W/T, CLK-011 to Settings). |

Notes that are not fails:
- Look (U-9). The new widgets look like the mockup (`mock-1440.png` against `new-1440.png`): same hero time, world rows, focus meter, tabs and toggles. Some sizes leave large empty areas: the S gap between the text and Focus 25, empty space at the bottom of M and L, and roughly the bottom third of Tall empty at 1440. The mockup fills them.
- `engines/clock/focuslog.js` `grove()` takes 613 ms in node (about 2.5 s on the phone profile) with 5 years of data, because `deviceZone()` is evaluated for every session. Nothing calls it today. Pass the zone once before anything uses it.

## Checks run

**1. Parity.** All 50 feature ids of `docs/features/clock.md` have a row in the home map (rules-check P-1: 0 lost). I picked these at random and proved each with real clicks:
- CLK-011: 12/24 h switch. The widget changes to "7:40 AM".
- CLK-021 and 022: new reminder, Weekends preset ("Rings Sat at 7:00, then weekends"), Save, Undo.
- CLK-023: tone (Gentle bells ticked).
- CLK-024: switch and Undo (M job, Precision and Almanac).
- CLK-025: ringing sheet Stop, then Snooze 9 min and it rings again.
- CLK-041: 5-min timer, pause shows "4:59 paused", delete with Undo.
- CLK-061 and 062: 50-min preset, Start, Skip to break ("10:00 Break"), End.
- CLK-081 and 084: search "Toronto", add ("Added Toronto"), remove, Undo.
- CLK-100: stopwatch Start, Lap ("Lap 1 00:02.5").
- CLK-110 to 112: History totals, delete one, Clear all, Undo brings them back.

CLK-065 and CLK-101 (focus and stopwatch survive a reload) can't be shown on the dev page, which keeps everything in memory. I proved them instead with my own engine test: a second engine on the same device copy and server gets the same focus state and a running stopwatch with 1 lap (`scripts/reload.test.mjs`, pass). The mockup parity script's 36/36 count was not re-run.

**2. Correctness.**
- `node --test "engines/clock/test/*.test.js"`: 37/37 pass. `break-proof.mjs`: 3/3 caught, restored.
- My own breaks: stopwatch `fmt` seconds `floor→round` was caught (test 6). World offset sign swapped was caught (test 9). Two timer breaks were not caught (fail #7). Every file was restored and diffed clean, and the goldens give 10/10 again.
- 0 JS errors in every run. Undo works everywhere I tried.
- Tap counts: the jobs give the README's counts in Precision and Almanac. Daylight M fails (fail #1).

**3. Look.**
- ui-check, 3 looks × 390/820/1440 × Larger: M PASS except Daylight. L, S and sheets PASS with `running=0` except Daylight 390 "Focus on a block". W and T PASS at 820 and 1440 and fail their jobs at 390.
- Ring PASS. Dark (`theme=dark`) on L and M: PASS. Long content: M `long=1&big=1` PASS (ellipsis warnings on the test's 90-character names); M `empty=1` PASS. L `long=1&big=1` crashed the harness ("browser closed"), so L's long-content run is **not** done.
- text13 and targets PASS everywhere. `contrast.js`: 0 low (L, M, S at 390 and 1440; W and T dark at 1440). `buttons.js` on L and M: 222 measurements, 0 below target (light only).

**4. Words.** See fails #2 to #4 and #6.

**5. Privacy and security.**
- No names, emails or secrets in `features/clock`, `engines/clock` or the native Clock document. The K-2 hits are other apps' test files.
- Data: alarms and focus sessions are kept as kind S (as the data model says). Timers, stopwatch, cities, history and the sleep log are in `settings` (never shared).
- Clock makes no AI or paid calls. Push goes through the server's `registerPush`.
- K-5 flags 1 innerHTML write in `features/clock/widget.js`. I checked the templates: user text goes through `esc()`.

**6. Speed.**
- `tools/release/build.js` has **no budget line for Clock**: Clock isn't in the build or in Today's catalogue. My own count of the code: features/clock 30 KB gzip, engines/clock 58 KB gzip, 88 KB if every file loads. The README says 56 KB on first load.
- `profile.js` and `taps.js` were not run, because Clock has no door.
- Engine hot paths with 5 years of data (7,304 sessions), on the 4x phone profile: minutesOn 2.4 ms, week 9.5 ms, streak 12.4 ms, byLabel 1.9 ms, csv 40 ms. `grove` 2.5 s (unused).

**7. rules-check** (`node tools/check/rules-check.js`). Overall FAIL, mostly because of other apps. The Q-1 failure is the peeks test, not Clock. Clock's own lines:
- U-2: `features/clock/clock.css` has 5 hand-written values (3 hex, 2 rgb; lines 21, 22, 159, 166, 167).
- K-5: `features/clock/widget.js` has 1 heuristic flag (escaped, see 5).
- C-1: duplicate helper names shared with others (`week`, `dayShort`, `daysText`, `todayMeter`, `make`, `rows`, `setHead`).
- A-2, C-1 (new code), O-1, DATA: PASS.

## What I could not test
- A real phone, and real push with the app closed (no server sender or `registerPush` here). The native iPhone app hasn't been built.
- The throttled speed profile (no door), and offline behaviour and sync.
- The Firestore rules emulator (K-1 SKIP).
- Mockup parity's 36/36 action script (not re-run).
- `buttons.js` in dark and at 390.
- L `long=1&big=1` (the harness crashed).
- Sharing and focus together (no `deps.rooms`), and cross-app links from the other side.
- Insights with real data.
- CEO and owner sign-off.
