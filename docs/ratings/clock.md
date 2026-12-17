# Rating: Clock

Date 2026-12-17. Method: [METRICS.md](METRICS.md). Evidence: `features/clock.md`, `design-system/core-jobs-2.md` §11, `features/home-map-pledge-clock-checklist.md`, `architecture/17-automations-2.md` (AUT-006, 041, 060, 062), `DATA-MODEL.md` §2 (Clock block), `PERFORMANCE.md`, `CHECKS-BASELINE.md`.

Columns: *Old* = live; *New (drawn)* = mockups plus decided rules; *New (planned)* = all homes drawn and built. Core-jobs §11: 13 jobs, 3 done in the widget now, 10 missing.

## 1. Scores

| # | Metric (weight) | Old | New (drawn) | New (planned) |
|---|---|---|---|---|
| M1 | Feature completeness (25%) | 5.0 | 3.2 | 5.3 |
| M2 | Automation (20%) | 9.0 | 4.0 | 9.5 |
| M3 | Ease of use (15%) | 6.0 | 6.5 | 8.5 |
| M4 | Cross-app links (10%) | 4.5 | 7.5 | 8.5 |
| M5 | Reliability and data safety (10%) | 3.0 | 7.0 | 8.0 |
| M6 | Speed (5%) | 4.5 | 5.0 | 7.5 |
| M7 | Accessibility and readability (5%) | 3.5 | 7.0 | 8.0 |
| M8 | Sharing and household (5%) | 3.5 | 4.5 | 6.0 |
| M9 | Design quality (5%) | 5.5 | 8.0 | 8.5 |
| | **Weighted total** | **5.5** | **5.2** | **7.7** |

### Evidence
- **M1.** 26-feature list. Old 13.0/26 (12 Y plus 2 partials). New drawn 8.5/26: world map and cities (app), push alarms (engine), focus start and goal, background focus, chime, 12/24 h, history; planned 14/26. The big gaps are market-wide for a web app: no app blocking, no Live Activity, no ambient sounds, no OS widgets.
- **M2.** Formula, Old: 12 of 13 core jobs need no typing (only a named timer does) = 92%, scored 9.0. Caveat: every one is a manual tap; nothing is started or set for you. New drawn: 3 of 13 jobs drawn plus AUT-006 (focus minutes tick the focus block), push when closed; planned: all 13 taps plus AUT-041 (alarms/skin/water follow wake and sleep).
- **M3.** Old: phone has 4 tabs plus More sheet (clock-v2), opening needs sign-in and a "who is this" picker; page scrolls sideways from 720 to 1080 px and clips text up to 1320 px (CHECKS L-3). New: alarm toggle and focus Start 1 tap from Today.
- **M4.** Old: Schedule reads and writes focus sessions, Hub alarm watcher, Insights read focus minutes; mostly one-way. New: AUT-006 focus → Schedule block, `agenda.source` for focus, wake/sleep follow (AUT-041).
- **M5.** Old: **alarms only ring while a page is open ("there is no push", DATA-MODEL Clock block; CLK-020 note)**: for an alarm app this is the main risk. Audio must be unlocked by a tap; history capped at 200; stopwatch and focus survive reloads. New: server-side push when closed (AUT-060, 062; needs iOS PWA install and permission, so still not equal to a native alarm), timers kept in the data record.
- **M6.** Old: 419 KB (112 KB gz), fails S-2 ×5.2; first/largest paint 0.82/0.84 s; 10 reads; 53 ms long task. A missing script `assets/ink.js` returns 404 on every load. New: Today (1,471 KB, 65 reads).
- **M7.** Old: Clock is a configured page: sideways scroll 720–1080 px, clipped text to 1320 px, contrast and touch failures across the five pages. New: rules.
- **M8.** Old: per-person alarms and focus only. New: same; shared timers or "focus together" are not designed (planned 6.0 if added).
- **M9.** Old: clock-v2 layer, day/night map is distinctive. New: premium widget.

## 2. Feature list from the whole market (clock, alarms, focus)

| # | Feature | Seen in | Tag | Old | New drawn / planned |
|---|---|---|---|---|---|
| 1 | World clock, many cities | Apple Clock | C | Y | N / Y |
| 2 | World map with day/night | Apple (sunrise/sunset, day-night map) | R | Y | Y (app) / Y |
| 3 | Alarms: repeat days, label, sound | Apple Clock | C | Y | N / Y |
| 4 | Alarm rings with the app closed | Apple, all native | C | N | Y / Y |
| 5 | Sleep and wake schedule, Sleep Focus, Health | Apple Clock (Bedtime, Sleep Focus) | C | N | N / N |
| 6 | Choose a song or custom sound | Apple Clock | C | P (4 tones) | P / P |
| 7 | Snooze | Apple Clock | C | N | N / N |
| 8 | Several labelled timers | Apple Clock (iOS 17) | C | Y | N / Y |
| 9 | Quick timer presets | Apple, Forest | C | P (type min and sec) | N / P |
| 10 | Stopwatch with laps | Apple Clock | C | Y | N / Y |
| 11 | Live Activity, Dynamic Island, lock-screen countdown | Apple timers, Structured, Flow | C | N | N / N |
| 12 | Focus timer with work and break | Flow, Session, Forest, Structured | C | Y | Y / Y |
| 13 | Focus linked to a task or label | Centered, Sunsama, Flow (session titles) | C | Y | N / Y |
| 14 | Focus history and goal | Flow (colour calendar), Session | C | Y | Y / Y |
| 15 | Block distracting apps or sites | Forest Allow Lists, Flow | R | N | N / N |
| 16 | Game reward: tree grows, species, achievements | Forest | R | N | N / N |
| 17 | Focus with friends or family | Forest co-plant | R | N | N / N |
| 18 | Ambient sounds and soundscapes | Centered (150+ h), Forest | R | N | N / N |
| 19 | Sync to Health or Calendar | Flow, Forest (Apple Health) | C | N | N / N |
| 20 | Turn on Do Not Disturb during focus | Session | R | N | N / N |
| 21 | Session survives leaving the app | all | C | Y | Y / Y |
| 22 | Notification and chime at end | all | C | Y | Y / Y |
| 23 | Widgets, watch, menu bar | Flow, Session, Apple | C | N | N / N |
| 24 | Big clock, 12/24 h | Apple | C | Y | Y / Y |
| 25 | Commitment mode, break reminders | Flow | R | N | N / N |
| 26 | Activity log with delete | few | R | Y | Y / Y |

