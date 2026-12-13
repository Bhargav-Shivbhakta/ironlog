# To-Do: feature list

App: `apps/todo.html` + `apps/todo-v2.js` / `todo-v2.css`; shared logic `assets/todo-core.js` and `assets/notes-core.js`. IDs `TODO-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/todo.md](../system-map/todo.md).

Notes:
- Data: personal tasks `todo-profiles/{P}/data/tasks`, lists `.../lists`, templates `.../templates`, sticky notes `.../stickyNotes`; shared tasks `todo-shared/tasks`. Browser key `todo-last-profile`. Day templates are read from Schedule (`schedule-profiles/{P}/data/dayTemplates`) for the block picker.
- A task has: title, start date, due date, due time, priority (P1 urgent, P2 high, P3 medium, none), repeat (never, daily, weekdays, weekly, monthly, every N days), list, schedule-block links, tags, link, notes, subtasks, dependencies, estimate, assignee and "handed over by", done-by.
- Phone: header buttons (search, more), bottom nav of views, a Tools sheet and a Notes sheet from `todo-v2.js`. Laptop: command centre (Today, Upcoming, Overdue and Notes lanes) plus list.


## Profile and header

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-001 | Choose whose list (the two people) on first open; remembered | Whose list? | profile cards, "Switch profile" (who badge) | `showProfilePicker`, `enterProfile` | browser `todo-last-profile` | Hub passes `?profile=` | Phone and laptop |
| TODO-002 | Back to the Hub | Header | "← All apps" | link | none | Hub | Phone and laptop |
| TODO-003 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |
| TODO-004 | Progress ring with completion message and a streak pill | Top | ring, streak, message | `renderProgressRing`, `choreStreakForTasks` | tasks | Hub streak widgets | Phone and laptop |
| TODO-005 | Celebration toast when a task is completed (random cheer) | Whole app | toast | `celebrateCompletion` | none | none | Phone and laptop |
| TODO-006 | Undo toast after delete or complete | Whole app | Undo | `showUndo` | tasks | none | Phone and laptop |

## Adding tasks

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-010 | Quick add with smart text: today, tomorrow, weekday, "next weekday", dates like 3/14, times like 5pm, "start/from {date}", `#list`, `@tag`, `!1` to `!3` priority | To-Do top | "Add a task…" box, Add | `parseQuickAdd`, `resolveDateExpr`, `submitQuickAdd`, `addTask` | tasks | none | Enter key adds |
| TODO-011 | Live preview of what the smart text understood, and a hint "Want dates, priority, or lists in one line?" | To-Do top | parse preview | `renderParsePreview` | none | none | Phone and laptop |
| TODO-012 | Add with all details: title, start date, due date, due time, priority, repeats (and every N days), list, schedule blocks, tags, link, notes | To-Do top | ⋯ (detailed add), Add task, Cancel | `detailedAddFormHtml`, handlers | tasks | Schedule block picker | Carries over text typed in quick add |
| TODO-013 | Add into the list that is currently filtered | To-Do | none | `activeListFilterForAdd` | tasks | none | Phone and laptop |
| TODO-014 | Add a subtask to a task | Task detail | "Add a subtask…", Add | `td-addsubtask` handler | tasks | none | Phone and laptop |

## Views and filters

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-020 | Six views: Today, Pending (overdue plus today), Upcoming, Week, All, Done, each with a count and heading/subtitle | View tabs | Today, Pending, Upcoming, Week, All, Done | `filterBySmartView`, `updateViewHeading`, `activeView` | tasks | none | Phone: bottom nav (`data-mobile-view`) |
| TODO-021 | Week view grouped by day | Week | week columns | `renderWeekView` | tasks | none | Phone and laptop |
| TODO-022 | Filter by list with list chips; "all" chip | List chips | chips | `renderListChips`, `wireChips` | lists | none | Phone and laptop |
| TODO-023 | Filter by tag by tapping a tag chip; shows in All view | Task row | @tag chip | `attachTaskHandlers` (jump tag) | tasks | none | Phone and laptop |
| TODO-024 | Command centre: Today, Upcoming and Overdue lanes (first four each) and the Notes lane; tap a task to open it | Laptop right side | lanes | `renderCommandCenter`, `openTaskFromCommand`, `commandTaskHtml` | tasks, notes | none | Laptop; phone uses Notes sheet |
| TODO-025 | Phone grouped list and the "banner toggle" | Phone layer | none | `todo-v2.js` | none | none | Phone only |
| TODO-026 | Blocked tasks sorted/marked and tasks sorted by priority and due | All views | none | `sortTasks`, `prioRank`, `taskIsBlocked` | tasks | none | Phone and laptop |
| TODO-027 | Hide tasks before their start date | Views | none | `tasksInScope`, `taskDueClass` | tasks | none | Phone and laptop |

