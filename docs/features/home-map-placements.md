# Feature placements: homes for the unhomed rows (Training to Checklists)

Product designer, 2026-12-17. Gives a home to every UNHOMED row of [home-map-unhomed.md](home-map-unhomed.md) except HUB-* and INT-* (the Architecture lead homes those as automations in [17-automations](../architecture/17-automations.md)). Rules used: [RULES.md](../RULES.md) top section (daily jobs 2 taps or fewer, calm widgets, sheets hold the rest), [core-jobs](../design-system/core-jobs.md) and [-2](../design-system/core-jobs-2.md), [architecture 14.2](../architecture/14-app-mapping.md), DECISIONS 2026-12-14 to 16.

Home types: **Widget** (shown or done in the widget), **Sheet** (opens from a widget), **App** (setup, configuration, deep history), **Engine-only** (background behaviour), **Retired** (only where DECISIONS.md retires it). Taps from Today: 0 = visible on the widget, 1 = one control, 2 = widget then sheet, 3 = Apps then the app screen, "-" = not a screen.

Not tested or decided: these are proposals; no mockups were drawn (P-2). Rows marked Y in the CEO column need a decision before the design is final. "Retired" rows for Checklists follow the 2026-12-16 retirement; each names its Notes and lists equivalent or what is lost.

## Counts

| Home | Rows |
|---|---|
| Widget | 54 |
| Sheet | 26 |
| App | 15 |
| Engine-only | 88 |
| Retired | 3 |
| **All** | **186** |

| App | Rows | Widget | Sheet | App | Engine-only | Retired | CEO |
|---|---|---|---|---|---|---|---|
| Training | 31 | 9 | 9 | 4 | 9 | 0 | 2 |
| Diet | 23 | 6 | 5 | 3 | 9 | 0 | 2 |
| To-Do | 23 | 10 | 2 | 0 | 11 | 0 | 1 |
| Clock | 16 | 7 | 0 | 0 | 9 | 0 | 0 |
| Schedule | 18 | 2 | 4 | 2 | 10 | 0 | 1 |
| Calendar | 11 | 5 | 2 | 0 | 4 | 0 | 1 |
| Pledge | 8 | 2 | 0 | 0 | 6 | 0 | 1 |
| Skin | 12 | 3 | 1 | 1 | 7 | 0 | 0 |
| Chores | 10 | 2 | 1 | 2 | 5 | 0 | 1 |
| Grocery | 14 | 3 | 1 | 1 | 9 | 0 | 0 |
| Budget | 9 | 2 | 0 | 2 | 5 | 0 | 0 |
| Checklists | 11 | 3 | 1 | 0 | 4 | 3 | 2 |

## Placements

