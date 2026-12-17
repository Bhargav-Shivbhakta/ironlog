# Clock: what we must build next

Date 2026-12-17. Sources: `ratings/clock.md`, `ratings/market/clock.md`, `design-system/core-jobs-2.md` §11, `features/clock.md` (CLK-020…027, 060…065), `architecture/17-automations-2.md` (AUT-006, 041, 060, 062), `architecture/10-ai.md`, `DATA-MODEL.md` §3.4 and §3.7, `ceo-requests-2026-12-17.md`.

Scores: Old 5.5, New drawn 5.2, New planned 7.7. Apple Clock 7.4, Alarmy 6.7, Flow 6.6.

## 1. Verdict

- A clock app has one job that matters more than any other: **ring when it should**. Ours rings only while a page is open somewhere ("there is no push", DATA-MODEL). The design adds push, but on an iPhone web push is not a native alarm. Until the native app, we must not call it an alarm clock.
- Snooze is in no design. Apple Clock, Alarmy and every alarm app have it. Add it first; it is small.
- We do more than any rival in one place (alarms, timers, stopwatch, focus with history, world map with day and night) and feed Schedule and Skin. But each part is behind the best single-purpose app. Honest position: the household's time hub, not the best alarm.

## 2. Missing, ranked

| # | Feature | Why it matters | Lives in | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Alarm that rings with the app closed** (server push, ringing sheet, Dismiss) | The job of an alarm | Server push + Hub-wide ringing sheet (job 5) | Alarm times become push reminders at save | L | Must (web best effort; native later, CEO) |
| 2 | **Snooze** (5, 10 min) and **dismiss** from the lock screen (AUT-060 has Done and Snooze for tasks; reuse) | Missing in every design | Ringing sheet; push action | Remembers the person's usual snooze | S | Must |
| 3 | **Alarm sheet**: add, edit, delete with time, label, days, sound (jobs 3, 4) | Widget only toggles today | Sheet from "+ Alarm" | **Suggest tomorrow's wake time** from the first block of tomorrow's Schedule; confirm once | S | Must |
| 4 | **Timers**: several, labelled; quick presets 5, 10, 20 min (jobs 6, 7) | Kitchen use; Apple has labelled timers | Timers tab in L | Start a timer from a recipe step (Cook together) or a block's length (Schedule) | S | Must |
| 5 | **Focus controls**: presets 25/5, 50/10, 15/5, label, pause, skip, +1 min, end, today's goal (jobs 9–11) | Exists in Old; must not be lost | Focus row in L | Label defaults to the task or block open now; minutes logged to the block (AUT-006) | S | Must |
| 6 | **Stopwatch with laps** (job 13) | Exists in Old | Stopwatch tab | none | S | Must |
| 7 | **World times** row, add cities; day/night map (job 12) | Exists in Old | Wide size; map in app | Suggest the city of an upcoming event or a contact's city | S | Must |
| 8 | **Sleep and wake schedule**: bedtime reminder, wake alarm, sleep goal (Apple Bedtime) | Ties Clock, Schedule, Skin | Alarm sheet "Sleep" | AUT-041: skin and water follow wake and sleep. With the Health shortcut (CEO), sleep read from the phone shows last night's real sleep | M | Should |
| 9 | **Ambient sounds** (rain, brown noise) for focus and sleep | Centered and Forest lead with it | Focus row | Plays during focus; stops at the end | S | Should (own audio only, see risks) |
| 10 | **Focus streak and tree/reward**, **focus together** with the partner (Forest co-plant) | Cheap motivation; household fit | Clock widget; Pledge | Today's minutes feed the Pledge (AUT-044) | M | Should |
| 11 | **More sounds** than four tones; own sound later | Apple has a library | Alarm sheet | none | S | Should |
| 12 | **Break reminders and commitment mode** (Flow) | Keeps sessions honest | Focus row | none | S | Later |
| 13 | **Lock-screen countdown / Live Activity**, widgets | Apple timers, Structured | Native app (CEO: later) | none | L | Later |
| 14 | **Focus Mode / Do Not Disturb** during sessions | Session app | Native app only | none | L | Later |
| 15 | **Block distracting apps** (Forest, Flow) | Core of Forest | Native only, with Screen Time API | none | L | Never for web; consider native |
| 16 | **Wake-up missions** (Alarmy: scan a barcode, solve a puzzle) | Alarmy's whole value | Native | none | L | Later |

