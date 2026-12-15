# Core jobs from the widget, part 1 of 2

**The CEO's rule (2026-12-15):** every widget, at its Large size (and the Wide and Tall sizes) together with the
sheets opened from it, must do **all** the main things its app is for: 100 % of the app's core jobs. Only setup and
configuration, programme editing, imports and exports, and deep history or analysis may stay in the full app.

This page lists, for 16 widgets, the app's purpose, its complete list of core jobs (with feature IDs from
[docs/features/](../features/)), what stays in the app and why, and for each job whether the Today mockup
([design/today-mockup.html](../../design/today-mockup.html), revision 4) does it now and how it should be done from
the widget. It replaces the "old against new" view of [widget-coverage.md](widget-coverage.md) as the target.

> **Status:** analysis, 2026-12-15, Product analyst. Awaiting review. No design file was changed. Every "how"
> below is a proposal: each layout or behaviour change needs a mockup and the CEO's OK before it is built.

## Marks

| Mark | Means |
|---|---|
| **Yes** | The mockup widget does it now (checked by clicking it in the test harness, phone and laptop, all four times of day) |
| **Sheet designed** | In today.md or the parity tables, but the mockup only shows a toast or does not draw it yet |
| **Missing** | Not in the widget or its sheets; today only in the app (or only in Today's Add sheet or Search tab, which are not the widget) |

**Sizes.** S 2 × 2, M 4 × 2 and L 4 × 4 exist. **Wide (8 × 4) and Tall (4 × 8) are new, proposed sizes**: they are
not in the design system yet and need the CEO's OK. They take one row each on the phone (Tall scrolls inside its
card) and two or more columns on the laptop. Everything marked "L" also works in Wide and Tall.

## The answer

**222 core jobs across 16 widgets. 77 are done from the widget now (35 %), 21 more have a designed sheet that
is not drawn yet (44 % once they are), and 124 are missing.** No widget reaches 100 % today; Water (70 %),
Photos (56 %) and Chores (55 %) come closest; Diet, Schedule, To-Do and Clock are lowest (19 to 23 %).

| # | Widget | Core jobs | Yes now | Sheet designed | Missing | Done now | Once drawn |
|---|---|---|---|---|---|---|---|
| 1 | Training | 22 | 7 | 1 | 14 | 32 % | 36 % |
| 2 | Diet | 21 | 4 | 3 | 14 | 19 % | 33 % |
| 3 | To-Do | 18 | 4 | 0 | 14 | 22 % | 22 % |
| 4 | Schedule | 16 | 3 | 1 | 12 | 19 % | 25 % |
| 5 | Calendar | 18 | 6 | 1 | 11 | 33 % | 39 % |
| 6 | Grocery | 13 | 4 | 0 | 9 | 31 % | 31 % |
| 7 | Budget | 14 | 6 | 1 | 7 | 43 % | 50 % |
| 8 | Skin | 16 | 5 | 3 | 8 | 31 % | 50 % |
| 9 | Chores | 11 | 6 | 1 | 4 | 55 % | 64 % |
| 10 | Pledge | 8 | 4 | 0 | 4 | 50 % | 50 % |
| 11 | Clock | 13 | 3 | 0 | 10 | 23 % | 23 % |
| 12 | Notes and lists | 19 | 7 | 5 | 7 | 37 % | 63 % |
| 13 | Photos | 9 | 5 | 4 | 0 | 56 % | 100 % |
| 14 | Cook together | 9 | 4 | 0 | 5 | 44 % | 44 % |
| 15 | Water | 10 | 7 | 1 | 2 | 70 % | 80 % |
| 16 | Up next | 5 | 2 | 0 | 3 | 40 % | 40 % |
| | **All** | **222** | **77** | **21** | **124** | **35 %** | **44 %** |

## How the missing jobs fit into a widget

The 124 missing jobs fall into a few patterns. If every widget uses the same patterns, the widgets stay simple at
rest and all the jobs are one or two taps away:

