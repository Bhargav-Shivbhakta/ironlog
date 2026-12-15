# Core jobs from the widget, part 2 of 2

Skin, Chores, Pledge, Clock, Notes and lists, Photos, Cook together, Water and Up next. The rule, the marks and the totals are in
[core-jobs.md](core-jobs.md).

## 8. Skin

**Purpose:** Follow a daily skin routine and track how the skin responds. Source: `docs/features/skin.md`.

Core jobs: **16**. Yes now **5**, sheet designed **3**, missing **8** (31 % done now, 50 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See and tick today's steps by section | SKN-031, 036 | Yes | L Morning / Shower / Night and ticks |
| 2 | See product and amount per step | SKN-032 | Yes | L sub-line |
| 3 | Read a step's instructions | SKN-032 | Missing | Step sheet (tap the step name) |
| 4 | See due notes for alternate-day steps | SKN-033 | Missing | Sub-line 'due in n days' in L |
| 5 | Tick all steps | WID-073 | Yes | L Tick all |
| 6 | Wait timer between steps | SKN-034 | Sheet designed | Draw the wait chip on the step with its countdown |
| 7 | Nightly tracking: how it feels, pimple count, Save | SKN-038, 084 | Yes | L night section |
| 8 | Nightly tracking: reaction and one observation | SKN-039, 084 | Missing | Reaction chips and a note field in the L night section |
| 9 | Look at another day | SKN-030 | Missing | Day switcher in the L header |
| 10 | Weekly check-in (counts, weight read from Training) | SKN-083 | Missing | Sunday prompt in L opens the check-in sheet |
| 11 | Weekly review notes | SKN-085 | Missing | Sheet from the Sunday prompt |
| 12 | Mark face photos taken today | SKN-082 | Missing | Tick in the night section (today only an indicator) |
| 13 | See product stock (low, out) | SKN-060 | Sheet designed | Draw the stock tab in L (opt-in) |
| 14 | Mark a product refilled | SKN-061 | Missing | 'Refilled' next to a running-low step |
| 15 | Send a running-low product to Grocery | SKN-062, 063 | Yes | L basket button (shows when low) |
| 16 | See streak and days complete | SKN-013, 100 | Sheet designed | Draw the streak badge in the L header |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Choose profile, theme | SKN-001, 014 | Setup |
| Programme start date and review prompts | SKN-037 | Programme editing |
| Attach sections to Schedule blocks | SKN-050, 051 | Setup |
| Product size and capacity | SKN-061 | Setup |
| Milestones and month-end review | SKN-080, 081 | Monthly review |
| Heatmap, trend chart, insights | SKN-101…104 | Deep analysis |
| Backup | SKN-120…122 | Import and export |

## 9. Chores

**Purpose:** Share the household chores fairly and get them done on time. Source: `docs/features/chores.md`.

Core jobs: **11**. Yes now **6**, sheet designed **1**, missing **4** (55 % done now, 64 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See what is next for you and today's lists | CHR-030, 032, 033 | Yes | S next chore; L list with who |
| 2 | See overdue, today, done counts | CHR-031, 037 | Yes | L summary line |
| 3 | Mark a chore done | CHR-050 | Yes | S, M, L tick |
| 4 | Mark done with a note, or done earlier or yesterday | CHR-050 | Missing | Chore sheet (tap a chore) |
| 5 | Undo | CHR-051 | Yes | Toast Undo |
| 6 | Move later (Tomorrow, 3 days, a week, 2 weeks, a date); bring back | CHR-052 | Sheet designed | Later menu (draw it; today one tap moves to tomorrow) |
| 7 | Plan my time (15, 30, 60 min, 2 hours) | CHR-053, 034 | Yes | L 'I have' chips (add 2 h) |
| 8 | Can't do it: unavailable, supplies, repair, pass to someone | CHR-054, 055 | Missing | Chore sheet: Can't do it |
| 9 | See how-to steps and supplies | CHR-056 | Missing | Chore sheet |
| 10 | See chores due for the partner and recently done | CHR-032, 036 | Yes | L rows with who |
| 11 | Find any chore and do one early | CHR-070, 071 | Missing | Tall: All tab with search |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Who am I, theme | CHR-001, 014 | Setup |
| Add, edit, delete chores; link to Schedule | CHR-072…077 | Setup |
| People, backup, restore, reset | CHR-110…114 | Setup |
| Performance, heatmap, completion log, edit old records | CHR-090…095 | Deep history and analysis |

## 10. Pledge

**Purpose:** Make a promise with a prize and keep it day by day. Source: `docs/features/pledge.md`.

Core jobs: **8**. Yes now **4**, sheet designed **0**, missing **4** (50 % done now, 50 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See every active pledge and what is kept today | PLG-003, 005, 007 | Missing | 'All pledges' option: L lists each with its own Check in |
| 2 | Check in today, and undo | PLG-080 | Yes | S, M, L Check in |
| 3 | Tick or untick a past day | PLG-081 | Missing | Tap a week stamp in L |
| 4 | See progress: streak, misses, days left, ticks needed | PLG-083, 086, 087 | Yes | L streak, stamps, rest days, meter |
| 5 | Linked pledges tick themselves | PLG-082 | Yes | Shown ticked; stamps read only |
| 6 | See the prize | PLG-088 | Yes | L prize meter |
| 7 | Claim the prize when earned | PLG-084 | Missing | Claim button in L when kept |
| 8 | Start over after a failure or a finish | PLG-085 | Missing | Start over button in L |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Create, edit, delete a pledge; templates; prize photo | PLG-020…030, 090 | Setup |
| Earned pledges list | PLG-006 | History |

## 11. Clock

**Purpose:** Alarms, timers, focus sessions, world time and a stopwatch. Source: `docs/features/clock.md`.

Core jobs: **13**. Yes now **3**, sheet designed **0**, missing **10** (23 % done now, 23 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See the time and the next alarm | CLK-010, 012 | Yes | S, M, L |
| 2 | Turn an alarm on or off | CLK-024 | Yes | M and L switches |
| 3 | Add or edit an alarm (time, label, days, sound) | CLK-021…023 | Missing | '+ Alarm' and tap an alarm: alarm sheet |
| 4 | Delete an alarm | CLK-024 | Missing | Alarm sheet: Delete |
| 5 | Dismiss a ringing alarm | CLK-025, HUB-077 | Missing | Hub-wide ringing sheet (not drawn) |
| 6 | Create and start a timer | CLK-040 | Missing | Timers tab in L: 5, 10, 20 min chips and a named timer |
| 7 | Pause or delete a timer; see its countdown | CLK-013, 041, 042 | Missing | Timers tab rows |
| 8 | Start a focus session | CLK-060 | Yes | L Start |
| 9 | Choose a preset and a label for focus | CLK-060, 061 | Missing | Chips 25/5, 50/10, 15/5 and a label in L |
| 10 | Pause, resume, skip, +1 min, end focus | CLK-014, 062 | Missing | Focus row while running |
| 11 | See today's focus minutes against the goal | CLK-063 | Missing | Line under the focus row |
| 12 | See world times | CLK-080 | Missing | Wide size: city row |
| 13 | Stopwatch: start, stop, lap, reset | CLK-100, 101 | Missing | Stopwatch tab in L |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Sign-in, profile, 12/24 h, notifications | CLK-001, 002, 007, 011 | Setup |
| Add or remove cities, the map | CLK-081…084 | Setup |
| History and totals | CLK-110…112 | Deep history |

## 12. Notes and lists

**Purpose:** Quick notes and reusable checklists, private or shared. Source: checklist.md, todo.md (notes).

Core jobs: **19**. Yes now **7**, sheet designed **5**, missing **7** (37 % done now, 63 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | Jot a note | TODO-090, WID-134 | Yes | L Jot field |
| 2 | Start a checklist ('[ ]') | CHK-030, WID-134 | Yes | L Jot field |
| 3 | Open another list | CHK-031 | Yes | L list chips |
| 4 | Add items (paste many) | CHK-060 | Yes | L Jot field adds to the open list |
| 5 | Tick or untick items | CHK-061 | Yes | S, M, L ticks |
| 6 | Clear ticked | WID-136 | Yes | L Clear ticked |
| 7 | Untick all to reuse a list | CHK-038 | Sheet designed | Note sheet (draw it) |
| 8 | Edit an item's text | CHK-062 | Missing | Note sheet: tap an item |
| 9 | Delete an item (Undo) | CHK-066 | Missing | Note sheet: swipe an item |
| 10 | Indent and reorder items | CHK-063, 064 | Missing | Note sheet: drag handle, indent |
| 11 | Assign an item to a person | CHK-065 | Sheet designed | Note sheet: owner |
| 12 | Share a list or make it private | CHK-035 | Sheet designed | Note sheet: share |
| 13 | Due date and reminder on a list | CHK-036, 101 | Sheet designed | Note sheet: reminder |
| 14 | Rename a list | CHK-034 | Missing | Note sheet title |
| 15 | Write a rich note (bold, lists, colour, pin) | TODO-091 | Missing | Note sheet editor |
| 16 | Archive, delete, restore | CHK-039, 040, TODO-093 | Sheet designed | Note sheet: Bin, Restore |
| 17 | Start from a template or starter | CHK-033, 081 | Missing | '+' list chip: New from template |
| 18 | Make a task from a note | WID-139 | Yes | L Make a task |
| 19 | Search notes and lists | WID-133 | Missing | Search icon in the L header (Search tab) |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Switch person, theme | CHK-001, 015 | Setup |
| Save and delete templates; completed-item behaviour | CHK-037, 080, 081 | Setup |
| Activity history | CHK-090, 091 | Deep history |

## 13. Photos

**Purpose:** A rotating frame of your photos on Today. Source: widgets.md (WID-115…132).

Core jobs: **9**. Yes now **5**, sheet designed **4**, missing **0** (56 % done now, 100 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | Previous and next photo | WID-119 | Yes | M and L |
| 2 | Play, pause the slideshow | WID-118 | Yes | M |
| 3 | Shuffle | WID-118 | Yes | L |
| 4 | Favourite | WID-117 | Yes | M and L heart |
| 5 | Add photos; see space left | WID-115 | Yes | L Add photos |
| 6 | Caption a photo | WID-116 | Sheet designed | Enlarged view (draw it) |
| 7 | Enlarge and zoom | WID-120 | Sheet designed | Tap a photo: enlarged view |
| 8 | Move and zoom inside the frame; Done, Reset | WID-122 | Sheet designed | Enlarged view |
| 9 | Remove a photo | WID-121 | Sheet designed | Enlarged view: Remove |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Seconds per photo, autoplay, layout, fit, buttons, captions | WID-123…132 | Setup (settings sheet) |

## 14. Cook together

**Purpose:** Cook one meal for both people with each person's exact portion. Source: diet.md (DIET-060…068).

Core jobs: **9**. Yes now **4**, sheet designed **0**, missing **5** (44 % done now, 44 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | Pick which meal to cook | DIET-060 | Missing | Meal chips (Lunch, Dinner) in L |
| 2 | See both recipes side by side with each person's amounts | DIET-061 | Yes | M and L |
| 3 | See the method | WID-198 | Yes | L |
| 4 | Tick ingredients while cooking | DIET-062 | Missing | Start cooking sheet |
| 5 | See the total ingredients for both | DIET-063 | Missing | Start cooking sheet |
| 6 | Big pot: grams to serve each person, pot weight and days | DIET-067, 068 | Yes | L per-plate line |
| 7 | Enter the cooked weight of a big pot | DIET-067 | Missing | Tap the pot line: weight sheet |
| 8 | See the meal rule and to-serve kcal and protein | DIET-066 | Missing | Line under each plate in L |
| 9 | Log it in both diaries | WID-197 | Yes | L Serve to both |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Add or remove a recipe in a meal; create a meal for a slot | DIET-064, 065 | Programme editing (Diet's plan) |

## 15. Water

**Purpose:** Drink enough through the day, on a plan. Source: hub.md (HUB-079…081), widgets.md (WID-147…171).

Core jobs: **10**. Yes now **7**, sheet designed **1**, missing **2** (70 % done now, 80 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | Log a drink with a named button | WID-147 | Yes | S, M, L |
| 2 | Log a custom amount | WID-148 | Sheet designed | Stepper sheet (mockup logs a fixed amount) |
| 3 | Mark a planned drink drunk | WID-149 | Yes | M and L; Now card |
| 4 | Plan a drink at a time | WID-149 | Missing | '+' in the L plan row: time sheet |
| 5 | Snooze or skip a planned drink | WID-151 | Yes | L plan row |
| 6 | Untick a planned drink; undo the last drink | WID-151, 152 | Yes | Toast Undo |
| 7 | Auto-plan the day | WID-150 | Yes | L Auto-plan |
| 8 | Reminders on or off | WID-154 | Yes | L bell |
| 9 | See pace and streak | WID-166, 170 | Yes | L |
| 10 | See the last 30 days | WID-153 | Missing | Tap the 7-day bars: 30-day sheet with < > |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Goal, units, button names, start and finish, snooze minutes, notifications | WID-155…171 | Setup (settings sheet) |

## 16. Up next

**Purpose:** One list of what is next across every app. Source: widgets.md (WID-241…245).

Core jobs: **5**. Yes now **2**, sheet designed **0**, missing **3** (40 % done now, 40 % once designed sheets are drawn).

| # | Core job | Feature IDs | Now | How to do it from the widget |
|---|---|---|---|---|
| 1 | See the next things with time and app | WID-241…244 | Yes | S, M, L |
| 2 | Open an item in its app | WID-245 | Yes | M and L rows |
| 3 | Do the next item in place (tick, Ate it, Drank it) | - | Missing | Action circle on each row |
| 4 | Move an item later | - | Missing | Row menu: Later |
| 5 | See tomorrow's first items | - | Missing | Tomorrow section in Tall |

Stays in the app:

| What | Feature IDs | Why |
|---|---|---|
| Which apps feed the list | - | Setup (settings sheet) |
