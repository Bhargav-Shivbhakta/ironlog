# Widget coverage, part 1 of 2: can you run each app from its widget?

The CEO's question (2026-12-15): *for every Large widget, can I do all the tasks of the whole app from it? How does
that compare with what we had before?* This page answers it for the laptop and the phone separately, and lists what
to add. [Part 2](widget-coverage-2.md) has one table per widget. A one-page visual summary with coverage bars is in
the session scratchpad (`coverage/coverage.html`), not in the repo.

> **Status:** analysis, 2026-12-15, Product analyst. Awaiting review. No design file was changed.

## What was compared

| Column | Source |
|---|---|
| **Old laptop** | The 12-column Today board widgets (`assets/app.js` WIDGET_TYPES and `*-widget.js`), rows WID-001…213 of [widgets.md](../features/widgets.md) |
| **Old phone** | The phone home-screen widgets at their largest size, `l` (WID-214…308) |
| **New L** | The Today widget at Large (4 × 4 cells) in [design/today-mockup.html](../../design/today-mockup.html) revision 4, with [today-parity-1.md](today-parity-1.md) and [-2](today-parity-2.md). The L widget is the same on phone and laptop |
| **App tasks** | The daily and weekly actions in [docs/features/](../features/) (`schedule.md`, `todo.md` …), not setup or rare settings |

The new L controls were read from the mockup in the test harness (Chromium, phone and laptop, all four times of day),
and each action was clicked to see what it does. Five mockup actions only show a toast instead of their sheet
("Add event", "Something else", custom water amount, "Add photos", the Later menu); they are marked **Designed**.

**Marks and scoring.** Yes (in the widget) = 1. Part (shown but not doable, or a smaller version), Designed (in the
parity table, not drawn yet) and Add sheet (only through Today's add button or the Search tab) = ½. App (only in the
app) and None (no such widget on that device) = 0.

## The answer in one table

| | Old laptop | Old phone | New L (as drawn) | New L (once designed parts are drawn) |
|---|---|---|---|---|
| Share of the 139 everyday tasks doable from the widget | **62 %** | **36 %** | **61 %** | **66 %** |
| Daily tasks only (82) | 73 % | 54 % | 76 % | |
| Widget actions in total (not counting "open the app") | 70 | 26 | 62 | |

**In plain words:** no. No widget lets you do every task of its app, and no widget ever did. The new L widget is
**about as capable as the old laptop board** (61 against 62 %, 66 % once drawn) and **much more capable than the old
phone widgets** (36 %). It is ahead on daily tasks (76 against 73 %). **40 of the 139 tasks are still only in the app,
15 of them daily.**

### Coverage per widget

| # | Widget | Tasks | Old laptop | Old phone | New L | New L designed | Trend against old laptop |
|---|---|---|---|---|---|---|---|
| 1 | Schedule | 7 | 36 % | 29 % | 43 % | 43 % | better |
| 2 | Up next | 3 | 17 % | 67 % | 67 % | 67 % | new on laptop |
| 3 | Calendar | 8 | 75 % | 38 % | 62 % | 69 % | a little worse |
| 4 | To-Do | 10 | 45 % | 30 % | 50 % | 50 % | better |
| 5 | Chores | 9 | 61 % | 39 % | 56 % | 61 % | same once drawn |
| 6 | Training | 13 | 65 % | 46 % | 62 % | 65 % | same once drawn |
| 7 | Diet | 11 | 73 % | 36 % | 55 % | 64 % | **worse** |
| 8 | Cook together | 6 | 33 % | 33 % | 50 % | 50 % | better |
| 9 | Water | 8 | 100 % | 50 % | 88 % | 94 % | a little worse |
| 10 | Skin | 11 | 77 % | 18 % | 68 % | 77 % | same once drawn |
| 11 | Grocery | 8 | 25 % | 25 % | 44 % | 44 % | better, still low |
| 12 | Budget | 9 | 83 % | 33 % | 67 % | 67 % | **worse** |
| 13 | Pledge | 6 | 75 % | 50 % | 50 % | 50 % | **worse** |
| 14 | Notes and lists | 8 | 100 % | 38 % | 75 % | 94 % | worse until the note sheet is drawn |
| 15 | Photos | 7 | 100 % | none | 79 % | 100 % | same once drawn |
| 16 | Clock | 6 | 8 % | 50 % | 50 % | 50 % | new on laptop |
| 17 | Insights | 3 | 0 % | 67 % | 67 % | 67 % | new on laptop |
| 18 | Recent ticks | 4 | 25 % | 38 % | 50 % | 50 % | better |
| 19 | Shortcuts (Quick links) | 2 | 100 % | 50 % | 100 % | 100 % | same |