| Pattern | What it is | Missing jobs it closes |
|---|---|---|
| **Item sheet** | Tap a row (task, meal, block, event, chore, step, alarm, transaction, note) for a sheet with everything about that item: edit, details, status, delete | 43 |
| **Direct control in L** | A chip, line, switch or button added to the L layout (day switcher, Settle all, Claim prize, reaction chips) | 28 |
| **Task sheet from a button** | A sheet opened by a named button (Check in, Log, Start cooking, Finish trip, Pantry, Find time) | 20 |
| **Tab row in L** | Two to four tabs at the top of L (Weights / Cardio, Today / Upcoming / Week, Alarms / Timers / Focus / Stopwatch) | 12 |
| **Wide or Tall size** | Room for a week grid, month grid, all tasks, world times | 9 |
| **Header menu (…)** | Less frequent jobs: Swap today, Log all planned, Templates, Filters | 8 |
| **Row menu** | Long-press or swipe a row: Today, Tomorrow, Pick a date, Give to partner, Delete, Later | 4 |

Rules for all of them: every sheet opens from the widget itself (header, row, button), never only from the Add
button; every change ends with a toast Undo; the header still opens the full app.

## Order of work (most used first)

1. **Diet** (14 missing): the Log sheet (Saved, Search, Recent, Build, Quick numbers, New food) and the meal sheet.
2. **To-Do** (14): the task sheet, the row menu, view tabs and list chips.
3. **Training** (14): the check-in sheet, Weights / Cardio tabs, rest pill, floor mode as a full-screen sheet.
4. **Schedule** (12): the block sheet and day switcher; Wide for the week.
5. **Calendar** (11): the event sheet and Add event sheet (with Reminder type), week arrows; Tall for the month.
6. **Clock** (10): Alarms / Timers / Focus / Stopwatch tabs and the alarm sheet.
7. **Grocery** (9), **Skin** (8), **Budget** (7), **Notes** (7), **Cook together** (5), **Chores** (4),
   **Pledge** (4), **Up next** (3), **Water** (2), **Photos** (0 missing, 4 to draw).

## Limits

- Core jobs come from the feature files; a job the feature files do not list is not here. DIET-190 (habits) has
  no code in the repo, so its widget job must be checked against the live site first.
- "Yes" means the mockup control works on sample data; it is not wired to the real app.
- Some Hub jobs (ringing alarm, voice) are Hub-wide rather than one widget's; they are listed under the nearest widget.

## 1. Training

**Purpose:** Plan, log and track workouts, the daily check-in and body progress. Source: `docs/features/training.md`.

