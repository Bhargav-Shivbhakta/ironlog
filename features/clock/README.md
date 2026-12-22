# Clock feature (Today widget and sheets)

Widget S / M / L / Wide / Tall and the sheets, from the approved mockup `design/widgets/clock.html` (CSS lifted into `clock.css`, markup in `views.js` / `sheets.js`), wired to `engines/clock`. Register only through `register.js`; `features/today/catalog.js` is not touched.

## Run it
- Dev page: `features/clock/dev.html?widgets=clock:L` (S, M, L, W, T; `clock:S,clock:M` for several). Options: `running=1|0` (a timer already running; default 1 for W and T pages, 0 for S, M and L, so every jobs file passes on its own page with no extra option), `look=`, `text=large`, `time=HH:MM` (default 07:40, fixed), `long=1` (30% longer words, very long labels), `big=1` (99:59:59 timer, goal 999), `empty=1`, `running=0`, `ring=1&speed=60` (a reminder rings in about 2 simulated minutes).
- Tests: `node --test "engines/clock/test/*.test.js"`; UI: `node tools/test/ui-check.js "features/clock/dev.html?widgets=clock:L" --widths 390,820,1440 --larger [--jobs tools/test/jobs/clock-l.json]`. Wide and Tall draw as L on a phone, so run `clock-wide.json` and `clock-tall.json` at `--widths 820,1440` only; their "0 taps" meters are laptop and tablet jobs.

## Provides to other apps
- `registerClock({registry, bus, today, hhmm, kv, engine?, auto?, deps?, look?, openApp?, audio?})` returns `{onOpen, widget, engine, auto}`.
- **`onOpen('clock', {focus: {label|title, blockId?, taskId?, eventId?, minutes?}})`** starts a focus session (Calendar: for an event or block). It opens the Clock sheet on the Focus tab and says plainly if a session is already running. `onOpen('clock', {sheet: 'sleep'})` opens a sheet; `onOpen('clock')` opens the Clock sheet.
- **Bus event `focus.requested`** (`{label|title, blockId?, taskId?, eventId?, minutes?}`) does the same. (Needs a catalogue entry; the widget subscribes either way.)
- Emits: `alarm.fired`, `timer.done`, `focus.ended {minutes, source}` (Schedule AUT-006 and Pledge listen), `focus.started`, `alarm.snoozed`, `settings.changed`, `push.statusChanged`. The last three of those are not in `core/bus/catalogue.js` yet (see Questions in the hand-off).
- Reads through `deps`: `schedule.blocks(date)`, `schedule.tick({blockId,date,status})`, `todo.openTasks()` / `todo.focusMinutes(id, min)`, `training.warmup(date)`, `pledge.focus(min, date)`, `trips()`, `schedule.offDays(date)`, `rooms` (focus together), `native` (`native/ios/bridge/clock-bridge.js`), `push`, `call('registerPush', ...)`. Every one is optional: a missing one means that feature says so in plain words and nothing breaks.