### Widget actions, old against new

Counts of distinct things you can *do* in the widget (ticks, logs, buttons, fields), without "open the app".

| Widget | Old laptop | Old phone (l) | New L | Kept | Upgraded / new | Simplified | Moved out of the widget |
|---|---|---|---|---|---|---|---|
| Schedule | 1 | 1 | 1 | tick | | whole day becomes the blocks around now (phone) | |
| Up next | 0 | 1 | 1 | open each item | widget is new on laptop | | |
| Calendar | 3 | 1 | 3 | day pick, whose, Add event | lunar line worldwide | Next up bar to a line | |
| To-Do | 3 | 2 | 3 | add, tick | toast Undo | | |
| Chores | 4 | 3 | 4 | tick, I have, Undo | | Later: tomorrow only in the mockup | |
| Training | 7 | 1 | 9 | sets, ±set, rest, Same as last, Skip, Save | tick per set, prev/next exercise | effort not drawn | |
| Diet | 6 | 3 | 5 | Ate it, Skip, Something else, Whey | Undo | day switcher not drawn | Add to my list (Add sheet) |
| Cook together | 0 | 0 | 1 | | Serve to both | | |
| Water | 10 | 4 | 8 | buttons, custom, plan, snooze, skip, bell, Auto-plan, Undo | Now card offers the planned drink | 30 days to 7 days, no chart navigation | |
| Skin | 9 | 2 | 7 | step ticks, sections, Tick all, feel, pimple count, Save, send to Grocery | | wait timer, 28-day map, stock not drawn | |
| Grocery | 1 | 0 | 1 | tick bought | ticks now on phone too | | |
| Budget | 5 | 1 | 4 | Add, Undo, panels, Pay / Unpay | | | **Settle all only on M** |
| Pledge | 1 | 1 | 1 | Check in, Undo | | one pledge per widget | all pledges in one widget |
| Notes and lists | 10 | 3 | 5 | jot, tick, list chips, Clear ticked, Make a task | | no Back step | search (Search tab); note sheet not drawn |
| Photos | 9 | 0 | 5 | prev/next, play, favourite, shuffle, add | widget is new on phone | | caption, zoom, remove in the enlarged view (not drawn) |
| Clock | 0 | 2 | 2 | alarm switches, Focus start | widget is new on laptop | | |
| Insights | 0 | 0 | 0 | read only | widget is new on laptop | | |
| Recent ticks | 0 | 0 | 1 | | Both / Just mine switch on L | | |
| Shortcuts | 1 | 1 | 1 | open an app with status | | | |

**Old actions that are now only in a sheet, the Add sheet, Search or the app** (each needs the CEO's OK under F-3, or
should come back):

| Old action | Old place | Now | Suggestion |
|---|---|---|---|
| Settle all (who owes whom) | laptop Budget widget | Budget **M** only, not L | put it on L too |
| Add to my list | laptop Diet widget | Add sheet ("buy …") | bring back on L next to the pantry line |
| Search notes and lists | laptop Notes widget | Search tab | fine (one search), keep a search icon in the widget header |
| Note / Checklist switch, Untick all, Bin, owner, reminder, share | laptop Notes widget | note sheet (not drawn) | draw the sheet |
| Caption, zoom, move, remove a photo | laptop Photos widget | enlarged view (not drawn) | draw the view |
| 30-day water chart with < > | laptop Water widget | Water app (L shows 7 days) | tap the bars for a 30-day sheet |
| 28-day skin map, stock, next 7 nights | laptop Skin widget | opt-in on L (not drawn) | draw it as a tab |
| All pledges as cards | laptop Pledge widget | one widget per pledge | an "All pledges" option |
| Later: Tomorrow / In 3 days / In a week | laptop Chores widget | designed, the mockup only moves to tomorrow | draw the menu |
| Laptop look New / Classic | Settings (laptop) | retired | CEO's OK needed (already in today.md) |
| Today list with bill pay | laptop Today page | Budget L, Bills panel | fine |
| Double tap to confirm | phone widgets | toast Undo | fine |

## Laptop: the old board against the new laptop Today (1440 px)