Core jobs: **22**. Yes now **7**, sheet designed **1**, missing **14** (32 % done now, 36 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See today's workout and whether it is logged | TRN-020 | Yes | L and M header line (already there) |
| 2 | See readiness (Ready, Moderate, Recovery) and its reasons | TRN-025 | Missing | Line under the L header after the check-in; tap for the reasons sheet |
| 3 | Preview the whole workout | TRN-023, 077 | Missing | Workout sheet from the exercise name in L |
| 4 | Swap today's workout for another day's, or take a rest day | TRN-024, 034 | Missing | L header menu: Swap today, Rest day (sheet with the week's days) |
| 5 | Daily check-in: weight, sleep, knee, energy, hunger, waist, steps, period, notes, habits; Save | TRN-040…052 | Missing | Check-in sheet from a Check in button on S, M and L; button turns into Checked in |
| 6 | See today's goals and targets (calories, protein, steps, workouts, cardio) | TRN-028, 031 | Missing | Tall: goal rings row above the logger; L: tap the ring in M to open a Targets sheet |
| 7 | See own and partner's streak | TRN-027, 222 | Missing | One line in the L footer |
| 8 | Log each set's weight and reps | TRN-065 | Yes | L set rows (kg, reps, tick) |
| 9 | Log effort per set | TRN-065 | Sheet designed | Draw the effort chips (Easy, Good, Hard) per set in L |
| 10 | See last time and set dots | TRN-066 | Yes | L 'Last time' line |
| 11 | Add or delete a set | TRN-067 | Yes | L + Set, - Set |
| 12 | Move between exercises; log one exercise and go to the next | TRN-063, 068 | Yes | L previous / next and the set ticks |
| 13 | Save the workout (with the fewer-sets and half-filled warnings) | TRN-069 | Yes | L Save; warnings as a confirm sheet |
| 14 | Switch an exercise between kg and lb | TRN-070 | Missing | Unit toggle on the exercise name row in L |
| 15 | See PR badges and the finished summary with next-time tips | TRN-071, 087 | Missing | PR toast on a set; Finished sheet after Save |
| 16 | Rest timer: start, +15 s, skip, alert when over | TRN-072…074 | Missing | Rest pill in L with countdown, +15 s (exists) and Skip; Hub alert |
| 17 | Plate calculator | TRN-075 | Missing | Plates sheet from the weight field in L |
| 18 | Skip an exercise or remove it for today | TRN-049 (WID), TRN-081 | Yes | L Skip; 'Remove for today' in the exercise menu |
| 19 | Add a custom exercise for today | TRN-079, 080 | Missing | + Exercise sheet from the L exercise menu |
| 20 | Warm-up checklist | TRN-082 | Missing | Folded warm-up row at the top of L (ticks, n/m done) |
| 21 | Log a cardio session (machine, minutes, speed, incline, splits, watch details) | TRN-100…105 | Missing | Cardio tab in L (Weights / Cardio) with a sheet for watch details |
| 22 | Guided session and floor mode (big-button logging, rest, next) | TRN-120…127 | Missing | Start guided in M and L opens floor mode as a full-screen sheet over Today |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Who is training, look switch, help | TRN-001, 007, 008 | Setup |
| Programme, phases, start date, plan mode, exercise order | TRN-030, 061, 076, 220, 221 | Programme editing |
| Edit targets, body stats | TRN-032, 161 | Setup |
| Progress charts, medals, recovery, strength progression | TRN-162…173 | Deep analysis |
| History tables, edit or delete old records, trash, CSV | TRN-190…203 | Deep history |
| Diet tab charts and plan reference | TRN-143…146 | Analysis (logging is in the Diet widget) |
| Backup and restore | TRN-210, 211 | Import and export |

## 2. Diet

**Purpose:** Log what you eat against calorie and protein goals, from a daily plan. Source: `docs/features/diet.md`.

Core jobs: **21**. Yes now **4**, sheet designed **3**, missing **14** (19 % done now, 33 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See kcal left, protein and meals eaten | DIET-010, 011 | Yes | S ring, L ring and protein bar |
| 2 | See carbs, fat, sugar, sat fat and micronutrients | DIET-027 | Sheet designed | Tap the L ring: Macros sheet (the setting exists; draw it) |
| 3 | Ate as planned (one tap) | DIET-016 | Yes | M and L Ate it |
| 4 | Pick which option of a meal you ate | DIET-056 | Missing | Option picker sheet when Ate it is tapped on a meal with choices |
| 5 | Skip or un-skip a meal | DIET-022 | Yes | M and L Skip; toast Undo |
| 6 | Set a meal's status and add a note (hunger, energy, digestion) | DIET-022 | Missing | Meal sheet (tap the meal row in L) |
| 7 | See what is in a meal | DIET-021 | Missing | Meal sheet: contents with kcal |
| 8 | Change the amounts actually eaten | DIET-023 | Missing | Meal sheet: steppers per item, add a food |
| 9 | Replace a planned meal with something else | DIET-017, 127 | Missing | Meal sheet: Replace opens the Log sheet in replace mode |
| 10 | Remove an entry | DIET-019 | Missing | Meal sheet: Remove (toast Undo) |
| 11 | Log unplanned food by numbers (kcal, protein, sat fat, sugar) | DIET-125 | Sheet designed | Something else opens the Log sheet, Quick numbers tab (draw it) |
| 12 | Log a food from saved meals, search or recent; build a plate | DIET-120…124 | Missing | Log sheet tabs: Saved, Search, Recent, Build |
| 13 | Add a new food by barcode, label photo or AI restaurant estimate | DIET-103…106, 109, 126 | Missing | Log sheet: New food (scan, photo, Ask AI) |
| 14 | Add an extra planned meal to today | DIET-024 | Missing | Log sheet: From my plan |
| 15 | Log the whole standard plan as eaten | DIET-026, 044 | Missing | L header menu: Log all planned (confirm) |
| 16 | Protein rescue (whey, next protein-rich meal) | DIET-028 | Yes | L Whey and the 'A shake adds 24 g' line |
| 17 | Look at or log another day | DIET-013 | Sheet designed | Draw the L day switcher (< Today >) |
| 18 | Week view; copy the previous day's meals | DIET-040…043 | Missing | Wide size: the week strip with Copy previous day |
| 19 | Running low after logging: add to this week's Grocery list | DIET-142, 110 | Missing | 'Running low' line in L with Add; today only via the Add sheet |
| 20 | Restock the pantry | DIET-140, 141 | Missing | Pantry sheet from the L header menu |
| 21 | Daily habit ticks | DIET-190 | Missing | Habits row in L (code for the habits tab is not in the repo; check first) |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Switch person, sub-pages, theme | DIET-001…008 | Setup |
| Meal plan slots, recipes in meals, links to Schedule | DIET-050…054 | Programme editing |
| Recipes, big-pot setup, yield calculator | DIET-080…087 | Programme editing (long forms) |
| Ingredient library, AI key, Grocery links | DIET-100…102, 107, 108 | Setup |
| Goals, micronutrient goals, phase menu | DIET-180…182 | Setup |
| Progress charts and energy balance | DIET-160…167 | Deep analysis |
| History diary edits, delete a day | DIET-170…173 | Deep history |
| Export, import, restore plans | DIET-183…185 | Import and export |

## 3. To-Do

**Purpose:** Capture, plan and finish tasks, alone or shared. Source: `docs/features/todo.md`.

Core jobs: **18**. Yes now **4**, sheet designed **0**, missing **14** (22 % done now, 22 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | Quick add with smart text (dates, times, #list, @tag, !priority) and its preview | TODO-010, 011 | Yes | L add field; parse preview under it |
| 2 | Add with all details | TODO-012 | Missing | 'More' on the add field opens the task sheet |
| 3 | See today's list and 'Do this first' | TODO-020, 026 | Yes | L list |
| 4 | Tick a task done or undone (blocked tasks explain why) | TODO-040 | Yes | S, M, L tick circle |
| 5 | Undo | TODO-006 | Yes | Toast Undo |
| 6 | Switch view: Today, Pending, Upcoming, Week, All, Done | TODO-020, 021 | Missing | Tab row in L (Today, Upcoming, Week); Tall for the full week |
| 7 | Filter by list or tag | TODO-022, 023 | Missing | List chips under the L tabs |
| 8 | Edit the title and details (dates, priority, repeat, list, link, notes) | TODO-041, 044 | Missing | Task sheet (tap a task) |
| 9 | Subtasks: add, tick, delete | TODO-014, 045 | Missing | Task sheet |
| 10 | Dependencies: see and unlink | TODO-046 | Missing | Task sheet |
| 11 | Attach a task to Schedule blocks | TODO-047 | Missing | Task sheet: Attach to block |
| 12 | Reschedule an overdue task (today, tomorrow, a date) | TODO-050 | Missing | Row menu (swipe or long-press) |
| 13 | Hand a task to the partner; see who ticked it | TODO-063 | Missing | Row menu: Give to partner; 'Given to' line exists |
| 14 | Delete a task | TODO-048 | Missing | Row menu: Delete (toast Undo) |
| 15 | Focus 25 minutes on a task | TODO-049 | Missing | Task sheet: Focus 25 (Clock engine) |
| 16 | Search all tasks | TODO-070 | Missing | Search icon in the L header (Search tab, filtered to To-Do) |
| 17 | Bulk select: complete, move, delete | TODO-073 | Missing | Tall: Select in the header menu |
| 18 | Apply a saved template | TODO-072 | Missing | L header menu: Templates sheet (apply only) |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Choose whose list, theme | TODO-001, 003 | Setup |
| Create and delete lists | TODO-060, 061 | Setup |
| Save and delete templates, manage tags | TODO-072, 074 | Setup |
| Order map | TODO-075 | Deep analysis (needs a big canvas) |
| Stats | TODO-071 | Analysis |
| Backup | TODO-076 | Import and export |
| Sticky notes | TODO-090…095 | Done in the Notes widget |

## 4. Schedule

**Purpose:** Run the day by a weekly routine of time blocks, with everything linked to each block. Source: `docs/features/schedule.md`.

Core jobs: **16**. Yes now **3**, sheet designed **1**, missing **12** (19 % done now, 25 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See today's blocks with now, done and missed | SCH-021, 040, 042 | Yes | L list (Show all / Hide past in the settings sheet) |
| 2 | Day summary: progress, next, tasks left, chores due, open time, streak | SCH-022, 023 | Yes | L progress bar; add the counts line in L |
| 3 | Tick a block done | SCH-041 | Yes | S, M, L tick |
| 4 | Step to another day or back to today | SCH-020 | Missing | Day switcher in the L header |
| 5 | Open a block: tick its chores, tasks, skin steps and meals | SCH-044…048, 051 | Missing | Block sheet (tap a block) |
| 6 | Open a block's link (Gym, Diet, URL) | SCH-049 (use), 050 | Missing | Link icon on the row and in the block sheet |
| 7 | Quick add an event, task or chore | SCH-080, 081, 084, 087 | Missing | '+' in the L header opens the Add sheet set to Schedule (today: Add sheet only) |
| 8 | Edit or delete an event | SCH-082 | Missing | Block sheet for an event: Edit, Delete |
| 9 | Tasks of the day: tick, move, focus | SCH-085, 086 | Missing | Block sheet; Tall: Tasks section |
| 10 | Chores of the day: tick, see whose turn | SCH-088, 089 | Missing | Block sheet; Tall: Chores section |
| 11 | See appointments and one-offs in the day | SCH-090 | Sheet designed | Draw the 'Calendar events' setting (events between blocks) |
| 12 | This week: list or grid, add to a day | SCH-102…104 | Missing | Wide size: the week grid; '+' per day |
| 13 | Find free time and fit a task into it | SCH-120 | Missing | Find time sheet from the L header menu |
| 14 | Focus on a task from Schedule; today's focus minutes | SCH-121, 122 | Missing | Block sheet: Focus (Clock engine); minutes in the summary line |
| 15 | Search events, chores, routine | SCH-004 | Missing | Search icon in the L header (Search tab) |
| 16 | Show or isolate categories | SCH-005 | Missing | Category chips in the Wide size |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Choose whose schedule | SCH-001 | Setup |
| Routine editor: blocks, copy to days, validation | SCH-060…069 | Programme editing |
| Edit categories | SCH-005, 069 | Setup |
| Automatic workout and grocery blocks | SCH-100, 101 | Setup |
| Stats | SCH-123 | Deep analysis |
| Notification permission | SCH-140 | Setup |

## 5. Calendar

**Purpose:** See everyone's events, tasks, chores, reminders and lunar days in one calendar, and schedule meetings. Source: `docs/features/calendar.md`.

Core jobs: **18**. Yes now **6**, sheet designed **1**, missing **11** (33 % done now, 39 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See the day and week: events, tasks, chores, routine | CAL-033…035, 101, 102 | Yes | M and L week strip and day list |
| 2 | Pick a day | CAL-013 | Yes | Week strip |
| 3 | Previous and next week; back to today | CAL-013 | Missing | < > and Today in the L header |
| 4 | Month view | CAL-100 | Missing | Tall size: month grid |
| 5 | Agenda of coming items | CAL-103 | Yes | L 'Coming' line; Tall shows the full agenda |
| 6 | Whose calendar | CAL-001 | Yes | L Both / Me / partner |
| 7 | Show or hide sources (meetings, tasks, chores, lunar, reminders) | CAL-030, 031, 093 | Missing | Filter sheet from the L header menu |
| 8 | Open an item: title, time, source, link; open in its app | CAL-036 | Missing | Event sheet (tap a row) |
| 9 | Schedule a meeting (all fields, repeat, reminder) | CAL-050, 056 | Sheet designed | Add event sheet (designed, draw it) |
| 10 | Make it shared with the partner | CAL-052 | Missing | Field in the Add event sheet |
| 11 | See a conflict warning | CAL-053 | Missing | In the Add event sheet |
| 12 | Edit or delete a meeting | CAL-051, 055 | Missing | Event sheet: Edit, Delete |
| 13 | Move a meeting to another time | CAL-054 | Missing | Event sheet time fields; drag in the Wide day grid |
| 14 | Add a birthday or yearly reminder | CAL-071, 072 | Missing | Add event sheet: type Reminder (day, month, category, circle) |
| 15 | Edit or delete a reminder | CAL-074 | Missing | Event sheet for a reminder |
| 16 | See upcoming reminders (30 days) | CAL-076, 077 | Yes | L 'Coming' line (include reminders) |
| 17 | See lunar day and festivals | CAL-090, 091 | Yes | S and L lunar line |
| 18 | See auspicious timing | CAL-092 | Missing | Add to the lunar line |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Choose profile, Grid or Classic mode, theme | CAL-001, 011, 015, 105 | Setup |
| Reminder categories | CAL-073 | Setup |
| Edit Schedule categories | CAL-032 | Setup (lives in Schedule) |

## 6. Grocery

**Purpose:** Plan the weekly shop, buy it, and keep the pantry stocked within budget. Source: `docs/features/grocery.md`.

Core jobs: **13**. Yes now **4**, sheet designed **0**, missing **9** (31 % done now, 31 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See this week's list and progress | GRO-030, 070 | Yes | S, M, L count and list |
| 2 | Tick bought | GRO-070, 073 | Yes | S, M, L tick |
| 3 | Enter the quantity and price bought | GRO-071, 072 | Missing | Item sheet (long-press a row) |
| 4 | Group by store | GRO-058, 074 | Yes | L grouped by store |
| 5 | Filter by category | GRO-013, 074 | Missing | Category chips in Tall |
| 6 | Add an item to the week (catalog or new) | GRO-054 | Missing | Add field at the top of L (today: Add sheet only) |
| 7 | Remove an item | GRO-053 | Missing | Item sheet: Remove |
| 8 | Add predicted needs (all or one) | GRO-033, 115 | Missing | 'Running out soon: Add all' line in L |
| 9 | Add low stock to the list | GRO-112 | Missing | Pantry sheet: Add low items |
| 10 | See the trip's budget | GRO-031, 034, 055 | Yes | L budget line |
| 11 | Choose the week; see coming weeks | GRO-032, 050 | Missing | Week switcher in the L header |
| 12 | Check and update pantry stock (amount, location, expiry) | GRO-110, 111, 116 | Missing | Pantry sheet from the L header menu |
| 13 | Finish the trip with rollover decisions | GRO-057, 075, 090…093 | Missing | Finish trip button in L opens the rollover sheet |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Cycle start date, eight-week plan | GRO-051, 052 | Programme editing |
| Reset a week | GRO-056 | Rare, destructive |
| Product catalog | GRO-130…134 | Setup |
| Weekly target and budget charts | GRO-150…153 | Setup and analysis |
| Trip history, search, delete | GRO-170…175 | Deep history |

## 7. Budget

**Purpose:** Track spending against budgets, pay bills and keep shared money even. Source: `docs/features/budget.md`.

Core jobs: **14**. Yes now **6**, sheet designed **1**, missing **7** (43 % done now, 50 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See money left or spent against the budget, and the pace | BUD-030, 051 | Yes | S, L spent and pace |
| 2 | Quick add: amount and category | BUD-012 | Yes | L Add panel |
| 3 | Quick add: Mine or Shared, who paid | BUD-012 | Missing | Two toggles in the L Add panel |
| 4 | Undo | BUD-013 | Yes | Toast Undo |
| 5 | Full transaction: income, date, note, split 50/50 or exact, repeat | BUD-070…072 | Missing | 'More' in the Add panel opens the transaction sheet |
| 6 | See recent transactions | BUD-078 | Yes | L Recent panel |
| 7 | Filter recent: All, Mine, Shared | BUD-076 | Missing | Chips in the Recent panel |
| 8 | Edit, delete or repeat a transaction | BUD-073…075 | Missing | Transaction sheet (tap a recent row) |
| 9 | See what is coming up (bills, paydays, debt minimums) | BUD-031, 091 | Yes | L Bills panel (add paydays) |
| 10 | Things needing action (bills due, unsettled) | BUD-032 | Missing | 'Needs you' line at the top of L |
| 11 | Pay or unpay a bill | BUD-092, 095 | Yes | L Bills: Pay / Unpay |
| 12 | Who owes whom; settle all or one | BUD-190, 191 | Missing | Shared panel in L (Settle all is on M today, not L) |
| 13 | Category budgets progress | BUD-053 | Sheet designed | Draw 'Top three categories' in L; all in Tall |
| 14 | 30-day projected balance | BUD-210 | Missing | One line in Tall |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Choose whose budget, Overview layout | BUD-001, 050 | Setup |
| Accounts, CDs, investments, income, debt | BUD-110…173 | Setup and periodic review |
| Recurring items manager, bill setup | BUD-077, 090, 093 | Setup |
| Categories | BUD-055, 250 | Setup |
| Charts, forecast detail | BUD-054, 211 | Deep analysis |
| Tax calculator | BUD-230…233 | Yearly |
| Settled expenses list | BUD-192 | History |

Apps 8 to 16 are in [core-jobs-2.md](core-jobs-2.md).
