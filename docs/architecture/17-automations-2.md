# 17 (part 2). The automation catalogue and the new homes

Part 1 ([17-automations.md](17-automations.md)) has the principles, safety rules, data and requests. This page lists
**every automation** (46) and, in section 5, **the home of every INT row and every formerly UNHOMED HUB row**, read by
`tools/docs/build_home_map.py`.

Key: **Default** is the mode a new user gets: Do = Do it, Ask = Ask me, Show = On (display only), Off. "parity" =
one of today's 17 Links rules (`LINK_RULES`, assets/app.js); it keeps its switch, its settings and, for the two
current users, its current state. **Plan**: R = plain rules, free with the apps it touches; AI = through the AI door,
counted in that paid app's AI cap, Ask only. **Undo**: every Do run is also undoable from Recent activity (30 days);
the column names the extra, local way. Events in *italics* are new (requests R-1…R-9 on part 1).

## 1. Schedule follows what you did

| ID | Automation | When | If | Then | Engines · kinds | Shown | Undo | Default | Plan | Covers |
|---|---|---|---|---|---|---|---|---|---|---|
| AUT-001 | Workout logged → Gym block (parity `gym`) | `workout.saved`, `cardio.saved` | Block linked to Training, or its name has a keyword (setting: gym, workout, training, lift, cardio); not unticked by you today | `tick.set(blockDone)` via auto:gym | Training, Routines, Tick · `blockDone` | Block mark "from Training"; toast | Untick the block (remembered) | Do | R | INT-005, INT-025, INT-062, HUB-063 |
| AUT-002 | Meals eaten → meal block (parity `meals`) | `meal.logged`, `meal.skipped` | Every meal linked to the block eaten or skipped | Tick the block | Nutrition, Routines, Tick | Block mark "from Diet" | Untick | Do | R | HUB-063 |
| AUT-003 | Skin steps → skin block (parity `skin`) | `skin.stepTicked` | Every linked step done | Tick the block | Skin, Routines, Tick | Block mark "from Skin" | Untick | Do | R | HUB-063 |
| AUT-004 | Chores → chore block (parity `chores`) | `chore.done`, `chore.undone` | Every linked chore done today; undo removes only a tick this rule made | Tick / untick the block | Chores, Routines, Tick | Block mark "from Chores" | Untick | Do | R | INT-048, INT-049 |
| AUT-005 | Tasks → task block (parity `tasks`) | `task.done`, `task.reopened` | Every linked task done | Tick / untick the block | Tasks, Routines, Tick | Block mark "from To-Do" | Untick | Do | R | HUB-063 |
| AUT-006 | Focus minutes → focus block (parity `focus`); sessions show in Schedule | `focus.ended` | Today's focus minutes ≥ setting (25) and block name has a keyword | Tick the block; sessions appear through `agenda.source` | Timers, Routines, Agenda · `focusSessions` | Block mark "25 min focus" | Untick | Do | R | INT-040, INT-047 |
| AUT-007 | Block ticked → its linked items ticked | `block.ticked` (via user only) | Items are yours or household; not done yet | Tick each linked meal, skin step, chore and task | Routines, Tick, Nutrition, Skin, Chores, Tasks | One toast: "Lunch block: 2 meals, 1 task done" | One Undo for all | Do | R | INT-037, INT-038, INT-039 |

AUT-007 and AUT-002…005 are the one guarded pair (part 1, G-1): ticking items ticks the block, ticking the block
ticks the items; the no-op stop (G-2) ends it after one step.

## 2. Tasks, reminders and what shows where