## Task rows and details

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-040 | Tick a task done / undone (blocked tasks refuse with a message naming the blocker) | Task row | checkbox | `toggleTask`, `taskIsBlocked`, `blockingTaskNames` | tasks | Schedule (linked blocks tick), Hub, Pledge | Phone and laptop |
| TODO-041 | Edit the title in place | Task row | text (contenteditable) | `attachTaskHandlers` | tasks | none | Phone and laptop |
| TODO-042 | Row chips: due date/time (overdue and today styling), "by" deadline, assignee ("for you", "from X"), who ticked it, estimate, repeat, subtask count, link, linked schedule blocks, list, tags, blocked | Task row | chips | `taskRowHtml`, `fmtDue`, `fmt12` | tasks | Schedule | Phone and laptop |
| TODO-043 | Open the full task details panel (…) | Task row | … | `openTaskDetailPanel`, `taskDetailHtml`, `syncDetailPanel` | tasks | none | Phone: slide-over; laptop: side panel (closes with ✕) |
| TODO-044 | Edit: start date, due date, due time, priority, repeats and N days, list, schedule blocks, tags, link, notes | Task details | fields, Save | `taskDetailHtml`, td-save handler | tasks | Schedule | Phone and laptop |
| TODO-045 | Subtasks: tick, delete, add | Task details | checkbox, ✕, Add | `data-subtoggle`, `data-subdel` | tasks | none | Phone and laptop |
| TODO-046 | Dependencies ("Depends on"): see and unlink, with cycle protection | Task details | chips with ✕ | `addDependency`, `removeDependency`, `wouldCreateCycle`, `openDeps` | tasks | none | Phone and laptop |
| TODO-047 | Attach the task to one or more Schedule blocks (picker by weekday template, search, accordion) | Task details / add | "Attach to schedule block(s)" | `scheduleBlockPickerHtml`, `wireScheduleBlockPicker`, `loadScheduleDayTemplatesForBlockPicker`, `taskScheduleBlocks` | tasks `scheduleBlocks`; reads Schedule day templates | Schedule (task shows on those blocks) | Phone and laptop |
| TODO-048 | Delete a task (row ✕ or Delete task) | Task row / details | ✕, Delete task | `deleteTask` | tasks | Schedule links | Phone and laptop |
| TODO-049 | Focus timer on a task: 25-minute countdown bar with pause/resume and stop; done message | Task details | "▶ Focus 25m", ⏸/▶ | `startFocusTimer`, `tickFocusTimer`, `togglePauseFocusTimer`, `stopFocusTimer`, `renderFocusBar`, `showFocusDoneMessage` | in memory | none | Phone and laptop |
| TODO-050 | Reschedule an overdue task quickly (menu on the row: today, tomorrow, pick a date) | Task row | 📆 Schedule quick menu | `reschedule`, `closeAllScheduleMenus` | tasks | none | Phone and laptop |
| TODO-051 | Repeating tasks: completing creates the next occurrence (daily, weekdays, weekly, monthly, every N days) | Task | none | `nextRepeatDate`, `todo-core.nextRepeat` | tasks | Hub widget uses same core | Phone and laptop |
| TODO-052 | Drag to reorder / move between lists | Task row | drag handle (whole row) | drag handlers | tasks | none | Laptop mainly |
| TODO-053 | Estimate shown on row (minutes or hours) | Task row | ⏱ chip | `fmtEst`, `todo-core` | tasks | Hub planned time | Phone and laptop |

## Lists and sharing

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-060 | Create a list (name, optionally shared) | Lists | "+ New list", "List name, e.g. Work", Create | `openNewListForm`, `saveLists` | `lists` | none | Phone and laptop |
| TODO-061 | Delete a list | Lists | "Delete this list" | `saveLists` | `lists` | none | Phone and laptop |
| TODO-062 | Shared list and shared tasks visible to both people | Lists | Shared list | `sharedDoc`, `saveSharedTasks`, `saveByShared` | `todo-shared/tasks` | none | Phone and laptop |
| TODO-063 | Hand a task to the other person ("Handed over by", "for you") and see who ticked it | Task | assignee chip, "Who ticked it" | `owner`, `t.a`, `t.by`, `doneBy` | tasks | none | Phone and laptop |
| TODO-064 | "Move to my list" / "Not mine" banner for tasks found in the wrong store | Banner | Move to my list, Not mine | `showMisplacedTasksBanner`, `reconcileTaskArrays` | tasks | none | Phone and laptop |