Totals: Old 12 Y + 2 partials (#6, #9) = 13.0/26 (12 Y: #1, 2, 3, 8, 10, 12, 13, 14, 21, 22, 24, 26). New drawn 8 Y + #6 partial = 8.5/26. New planned 14/26.

## 3. Top 5 missing features, ranked
1. **Reliable alarm when closed, plus Snooze** (#4, #7): the job of an alarm clock; push is designed, snooze is not in any design.
2. **Quick timer presets and a lock-screen countdown** (#9, #11): kitchen use; presets are cheap, Live Activity is not possible in a PWA.
3. **Sleep and wake schedule** (#5): ties the alarm to Schedule's first block (AUT-041 half-covers).
4. **Ambient sounds** (#18): Centered and Forest both lead with it; cheap to add as audio loops.
5. **Focus reward and "focus together"** (#16, #17): a household of two can co-plant; a small streak or tree is a cheap motivation layer.

## 4. Manual-entry jobs that could be automated
- Setting the wake alarm each day: suggest from the first block of tomorrow's routine, confirm once.
- Typing a timer: start timers from a recipe step or a block's length (Cook together, Schedule).
- Choosing a focus label: default to the task or block open now (Schedule already passes the task).
- Logging focus minutes into Schedule: AUT-006 (designed).
- Adding cities: suggest the time zone of an upcoming event or a contact's city.

## 5. Standout features from the wider market

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| Apple Clock | Multiple labelled timers; alarms linked to Health and Sleep Focus; day/night world map ([App Store](https://apps.apple.com/au/app/clock/id1584215688), [Wikipedia](https://en.wikipedia.org/wiki/Clock_(Apple))) | The baseline | Labelled timers, sleep link fit (via Schedule) |
| Forest | Gamified tree dies if you leave; Allow Lists; Time Guard schedules phone-free windows; co-plant with friends; real trees; tags and yearly stats ([App Store](https://apps.apple.com/au/app/forest-focus-for-productivity/id866450515)) | Makes focus feel like a game | Reward and co-planting fit; blocking does not (web) |
| Flow | Pomodoro, break reminders, commitment mode, session titles, Apple Calendar and Health sync, Live Activities, widgets ([App Store](https://apps.apple.com/app/id1423210932)) | Complete focus kit | Commitment mode and titles fit; Live Activity no |
| Session | Turns on Focus/Do Not Disturb during sessions; iCloud sync across devices ([Asian Efficiency](https://www.asianefficiency.com/productivity/best-pomodoro-timer-apps/)) | Silences the phone for you | Not possible from a PWA |
| Centered | Drift detection nudges you back; 150+ hours of focus music; tasks per Pomodoro (same source) | Keeps attention | Task link fits; drift detection no |
| Structured | Pomodoro with Live Activities and interactive widgets, Intervals for focus/break blocks ([App Store](https://apps.apple.com/au/app/id1499198946?l=en-au)) | Focus lives in the plan | Fits: AUT-006 |
| Tiimo | Timed subtasks with their own timers, focus sessions on the watch ([App Store](https://apps.apple.com/app/tiimo/id1480220328)) | Visual time for ADHD | Timed subtasks fit Schedule |

## Sources
- Apple Clock: https://apps.apple.com/au/app/clock/id1584215688 and https://en.wikipedia.org/wiki/Clock_(Apple) (does not cover iOS 18–26 changes)
- Forest: https://apps.apple.com/au/app/forest-focus-for-productivity/id866450515
- Flow: https://apps.apple.com/app/id1423210932
- Pomodoro roundup (Centered, Session, Focus Keeper, Flow): https://www.asianefficiency.com/productivity/best-pomodoro-timer-apps/
- Structured, Tiimo: see schedule.md

## Limits
Apple Clock's recent versions (iOS 18–26) are not covered by the pages read; snooze and custom sounds are taken from general knowledge of the app (the App Store text lists sounds and labels but not snooze). Whether Old alarms ring on a phone with the PWA closed was not tested, only read from DATA-MODEL. New scores are design scores.