CEO requests for this app: reliable alarms and widgets in the native iPhone app (items 1, 13); Apple Health sleep read through the Shortcuts bridge (item 8); sharing inside one app (4 below).

## 3. What we do differently

1. **The alarm follows your day.** Tomorrow's first block sets the suggested wake time; workout days move it earlier by the time the warm-up takes; skin routine and water plan follow wake and sleep (AUT-041, 043).
2. **Focus that is logged where it belongs.** A focus session on "Write report" ticks the Schedule focus block and adds minutes to the task and to a linked Pledge (AUT-006, 044). Forest and Flow keep a private history; ours feeds the house.
3. **Timers that come from other apps.** "Simmer 12 minutes" starts a labelled timer from a Cook-together step; "rest 90 s" from a Training set.
4. **Focus together at home.** Two people start the same focus session on separate phones, see each other's progress, and share the day's total. No rival does that without friends and accounts.
5. **Time zones for the family.** The world row shows a partner's or relative's city with day or night and whether it is a good hour to call.

## 4. Sharing inside this app

Alarms and timers are mostly private. Sharing here is small but useful.

- **Household:** `alarms`, `focusSessions` at Not shared / Can view / Can view and edit (CLK-002 switch).
- **Partner can switch your alarm on or off** only at "Can view and edit". Default stays household default, but I recommend alarms default to **Can view** so nobody turns the other's alarm off by accident.
- **Buddy or group (up to 5), focus only:** a focus room shows who is focusing now and total minutes. Roles: Member and Host; no chat, no content, which keeps moderation duties out (App Store 1.2).
- **Coach role:** sets a recommended sleep or focus goal; the person accepts it.
- Details: `sharing-model.md`.

## 5. AI (included in the paid app)

Clock needs little AI. Be honest about that.

- **Plan a wake and sleep time** from tomorrow's plan and the person's sleep goal (rules first).
- **Name a timer or focus session** from the task title.
- **Fallback with no AI:** presets, the first-block rule, and the day's totals. Nothing is lost.

## 6. Risks and limits

- **Alarm reliability** is the biggest risk. iOS web push is allowed only for Home Screen apps (16.4+), is not guaranteed on time and can be silenced by Focus modes. A late or missed alarm is a real-life harm. Put a clear line in onboarding and Settings: "Use your phone's own alarm for anything important until the iPhone app."
- **Audio on web** must be unlocked by a tap and stops when the phone sleeps. Timers in a closed page do not fire without push.
- **Live Activity, Do Not Disturb, app blocking** cannot be built in a PWA.
- **Sounds and music:** use only audio we own or have licensed. No streaming-service tracks. Sleep sounds and "white noise" must not make health claims.
- **Sleep:** estimates only; no medical claims (App Store 1.4.1 wants a "check with a doctor" reminder for medical-style claims; a sleep goal is not medical, keep it that way).
- **Missing script:** `assets/ink.js` returns 404 on every Clock load (rating note). Fix as a bug.
- **Contrast and layout:** Clock scrolls sideways at 720 to 1080 px and clips text to 1320 px (CHECKS L-3). Bug fixes may go straight in.

## 7. Open questions for the CEO

1. Do we call it an alarm clock before the native app, or say "reminders" and keep the phone's alarm for the wake-up?
2. Is "focus together" worth building before the partner features of other apps?
3. Do we want ambient sounds at launch (needs an audio source we own)?