| Area | Old laptop Today | New laptop Today | What it means for working from widgets |
|---|---|---|---|
| Grid | 12 columns, free spans: 3 to 12 columns wide and 5 to 42 rows of 22 px. A widget could fill the whole board width or be very tall. The default "large" was half the board wide | 12 columns with the right panel hidden, 8 with it open. Three sizes only: S 2 × 2, M 4 × 2, L 4 × 4. L measured about a third of the board wide (two L widgets and an M side by side) | **Weaker.** On the laptop a widget can no longer be made big enough to show everything at once (Skin's 28-day map, the 30-day water chart, several Notes columns) |
| Widget content | One full widget at every size; it scrolled inside | Each size shows a set amount; more on L, the rest in a sheet or the app | Cleaner, but on S and M many actions are gone (see part 2) |
| Starting layout | Schedule, To-Do and Calendar at half width; Chores and Quick links full width | Diet, Schedule and Training at L; To-Do, Calendar, Chores, Budget, Notes, Skin, Cook together, Recent ticks and Up next at M; Water, Grocery, Pledge, Clock, Photos and Insights at S. Right panel: Calendar L and Notes L | **To-Do starts at M, so its add field is not on the laptop board** (only the Add sheet); Water, Grocery and Budget start without their L actions |
| Widget kinds | 16 (two Training kinds; no Up next, Clock or Insights widget) | 19 (adds Up next, Clock, Insights; one Training widget) | Better |
| Sidebar | Today, Planner, Health, Home, Insights, Settings, Clock; live clock; weather; collapse by the logo | Add, Today, Apps, Search, Settings, then Your apps (apps not owned show Get) | Apps are one click away. The live clock and weather moved to the banner and Clock widget |
| Title bar and keys | Search everything (Ctrl K), Add task from anywhere (Ctrl Shift N), full screen, close | Search and Add in the sidebar; only Ctrl Z (Undo in edit mode) is in the mockup | **Keep Ctrl K and Ctrl Shift N** (not drawn; nothing says they are removed) |
| Top of Today | Banner (greeting, date, summary, live dot, mood), stat strip, Today list with bill pay | Banner in the look's style with weather and mood; **Now card** with Then rows; day rings; Smart Stack; partner strip; evening review; This week | Better: the Now card does the next thing in one tap |
| Right side | None | Right panel (372 px): Calendar L and Notes L; hide or show it | New; under about 1360 px it opens over the board |
| Edit mode | Press and hold; drag; resize handle; gear per widget; Undo / Redo (Ctrl Z / Ctrl U) | Press and hold or Edit; drag; tap a widget for Size, its settings, Move earlier / later, Make it a stack, Remove; Undo / Redo | Kept; free resize became three sizes |
| Voice | Floating Jarvis button, voice add / tick / log | Mic in the Ask or add sheet (toast only in the mockup) | Check that the voice commands survive |

## Phone: the old home screen against the new phone Today (390 px)

| Area | Old phone | New phone Today | What it means for working from widgets |
|---|---|---|---|
| Home | iPhone-style pages of app icons and widgets, dock of 4 apps, folders, App Library, app switcher, wallpapers, badges, splash | Today is the home: banner, Now card, then the widget grid (4 columns). Apps tab for the app grid | One board instead of pages; widgets come first |
| Sizes | xs, s, m, l (l 336 × 366) | S, M, L (xs folds into S; L about 336 wide, the same as old l) | Same room for L |
| Kinds | 19, including Banner; no Photos | 19; Banner is now part of Today; Photos added | Same |
| Starting layout | The user's own pages; a stack of Water, To-Do and Schedule | Only Schedule at L. Diet, Water, Training, Grocery, Chores, Pledge, Clock, Photos and Insights at S; the rest M | **Weaker for the CEO:** the logger, meal list, water plan and budget add all need a resize to L first |
| Stacks | Fixed stack; any widget can be made a stack | Smart Stack by time of day (morning Up next, Water, Diet; gym Training, Water, Up next; evening Diet, Cook together, Chores; night Skin, To-Do, Clock) | Better |
| Navigation | Three-button bar (Back, Home, Apps); Today panel left of page one; search | Tab bar: Today, Apps, Settings, round Add, round Search | Better: add from anywhere |
| Confirm | Optional double tap before a quick add | Toast with Undo after every change | Better |
| Per-widget settings | Press and hold > Settings | Edit mode > tap the widget | Same |

**Old phone widgets were weak** (36 %): the Grocery widget was read only, Budget could only add, Skin and Training
were mostly lists. Almost every new L widget does more than its old phone version; the big phone gains are Skin
(18 to 68 %), Budget (33 to 67 %), Water (50 to 88 %), Notes (38 to 75 %) and Photos (new).

## The biggest gaps (daily tasks that are still app only)

| App | Daily task still only in the app |
|---|---|
| To-Do | Reschedule an overdue task; edit a task |
| Diet | Pick which option of a meal you ate; change the amount; log a food from search, recent or saved meals |
| Training | Daily check-in (weight, sleep, energy, steps); guided session or floor mode |
| Calendar | Open an event to see details or its link |
| Up next | Tick or log the next item in place (rows only open the app) |
| Cook together | Pick which meal to cook; tick ingredients |
| Clock | Start a timer |
| Skin | Pick a reaction in the nightly tracking |
| Grocery | Add an item from the widget itself (only the Add sheet) |

## Recommendations

### Top 10 additions (ranked by how often the task comes up and how much it adds)

All fit the 4 × 4 L widget as a row menu, a tab row or a sheet that opens from the widget, which counts as "from the
widget". Each needs a mockup and the CEO's OK before it is built (standing rule).

| # | Widget | Add | How it fits in L | How often | Gain |
|---|---|---|---|---|---|
| 1 | To-Do | Row menu: Today, Tomorrow, Pick a date, Give to partner, Delete; tap a task for a task sheet (title, due, priority, list, notes, subtasks) | long-press or swipe a row; sheet | several times a day | +4 tasks, To-Do 50 to 85 % |
| 2 | Diet | "Something else" opens a log sheet with Search, Recent, Saved meals and Quick numbers; tap a meal to pick its option and amount before Ate it | sheet from the existing button | every meal | +3 daily tasks, Diet 55 to 91 % |
| 3 | Training | Check-in sheet (weight, sleep, energy, steps, notes); a Check in button on S and M too | sheet from the header or a button | daily | Training 62 to 73 % (with effort drawn); no old widget had it |
| 4 | Schedule | Tap a block: block sheet that ticks its chores, tasks, skin steps and meals; Today / Tomorrow switch | sheet; header switch | daily | Schedule 43 to 64 % |
| 5 | Up next | Tick circle on each row (task, block, meal, drink) | in the row | daily | Up next 67 to 100 % |
| 6 | Grocery | Add field at the top; "Running out soon: Add all"; Finish trip when all are bought | one row each | several times a week | Grocery 44 to 75 % |
| 7 | Calendar | Tap an event: detail sheet (Edit, Delete, Open link, Join); a Reminder / Birthday type in Add event | sheet | daily look, weekly edit | Calendar 62 to about 95 % (with Add event drawn) |
| 8 | Budget | Mine / Shared and "who paid" toggles in the Add panel; Settle all on L; tap a recent item to edit or delete | panel row; Shared line | every purchase | Budget 67 to about 95 % |
| 9 | Clock | Timers tab (5, 10, 20 min chips, named timer, Start / Pause); Pause and End for a running focus session | tab row in L | daily | Clock 50 to 67 % |
| 10 | Chores | Draw the Later menu; chore sheet with Pass to partner, Can't do it, Done with note, Done yesterday, steps and supplies | menu; sheet | daily | Chores 56 to 94 % |

**Also worth adding** (weekly): Cook together "Start cooking" sheet (meal picker, ingredient ticks, total for both);
Pledge "All pledges" option and tick a missed day; Skin reaction chips and "Refilled"; Training Cardio tab and Swap
today; Recent ticks tap for Undo / Open; Insights tap a row for Inspect; Water 30-day sheet. Part 2 lists these per widget.

### Layout fixes so the CEO can run his day from Today

1. **Laptop: add a wide (8 × 4) and a tall (4 × 8) size**, or let L open a side sheet with the whole widget. The old
   board let widgets be half or full width; the 4 × 4 cap is the main laptop loss.
2. **Starting layouts:** on the laptop put To-Do at L (its add field is the most used control); on the phone start
   Diet, Water and To-Do at L or put them in the morning Smart Stack at L, so the widget actions are there without a
   resize.
3. **Keep the laptop keys** Ctrl K (search) and Ctrl Shift N (add task) and draw them in the next mockup.
4. **Draw the "Designed" parts** (Add event sheet, Something else sheet, custom water amount, Later menu, note sheet,
   photo enlarged view, skin timer and 28-day tab, Diet day switcher, effort per set): that alone lifts the new L from
   61 to 66 %.
5. **Bring back** Settle all on Budget L and "Add to my list" on Diet L.

With the top 10 and the drawn parts, the new L widgets would cover **about 80 %** of everyday tasks (estimate from
part 2's tables), against 62 % for the old laptop board and 36 % for the old phone. What stays in the apps is setup
and analysis: routine editing, recipes and ingredients, history, charts, backups, accounts and tax.

## Limits

- The new widgets are a mockup: actions were checked by clicking them, not against real data or Firebase.
- Old phone `l` contents come from widgets.md rows, which say what each size is *meant* to show; a few (Training
  logging detail, Budget Settle all on m) were not checked against `phone-home.js`.
- Old laptop rows assume every laptop widget action works at every size (the board drew one widget at every size).
- "Everyday tasks" is a judgement from the feature files; the tables in part 2 show every task so it can be argued
  row by row. Not tested: real phones, Safari, screen readers.