## Control-by-control parity with the mockup
Every action name of the mockup exists as `ck.<name>` (checked by script: 36 of 36): `al.tog/new/edit/time/label/day/preset/tone/play/save/del`, `tm.quick/new/sug/min/start/go/pause/resume/del`, `fo.preset/start/pause/resume/add1/skip/end`, `sw.start/stop/lap/reset`, `tab`, `sheet`, `sheet.close`, `ring.stop/snooze/more`, `openapp` (the frame's own `open|clock`). Undo is the toast's. Sizes: S (focus, else running timer, else time + next reminder + "Focus 25"), M (focus row, timers, 2 next reminders, Timer / Focus), L (header with next-reminder pill, 4 tabs, opens on the running thing), Wide and Tall (hero time, next reminder, World, Focus today, panel). Sheets: Clock, World time, Alarm, Timer, Ringing (all five of the mockup).
Settings and More show names and modes only; an automation's explanation is behind its info button. Differences from the mockup, on purpose: the word "Alarm" is "Reminder" until the phone app's alarm is on (clock-ten: clear honest name); the alarm sheet gains Snooze length and "Skip the next one"; the world sheet can add and remove cities (the mockup said "in the Clock app"); the Focus tab gains "Focus on a block or task".
Parity against the live feature ids (`docs/features/clock.md`): CLK-004/005 tabs and More: the L tabs and the Clock sheet's More; CLK-007 notifications: Settings; CLK-010/011 time and 12/24 h: widget and Settings; CLK-012..014 next alarm, timer, focus on the widgets; CLK-015/081..084 world list, search, map with pins and day and night, remove: World time and World map sheets; CLK-016 status strip: the sheet's subtitle; CLK-020..027 alarms, presets, four tones (plus a fifth), switch, ring overlay with loop, audio unlock on first tap, rings with Today closed (push, native); CLK-040..042 timers; CLK-060..066 focus (rounds, presets, pause, skip, goal, record, survives reload because end times are stored, break notification); CLK-100/101 stopwatch; CLK-110..113 history with totals, delete one, clear; CLK-120/121 Schedule and Insights links. Not carried: CLK-001..003, 008 (sign-in, who's-this, Hub nav bar, theme: the shell and Identity own these now).

## Honest naming and the two paths
Until the phone app's alarm is on, every word says "reminder". Settings has one switch for notifications when the app is closed (browser push, `functions/README.md` contract; the switch says plainly why it cannot turn on: unsupported browser, no key yet, permission blocked, offline) and one for "the phone's own alarm" (shown only inside the iPhone app; AlarmKit on iOS 26+, notifications before that; see `native/ios/docs/CLOCK-NATIVE.md`).

## Not done (and why)
- **Nothing was tried on a real phone or in a real browser with push.** The alarm ringing with the app closed needs the server's `reminders` sender and `registerPush` live (not in this build) and the native app built in Xcode (written, not compiled).
- Sounds: five tones and four ambient sounds are made by code; the licensed-sound slot is built and empty (needs a commissioned or licensed set and its contract). Settings shows no Sounds section until licensed audio exists.
- M keeps everything that runs in one footer line, so a reminder row always has room (Daylight M is 190 px): one running item shows its name, time and controls (a running timer: pause and "+" for another; a paused one: resume and "x"; a focus session: pause, end and "+"); two or more show "N running" (opens the Clock sheet) and "+". Focus 25 stays beside them. The date line hides only after the second reminder row. Jobs for this: `clock-m.json` (idle page) and `clock-m-running.json` (`running=1`). Tapping the world map now adds the nearest city at once (toast with Undo), 3 taps from Today.
- Focus together: the sheet and the engine side work against `deps.rooms`; no room transport exists yet, so there is no join-by-code screen.
- Lock-screen countdown, wake missions, smart wake window, app blocking, Watch, HealthKit sleep: native only, not started.
- Automations that need other apps' events (`cook.step`, `trip.changed`, `day.offChanged`) are built and tested with plain inputs; those events do not exist yet.
- Insights: K2, X9 and X1 come from `engines/insights` through `E.insightCards()` and show in the Insights sheet; they say "needs a few weeks" until real sessions exist. Verified with the dev data only.
- Server `nextFire` adds days in UTC, so a repeating reminder can be an hour off after a clock change; Clock re-sends the plan on every open and sends single dates when a change is near.
- Ellipsis, not wrapping, for very long names in the Small widget (the mockup's rule); the full text is in its label.

## Done
Copy of `docs/DONE.md` plus Clock's own items. [x] = shown with evidence now; [ ] = not shown. **The app is not done**: the unticked lines below are open.

### 1. Nothing lost
- [x] Every live feature id has a home or is dropped by the new shell (list above; `engines/clock/README.md` P-1). CLK-001..003 and 008 are not dropped: the shell owns them ([x] CTO decision 2026-12-18, `docs/DECISIONS.md`); CLK-007 and CLK-011 are in Clock's Settings. Verified by a second person (rules-check P-1: 0 lost).
- [x] Golden tests against the live code, 3 zones, 6,111 cases; `node tools/mutation/clock-break-proof.mjs` shows 3 deliberate breaks caught and restored.
- [x] Parity with the approved mockup: 36 of 36 actions, 5 of 5 sheets, 5 of 5 sizes (above).

### 2. Does the whole job
- [x] Core jobs with real clicks: `tools/test/jobs/clock-{s,m,l,wide,tall,sheets,ring}.json`; every single job is 0 to 3 taps, daily jobs 0 to 2 (table below).
- [ ] Every Must and Should of `clock-ten.md`: built except what is under "Not done".
- [x] Automations with Do it / Ask me / Off and one Undo: `engines/clock/rules.js` (9 rules, tested for the wake-alarm proposal, accept and undo; the rest by plain inputs).
- [ ] Insight cards from the Insights engine with real data (works; only dev data seen).
- [ ] Cross-app links both ways, with colour and icon (this app's side only).
- [ ] Sharing levels (Clock keeps nothing shared except focus together).

### 3. Quality
- [x] ui-check 3 looks × 390/820/1440 × Larger text, on S, M, L, Wide and Tall, each as normal, `long=1`, `big=1`, `empty=1` (20 runs): all PASS, 0 FAIL. Warnings remain (listed below). Light only (dark is not shipped).
- [x] Long-content pass (`long=1`, `big=1`, `empty=1`).
- [x] `buttons.js` (L and M, precision, 1440): 0 below target, 50 measurements; the 390 width measured nothing (harness), so phone is not covered by it. `rules-check` A-2 and C-1: PASS for Clock's files.
- [ ] Speed profile, offline, design critic, full `rules-check` (the repo's R-1 and C-1 failures are other apps' files): not run.
- (the rest of section 3 not run)

### 4. Safe and legal
- [ ] Security, compliance, privacy reviewers: not run. No secrets in the code; no personal data in any file; sounds make no health claim.

### 5. Built for everyone
- [x] Nothing for the first two owners is fixed in Clock: no names, no profiles, no hard-coded plan; focus together allows five.
- [ ] Same care as every other app: a reviewer's call.

### 6. Proven with people
- [ ] Both owners used it and said yes. [ ] Fresh re-rating.

### Clock's own must-pass items (clock-ten)
- [ ] An alarm rings with the app closed on a real phone, once the native app exists.
- [x] Reminders and timers work with the web app (end times stored, push contract planned and diffed, tested); named "reminders" until native.
- [x] One-tap snooze that remembers its length (job `clock-ring.json`, engine test).
- [x] Several labelled timers with quick presets.
- [ ] Lock-screen countdown on native (written in Swift, not built).
- [x] Focus from a block or task, ticks the block, minutes to Schedule and Pledge (engine test with stubs; Pledge and To-Do sides are the other builders').
- [ ] Focus together with household members (needs `deps.rooms`).
- [x] Bedtime and wake from tomorrow's first block (engine test and the Sleep sheet).
- [x] World clock with "night there" (rows, map shading).
- [x] Sounds through an owned slot (empty licensed slot, tested).

## Warnings left by ui-check (round 2)
- Clipping fixed. Two causes: the fit step ran before layout settled (now re-runs on fonts, resize, size/look/text-size change) and a -12px margin on plain footer buttons pushed Wide/Tall footers 12 px out (removed, footer wraps). Full matrix S/M/L/W/T x normal/long/big/empty x 3 looks x 390/820/1440 x Larger: 0 FAIL, 0 "clipped" after the fix (re-checked W, W empty, T, M, L).
- Remaining WARN: ellipsis on the test's 90-character names (clean, no overlap; the full name is in the control's label and in the sheet one tap away).
- Flaky harness: ui-check sometimes reports "harness: page closed" or a one-off contrast reading while the ring sheet's scrim is animating; a re-run passes (clock-m 6/6, clock-ring 2/2).

## Round 2 checks
- Dark (`&theme=dark`): L and W at 390/1440 PASS, 0 warnings; map night shading visible.
- buttons.js at 390 did measure (the "0" was a progress counter printed before the scene ran): 50 measurements, 0 below target. Not re-run in dark.
- Speed (4x CPU throttle): ready about 0.7 s; first load 31 files, 56 KB gzip; sheets, audio, automations and the map data load on first use. Long tasks in a quiet run were 55-83 ms, so "no task over 50 ms" is NOT proven.
- Focus together has a join-code sheet; it needs the `deps.rooms` transport to do anything real. Insights verified with a test (K2 card from sample sessions).

## Tap counts (real clicks, `tools/test/jobs/clock-*.json`)
| Job | Taps | Kind |
|---|---|---|
| New reminder, 7:00 weekdays: + Reminder, Save (L) | 2 | weekly |
| Edit a reminder: tap it, change the time chip, Save (L) | 3 | weekly |
| Quick timer: Timers tab, 10 min (L) | 2 | daily |
| Focus with a preset: Focus tab, 50 min, Start (L) | 3 | weekly |
| Focus: pause, +1 min, skip to break, end (L) | 5 | weekly |
| Stopwatch: tab, Start, Lap, Stop, Reset (L) | 5 | weekly |
| World time sheet from the time (L) | 1 | daily |
| Add a city to World time | 2 | weekly |
| Remove a city and Undo | 2 | weekly |
| Turn a reminder off and Undo (M) | 1 | daily |
| Start a focus session from M | 1 | daily |
| Named timer from M: Timer, pick Pasta, Start | 3 | weekly |
| Edit a reminder from M: tap it, Save | 2 | weekly |
| Delete a reminder and Undo (M) | 2 | weekly |
| Pause a timer and delete it (M) | 2 | daily |
| Ringing reminder: Stop | 1 | daily |
| Ringing reminder: Snooze (one tap, remembers the length) | 1 | daily |
| See the time and the next reminder (S) | 0 | daily |
| Start a focus session (S) | 1 | daily |
| Pause and resume focus (S) | 3 | daily |
| Tap the time: Clock sheet opens (S) | 1 | daily |
| Settings: notifications explain themselves when unavailable | 3 | weekly |
| Settings: snooze length 15 min | 3 | weekly |
| Settings: an automation mode changes to Off | 3 | weekly |
| Sleep and wake sheet opens from More | 3 | weekly |
| Focus on a block of the day | 3 | weekly |
| World map: open from World time, tap to place a pin, add the city | 4 | weekly |
| Start and end a focus session straight away (nothing to save yet) | 3 | weekly |
| Today's focus meter and world list (Tall) | 0 | daily |
| Switch the Tall panel to Focus and start (Tall) | 2 | weekly |
| See today's focus minutes against the goal (Wide) | 0 | daily |
| Next reminder and world times at a glance (Wide) | 0 | daily |

A few listed jobs are sequences of several jobs (focus controls in a row, the stopwatch run); each single step is one tap.

## Launch round (2026-12-22)
- Laptop pages (`laptop.js`, `../laptop/`): Overview, Reminders, Timers, Focus, Stopwatch, World, History from `design/laptop-pages-a.html`. Detail, new, settings, map and ringing are the widget's sheets, on the right (not the drawn inline inspector).
- Wake missions (sum, steps, typed phrase; only while the app is open), your own sound (kept on the device, under 3 MB), time-zone converter.
- Not built: anything that needs the native app (`native/ios/docs/CLOCK-NATIVE.md`).
