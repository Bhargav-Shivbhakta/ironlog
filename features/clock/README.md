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
- Laptop pages (`laptop.js`, `../laptop/`): Overview, Reminders, Timers, Focus, Stopwatch, World, History from `design/laptop-pages-a.html`. Editing a reminder sits beside the list; new, settings and the map are the widget's sheets on the right; ringing fills the screen.
- Wake missions (sum, steps, typed phrase; only while the app is open), your own sound (kept on the device, under 3 MB), time-zone converter.
- Not built: anything that needs the native app (`native/ios/docs/CLOCK-NATIVE.md`).

## Control-by-control parity with apps/clock.html (A1)

IDs are from docs/features/clock.md. "in code" means the action was found in the source, not that it was clicked.

| ID | Old feature | Now | Status |
|---|---|---|---|
| CLK-001 | Sign in or create an account when not signed in | Hub sign-in door | by the Hub, not checked here |
| CLK-002 | Choose who is using the Clock (two people); remembered | Hub household identity | by the Hub, not checked here |
| CLK-003 | Hub navigation bar inside the app: Home Hub, Today, Planner, Health, Home, Insights, Clock | Hub navigation; laptop sidebar | in code |
| CLK-004 | Seven tabs: Now, Alarms, Timers, Focus, World time, Stopwatch, History | ck.tab (phone), data-lp tabs (laptop) | clicked by test |
| CLK-005 | Phone "More" sheet with World time, Stopwatch, History | widget More sheet; laptop has every tab | in code |
| CLK-006 | Header date (phone) that refreshes every minute | Hub header | by the Hub, not checked here |
| CLK-007 | Enable notifications button (hides after allowing) | Notifications in Clock settings | in code |
| CLK-008 | Theme follows the Hub | look/theme tokens | automatic |
| CLK-010 | Big local time with seconds ring, date, time zone name, greeting (morning/afternoon/evenin | Clock sheet and laptop overview; time-zone name not checked | partly checked |
| CLK-011 | 12-hour / 24-hour display switch | set.h24 | in code |
| CLK-012 | Next alarm card with "All alarms →" link | next reminder card | in code |
| CLK-013 | Active timer card with live countdown | timer card | in code |
| CLK-014 | Running focus session on Now: time, progress, Pause, +1 min, End | fo.pause / fo.add1 / fo.end | in code |
| CLK-015 | World time mini list and mini map with "Manage →" | World sheet and map | in code |
| CLK-016 | Status strip summarising what is running | widget status line | in code |
| CLK-020 | List of alarms with time, label, repeat days; note "Rings while this is open somewhere" | reminder list, Reminders tab | clicked by test |
| CLK-021 | Add or edit an alarm: time, label, repeat days (S M T W T F S), ringtone | al.new/edit/label/day/tone/save; laptop inspector | clicked by test |
| CLK-022 | Day presets: Every day, Weekdays, Weekends, Once (rings once at the next matching time the | al.preset | in code |
| CLK-023 | Four ringtones: Classic chime, Gentle bells, Digital beep, Rising tone | ringTones() list plus own sound | in code |
| CLK-024 | Turn an alarm on or off with a switch; edit; delete | al.tog / al.edit / al.del | in code |
| CLK-025 | Alarm rings (looping sound), shows a full overlay and Dismiss button, sends a notification | ring screen: ring.stop, ring.snooze | in code |
| CLK-026 | Audio unlock on first tap so alarms can ring later | sound unlock | automatic, not checked |
| CLK-027 | Hub watches Clock alarms and rings even when the Clock page is closed | ringing while Clock is closed | not checked |
| CLK-040 | Create a timer (name, minutes, seconds), e.g. a cooking timer | tm.new / tm.quick | in code |
| CLK-041 | Several timers; Start, Pause, Delete each; live countdown | tm.start / tm.pause / tm.resume / tm.del | start clicked by test |
| CLK-042 | Timer done: overlay named for the timer, sound, notification, logged in History | timer end ring | not checked |
| CLK-060 | Focus ring timer with work and break phases and cycle, labelled with what you focus on | focus ring; label field | in code |
| CLK-061 | Presets 25/5, 50/10, 15/5 (work/break minutes) | fo.preset | in code |
| CLK-062 | Start focusing, Pause/Resume, Skip, End | fo.start/pause/resume/skip/end | start clicked by test |
| CLK-063 | Daily focus goal in minutes and progress toward it, today's focused minutes | goal.set | in code |
| CLK-064 | Finished sessions recorded (Schedule and Hub read them) | focus history | automatic |
| CLK-065 | A running session survives leaving the app and coming back | session kept in storage | not checked |
| CLK-066 | Break and "Focus session done" notifications and chime | break/done notices | not checked |
| CLK-080 | World clock list with live local times per city | World tab | in code |
| CLK-081 | Add a city by searching any city or region (all time zones) | city.add with search | in code |
| CLK-082 | Pinpoint on the world map (tap to place a pin, nearest time zone chosen); edit the pinned  | map.tap / map.add; editing an existing pin not checked | partly checked |
| CLK-083 | World map with day/night and pins for each city | world map sheet | in code |
| CLK-084 | Remove a city | city.del | in code |
| CLK-100 | Start, Stop, Lap, Reset a stopwatch; laps listed (newest first) | sw.start/stop/lap/reset | start and lap clicked by test |
| CLK-101 | Stopwatch keeps running across reloads and devices (stored with start time) | stored start time | not checked |
| CLK-110 | Totals: alarms rung, focus minutes total, timers finished | History totals | in code |
| CLK-111 | Recent activity list; delete one entry | hist.del | in code |
| CLK-112 | Clear all history | hist.clear | in code |
| CLK-113 | Log entries added automatically when an alarm rings, a timer finishes or a focus session e | history entries | automatic |
| CLK-120 | Schedule reads and writes focus sessions and shows Clock alarms | other apps read Clock data | not checked |
| CLK-121 | Hub Clock widget, alarm watcher and focus minutes in Insights | Clock widget on the Hub | in code |

## Rating gaps built (2026-12-23, `/home/claude/work/rating/clock.md`)
- **Gap 5: the morning briefing.** A reminder can "Show my day" after it stops (new field in the reminder form; the wake reminder from tomorrow's first block has it on). The sheet lists the day's first blocks from Schedule and the next reminder, and "Read it out" speaks it on the device (speechSynthesis; nothing is sent). `engines/clock/brief.js`, `E.briefing()`, sheet `brief`. Weather and calendar events are not in it yet.
- **Gap 7: alarm controls.** Per reminder: "Snoozes" (no limit, 1, 2, 3; the ringing sheet says "2 snoozes left" and drops Snooze at 0; the count starts again after Stop) and "Volume" (full at once, or get louder slowly, the existing ramp). `alarms.js SNOOZE_MAX/canSnooze/snoozeLeftText`. A snooze from the lock screen (push actions) does not check the limit yet.
- **Gap 8: world clock depth.** Each city in World time (sheet and laptop tab) shows sunrise and sunset in its own time, and a clock change in the next two weeks ("Clocks go forward 1 h on Sun 28 Mar"). `cities.js nextShift/depth`; tests `engines/clock/test/gaps.test.js` (3 zones plus a 30-minute zone and polar day/night).
Jobs: `clock-l.json` (snooze limit, get louder, world depth), `clock-ring.json` (Stop then the day). The dev page's ring test reminder now has 2 snoozes and "Show my day".
Parity: no control removed; the reminder form gains three rows.

## Rating gaps, round 2 (2026-12-24)
- **Gap 7:** per reminder "Early nudge" (10 or 30 min before: a toast and a soft chime; a not-urgent `pre-` push record) and "If you miss it: again every 5 or 10 min" (at most 6 times; Stop ends it). Lock screen: the plan's records carry `snoozeMax`/`snoozesLeft`, a snoozed record drops its Snooze button at 0, `actionFor` turns a Snooze with none left into Stop. **Server side (functions/push, not mine):** it must count lock-screen snoozes and repeat `nag` records with the app closed.
- **Gap 6:** Bedtime mode (Clock sheet → Bedtime, 2 taps): a dark screen kept on with Wake Lock, a big clock, the next reminder, a code-made sound (Rain, Brown, Pink, Fan) that stops after 15/30/60 min or at the next reminder (max 10 h); the last choice is remembered on the device.

## Round 3 (2026-12-24)
- **Gap 9, wake missions while open:** "Shake 20 times" (a jolt counter; steps do not count) and "Scan a code" (the code is saved with the reminder; a photo is read with BarcodeDetector, or the number is typed; no code saved means a sum).
- **Gap 12, focus together:** `engines/clock/rooms.js`, one `focusPresence` record per person per room in the household space, so nobody edits anyone else's; up to 5; wired in `register.js` when the door gives no transport. **Needs the platform:** `focusPresence H hh fixed all` in `data/kinds.js` and in `firestore.rules householdKind` (plus a rules test). Until then the sheet says "Focus together is not switched on yet."
- **Gap 14, focus tags and your own lengths:** tag chips on the Focus tab (kept in the session record), "Own" length with work and break minutes, and History shows this week's minutes by tag.

## Round 4 (2026-12-25)
- Focus together is on: `focusPresence H hh fixed all` in `data/kinds.js`, `docs/DATA-MODEL.md` §5, and `firestore.rules` (`householdKind` plus `presenceOk`: a member writes only `{room}_{own uid}` with their own uid, at any share level; never changes or removes another's). Rules emulator on GitHub: 268 of 268 pass, including `test/rules/household.test.js` "focusPresence" and the kinds sweep. Engine test on the real store with two members.

## Phone door hero (CEO approved 2026-12-25, MOCKUP-clock-door-hero-390)
On Clock's own page, L shows the hero instead of the compact header: the time inside a ring that fills toward the next reminder (a day out is empty), the next reminder as a pill with how long until it, the world strip (each city opens World time) and chips for what is running (a timer, focus). The tabs and the list are below, as before. On Today's board, L keeps the compact header (CSS `[data-app-page="clock"]`; the dev page shows the hero with `?hero=1`).
Parity with the compact header (checked by `tools/test/clock-hero.js`): the time button → the dial (`ck.sheet|world`); the next-reminder button → the pill (`ck.al.edit|…`). New controls: city cards (`ck.sheet|world`), running chips (`ck.sheet|clock:timers`, `ck.sheet|clock:focus`). With no reminder on there is no pill (the list's "+ Reminder" is the one add). Jobs: `tools/test/jobs/clock-hero.json` (0 to 2 taps).
