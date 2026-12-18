# Clock engine (no UI)

Pure modules plus one engine in `engines/clock/`; tests in `engines/clock/test/`. Run: `node --test "engines/clock/test/*.test.js"` (Node 22). UI: `features/clock/`. Native: `native/ios` (`docs/CLOCK-NATIVE.md`).
Rule P-1 (nothing silently dropped): every live Clock feature is listed below with where it went.

## Modules
| File | Job | Live source |
|---|---|---|
| `time.js`, `fmt.js` | time typed as people type it ("6:30", "7pm", "0630"), 12/24 h, durations, day names, snooze length | `apps/clock.html` helpers |
| `alarms.js` | alarm record `{id,time,label,days,sound,on}` (+ optional `tz, ramp, link, snooze, skip`), next occurrence in any zone, "in 3h 5m" | `nextUpcomingAlarm` |
| `ring.js` | "is something due?": every minute since the last check (at most 10), one alarm per call, never twice for the same alarm+day+minute, snooze due | `hubCheckAlarms` (assets/app.js) and `checkAlarms` |
| `timers.js` | several labelled timers on END times, recents, `parseDuration("simmer 12 minutes")` | `loadTimers`, timers panel |
| `focus.js` | focus session as a state machine (work, break, rounds, pause, +1 min, skip, end); minutes = round(worked s / 60) | `startFocusSession`, `advanceFocus`, `endFocusSession`, `restoreFocus` |
| `focuslog.js` | minutes today, goal (parseInt or 180), week, streak, tree, CSV | `todayFocusMinutes`, goal |
| `stopwatch.js` | start/stop/lap/reset, "mm:ss.cc" | `fmtStopwatch`, stopwatch panel |
| `cities.js`, `geo.js`, `geo-data.js`, `sun.js` | world clock rows, search, "night there" and "a good time to call", map projection, land outline (generated from the live page by `test/extract-geo.js`), sunrise and sunset | world panel, `tickOneCity`, `haversineKm`, `nearestTzFromLatLon`, `landPathD` |
| `history.js` | what happened (cap 200, as live) | `logHistory` |
| `sleep.js` | wake from the first block of tomorrow, bedtime, nights log | new (clock-ten) |
| `push.js` | the `reminders` records the server rings with the app closed (`functions/README.md`), diff against what is stored, lock-screen Stop/Snooze data | new |
| `sounds.js` | owned tones and ambient recipes; an EMPTY licensed-sound slot (a file plays only with file + licence + credit) | live tones |
| `together.js` | focus together: presence, five at most; the room itself is `deps.rooms` | new |
| `engine.js`, `engine-more.js`, `core.js` | alarms, timers, snooze, ring queue, tick, arm reminders; focus, stopwatch, world, sleep, settings, push and native switch, insights | |
| `rules.js` | automations, each with Do it / Ask me / Off and one Undo (ids `CLK-…`, the `AUT-` numbers belong to other apps) | |

Every mutator returns `{msg, undo}` (or `{error, message}` in plain words): the UI shows a toast with Undo.

## Golden tests against the live code (`test/golden.test.js`, 10 tests, 6,111 cases)
Next alarm vs `nextUpcomingAlarm` (1,200 cases, 3 zones UTC / Asia/Kolkata / America/Los_Angeles, incl. days around clock changes); watcher vs `hubCheckAlarms` (360 runs of 6 hours, 142 rings, 3 zones: same alarm, same order); focus minutes and phases vs `advanceFocus`/`endFocusSession` (600); focus minutes today vs `todayFocusMinutes` (600, 3 zones); stopwatch text vs `fmtStopwatch` (2,000); timers after a reload vs `loadTimers` (300); haversine, nearest zone, projection, land outline and the whole coordinate table vs live (601); world rows vs `tickOneCity` (450, 3 zones).
`node tools/mutation/clock-break-proof.mjs` breaks three real functions (next-alarm scan, watcher look-back, focus minute rounding) one at a time, shows the goldens fail, and restores each file. (It edits files while it runs: do not run it during the full suite.)
Deliberate, documented differences from live (each a live bug): "in 0h 60m" is "in 1h 0m"; a negative offset shows its minus sign ("-5h", live "5h"); "Tomorrow/Yesterday" is right at month ends (live compares day numbers). Focus rounds: live behaves as 1 round; new default is 4 (golden runs at 1).

## P-1 list: live features and where they went
- Alarms (add, edit, delete, repeat days, label, sound, on/off, one-time switches itself off), timers, stopwatch with laps, focus timer with goal, world clock with map, history: all kept, same behaviour.
- Replaced on purpose: the live profile picker and fixed profile keys (sign-in identity and the store); the "rings while this is open somewhere" note (the push and native paths); Hub iframe reload workarounds (end times are stored, so a reload cannot lose a timer); the missing `assets/ink.js` reference (not in the new build); live history "not more than 200" stays 200 for the log, focus minutes themselves are uncapped (`focusSessions`).
- Removed as first-two-owners only: nothing personal was in Clock's code; the fixed profile names and the two-person assumption are gone (rooms allow up to five).

## Honest names
Until the phone app's alarm is on the UI says "Reminder(s)", never "Alarm" (`E.honest()`), with the line "Rings while Home Hub is open, otherwise as a notification. For anything important, also use your phone's own alarm."