| ID | Automation | When | If | Then | Engines · kinds | Shown | Undo | Default | Plan | Covers |
|---|---|---|---|---|---|---|---|---|---|---|
| AUT-010 | Bill due → "Pay …" task + reminder (parity `bills`) | *`bill.due`* (device; `dailyPlan` when closed) | Unpaid; due within N days (3); reminder time (09:00) | `tasks.add` with amount and category; reminder; ticks itself on `bill.paid` | Money, Tasks, Reminders | Task tag "from Budget" | Delete the task | Do | R | INT-057, HUB-063, HUB-065 |
| AUT-011 | Bill task ticked → paid in Budget, expense logged (parity `billpay`) | `task.done` (bill task) | Bill still unpaid; your own bill or a household bill (never the partner's personal bill, AU-6) | `bills.pay` + `tx.add` as one action | Tasks, Money | Toast with the amount | Undo: unpay + remove expense | Do (you two); Ask for new users (Q-3) | R | INT-011, HUB-063 |
| AUT-012 | Grocery trip → task with items left, by store (parity `grocery`) | Time: N days (1) before the trip, at 18:00 | Trip has open lines | Task with items grouped by store; ticks itself on `shop.weekCompleted` | Shopping, Tasks, Reminders | Task tag "from Grocery" | Delete the task | Do | R | HUB-063 |
| AUT-013 | Birthdays and anniversaries (parity `birthdays`) | *`occasion.upcoming`* | Close circle: gift task N days (7) ahead; everyone: night-before reminder (21:00), wish task on the day | Tasks + reminders | Agenda (occasions), Tasks, Reminders | Task tag "from Calendar" | Delete | Do | R | HUB-063 |
| AUT-014 | Meal reminders (parity `mealrem`) | Time: N min (15) before each planned meal; nudge after N min (45) | Today only; meal not eaten or skipped | Reminder; stops on `meal.logged` / `meal.skipped` | Nutrition, Reminders | Push / in-app alert | Snooze or switch off | Do | R | HUB-063 |
| AUT-015 | Skin routine reminders (parity `skinrem`) | Time: morning (07:00) and night (21:30), or AUT-041 times | That routine not done; names tonight's treatment | Reminder | Skin, Reminders | Push | Snooze | Do | R | HUB-063 |
| AUT-016 | List due reminders (parity `listrem`; Checklists' due lists now live in Notes lists) | Time: due day, N days (0) before, at 09:00 | Items left for you or for nobody | Reminder that opens the list | Tasks (`lists`), Reminders | Push | Snooze | Do | R | HUB-063 |
| AUT-017 | Evening "still needs you" nudge (parity `nudges`) | Time: 20:00 | Overdue bills (always); tasks open today; missed water drinks | One reminder; the same list in Needs you | Money, Tasks, Body, Reminders | Push + Needs you | — (read only) | Do | R | HUB-064 |
| AUT-018 | Timed tasks appear as blocks; dated tasks in Calendar | `<kind>.changed` (tasks) | Task has a time or a date | Shown through `agenda.source` (no copy) | Tasks, Agenda | In Schedule and Today at its time | — | Show | R | INT-036, INT-046 |
| AUT-019 | Workout block from the Training plan (SCH-100) | `training.planChanged` | Training day | Block shown through `agenda.source` | Training, Agenda | Workout block | — | Show | R | INT-041 |
| AUT-020 | Grocery trip block (SCH-101) | `shop.lineAdded`, trip date | A trip planned | Block shown | Shopping, Agenda | Trip block | — | Show | R | INT-042 |
| AUT-021 | Bills in Today and Schedule | `bills` changed | Bill due in range | Shown through `agenda.source`; Pay / Unpay from Budget L | Money, Agenda | Bills panel, block | — | Show | R | INT-057 |
| AUT-022 | Chores due in Calendar and Schedule | `chores` changed | Chore due | Shown through `agenda.source` | Chores, Agenda | Calendar row, chore block | — | Show | R | INT-045, INT-050 |
| AUT-023 | Diet meals under their Schedule block | `meals` changed | Meal linked to a block | Shown under the block | Nutrition, Routines, Agenda | Meal rows in the block | — | Show | R | INT-032 |

## 3. Kitchen, stock and money

| ID | Automation | When | If | Then | Engines · kinds | Shown | Undo | Default | Plan | Covers |
|---|---|---|---|---|---|---|---|---|---|---|
| AUT-030 | Eating a planned meal uses pantry stock | Inside `nutrition.log()` (one action), then `meal.logged` + `pantry.moved` | Product tracked; ingredients known; big-pot share used | `inventory.move(-qty, 'meal', diaryId)` | Nutrition, Inventory · `pantryMoves` | Meal note "Used 150 g rice" | Undo the meal reverses the moves; "Don't take from pantry this time" | Do | R | INT-029, INT-030 |
| AUT-031 | Low stock → this week's Grocery list | `stock.low` | Not already on this or next week's list; not dismissed this week | Proposal: add a line with the usual store and amount | Inventory, Shopping · `shopLines` | Grocery and Diet: "Running low: rice, eggs · Add all" | Remove the lines in one go | Ask | R (basic list in Diet if Grocery not owned) | INT-027 |
| AUT-032 | Running low → one "Restock" task (parity `restock`) | `stock.low` | Low or finished pantry items | One task listing them | Inventory, Tasks | Task tag "from Pantry" | Delete | Do (you two); Off for new users if AUT-031 on (Q-4) | R | HUB-063 |
| AUT-033 | The meal plan builds the Grocery list | *`mealPlan.changed`*; time: 2 days before the trip | Ingredients − stock − already listed (`diet.groceryFromPlan`, pure rules) | Proposal of lines, grouped by store | Nutrition, Inventory, Shopping | Grocery: "From your meal plan: 12 items · Review" | Remove the added lines | Ask | R | INT-027, INT-030 |
| AUT-034 | AI meal plan that uses the pantry and fits the budget | Person asks, or weekly (setting) | Paid Diet; AI cap left | `diet.mealPlan` proposal | AI, Nutrition, Inventory | Review sheet | Not applied until accepted | Off | AI | — (new) |
| AUT-035 | Bought groceries go into stock (pantry and skin) | `shop.lineBought`, `shop.weekCompleted` | Product tracked (per product "Track stock") | `inventory.move(+qty, 'bought')`; a skin refill resets that product to full (your own products only; a partner's product gets an inbox note, AU-6) | Shopping, Inventory, Skin | Trip summary: "Put away 14 items, 1 skin refill" | Untick bought reverses; Undo the trip | Do | R | INT-028, INT-054, INT-055, INT-056 |
| AUT-036 | Finishing a trip logs spending in Budget (parity `tripexp`) | `shop.weekCompleted` | Trips finished after turning on; scope setting (shared, split half / mine) | `tx.add` with category Groceries | Shopping, Money | Toast with the amount; Budget row "from Grocery" | Undo removes the expense | Do (you two); Ask for new users (Q-3) | R | HUB-063 |
| AUT-037 | Skin product low → Grocery | `skin.productLow` (≤ 15 %) | Not on the list already | Proposal: `skin.sendToGrocery` | Skin, Shopping | Skin widget: "Cleanser low · Add to Grocery" | Remove the line | Ask | R | INT-014, INT-053 |
| AUT-038 | Skin product low reminder (parity `skinstock`) | `skin.productLow` | Remind time (09:00) | Reminder | Skin, Reminders | Push | Snooze | Do | R | HUB-063 |

## 4. Body, plan and time

| ID | Automation | When | If | Then | Engines · kinds | Shown | Undo | Default | Plan | Covers |
|---|---|---|---|---|---|---|---|---|---|---|
| AUT-040 | Workout day raises calories and protein | `time.dayChanged`, `training.planChanged` *{dates}*, `workout.finished` | Training-day targets set in Diet goals; inside the health limits | Day-level target override (`targetsFor`) | Training, Nutrition, Body | Diet ring: "Training day: +300 kcal, +20 g protein" | "Use normal targets today" | Do if targets set, else Off | R | INT-004, INT-021, INT-024 |
| AUT-041 | Skin and water follow wake and sleep | *`day.shapeChanged`* | Person keeps "Follow my day" on | Skin reminder times = wake + 30 min / sleep − 60 min; water slots spread from wake to sleep − 2 h | Routines, Skin, Body | Settings line "Follows your Schedule: up 6:30" | Set fixed times | Do | R | INT-052 |
| AUT-042 | Water plan adapts | `water.logged`, slot time passes, `workout.finished`, `weather.updated` | Behind plan; or workout or hot day (≥ 30 °C) | (a) re-spread what is left over the slots left; (b) propose a higher goal for today within limits | Body, Weather, Training | Water widget: "Plan updated: 4 × 300 ml left"; "Hot day: +500 ml?" | "Back to my plan" | (a) Do (b) Ask | R | — (new) |
| AUT-043 | Skin routine follows the workout day | `workout.finished`, `training.planChanged` | Routine has a workout-day variant | Today's routine uses it (no copy) | Training, Skin | Skin widget: "Workout day routine" | Pick the other routine | Show | R | INT-051 |
| AUT-044 | Pledge ticks itself when its linked habit is done; streaks | `tick.changed` and the done events Goals listens to | Pledge proof is "auto" (per pledge) | `pledge.dayMarked` via auto | Goals, Tick, `goal.proof` providers · `pledges` | Pledge row "Ticked from Training" | Unmark; switch the pledge to manual | Do | R | INT-012, INT-026, INT-033, INT-058 |
| AUT-050 | Missed block → next free slot | *`block.missed`* | Category has "Can move" (gym, study, chores, errands; never events, sleep, fixed meals); a free slot ≥ its length later today, else tomorrow; moved < 2 times | `routines.moveBlock(date…)` that day only | Routines, Agenda | Now card: "Gym missed · Move to 18:30 / Skip today" | Back to its time | Ask | R (`schedule.reschedule` rules) | — (new) |
| AUT-051 | AI reschedule across the week | Person asks after a missed block | Paid Schedule; cap left | `schedule.reschedule` proposal | AI, Routines, Agenda | Review sheet with reasons | Not applied until accepted | Off | AI | — (new) |
| AUT-052 | Chores fitted into free time | `time.dayChanged` (morning), `chore.passed`, `chore.snoozed` | Due today, no block, length known (15 min default), free slot in waking hours | Proposal: a time for each; accepted → `plannedAt`, shown in Schedule | Chores, Agenda | Today: "Fit 3 chores into free time · Review" | Remove the times | Ask | R | — (new) |
| AUT-053 | "Can't do it" → reschedule or pass | *`chore.cantDo`*, *`task.cantDo`* | — | Three ready choices, best first: next free slot; pass to partner (inbox request they accept); skip this time | Chores, Tasks, Agenda, Sharing | Chore or task sheet | Toast Undo; partner can decline | Ask | R | — (new) |
| AUT-054 | Chores rotate fairly between the two people | `chore.done`, `chore.passed`, weekly | Rotation on; "fair" household setting | Next turn to the person with less effort-weighted load over 4 weeks (ties alternate; a pass counts for the passer) | Chores · `settings/chores` (H) | "Next: Sam (fair share)"; weekly line in Chores | "Swap turn" | Turns: Do (as today); fair: Off until one person turns it on and both agree (Q-5, answered) | R | — (new) |

## 4b. Notifications, catch-up and later triggers

| ID | Automation | When | If | Then | Engines · kinds | Shown | Undo | Default | Plan | Covers |
|---|---|---|---|---|---|---|---|---|---|---|
| AUT-060 | Lock-screen Done / Snooze | Push action tap | Device shows actions; else the tap opens the item's sheet | `reminderAction`: Done → `tick.set`; Snooze → 10 / 30 / 60 min | Reminders, Tick, server (R-11) | Recent activity: "Done from the lock screen" | Undo on next open | Do (with push on) | R | — (new) |
| AUT-061 | While you were away | `app.visible` after missed time rules | — | `checkNow()`: run missed rules once; one summary | Automations | "While you were away: 2 done, 1 needs you" | Per run | Do | R | HUB-064, HUB-065 |
| AUT-062 | Daily plan with the app closed | Server `dailyPlan` | Push on | Queue reminders and `proposals` only (F8) | Server, Reminders | Push | — | Do (with push on) | R | HUB-065 |
| AUT-070 | Siri and Shortcuts (later) | iOS Shortcut opens `/do?cmd=…` | Command registered | Run with a confirm toast | Command, UI | Toast with Undo | Toast | Off | R | INT-063 |
| AUT-071 | Arrive somewhere (later) | iOS Shortcuts "Arrive at" automation opens a `/do` link | Set up by the person; we store no location | Gym: open the logger; store: the list in store order | Command, UI | Opens the screen | — | Off | R | — (new) |
| AUT-072 | Free-form voice and typed requests | Voice or command box | Paid app; cap left | `command.interpret` → one known command, confirmed | Command, AI | Confirm line | Toast | Ask | AI | HUB-071 |

Count: 7 + 14 + 9 + 10 + 6 = **46 automations**: 17 are today's Links rules (parity), 7 are Show rules, 3 are AI
(all Ask-only, paid), 9 are new behaviour (marked "— (new)"); the rest carry today's cross-app links.

## 5. Homes for the home map

Read by `tools/docs/build_home_map.py` (rows `| IDs | Home | Where |` in this section only). Home types as in
[home-map.md](../features/home-map.md), plus **Automation**. "Engine" rows have no screen of their own: the widget
or screen that uses them is already homed by its own WID or app row.

| IDs | Home | Where |
|---|---|---|
| INT-001, INT-006, INT-007, INT-008, INT-009, INT-010, INT-013, INT-016, INT-017 | Engine-only | Widgets call the domain engine's API (Training, Nutrition, Shopping, Chores, Routines/Tick, Tasks, Skin, Agenda, Tasks notes); the widget rows carry the controls |
| INT-011 | Automation | AUT-011 bill task → paid; widget Pay/Unpay through Money API |
| INT-012, INT-026, INT-033, INT-058 | Automation | AUT-044 Pledge ticks from linked habits (Goals, Tick, goal.proof) |
| INT-014, INT-053 | Automation | AUT-037 skin product low → Grocery; skin.sendToGrocery |
| INT-020 | Engine-only | AI door uses the person's own key server-side when one is saved (CEO now; any user, DECISIONS 2026-12-16 Automation answers; 17.10 B) |
| INT-004, INT-021, INT-024 | Automation | AUT-040 workout day targets; Diet/Training read through Nutrition and Body APIs |
| INT-022 | Engine-only | Training's Diet tab saves meal order through the Nutrition API |
| INT-005, INT-025, INT-062 | Automation | AUT-001 workout logged → Gym block (Settings > Automations) |
| INT-027, INT-030 | Automation | AUT-031 low stock → list, AUT-033 meal plan → list; nutrition.addToShoppingList |
| INT-028, INT-054, INT-055, INT-056 | Automation | AUT-035 bought groceries go into stock (pantry and skin) |
| INT-029 | Automation | AUT-030 eating a planned meal uses pantry stock (step of nutrition.log) |
| INT-031, INT-034 | Engine-only | Routines API (meal times, time slots for tasks) |
| INT-032 | Automation | AUT-023 meals under their block (Show) |
| INT-035 | Engine-only | Schedule's block sheet links tasks through the Tasks API |
| INT-036, INT-046 | Automation | AUT-018 timed tasks as blocks, dated tasks in Calendar (Show) |
| INT-037, INT-038, INT-039 | Automation | AUT-007 block ticked → linked items ticked |
| INT-040, INT-047 | Automation | AUT-006 focus minutes → focus block; sessions via agenda.source |
| INT-041 | Automation | AUT-019 workout block from the Training plan (Show) |
| INT-042 | Automation | AUT-020 grocery trip block (Show) |
| INT-043, INT-044 | Engine-only | Agenda: a shared event is stored once and shows in both Schedules (Sharing) |
| INT-045, INT-050 | Automation | AUT-022 chores due in Calendar and Schedule (Show) |
| INT-048, INT-049 | Automation | AUT-004 chores → chore block, undo removes the tick |
| INT-051 | Automation | AUT-043 skin routine follows the workout day (Show) |
| INT-052 | Automation | AUT-041 skin and water follow wake and sleep |
| INT-057 | Automation | AUT-021 bills in Today and Schedule (Show), AUT-010 bill task |
| INT-060 | Engine-only | Identity (sign-in decides who you are) and Sharing (Me/partner switch) |
| INT-063 | Engine-only | UI router deep links (`/do` links later, AUT-070) |
| INT-064 | Engine-only | Widgets frame: header opens the app's route |
| HUB-062, HUB-063, HUB-064, HUB-065, HUB-066 | Automation | Settings > Automations: master switch, rules with modes, Needs you, Coming up + Check now, Recent activity (17.4) |
| HUB-001, HUB-002, HUB-005 | App | Sign-in screen (features/account) and Settings > Account > Sign out (Identity) |
| HUB-006 | App | Phone: Settings tab profile row (design-system/today.md, Navigation) |
| HUB-007 | Engine-only | Settings (per person) and Widgets saved layouts per person |
| HUB-008, HUB-009, HUB-014, HUB-015 | App | Laptop shell sidebar: Add, Today, Apps, Search, Settings, Your apps; brand collapses, double-click refreshes; clock links to Clock |
| HUB-010 | App | Search tab and Ctrl K (Search engine; design-system/today.md) |
| HUB-011, HUB-076 | Sheet | Add button and Ctrl Shift N open the Add sheet (task: date, time, priority, Only me/Shared) |
| HUB-012, HUB-013 | App | Laptop shell top bar: full screen, close window |
| HUB-016 | Engine-only | UI theme: bar, add button and selected tab take the open app's colour |
| HUB-025, HUB-026, HUB-027, HUB-028, HUB-029, HUB-030 | Engine-only | No frames: router routes, router.back, route guards, leave hook + Sync flush, re-read, Me/partner switch |
| HUB-031 | App | Phone tab bar Today · Apps · Settings with Add and Search (replaces Back/Home/Apps) |
| HUB-032 | App | Apps page: Clock is a laptop route and a Today widget; Checklists retired (DECISIONS 2026-12-16) |
| HUB-033, HUB-035, HUB-036, HUB-037 | Widget | Today: banner (live dot dropped, needs OK), day rings, widget grid, edit bar (design-system/today.md) |
| HUB-034, HUB-059, HUB-060 | Sheet | Today banner sheet: replay, style and lights, rotation (design-system/today.md) |
| HUB-038 | Widget | Budget L widget: Bills panel, Pay / Unpay (design-system/today.md) |
| HUB-039, HUB-040, HUB-041, HUB-042, HUB-043 | App | Apps page (laptop Hub) and phone More sheet from nav.apps(); order, categories, hidden apps in settings/hub (14.2) |
| HUB-045, HUB-046, HUB-047, HUB-048, HUB-049, HUB-050 | App | Today's Insights page and weekly Insights card (Insights engine; modules on/off = insights.setModuleOn) |
| HUB-051 | Retired | Laptop "Classic look" switch retired (DECISIONS 2026-12-16, with WID-014) |
| HUB-053 | App | Settings > Appearance: the three themes replace the palette gallery (DECISIONS 2026-12-14) |
| HUB-057 | App | Settings > Household: each person's colour (partner strip, who-did-it marks) |
| HUB-061 | App | Settings > Display and text: Reduce motion (UI follows the system setting) |
| HUB-069 | Sheet | Schedule widget settings sheet: auto-scroll |
| HUB-071 | App | Settings > Voice: free-form switch, now command.interpret through the AI door (paid; AUT-072) |
| HUB-075 | Retired | Settings of the fake phone home screen, retired with it (DECISIONS 2026-12-14) |
| HUB-100 | Engine-only | Routines categories() |
| HUB-101 | Engine-only | Settings device preferences (settings.device); profile key gone (Identity) |
| HUB-102 | Engine-only | Weather engine (Open-Meteo), AI door (Claude); GitHub app list retired (DECISIONS 2026-12-16) |
| HUB-103 | Engine-only | Training templates; the CEO's own plan becomes his data (A-12) |
| WID-014 | Retired | Laptop New look / Classic switch retired (DECISIONS 2026-12-16) |
| DIET-107 | App | Settings > AI: own Claude key saved server-side, with error messages and fallback (any user, DECISIONS 2026-12-16; 17.10 B) |
| HUB-052 | App | Settings > Appearance: Theme Light / Dark / Auto (phone: Profile > Appearance; laptop: Settings window > Appearance) |
| HUB-054, HUB-055, HUB-056 | App | Settings > Appearance > Tint Glass: four glass colours, Glass opacity (3 to 14 %, capped for contrast) and Frost blur, Reset glass colours with Undo |
| HUB-058 | App | Settings > Appearance > Background > Wallpaper: presets, your own photo, remove; Reset to defaults (Display and text) clears it |

The other 10 INT rows (INT-002, 003, 015, 018, 019, 023, 059, 061, 065, 066) are homed by architecture 14.2 in the
builder (Body, Tick, Timers, UI, Sync, Command engines; INT-059 Settings > Appearance). Every INT row is homed once.

HUB-052, 054, 055, 056 and 058 (CEO question Q-7) are kept and homed in Settings > Appearance (2026-12-23, launch line A1; mockup
in the Today launch round). The CEO may still retire glass or wallpaper; that would be a DECISIONS entry and a Retired row here.
