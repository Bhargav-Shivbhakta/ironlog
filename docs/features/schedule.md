# Schedule: feature list

App: `apps/schedule.html` (no v2 layer yet; original look) with `assets/schedcats.js` (categories and filters, shared with Calendar). IDs `SCH-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/schedule.md](../system-map/schedule.md).

Notes:
- Data: `schedule-profiles/{P}/data/` with `dayTemplates` (weekly routine, one template per weekday), `events` (events and tasks, `kind:'task'`), `chores` (schedule-side chores), `choreLog`, `templateLog` (ticks on routine blocks), `categories`, `autoConfig` (automatic workout and grocery blocks). Browser keys `hub-active-profile`, `hub-panel-collapsed`, `sched-study-open`, `schedule-notified-`, `evt-`.
- Schedule is the hub of cross-app links: it reads and writes To-Do tasks, household Chores, Diet entries, Skin step logs and Clock focus sessions (see integrations.md).
- Phone/laptop: one responsive layout (original look); popups for editor and week view. No v2 layer yet, so phone notes are "same layout, stacked".
- A fixed built-in weekly routine is seeded for one profile and a default one for the other (`templateSeedForProfile`, `buildBhargavSaturday`); contents not copied here.


## Start, profile, navigation

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-001 | Choose whose schedule ("Who's checking their schedule?"); remembered; switch any time | Who's checking | profile cards, "Switch profile" | `showProfilePicker`, `enterProfile` | browser `hub-active-profile` | Hub profile | Phone and laptop |
| SCH-002 | Back to the Hub | Header | "← All apps" | link | none | Hub | Phone and laptop |
| SCH-003 | Two views: Today and Stats | Header | Today, Stats | `showView` | none | none | Phone and laptop |
| SCH-004 | Search events, chores and routine; results listed | Header | "Search events, chores, routine…" | `runSearch` | events, chores, templates | none | Phone and laptop |
| SCH-005 | Category filters: show or isolate categories (Class, Study, Meal, Sleep, Chore, Routine, Teaching, Admin, Free and user-made); edit categories (add, rename, colour) | Header | 🏷 Filters, category chips, edit | `SchedCats` (`chipsHtml`, `chipClick`, `openEditor`, `setVisible`, `showAll`, `only`, `categorize`) | `categories`, hidden set | Calendar uses the same categories | Phone and laptop |
| SCH-006 | Load-error banner when Firebase is unreachable | Whole app | banner | `showFirebaseLoadError`, `hideConnLoading` | none | none | Phone and laptop |
| SCH-007 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |
| SCH-008 | Toast messages for actions and validation | Whole app | none | `toast`, `flagField` | none | none | Phone and laptop |

## Today view: day navigation and summary

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-020 | Step to previous/next day, jump to today, or pick a date | Today | ‹, ›, Today, date picker | `day-prev`, `day-next`, `day-today`, `day-picker` | none | none | Phone and laptop |
| SCH-021 | Follow the real date: "now" highlight moves block to block each minute and the day rolls over at midnight (only while following today) | Today | none | `startTodayRolloverLoop`, `currentBlockIndex` | none | none | Phone and laptop |
| SCH-022 | Day summary: routine progress ring and percentage, next block, tasks left, chores due, open time, week streak | Today | summary cards | `renderToday`, `routineProgress`, `rankedOpenTasks` | `templateLog` | none | Phone and laptop |
| SCH-023 | "Up next" card with the next routine block or event | Today | Up next | `renderToday` | templates, events | none | Phone and laptop |
| SCH-024 | Panels collapse and expand, and remember their state | Today | ▸ / ▾ panel headers | `collapsiblePanelHtml`, `wirePanelCollapseHandlers`, `savePanelCollapsed` | browser `hub-panel-collapsed` | none | Phone and laptop |
| SCH-025 | Date header ("Add to {date}") for quick add | Today | header text | `fmtHeaderDate` | none | none | Phone and laptop |

## Today's routine (weekly template blocks)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-040 | List of the day's routine blocks with time range, category colour, "now" badge, done/missed marks | Today, routine | block rows | `renderDailyRoutineHtml`, `todaysBlocks`, `categorize` | `dayTemplates`, `templateLog` | none | Phone and laptop |
| SCH-041 | Tick a block done; progress ring updates | Today, routine | checkbox | `routine-chk` handler, `templateBlockKey` | `templateLog` | Pledge schedule goals, Hub Schedule widget | Phone and laptop |
| SCH-042 | Past blocks that were not ticked show a "time passed" cross; "Show all" / "Hide past" toggle | Today, routine | Show all / Hide past | `routineShowAll`, `routine-hide-past` | none | none | Phone and laptop |
| SCH-043 | Flexible-routine blocks (study) counted separately; "Count Study blocks as open" option for the free-time finder | Today / Free-time | Count Study blocks as open | `isFlexibleRoutineActivity`, `studyCountsAsOpen` | browser `sched-study-open` | none | Phone and laptop |
| SCH-044 | Expand a block to see everything linked to it | Today, routine | block row tap, ▾ / ▲ | `renderBlockExpandPanel` | many | Chores, To-Do, Skin, Diet | Phone and laptop |
| SCH-045 | Block panel: linked household chores with tick boxes and "overdue" flag | Block panel | chore checkboxes | `choresLinkedToBlock`, `hcStatusFor`, `attachHouseholdChoreHandlers` | Chores store | Chores | Phone and laptop |
| SCH-046 | Block panel: linked To-Do tasks (tick; open in To-Do) | Block panel | task checkboxes, "Open in To-Do" link | `linkedTasksForBlock`, `attachBlockTodoHandlers` | To-Do store | To-Do | Phone and laptop |
| SCH-047 | Block panel: skincare steps for the block (tick each step; product and amount shown) | Block panel | step checkboxes | `skinSectionsLinkedToBlock`, `skinStepDetails`, `saveSkinStepLog` | Skin `stepLog`, `blockLinks` | Skin | Phone and laptop |
| SCH-048 | Block panel: diet meals for the block (tick eaten, or "planned, not logged yet" with link to Diet) | Block panel | meal checkboxes, link | `dietMealsLinkedToBlock`, `dietDiaryForMeal`, `saveDietState` | Diet state | Diet | Phone and laptop |
| SCH-049 | Block panel: set or change the block's own link to an app (Gym, Diet, Household Chores, To-Do, Skincare, Grocery) or a pasted URL, or "No link" | Block panel | link dropdown, "Custom link…", "Paste a URL" | `BLOCK_LINK_APPS`, `blockLinkInfo`, `teLinkFieldHtml` | `dayTemplates` | Gym, Diet, Chores, To-Do, Skin, Grocery | Phone and laptop |
| SCH-050 | Open a block's link directly from the row (automatic Gym link on any "Gym" block) | Today, routine | link icon | `blockLinkIcon`, `blockLinkInfo` | none | Training | Phone and laptop |
| SCH-051 | Linked tasks shown as chips under the block with links into To-Do | Today, routine | task chips | `linkedTasksForBlock` | tasks | To-Do | Phone and laptop |
| SCH-052 | Conflict check for overlapping blocks | Routine editor / form | warning "This overlaps with …" | `findScheduleConflicts`, `updateConflictPreview`, `overlapWithPrev` | none | none | Phone and laptop |
| SCH-053 | Week parity helper for alternating-week routines | Background | none | `weekParity`, `matchesVariant` | none | none | Phone and laptop |

## Routine editor (weekly template)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-060 | Open the routine editor (full-screen sheet) for any weekday | Today | Edit routine | `renderTemplateEditor` | `dayTemplates` | none | Phone and laptop |
| SCH-061 | Day tabs Mon to Sun with block counts, today marked, error marks | Editor | day tabs | `renderTabs` | draft | none | Phone and laptop |
| SCH-062 | Summary of the day: blocks, planned time, unplanned time | Editor | day bar | `renderDayBar`, `dayMinutes`, `durLabel` | draft | none | Phone and laptop |
| SCH-063 | Add a block; edit start, end, activity, notes ("What happens in this block?"), category, link | Editor | + Add block, fields | `addBlock`, `renderList`, `teLinkFieldHtml` | draft | none | Phone and laptop |
| SCH-064 | Delete a block | Editor | ✕ | list handlers | draft | none | Phone and laptop |
| SCH-065 | Copy this day's routine to other days (replaces them) | Editor | "Copy to…", day checkboxes, Copy, Cancel | `renderDayBar` | draft | none | Phone and laptop |
| SCH-066 | Validation: end equal to start flagged; sorted with after-midnight handling | Editor | error styling | `sortKey`, `markDirty` | draft | none | Phone and laptop |
| SCH-067 | Save routine, Cancel, with "Discard / Keep editing" prompt when there are unsaved edits | Editor | Save routine, Cancel, ×, Discard, Keep editing | `requestClose`, `renderFoot`, `closeEditor`, `saveDayTemplates` | `dayTemplates` | none | Phone and laptop |
| SCH-068 | Legacy template format migrated automatically | Background | none | `migrateOldTemplateFormat` | `dayTemplates` | none | Background |
| SCH-069 | Category editor reachable from the editor and filters | Editor | edit categories | `SchedCats.openEditor` | `categories` | Calendar | Phone and laptop |

## Events, tasks and chores added from Schedule

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-080 | Quick add menu: Event, Task, Chore | Today | "+ New" / quick add, Event, Task, Chore | `openQuickAddModal` | none | none | Phone and laptop |
| SCH-081 | Add or edit an event: title, date, time, ends, repeats (just once, daily, weekly, monthly, yearly), repeat until, link, notes; overlap warning | Event form | Title, Date, Starts, Ends, Repeats, Repeat until, link, Notes, Add / Save changes, Cancel | `openEventForm`, `eventOccursOn`, `eventsForDate`, `saveEvents` | `events` | Calendar shows these | Phone and laptop |
| SCH-082 | Edit or delete an event | Events list | ✎ Edit event, ✕ Delete event | `eventRowHtml`, `attachRowHandlers` | `events` | Calendar | Phone and laptop |
| SCH-083 | Events are copied to the partner's schedule when shared | Event | share handling | `mirrorToPartner` | partner `events` | Calendar | Phone and laptop |
| SCH-084 | Add or edit a task: title, due date, priority (P1/P2/P3), estimate, notes; written straight into To-Do's lists (personal or shared) | Task form | Task, Due date, Priority, Estimate, Notes, "Add task"/"Save task" | `openTaskForm`, `saveTodoTasksFor`, `saveTodoPersonalTasks`, `saveTodoSharedTasks` | To-Do store | To-Do | Phone and laptop |
| SCH-085 | Tick, edit, delete, move (to another day) and focus on a task from Schedule | Tasks panel | checkbox, edit, ✕, move buttons, ⏱ Focus | `taskRowHtml`, `attachTaskHandlers` | To-Do store | To-Do | Phone and laptop |
| SCH-086 | Tasks panel shows today's tasks "Synced with your To-Do list" and flexible work with a due date | Today | Tasks | `allTodoTasks`, `loadTodoTasks`, `rankedOpenTasks` | To-Do store | To-Do | Phone and laptop |
| SCH-087 | Add a household chore: title, weekdays (S to S), share with the other person | Chore form | Title, weekday picker, "Share with …", Add chore, Cancel | `openChoreForm`, `saveChores`, `syncChoreToHousehold` | `chores`, Chores store | Chores | Phone and laptop |
| SCH-088 | Chore list for the day "Synced with Household Chores": tick done, streak, whose turn (alternating weeks), delete | Today | chore rows | `choresDueOn`, `choreRowHtml`, `householdChoreRowHtml`, `whoseTurn`, `choreStreak`, `saveChoreLog` | `choreLog`, Chores store | Chores | Phone and laptop |
| SCH-089 | Household chores (from the Chores app) due today shown and completable; completion written to Chores history | Today | chore rows | `loadHouseholdChores`, `hcIsDueTodayByScheduleSync`, `hcNextDue`, `saveHouseholdChores`, `saveHouseholdChoreHistory` | Chores store | Chores | Phone and laptop |
| SCH-090 | Events panel: "Appointments and one-offs" for the day, including automatic blocks | Today | Events | `eventsForDate` | `events` | Calendar | Phone and laptop |

## Automatic blocks and week view

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-100 | Automatic workout blocks on training days (linked to Training) | Today / Week | "Auto blocks" toggle | `WORKOUT_PATTERN`, `eventsForDate` | `autoConfig` | Training | Phone and laptop |
| SCH-101 | Automatic grocery-run block on a chosen weekday (with weekday picker) | Week, Auto blocks | grocery toggle, weekday select | `autoConfig.groceryOn`, `groceryWeekday`, `saveAutoConfig` | `autoConfig` | Grocery | Phone and laptop |
| SCH-102 | "This week" popup: List and Grid views; add to a day ("+ Add to {day}"); close | Week popup | This week, List, Grid, × | `openWeeklyModal`, `renderWeek`, `renderCalendarGrid`, `closeWeeklyModal` | events, templates | none | Phone and laptop |
| SCH-103 | Week list: per-day events, tasks, chores and weekly routine time | Week popup | list | `renderWeek`, `renderList` | many | none | Phone and laptop |
| SCH-104 | Grid view with events in time slots and a form to add into the grid | Week popup | Grid | `renderCalendarGrid` | `events` | Calendar | Phone and laptop |

## Free time, focus and stats

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-120 | Free-time finder: open windows today ranked against your open tasks; "Schedule {task}" fits a task into a window | Today | 🔎 Find time, Free-time finder, Schedule {task}, close | `freeWindowsForDate`, `mergeIntervals`, `renderFreeTimePanelHtml`, `renderFoot` | events, templates, tasks | To-Do | Phone and laptop |
| SCH-121 | Focus session on a task from Schedule: pick 25/5, 50/10 etc, Start focusing, Pause/Resume, End; time recorded | Today | ⏱ Focus, presets, Start focusing, Pause, Resume | `openFocusPanel`, `startFocusSession`, `tickFocus`, `endFocusSession`, `renderInlineFocusPanel`, `startFocusTicker` | Clock `focusSessions` | Clock, Hub focus minutes | Phone and laptop |
| SCH-122 | Today's focus minutes total | Today | focus summary | `todayFocusMinutes`, `loadFocusData` | Clock `focusSessions` | Clock | Phone and laptop |
| SCH-123 | Stats view: time by category (weekly), last 7 days routine completion bars, chore streaks, hours planned | Stats | Stats | `renderStats`, `catBarsHtml` | templates, `templateLog`, `choreLog` | none | Phone and laptop |

## Notifications

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-140 | Banner asking to turn on notifications | Banner | Enable | `renderNotifBanner` | Notification permission | none | Phone and laptop |
| SCH-141 | "Coming up: {event}" notification 15 minutes before a timed event (once per event per day) | Background | none | `checkUpcoming`, `fireNotification`, `loadNotifiedToday` | browser `schedule-notified-` | Calendar events | Checked every minute |
| SCH-142 | Evening "Chores left today" notification at 20:00 | Background | none | `checkUpcoming`, `choresForProfileToday` | browser | Chores | Phone and laptop |

## Cross-app sync (summary)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SCH-160 | Diet meal blocks: Diet reads template names; Schedule ticks Diet entries | (Diet) | none | `preloadDietSyncData` | Diet state | Diet | See integrations.md |
| SCH-161 | Skin steps attach to blocks and are ticked here | (Skin) | none | `preloadSkinSyncData`, `skinBuildDatePlan` | Skin store | Skin | See integrations.md |
| SCH-162 | Calendar reads Schedule events and writes native meeting events | (Calendar) | none | `loadScheduleEvents` (Calendar) | `events` | Calendar | See integrations.md |
