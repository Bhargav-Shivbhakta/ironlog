# Clock: the plan for a 10

Written 2026-12-17. Follows `ten-brief.txt`. Inputs: `ratings/clock.md`, `ratings/market/clock.md`, `product/clock-next.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`. Today: 5.5 old, 5.2 drawn, 7.7 planned. **est.** = my planning figure, not a quote. **[N]** = needs the native app. Effort: S under 3 days, M 1–2 weeks, L more.

**Plain truth:** a 10 for Clock cannot be reached as a web app. An alarm must ring with the app closed, the phone locked and Focus on. Only the native app can promise that. Everything in M1, M2 and M5 that touches ringing depends on it.

## 1. What a 10 feels like

- 21:30. "Bedtime in 30 minutes. Tomorrow starts at 07:15 with leg day." Tap Yes and tomorrow's alarm is set. Nothing typed.
- 07:00 (earlier because of the warm-up). The alarm rings on the lock screen, through silent mode. [N] Slide to stop. Snooze is one tap and remembers 9 minutes.
- Cooking: the recipe says "simmer 12 minutes". One tap starts a labelled timer. It shows on the lock screen. [N]
- 09:00. "Focus: Write report" starts from the open Schedule block, 50/10. The minutes tick the focus block and the task.
- The partner starts the same focus on their phone. Both see each other's progress and the shared total.
- The world row shows the sister's city: "Night there. Not a good time to call."
- Sleep from the watch shows last night's real sleep, with no typing.

## 2. Per metric: what 10 means, the gap, the work

| M | A 10 means (testable) | Gap vs the plan | Work to close |
|---|---|---|---|
| **M1 Features (25%)** | ≥ 24 of 26 market rows Have (today 13; plan 14). Out only by CEO sign-off: app blocking (needs Screen Time rules) and game rewards if we decide so. Rows 4, 5, 7, 11, 20, 23 need native. | Plan has no snooze in any design; no sleep schedule; no Live Activity, widgets, Do Not Disturb, Health. | Plan items 1–16. Add: widgets and Live Activity [N, M]; Focus mode link [N, M]; Health sleep read and write [N, M]; wake missions [N, L]. |
| **M2 Automation (20%)** | ≥ 95% of jobs need no typing. Wake alarm suggested from tomorrow's first block (confirm once). Timers start from recipe steps and blocks. Focus label defaults to the open block. Sleep read from the watch. | Today: 12 of 13 jobs are taps, but nothing starts by itself. | AUT-041 wake and sleep; recipe and block timers; focus label default; Health sleep. |
| **M3 Ease (15%)** | Toggle an alarm: 1 tap from Today. Start focus: 1 tap. Start a preset timer: 1 tap. Snooze and dismiss: 1 tap, also on the lock screen. Add an alarm with a time wheel: ≤ 3 taps. First success ≤ 45 s. No "who is this" picker after sign-in. | Phone has tabs plus a More sheet; sign-in and picker before use. | Today widget for the 4 jobs; one sign-in; time wheel; first-run. |
| **M4 Links (10%)** | Schedule, Skin, Water, Pledge, Training rest, Cook together and Calendar links all fire alone: focus ticks a block (AUT-006); wake moves Skin and Water (AUT-041); focus minutes feed Pledge (AUT-044); recipe step starts a timer; Training rest uses the timer; Calendar sets travel city. All tested, undoable. | Mostly one-way today. | Build both directions; link test per row. |
| **M5 Reliability (10%)** | **Alarm rings within ±1 s of its time with the app closed, phone locked, Silent on and Focus on, in 100 of 100 real-device runs. [N]** Web push alone cannot promise this. Timers survive reload and reboot. History not capped. Offline 100%. Export. Zero data loss in a chaos test. | Today alarms ring only with a page open. Missing script `assets/ink.js` gives 404 on every load. | Native alarms via the OS alarm API (AlarmKit on iOS 26 and later, exact alarms on Android; verify both); fix 404 now; timers stored as end-time, not as a running count. |
| **M6 Speed (5%)** | ≤ 80 KB raw first load (today 419 KB), ≤ 5 reads, largest paint ≤ 1.0 s, no layout shift, a tick on the clock face ≤ 16 ms per frame. | Fails S-2 ×5.2; 10 reads. | Split by tab; world map and cities lazy-loaded; no map data on first load. |
| **M7 Accessibility (5%)** | Contrast ≥ 4.5:1 (7:1 main text). Time text ≥ 24 px in widgets. No sideways scroll or clipping at 10 widths (today fails 720–1320 px). Targets ≥ 44 px. All controls named. Alarm ringing screen has huge buttons and VoiceOver actions. Reduced-motion respected. | Sideways scroll and clipping; contrast and touch failures on 5 pages. | Layout fix (bug, may go straight in); CI sweep; VoiceOver pass. |
| **M8 Sharing (5%)** | Partner can see (default Can view) and with permission switch your alarm. Focus together: two phones, live, ≤ 2 s. Focus room of up to 5 shows who is focusing and total minutes, no chat. Rules tests 100% pass. | Not designed beyond a sketch. | `circles` (shared), focus room, rules tests, report and block queue before any outsider joins. |
| **M9 Design (5%)** | Critic ≥ 9. Day/night map and big clock feel native; ringing screen is a joy; 60 fps. Both owners ≥ 9/10. | Widget design only. | Build the design system version; motion; sound design. |

