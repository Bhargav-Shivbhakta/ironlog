# Schedule: what we must build next

Date 2026-12-17. Sources: `ratings/schedule.md`, `ratings/market/schedule.md`, `design-system/core-jobs.md` §4, `architecture/17-automations-2.md` (AUT-001…007, 019–023, 041, 050–053), `architecture/10-ai.md`, `DATA-MODEL.md` §3.4, `ceo-requests-2026-12-17.md`.

Scores: Old 6.1, New drawn 5.9, New planned 8.3. Best rivals: Tiimo 7.8, Structured 7.6, Sunsama 7.0.

## 1. Verdict

- Schedule is the engine room of the house: blocks tick workouts, meals, chores and skin steps. That is real and no rival has it. But as a planner it is a list with a "now" mark. Structured and Tiimo give a visual timeline you drag, a gentle countdown and automatic replanning; we give a form.
- 12 of 16 core jobs are not in the new widget yet. The routine editor still lives only in the old page, and Schedule is not in the contrast and touch checks, so its readability score of 4.0 is a guess.
- To win we need three things: a real timeline, replan that confirms in one tap, and reminders that ring with the app closed. The links to the house are already ahead.

## 2. Missing, ranked

| # | Feature | Why it matters | Lives in | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Block sheet**: tick linked chores, tasks, skin steps and meals; open the link (Gym, Diet, URL); edit or delete an event; notes (core jobs 5, 6, 8–10) | A block you cannot open is a label | Sheet from the widget | Ticking the block ticks its items (AUT-007); links guessed by name | M | Must |
| 2 | **Day switcher** and **week list or grid**, "+" per day (jobs 4, 12) | Planning tomorrow is the main weekly job | L header; Wide size | Opens on today; tomorrow shown after 18:00 | M | Must |
| 3 | **Visual timeline** with now-line and colour by category | Core view of Structured and Tiimo | Wide size and Tall | Built from blocks, events, chores fitted, meals | M | Must |
| 4 | **Replan a missed block** (AUT-050): next free slot of the same category | Biggest time-saver; Structured Pro "Replan" | Card on Today and block row | "Gym missed. Move to 18:30?" One tap. Chores can be passed to the partner (AUT-053) | M | Must |
| 5 | **Reminders before blocks** with the app closed, Done and Snooze | Old reminds events only, 15 min, and only while open | Server push | Lead time per category; quiet hours | L | Must |
| 6 | **Overlap warning** and open-time counts line | Exists in Old; must not be lost. Also the overload hint | Add sheet; summary line | "3 blocks overlap. Fix?" | S | Must |
| 7 | **Drag to move or resize** a block (laptop and phone long-press) | The planner gesture; Old edits times in a form | Wide and Tall | Snaps to 5 minutes; suggests the free slot nearest | L | Should (top missing in our list). On phone, a time-chip fallback, never up/down arrows |
| 8 | **Wake and sleep follow the first and last block** (AUT-041) | Skin, water and the Clock alarm follow | Engine; Settings | Confirm once | S | Must |
| 9 | **Fit a task or chore into free time** (SCH-120, AUT-052) | Live in Old, manual | Find-time sheet | Morning proposal: "Put 'Call bank' at 15:00?" | M | Should |
| 10 | **Natural-language and voice add** ("dentist Tue 3pm") | Same parser as To-Do and Calendar | "+" field | Parsed preview, confirm | S | Should |
| 11 | **Morning plan and evening shutdown** (Sunsama's retention feature) | A ritual, not a view | Today cards | Morning: "Here is your day, change anything?". Evening: move unfinished or let go. Data exists | S | Should |
| 12 | **Propose the routine** from last month's ticks; "copy last week" | Building the routine by typing is the biggest chore | Routine editor and onboarding | Shows blocks you did 3+ weeks in a row; accept all or pick | M | Should |
| 13 | **Visual countdown** for the current block, plus timed subtasks with timers | Tiimo's strength for people who lose track of time | Widget M and L; Clock | Starts with the block | M | Should |
| 14 | **Search** events, chores, routine; **category chips** (jobs 15, 16) | Parity with Old | Search tab; Wide | none | S | Should |
| 15 | **Weekly review**: planned vs done by category, one suggestion | Retention; data already in Stats | Sunday card | Auto-written | S | Should |
| 16 | **Travel and buffer time** | Morgen, Tiimo | Block sheet | Needs a Calendar location and a maps service | M | Later |
| 17 | **OS widgets, Live Activity, watch** | Planners are used from the lock screen | Native app (CEO: later) | none | L | Later |
| 18 | **Photo of a paper timetable to blocks** | Tiimo has it | Routine editor | AI reads, you confirm | M | Later (paid AI) |

CEO requests for this app: sharing inside one app (4 below); native app for widgets and reliable alarms (5, 17). Every block control in the old page must still work (standing rule: never lose a feature).

## 3. What we do differently

1. **The day is built from the house.** A Gym block appears from the Training plan (AUT-019), meal blocks carry the Diet meals (AUT-023), a grocery-trip block appears when the list has items (AUT-020), bills and chores show in the day (AUT-021, 022). Nothing is typed twice.
2. **One tick, many ticks.** Log a workout and the Gym block ticks (AUT-001). Eat a planned meal and the meal block ticks (AUT-002). Tick a block and its chores, tasks, skin steps and meals tick (AUT-007).
3. **A day that fits two people.** "Find a time for both" overlays free time from the partner's Schedule and Calendar (if shared) and proposes three slots. Tiimo shares a timeline; we plan around the other person.
4. **A day that follows your body.** Workout day raises the meal block's target (AUT-040), skin routine moves with the workout (AUT-043), wake and sleep follow the first and last block (AUT-041).
5. **Replan that respects the household.** A missed chore block can be passed to the partner with one tap, and chores rotate fairly (AUT-053, 054). No planner knows who does the dishes.
6. **Approval-first.** Everything the app proposes appears as a card with Undo (Morgen's idea), never a silent rewrite of your day.

## 4. Sharing inside this app

- **Household levels:** `routines`, `scheduleCategories`, `blockDone` at Not shared / Can view / Can view and edit.
- **Busy only (new level for time data):** the other person sees "Busy 14:00 to 15:00" with no titles. This is the right default for anyone outside the household. Details in `sharing-model.md`.
- **Buddy:** share a routine with one friend as view-only (an accountability partner sees ticks, not private blocks).
- **Group up to 5:** share one **category** (for example "Study group") rather than the whole day. Tiimo shares up to five profiles; ours is per category, so nothing private leaks.
- **Coach or carer role:** Viewer plus "can add a block" (a coach schedules a session; a parent adds a school event). Blocks they add carry their name and the owner can remove them.
- Shared events live as one record, not copied to each person (Old copies them, DUP-4).

## 5. AI (included in the paid app)

- **Plan my week** from wake, sleep, work hours, goals and existing events, with the reason for each placement (`schedule.planWeek`).
- **Reschedule across the week** after a missed block, showing trade-offs (`schedule.reschedule`, AUT-051). Always a proposal.
- **Plain words to repeating blocks** (`schedule.parseRepeat`).
- **Photo to blocks** (later).
- **Fallback with no AI:** starter routines filled with the person's times; missed block goes to the next free slot of the same category; counts line shows overload; natural-language add uses the rules parser.

## 6. Risks and limits

- **Notifications:** web push on iPhone needs the Home Screen install and is not guaranteed like a native alarm. Do not market Schedule as a reliable alarm.
- **Time:** daylight saving and time zones must be right. Blocks have no id in Old (links are weekday plus text), so replan and sharing need block ids first (DATA-MODEL §2.5).
- **Whole-array writes** in Old lose data when two devices edit (DATA-MODEL §2.3). Fix before auto-replan, because replan writes often.
- **Sleep and wake** are health-adjacent. Say "suggestion", no medical claims.
- **Drag on phone** conflicts with scrolling; test with a real thumb at 390px.
- **Photo-to-blocks** sends an image to an AI service: needs explicit permission each time (App Store 5.1.2(i), third-party AI).
- **Accessibility:** Schedule has no contrast and touch measurement yet. Add it to the check pages before the redesign ships.

## 7. Open questions for the CEO

1. Is drag-to-move a launch must, or is "tap the time, pick a slot" enough on the phone for version one?
2. Do we offer "Busy only" sharing to people outside the household at launch (it is the privacy-safe way to coordinate), or keep Schedule household-only until later?
3. Should replan ever move something without asking (for example a chore after midnight), or always wait for a tap? I recommend always wait.