## Search, stats, templates, bulk, map, backup

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-070 | Search all tasks by name, day or keyword; tap a result to jump to it | Toolbar | 🔍 Search, "Search all tasks…" | `runSearch`, `jumpToTask`, `renderResults` | tasks | none | Phone: search icon in header |
| TODO-071 | Stats: completed this week, streak, active, overdue, last 7 days bars, active by priority | Toolbar | 📊 Stats | `renderStats` | tasks | none | Phone: Tools sheet |
| TODO-072 | Templates: save the current list as a reusable checklist and apply it any time; delete | Toolbar | 📋 Templates, "Template name", Save template, Apply, Delete | `renderTemplatesPanel`, `saveTemplates`, `loadTemplates` | `templates` | none | Phone: Tools sheet |
| TODO-073 | Bulk select mode: tick many tasks, Complete, Move to… (list picker), Delete | Toolbar | ☑ Select, Complete, Move to…, Delete | `toggleSelection`, `updateBulkBar`, `setSelection` | tasks | none | Phone and laptop |
| TODO-074 | Manage tags: list of tags with counts, rename/remove | Toolbar | 🏷 Tags | `openTagsPanel`, `allTagsWithCounts` | tasks | none | Phone and laptop |
| TODO-075 | Order map: see how tasks depend on each other, search a task, click to trace its chain, link tasks with 🔗, clear highlight | Toolbar | 🗺 Map, "Find a task on the map…", ✕ Clear highlight, ✕ | `openTaskMap`, `renderTaskMap`, `mapRelatedIds`, `openMapLinkPicker` | tasks `dependsOn` | none | Phone and laptop |
| TODO-076 | Backup: download JSON, import file; in a backup dialog | Toolbar | ⤓ Backup, ⤓ Export JSON, ⤒ Import file | `downloadTodoBackup`, `importTodoBackupFile`, `openBackupModal` | tasks, lists | none | Phone: Tools sheet |
| TODO-077 | Phone Tools sheet: Search, Stats, Templates, Select, Tags, Map, Backup, Notes | Phone sheet | ⋯ button, sheet buttons | `todo-v2.js` `btn(...)` | none | none | Phone only |
| TODO-078 | Phone bottom bar of views that hides on scroll with a handle to show again | Phone | bottom bar, handle | `todo-v2.js` | none | none | Phone only |

## Notes (sticky notes)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-090 | Quick jot a note with a chosen colour (Enter adds); up to 100 live notes | Notes lane / Notes sheet | "Jot a note…", colour dots, Add | `wireNotesLane`, `noteTx` | `stickyNotes` | Hub Notes widget | Laptop lane; phone sheet |
| TODO-091 | Full notes editor: rich text (bold, italic, underline, font, bullet and numbered lists with style), colour, pin to top | Notes panel | + New note, B, I, U, Font, list buttons, colour, pin | `renderNotesPanel`, `openNotesModal`, `addStickyNote`, `sanitizeNoteHtml`, `noteDisplayHtml` | `stickyNotes` | Hub Notes widget | Phone and laptop |
| TODO-092 | Note shows who it came from and how long ago | Notes | "from {name} · time" | `notesAgo`, `notesLaneCardHtml` | `stickyNotes` | none | Phone and laptop |
| TODO-093 | Delete note (kept 30 days in Recently deleted), restore, delete forever | Notes | Recently deleted, Restore, Delete forever | `notes-trash-btn`, `noteTx` | `stickyNotes` | none | Phone and laptop |
| TODO-094 | Notes sync live between devices and with the Hub widget | Notes | none | `startNotesWatch`, `refreshLiveNotes` | `stickyNotes` | Hub Notes & lists widget | Phone and laptop |
| TODO-095 | "View all" and "Recently deleted" shortcuts from the lane | Notes lane | View all, trash link | `wireNotesLane` | none | none | Phone and laptop |

## Notifications and reminders

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-100 | Enable notifications banner with "Enable"; explains how to unblock in browser settings | Banner | Enable | `renderNotifBanner` | Notification permission | none | Needs permission |
| TODO-101 | "Due in 10 min" and "Overdue" notifications for tasks with a due time (not repeated for the same task); also an in-app alert with sound and vibration for urgent ones | Background | none | `checkDueNotifications`, `fireNotification`, `showInAppAlert`, `playAlertSound`, `loadNotifiedIds`, `saveNotifiedIds` | browser notified ids | none | Phone and laptop |
| TODO-102 | In-app alert queue: one at a time, urgent stays until closed, others fade after 4.5 s | Whole app | ✕ close | `advanceAlertQueue`, `hideInAppAlert` | none | none | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TODO-110 | Schedule blocks linked to a task tick the task, and ticking a task ticks the block | (Schedule) | none | `loadTodoTasks`, `saveTodoPersonalTasks`, `saveTodoSharedTasks` (Schedule) | tasks | Schedule | See integrations.md |
| TODO-111 | Calendar shows tasks with due dates | (Calendar) | none | `loadTodoEvents` | tasks | Calendar | See integrations.md |
| TODO-112 | Pledge reads completed tasks | (Pledge) | none | `sourceDone` | tasks | Pledge | See integrations.md |
| TODO-113 | Hub widget adds, completes and lists tasks with the same core logic | (Hub) | none | `todo-core.js`, `voiceAddTask`, `complete_task` | tasks | Hub | See widgets.md |