## 3. Complete feature list for a 10

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| 1 | Alarm that rings when closed [N for a promise] | OS alarm, push | Set at save | Own; AlarmKit or exact alarms | L |
| 2 | Snooze and dismiss (also lock screen) | Ringing sheet | Remembers usual snooze | Own | S |
| 3 | Alarm sheet (time, label, days, sound) | S | Suggest wake from tomorrow's first block | Schedule | S |
| 4 | Timers: several, labelled, presets | W, S | From recipe step or block | Cook together, Schedule | S |
| 5 | Focus controls (presets, label, pause, skip, +1 min, goal) | W | Label from open block | Schedule, To-Do | S |
| 6 | Stopwatch with laps | S | none | Own | S |
| 7 | World times and day/night map | W, A | Suggest a city from an event | Calendar | S |
| 8 | Sleep and wake schedule, sleep goal | S | AUT-041; sleep from Health | Health bridge | M |
| 9 | Ambient sounds (own audio) | S | Plays with focus; stops at end | Own or licensed | S |
| 10 | Focus streak, reward and focus together | W | Minutes feed Pledge | Own | M |
| 11 | More sounds, own sound later | S | none | Own or licensed | S |
| 12 | Break reminders, commitment mode | S | none | Own | S |
| 13 | Lock-screen countdown and Live Activity [N] | Lock screen | Starts with timer | ActivityKit | M |
| 14 | Do Not Disturb during focus [N] | Native | Starts with focus | Focus filters | M |
| 15 | App blocking [N] | Native | Starts with focus | Screen Time API (entitlement needed) | L, only if CEO wants |
| 16 | Wake missions: barcode, puzzle [N] | Native | none | Camera | L |
| 17 | **new** Sunrise-style gentle alarm (volume ramp) | S | none | Own | S |
| 18 | **new** Smart wake window (ring in a 20-minute window at lightest sleep) [N] | Native | From watch sleep | HealthKit | L |
| 19 | **new** Travel mode: alarms follow the time zone of the next event | W | Auto | Calendar | S |
| 20 | **new** Holiday and sick-day alarm skip | S | Offered from Schedule | Schedule | S |
| 21 | **new** Home-screen and lock-screen widgets [N] | Native | none | WidgetKit | M |
| 22 | **new** Watch app: alarms, timers, focus [N] | Watch | none | WatchKit | L |
| 23 | **new** Export of focus history; Health and Calendar write-back [N for Health] | A | none | Own | S |
| 24 | **new** Repeat "when to call" overlay for family time zones | W | Computed | tz data | S |

## 4. Best-in-world choices

| Hard part | Best choice | Why | Cost at 3 / 1,000 / 100,000 users | Licence |
|---|---|---|---|---|
| Reliable alarm | Native OS alarm API (AlarmKit on iOS 26+, exact alarms on Android; both **to verify**) | Rings through Silent and Focus; no server needed | $99/yr Apple, $25 once Google, plus build time | Apple and Google rules |
| Web fallback | FCM push plus a clear "use your phone alarm" line | Best effort only | $0 / $0 / $0 | – |
| Time zones | Browser `Intl` and the IANA database | Free, exact, offline | $0 | Public |
| Cities | GeoNames cities (about 500 bundled, rest searched on demand) | Free, wide | $0 | CC-BY 4.0, credit needed |
| Day/night, sunrise | SunCalc maths on device | No API, works offline | $0 | BSD-2 |
| Sounds | Audio we commission or license for in-app commercial use; no streaming tracks | Avoid claims and takedowns | one-time est. $200–1,500 | Keep contract per file |
| Timer accuracy | Store the end time, not a countdown; compute from the clock | Survives reload and sleep | $0 | – |
| Sleep data | Shortcuts bridge now; HealthKit native | Only routes | $0 | Apple terms |
| Focus together | Firestore live doc with presence | Already in stack | est. $0 / $5–20 / $1k–4k | – |
| Backend | Firebase Blaze | In use | est. $0–1 / $5–30 / $1k–4k | – |

## 5. Quality bar and tests

- **Alarm accuracy (real devices):** 100 runs per phone on 3 iPhones and 3 Android phones: locked, Silent, Focus on, Low Power, after reboot, after 8 hours idle, across a time-zone change and a DST change. Pass: 100/100 within ±1 s. Anything less: do not call it an alarm clock.
- **Golden tests:** repeat days, DST, travel zones, snooze chains, timer end-time maths, stopwatch laps, focus goal totals.
- **Link tests:** focus to block and task, wake to Skin and Water, recipe step to timer, minutes to Pledge.
- **Gates:** size ≤ 80 KB, reads ≤ 5, no 404s, no sideways scroll at 10 widths, contrast and 44 px sweep.
- **Accessibility:** VoiceOver and TalkBack: set, ring, snooze and dismiss without sight.
- **User test with both owners:** 14 days using it as the only alarm (with the phone's alarm as a silent backup). Pass: zero missed alarms, both rate every area ≥ 9.

## 6. Risks that could stop a 10, and the fix

| Risk | Fix |
|---|---|
| A web app cannot be a guaranteed alarm | Native app is required for M5 = 10; until then call it "reminders" |
| Native alarm API is new or limited (unverified) | Prototype first; fall back to local notifications with the critical-alert entitlement request |
| Sleep claims | Estimates only; no medical wording |
| Audio rights | Only owned or licensed audio, one contract per file |
| Focus rooms attract abuse | No chat; report and block before any outsider joins (App Store 1.2) |
| App blocking needs Apple entitlement | Ask only if the CEO wants it |
| Sideways scroll and `ink.js` 404 today | Bug fixes now, straight in with before/after screenshots |

## 7. Questions for the CEO

1. **Name.** Until the native app, do we call it "reminders" and keep the phone's alarm for waking, or call it an alarm clock?
2. **Native first.** Is the native iPhone app (about $99/yr plus build time) a must before we say Clock is finished?
3. **Sounds and blocking.** Approve a budget of about $200–1,500 for owned ambient sounds, and say whether app blocking is wanted at all.