| ID | Feature | New home | Where exactly | Taps | Reason | CEO? |
|---|---|---|---|---|---|---|
| TRN-002 | Back to the Hub | Engine-only | UI shell: back and close on every screen | - | Router back replaces frame links |  |
| TRN-003 | Five tabs (Today, Train, Diet, Progress, History) | App | Training app: Progress and History screens; Today and Train are the widget | 3 | Tabs only matter for deep screens; daily jobs are in the widget |  |
| TRN-004 | Sign in / sign out, signed-in state | Engine-only | Identity; sign-out in Settings > Account | - | One account for every door |  |
| TRN-005 | Open Diet and Skin from here | Engine-only | UI shell: app switcher and widget header links | - | Cross-app links are shell navigation |  |
| TRN-006 | Phone "more" menu with shortcuts | App | Training app More sheet; each item homed on its own row (plate calc is a widget sheet) | 3 | Rare items only; daily ones moved to the widget |  |
| TRN-009 | Offline notice and "Back online" toast | Engine-only | Sync: one offline pill for the whole app | - | Same for every app |  |
| TRN-010 | Flush pending saves when the page is left | Engine-only | Sync: writes are per record, nothing to flush | - | No whole-state saves any more (D-3) |  |
| TRN-011 | Page follows Hub theme and palette | Engine-only | UI: design tokens, Settings > Appearance | - | One theme for all |  |
| TRN-021 | Adaptive main button (Start, Resume, Resume guided, Open Train) | Widget | Training M and L: primary button that changes label | 1 | Core job: start the day's workout |  |
| TRN-022 | Daily check-in button turns into "Checked in" | Widget | Training S, M, L: Check in button; opens the check-in sheet | 1 | Core job 5 |  |
| TRN-026 | Energy ring: burned, weight, net vs eaten | Sheet | Training widget: Targets sheet (tap the ring in M) | 2 | Detail behind the ring; widget keeps one number |  |
| TRN-029 | Key tiles: weight, to goal, program day, couple streak | Widget | Training Tall: tile row; L footer carries streak; weight lives in the check-in sheet | 0 | Glanceable status |  |
| TRN-033 | "Log in Diet app" link | Sheet | Training Targets sheet: Log food row opens the Diet Log sheet | 2 | Logging is in the Diet widget, not a link-out |  |
| TRN-035 | Water card: +250 and pace line | Widget | Water widget S and M: +250 button, pace line; sheet for the full water log | 1 | Daily job; Water widget already exists |  |
| TRN-053 | Water target text per profile | Widget | Water widget: target line (litre range from the profile) | 0 | Display only |  |
| TRN-060 | Pick workout date (prev, next, date, Today) | Sheet | Training L header menu: Another day (date sheet) | 2 | Weekly at most; logging a past day |  |
| TRN-062 | Simple vs Detailed exercise cards | Sheet | Training widget shows the simple view; Workout sheet is the detailed view | 2 | Two modes become widget plus sheet | Y: drop the switch? |
| TRN-064 | Exercise header: sets x reps, equipment, rest, muscle tag | Widget | Training L: exercise header; equipment, rest, muscle in the Workout sheet | 0 | Core job 3 |  |
| TRN-078 | Enter moves to next set field (keyboard) | Engine-only | UI form kit: keyboard behaviour on laptop | - | Behaviour of the shared input kit |  |
| TRN-083 | Cool-down note after cardio | Widget | Training L Cardio tab: note under the cardio entry | 0 | Plan guidance shown where it applies |  |
| TRN-084 | Period-mode note with that day's cardio | Widget | Training L Cardio tab: note | 0 | Same place as cool-down |  |
| TRN-085 | Heads-up: muscle groups trained yesterday | Sheet | Training L: line under header opens the Readiness reasons sheet | 2 | Core job 2 (reasons sheet) |  |
| TRN-086 | Training rules panel (plan guidance) | Sheet | Training Workout sheet: Training rules section | 2 | Reference, read rarely |  |
| TRN-106 | Steps breakdown (cardio vs rest of day) | Sheet | Training Targets sheet: Steps row | 2 | Detail of one target |  |
| TRN-140 | Today's nutrition from Diet diary (kcal, protein, macros, meals) | Sheet | Training Targets sheet: calories and protein live; macro bars in Training app Progress > Food | 2 | Logging is in Diet; Training only reads |  |
| TRN-141 | "Log in Diet app" link (Diet tab) | Sheet | Training Targets sheet: Log food row (same as TRN-033) | 2 | Duplicate of TRN-033 |  |
| TRN-142 | Reorder the day's meals by dragging (writes to Diet) | App | Diet app > Meals (plan editing) | 3 | Meal order is a Diet plan matter; Training should only read | Y: drop from Training |
| TRN-160 | Body / Training / Food segments | App | Training app Progress: segments | 3 | Deep analysis screen |  |
| TRN-223 | Today's workout shown in Hub widget and Insights | Widget | Training widget itself; Insights reads through the Training provider | 0 | Same data, one source |  |
| TRN-224 | Skin reads gym logs (workout days) | Engine-only | Automations Show rule: Training day type feeds the Skin routine | - | Read through a provider slot |  |
| TRN-225 | Water here and in Hub Water widget is one total | Engine-only | Body: one water record a day | - | Reconciling disappears (architecture 14.2) |  |
| DIET-012 | Day vs Week view switch | Widget | Diet L day switcher (< Today >); Wide size week strip | 1 | Core jobs 17 and 18 |  |
| DIET-014 | Plan appears as one-tap planned rows when a day is first opened | Engine-only | Nutrition: seeds the day from the plan (Routines for times) | - | Automatic; shows as the widget's Ate it rows |  |
| DIET-015 | Quick add mode vs Log meal (full) mode | Widget | Diet L: Ate it rows (quick) plus Meal sheet (full); no mode switch | 1 | Both modes reachable without a setting | Y: drop the mode switch |
| DIET-018 | Star a meal to show it as one-tap | Sheet | Diet Meal sheet: "Show as one-tap" row | 2 | Setup-like, done rarely |  |
| DIET-020 | Meal name opens its slot in Meals tab | Sheet | Diet L: tap the meal row opens the Meal sheet | 2 | Sheet replaces the jump |  |
| DIET-025 | Open the universal Log tool for any food | Sheet | Diet L: Something else opens the Log sheet (tabs Saved, Search, Recent, Build, Quick numbers) | 2 | Core jobs 11 to 13 |  |
| DIET-029 | Eaten list (full mode) with edit | Widget | Diet L: eaten rows; edit in the Meal sheet | 1 | Core job 8 |  |
| DIET-030 | Daily tip (remaining kcal and protein) | Widget | Diet L: one line under the ring ("A shake adds 24 g") | 0 | Core job 16 |  |
| DIET-055 | Review and log meal: pick recipes, amounts, update master recipe | Sheet | Diet Meal sheet: steppers and Add food; "update recipe" opens Diet app > Recipes | 2 | Core job 8; recipe editing stays in the app |  |
| DIET-057 | Open Grocery from Meals | Sheet | Diet L: Running low line opens Grocery Add sheet | 2 | Core job 19 |  |
| DIET-128 | Eating reduces pantry stock, feeds usage predictions | Engine-only | Inventory: Automations Do rule "meal eaten uses pantry" | - | Background, undoable |  |
| DIET-143 | Usage counter feeds Grocery stock log | Engine-only | Inventory | - | Same engine rule as DIET-128 |  |
| DIET-186 | Card: how accurate nutrition tracking works | App | Diet app > Goals and settings: help card | 3 | Static help, read once |  |
| DIET-187 | Data migrations on load (plan v5, features) | Engine-only | Data: one-time migration with backup and counts (D-5) | - | Not user-facing |  |
| DIET-188 | Cloud sync of the Diet state, local copy | Engine-only | Sync and Data | - | Per-record sync replaces the state document |  |
| DIET-190 | Habits tab (daily habit ticks) | Widget | Diet L: Habits row (core job 21); rebuild from the CEO's description (T-001) | 1 | Code is missing, so the spec comes from the CEO | Y: does Habits belong in Diet? |
| DIET-191 | Phone bottom bar (Today, Meals, Cook, Progress, More) | App | Diet app navigation (UI shell) | 3 | App navigation only |  |
| DIET-192 | "More in Diet" sheet: pages, profile switch, related apps | App | Diet app More sheet; profile switch becomes Me/partner (Identity) | 3 | Setup and links |  |
| DIET-193 | Nav icons on every tab button | Engine-only | UI: icon set in the design system | - | Design-system detail |  |
| DIET-200 | Training Diet tab shows the diary, can reorder meals | Engine-only | Nutrition provider read for Training; reorder see TRN-142 | - | Read through a provider |  |
| DIET-201 | Schedule creates and reads meal blocks, writes Diet state | Engine-only | Tick and Routines: meal block tick = meal eaten (Automations) | - | Link between two engines |  |
| DIET-202 | Hub Diet widget: ate as planned, quick adds, water, totals | Widget | Diet widget itself (Ate it, Log sheet, Water widget) | 1 | This is the widget |  |
| DIET-203 | Pledge reads Diet (protein, calories, meals) | Engine-only | Goals: goal.proof filled by Nutrition | - | Provider slot |  |
| TODO-002 | Back to the Hub | Engine-only | UI shell: back | - | Router |  |
| TODO-004 | Progress ring, completion message, streak pill | Widget | To-Do S ring; L header streak pill | 0 | Glanceable |  |
| TODO-005 | Celebration toast with random cheer | Engine-only | UI toast kit: plain "Done" toast with Undo | - | Calm, not crowded | Y: keep random cheers? |
| TODO-013 | Add into the list currently filtered | Widget | To-Do L add field: adds to the selected list chip | 1 | Core job 1 |  |
| TODO-024 | Command centre lanes: Today, Upcoming, Overdue, Notes | Widget | To-Do Wide and Tall: lanes; Notes lane is the Notes and lists widget | 0 | Wide size covers the laptop board |  |
| TODO-025 | Phone grouped list and banner toggle | Widget | To-Do L: list grouped Overdue, Today, Upcoming; banner toggle moves to Settings > Appearance | 0 | Grouping is the L list; toggle is a Today setting |  |
| TODO-027 | Hide tasks before their start date | Engine-only | Tasks: filter rule; Start date field in the Task sheet | - | Behaviour of the view |  |
| TODO-042 | Row chips: due, by, assignee, ticked-by, estimate, repeat, subtasks, link | Widget | To-Do L rows: chips; the rest in the Task sheet | 0 | Core job 3 |  |
| TODO-043 | Open full task details panel | Sheet | To-Do: tap a task opens the Task sheet | 2 | Core job 8 |  |
| TODO-051 | Repeating tasks create the next occurrence | Engine-only | Repeat: completing creates the next; edit in Task sheet | - | Background rule |  |
| TODO-052 | Drag to reorder or move between lists | Widget | To-Do row menu: Move to list; drag within the list on laptop | 1 | No up/down arrows (standing rule) |  |
| TODO-053 | Estimate shown on row | Widget | To-Do L row chip | 0 | Display |  |
| TODO-062 | Shared list and shared tasks | Widget | To-Do L list chip: Shared; ownership by Sharing | 1 | Core job 13 |  |
| TODO-064 | "Move to my list" / "Not mine" banner | Engine-only | Data and Sharing: one record per task with an owner, so tasks cannot be in the wrong store | - | Problem disappears with per-record data (D-1) |  |
| TODO-077 | Phone Tools sheet: Search, Stats, Templates, Select, Tags, Map, Backup, Notes | Sheet | To-Do L header menu: Search, Select, Templates (apply); Stats, Tags, Map, Backup in the To-Do app | 2 | Core jobs 16 to 18; setup items stay in the app |  |
| TODO-078 | Phone bottom bar of views, hides on scroll | Widget | To-Do L tab row (Today, Upcoming, Week) | 1 | Core job 6 |  |
| TODO-100 | Enable notifications banner | Engine-only | Reminders: permission asked once in onboarding, then Settings > Notifications | - | Not a repeating banner |  |
| TODO-101 | "Due in 10 min" and "Overdue" notifications, urgent alerts | Engine-only | Reminders (server queue) | - | Background; works with the app closed |  |
| TODO-102 | In-app alert queue (urgent stays, others fade) | Engine-only | UI alert and toast kit | - | Shared shell behaviour |  |
| TODO-110 | Linked Schedule block and task tick each other | Engine-only | Tick and Automations (Do rule) | - | Cross-app link |  |
| TODO-111 | Calendar shows tasks with due dates | Engine-only | Agenda (Show rule) | - | Provider slot |  |
| TODO-112 | Pledge reads completed tasks | Engine-only | Goals: goal.proof from Tasks | - | Provider slot |  |
| TODO-113 | Hub widget adds, completes, lists tasks (same core) | Widget | To-Do widget itself | 1 | This is the widget |  |
| CLK-003 | Hub navigation bar inside the app | Engine-only | UI shell navigation | - | Shell |  |
| CLK-004 | Seven tabs: Now, Alarms, Timers, Focus, World time, Stopwatch, History | Widget | Clock L tabs (Alarms, Timers, Focus, Stopwatch); World time on Wide; History in Clock app | 1 | Core jobs 2 to 13; History is deep |  |
| CLK-005 | Phone More sheet: World time, Stopwatch, History | Widget | Clock L tabs on phone; History in Clock app > History | 1 | Same tabs as CLK-004 |  |
| CLK-006 | Header date, refreshed every minute | Widget | Clock S and M: date line | 0 | Display |  |
| CLK-008 | Theme follows the Hub | Engine-only | UI: design tokens | - | One theme |  |
| CLK-015 | World time mini list and mini map, Manage | Widget | Clock Wide: city row; Manage and map in Clock app > Cities | 1 | Setup in the app |  |
| CLK-016 | Status strip of what is running | Widget | Clock L: one status line ("Focus 12:30, 1 timer") | 0 | Calm summary |  |
| CLK-020 | Alarm list with time, label, days; "rings while open somewhere" | Widget | Clock M and L: alarm rows with switches; the note is obsolete (rings in any open door, push when closed) | 1 | Core job 2 |  |
| CLK-026 | Audio unlock on first tap | Engine-only | Timers: unlocked once by the shell on first tap | - | Technical |  |
| CLK-027 | Hub rings alarms with the Clock page closed | Engine-only | Timers: alarm.fired, push when closed | - | Architecture 14.2 |  |
| CLK-064 | Finished focus sessions recorded for Schedule and Hub | Engine-only | Timers: focusSessions | - | Record written by the engine |  |
| CLK-065 | A running session survives leaving the app | Engine-only | Timers: state kept in the data record | - | Technical |  |
| CLK-066 | Break and "Focus done" notifications and chime | Engine-only | Timers and Reminders | - | Background |  |
| CLK-113 | Log entries added when alarm rings, timer ends, session ends | Engine-only | Timers writes history; viewed in Clock app > History | - | Background; viewing is deep history |  |
| CLK-120 | Schedule reads and writes focus sessions, shows alarms | Engine-only | Agenda and Timers | - | Provider slots |  |
| CLK-121 | Hub Clock widget, alarm watcher, focus minutes in Insights | Widget | Clock widget itself; Insights reads Timers | 1 | This is the widget |  |
| SCH-002 | Back to the Hub | Engine-only | UI shell: back | - | Router |  |
| SCH-003 | Two views: Today and Stats | App | Schedule app: Stats screen; Today is the widget | 3 | Stats is deep analysis (SCH-123) |  |
| SCH-006 | Load-error banner when Firebase unreachable | Engine-only | Sync: shared offline and error pill | - | Same for every app |  |
| SCH-007 | Theme follows the Hub | Engine-only | UI: design tokens | - | One theme |  |
| SCH-008 | Toasts for actions and validation | Engine-only | UI toast kit and form validation | - | Shared kit |  |
| SCH-024 | Panels collapse and expand, remembered | Widget | Schedule Tall: sections fold, state remembered | 1 | Only Tall has sections | Y: drop folding? |
| SCH-025 | Date header "Add to {date}" for quick add | Sheet | Schedule Add sheet: date in the sheet title | 2 | Core job 7 |  |
| SCH-043 | Flexible-routine blocks counted separately; "Count Study as open" | Sheet | Schedule Find time sheet: option row | 2 | Core job 13 |  |
| SCH-049 | Set or change a block's link (Gym, Diet, Chores, To-Do, Skin, Grocery, URL) | App | Schedule app > Routine editor | 3 | Programme editing; using the link is in the widget |  |
| SCH-050 | Open a block's link from the row (auto Gym link) | Widget | Schedule S, M, L: link icon on the row and in the Block sheet | 1 | Core job 6 |  |
| SCH-052 | Conflict check for overlapping blocks | Sheet | Schedule Add sheet and Block sheet warning; also in the app Routine editor | 2 | Warning where the time is chosen |  |
| SCH-053 | Week parity for alternating-week routines | Engine-only | Routines | - | Calculation |  |
| SCH-083 | Shared events copied to the partner's schedule | Engine-only | Sharing: one shared event record, not a copy | - | Stored once (D-1) |  |
| SCH-141 | "Coming up" notification 15 min before a timed event | Engine-only | Reminders (server queue) | - | Background |  |
| SCH-142 | Evening "Chores left today" notification at 20:00 | Engine-only | Reminders; switch in Settings > Notifications | - | Background |  |
| SCH-160 | Diet meal blocks: Diet reads names, Schedule ticks Diet entries | Engine-only | Tick and Automations (Do rule) | - | Cross-app link |  |
| SCH-161 | Skin steps attach to blocks and are ticked here | Sheet | Schedule Block sheet: Skin steps section with ticks | 2 | Core job 5 |  |
| SCH-162 | Calendar reads Schedule events, writes native meetings | Engine-only | Agenda | - | Provider slot |  |
| CAL-010 | Back to the Hub | Engine-only | UI shell: back | - | Router |  |
| CAL-012 | Four views in Classic mode: Month, Week, Day, Agenda | Widget | Calendar L week strip and day list; Tall month grid; L Coming line is the agenda | 1 | Core jobs 1 to 5 | Y: one mode or Grid and Classic? |
| CAL-014 | Date title for the current range | Widget | Calendar L header | 0 | Display |  |
| CAL-016 | Grid mode scrolls to the current time | Widget | Calendar Wide day grid: opens at now | 0 | Core job 13 |  |
| CAL-017 | Grid sidebar: mini month, calendars filter, categories, options | Sheet | Calendar L header menu: Filter sheet; mini month is the Tall month grid | 2 | Core job 7 |  |
| CAL-057 | Meeting reminders (notification before) | Engine-only | Reminders; field in the Add event sheet | - | Background |  |
| CAL-070 | Open reminders panel (birthdays, yearly) | Sheet | Calendar L header menu: Reminders list sheet | 2 | Core jobs 14 to 16 |  |
| CAL-075 | Existing birthdays migrated into Birthday category | Engine-only | Data: one-time migration (D-5) | - | Not user-facing |  |
| CAL-104 | Grid with hour labels, current-time line, all-day row | Widget | Calendar Wide: day grid | 1 | Core job 13 |  |
| CAL-120 | Hub Calendar widget: agenda, festivals, tithi, reminders | Widget | Calendar widget itself (lunar line S and L) | 0 | This is the widget |  |
| CAL-121 | Hub reads Calendar for banners and soft refresh | Engine-only | Agenda and Sync (banner reads Agenda) | - | Provider slot |  |
| PLG-002 | Back to the Hub | Engine-only | UI shell: back | - | Router |  |
| PLG-004 | Empty state "No active pledges" and intro | Widget | Pledge widget: empty state with Make a promise (opens the app form) | 1 | Widget needs an empty state |  |
| PLG-008 | Theme follows the Hub | Engine-only | UI: design tokens | - | One theme |  |
| PLG-060 | Pledge source: water amount in litres | Engine-only | Goals goal.proof from Body (water) | - | Part of the PLG-040 to 059 family |  |
| PLG-061 | Pledge source: overall score high enough | Engine-only | Goals goal.proof from Insights score | - | Depends on a score that is itself in question | Y: may be better dropped |
| PLG-089 | Pledge state sync and flush on leave | Engine-only | Sync and Data | - | Per-record sync |  |
| PLG-100 | Hub Pledge widget shows and ticks pledges | Widget | Pledge widget itself (All pledges option) | 1 | Core jobs 1 and 2 |  |
| PLG-101 | Insights reads pledge state | Engine-only | Insights via the Goals provider | - | Provider slot |  |
| SKN-010 | Back to the Hub | Engine-only | UI shell: back | - | Router |  |
| SKN-011 | Four tabs: Today, Milestones, Check-ins, Progress | App | Skin app: Milestones and Progress screens; Today is the widget; Check-in is a widget sheet | 3 | Reviews and analysis only |  |
| SKN-012 | Floating "Check-in" button when tonight's check-in is not done | Widget | Skin L night section: Check in tonight prompt | 1 | Core job 7; reminder via Reminders |  |
| SKN-035 | Ticking a step uses up some of the linked product; untick restores | Engine-only | Inventory: Automations Do rule, Undo restores | - | Background |  |
| SKN-040 | Gym-synced card: weigh-ins read from Training | Sheet | Skin weekly Check-in sheet: weight read from Training | 2 | Core job 10 |  |
| SKN-041 | Open Training or Diet from here | Engine-only | UI shell navigation | - | Shell |  |
| SKN-052 | Steps ticked in Schedule appear ticked here | Engine-only | Tick: one completion record | - | Stored once |  |
| SKN-064 | Refills in Grocery update product stock here | Engine-only | Inventory | - | One stock record |  |
| SKN-065 | Grocery list items shown with sent date | Widget | Skin L stock tab: "Sent to Grocery" date on the product | 1 | Core jobs 13 and 15 |  |
| SKN-140 | Hub Skin widget shows steps and ticks them | Widget | Skin widget itself | 1 | This is the widget |  |
| SKN-141 | Pledge reads skin steps | Engine-only | Goals goal.proof from Skin | - | Provider slot |  |
| SKN-142 | Schedule shows skin sections in linked blocks, writes ticks | Engine-only | Routines and Tick; sheet side is SCH-161 | - | Cross-app link |  |
| CHR-010 | Back to Hub; open Grocery and Diet | Engine-only | UI shell navigation | - | Shell |  |
| CHR-011 | Three tabs: Today, All Chores, History and Performance | Widget | Chores Tall: Today and All tabs; History and Performance in Chores app | 1 | Core job 11; history is deep |  |
| CHR-012 | Toasts with Undo | Engine-only | UI toast kit with Undo | - | Shared kit |  |
| CHR-013 | Open People, backup and reset sheet | App | Chores app > Settings | 3 | Setup |  |
| CHR-035 | Household pulse and Room health summary | App | Chores app > History and Performance | 3 | Deep analysis | Y: keep or drop? |
| CHR-057 | Open a chore / jump to it from the next card | Sheet | Chores S: tap the next chore opens the Chore sheet | 2 | Core jobs 4 and 9 |  |
| CHR-130 | Hub Chores widget: done, later, undo | Widget | Chores widget itself (tick, Later menu, Undo toast) | 1 | Core jobs 3, 5, 6 |  |
| CHR-131 | Calendar shows chores on due days | Engine-only | Agenda (Show rule) | - | Provider slot |  |
| CHR-132 | Pledge reads chore completions | Engine-only | Goals goal.proof from Chores | - | Provider slot |  |
| CHR-133 | Schedule ticks Chores from routine blocks | Engine-only | Tick and Automations (Do rule) | - | Cross-app link |  |
| GRO-001 | Shared household list, no profile picker | Engine-only | Sharing: household kind | - | One list, no picker |  |
| GRO-010 | Back to Hub; open Diet, Skin, Gym | Engine-only | UI shell navigation | - | Shell |  |
| GRO-011 | Six tabs: Overview, Weekly plan, Shop mode, Pantry, Budget, History | App | Grocery app: Weekly plan and History; Shop mode and Overview are the widget; Pantry is a sheet; Budget is the L line | 3 | Plan setup and history only |  |
| GRO-012 | Pantry and Products sub-tabs | Sheet | Grocery L header menu: Pantry sheet; Products catalog in Grocery app | 2 | Core job 12; catalog is setup |  |
| GRO-014 | Escape or tap outside closes a dialog | Engine-only | UI sheet kit (swipe down, Esc, tap outside) | - | Shared kit |  |
| GRO-015 | Connection state and flush on leave | Engine-only | Sync: shared offline pill | - | Same for every app |  |
| GRO-016 | Theme follows the Hub | Engine-only | UI: design tokens | - | One theme |  |
| GRO-113 | Stock use logged by Diet and Skin | Engine-only | Inventory | - | Background |  |
| GRO-114 | Skin refills and Diet restocks write the same inventory | Engine-only | Inventory: one pantry record | - | Stored once |  |
| GRO-154 | Hub Budget Insights use Grocery spend | Engine-only | Money and Insights (trip total becomes a transaction) | - | Provider slot |  |
| GRO-190 | Diet pantry: "running low" popup adds items to this week's list | Widget | Diet L: Running low line with Add | 1 | Core job 19 |  |
| GRO-191 | Skin sends items to the Grocery list, syncs refills | Widget | Skin L: basket button when low | 1 | Core job 15 |  |
| GRO-192 | Hub Grocery widget lists and ticks items | Widget | Grocery widget itself | 1 | This is the widget |  |
| GRO-193 | Schedule auto "Grocery run" block links here | Engine-only | Automations Show rule AUT-020 (trip block); switch in Settings > Automations | - | Setup is SCH-100 |  |
| BUD-010 | Back to the Hub | Engine-only | UI shell: back | - | Router |  |
| BUD-011 | Eleven tabs (Today to Tax calculator) | App | Budget app navigation; Today and Bills and Shared are widget panels | 3 | Setup and review screens |  |
| BUD-014 | Money formatting and month labels | Engine-only | Locale: currency and date formats | - | Shared formatting |  |
| BUD-015 | Theme follows the Hub | Engine-only | UI: design tokens | - | One theme |  |
| BUD-052 | Accounts list with include/exclude per account | App | Budget app > Accounts and CDs | 3 | Setup |  |
| BUD-094 | "No recurring bills yet" empty state | Widget | Budget L Bills panel: empty state with Add bill | 1 | Widget needs an empty state |  |
| BUD-251 | Default categories created on first use | Engine-only | Money: starter() on first use | - | Background |  |
| BUD-270 | Merged saving across devices | Engine-only | Sync: per-record writes (D-3, D-4) | - | Technical |  |
| BUD-271 | Hub Budget widget (spend, bills, quick add), Insights read stores | Widget | Budget widget itself; Insights reads Money | 1 | This is the widget |  |
| CHK-010 | Back to the Hub | Retired | Checklists app retired (DECISIONS 2026-12-16); Notes widget needs no back link | - | App is gone |  |
| CHK-011 | Five views: lists, one list, Templates, Archive, History | Widget | Notes and lists: list chips, Note sheet, New from template, Note sheet Bin; History in the app | 1 | Each view has a Notes equivalent |  |
| CHK-012 | Open a list from a link (?list=) | Engine-only | UI router: deep link opens the Note sheet for that list | - | Link target moves to Notes |  |
| CHK-013 | Toasts with Undo | Engine-only | UI toast kit with Undo | - | Shared kit |  |
| CHK-014 | Undo last change from toolbar (last 10) | Retired | Retired with the app; toast Undo covers each change | - | Checklists retired; single Undo toast remains | Y: keep multi-step undo? |
| CHK-032 | Empty states "No checklists yet" | Widget | Notes and lists: empty state ("Jot a note or start a list") | 0 | Widget needs an empty state |  |
| CHK-041 | Merge list changes from two devices | Engine-only | Sync: per-record writes | - | Technical |  |
| CHK-042 | Celebration when a list is completed | Widget | Notes and lists L: "All done" line | 0 | Calm completion | Y: drop the celebration? |
| CHK-067 | "No items yet" empty state | Sheet | Notes and lists Note sheet: empty state | 2 | Display |  |
| CHK-100 | Hub widget shows lists, "Open in Checklists" | Retired | Retired link; the Notes and lists widget and Note sheet hold everything | - | Target app is gone |  |
| CHK-102 | Voice assistant reads and adds to checklists | Engine-only | Command: "add X to list Y" in the rules grammar | - | Voice is Command |  |

## CEO decisions

- **TRN-062** Simple vs Detailed exercise cards: drop the switch?
- **TRN-142** Reorder the day's meals by dragging (writes to Diet): drop from Training
- **DIET-015** Quick add mode vs Log meal (full) mode: drop the mode switch
- **DIET-190** Habits tab (daily habit ticks): does Habits belong in Diet?
- **TODO-005** Celebration toast with random cheer: keep random cheers?
- **SCH-024** Panels collapse and expand, remembered: drop folding?
- **CAL-012** Four views in Classic mode: Month, Week, Day, Agenda: one mode or Grid and Classic?
- **PLG-061** Pledge source: overall score high enough: may be better dropped
- **CHR-035** Household pulse and Room health summary: keep or drop?
- **CHK-014** Undo last change from toolbar (last 10): keep multi-step undo?
- **CHK-042** Celebration when a list is completed: drop the celebration?
