# Chores: feature list

App: `apps/chores.html` (original look; no v2 layer). IDs `CHR-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/chores.md](../system-map/chores.md).

Notes:
- Data: `apps/chores/data/` with `chores`, `history`, `people` (shared by both people; people can be added). Reads and writes Schedule `chores` and reads Schedule `dayTemplates` for "Matched with Schedule". Browser keys `chores-who-am-i`, `hub-active-profile`. A safety copy is kept before restore or reset so they can be undone.
- Phone/laptop: one responsive layout; modals are bottom sheets on phone.

| ID | Feature (what the user can do, in plain words) | Screen / tab | Controls (labels) | Code (main functions) | Data (store) | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| CHR-001 | Say who you are in the household (remembered) and switch | Header | "who am I" selector | `renderWhoami`, `setWhoAmI` | browser `chores-who-am-i` | Hub profile | Phone and laptop |

## Header and navigation

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHR-010 | Back to the Hub; open Grocery ("Provision ↗") and Diet | Top | "← Home hub", Provision ↗, Diet ↗ | links | none | Hub, Grocery, Diet | Phone and laptop |
| CHR-011 | Three tabs: Today, All Chores, History & Performance | Tab bar | Today, All Chores, History & Performance | `showTab` | none | none | Phone and laptop |
| CHR-012 | Toast messages with an Undo action | Whole app | toast, Undo | `showToast`, `undoCompletion` | none | none | Phone and laptop |
| CHR-013 | Open the People, backup & reset sheet | Top | settings button | `openReviewPanel` / backup handlers | none | none | Phone and laptop |
| CHR-014 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Today

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHR-030 | "Next for you": the one chore to do next with name, due status and quick Mark done | Today | Next for you card, Mark done | `renderToday`, `nextDueFor`, `todayEntryFor` | `chores` | none | Phone and laptop |
| CHR-031 | Stat row: yours overdue, yours today, done today, "You did, 7 days" | Today | stat tiles | `renderStatRow`, `computeStats`, `personStats` | `history` | Hub Chores widget | Phone and laptop |
| CHR-032 | Lists: Yours, Due for others, Done today, Moved to later (collapsible), "Show n more of yours" | Today | list groups | `renderToday`, `rowFn`, `choreMode`, `isMine` | `chores` | none | Phone and laptop |
| CHR-033 | "You are clear" and "Nothing due for {name} right now" empty states | Today | text | `renderToday` | none | none | Phone and laptop |
| CHR-034 | Today's workload (time needed) and the Smart plan button | Today | workload bar | `renderSmartPlan`, `inferMinutes` | `chores` | none | Phone and laptop |
| CHR-035 | Household pulse and Room health summary | Today | cards | `roomHealthData`, `activityHeatmapHtml` | `history` | none | Phone and laptop |
| CHR-036 | Recently completed list with who did it | Today | list | `renderToday` | `history` | none | Phone and laptop |
| CHR-037 | Status pills: Done today, Moved to {date}, "n days late", "Due today · time", "Past {time}", "As needed" | Today / All | pills | `statusPillInfo`, `statusFor` | `chores` | none | Phone and laptop |

## Doing a chore

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHR-050 | Mark a chore done (optionally with a note, and "Done earlier" / Yesterday date) | Chore row | Mark done, Note, Done earlier, Yesterday, Today | `completeChore`, `isCompletion` | `chores`, `history` | Schedule block ticked, Pledge, Hub | Phone and laptop |
| CHR-051 | Undo a completion (toast Undo and from history) | Chore row / toast | Undo | `undoCompletion`, `recalcLastCompleted` | `history`, `chores` | Schedule block unticked | Phone and laptop |
| CHR-052 | Move to later: Tomorrow, In 3 days, In a week, In 2 weeks, or pick a date ("Save date"); bring back now | Move to later sheet | Move to later, options, ✕, Bring back now | `openSnooze`, `snoozeChore`, `unsnoozeChore`, `isSnoozed` | `chores` | Hub Chores widget | Phone and laptop |
| CHR-053 | Plan my time: 15 min, 30 min, 60 min, 2 hours gives a smart ordered plan of what fits | Plan my time sheet | Plan my time, 15 min, 30 min, 60 min, 2 hours, ✕ | `openSmartPlan`, `buildSmartPlan`, `renderSmartPlan` | `chores` | none | Phone and laptop |
| CHR-054 | "Can't do it right now": Unavailable today, Missing supplies, Needs repair first, Passing to someone else (pick who); Confirm | Issue sheet | options, person picker, Confirm, ✕ | `openIssue`, `confirmIssue`, `updateIssueLabel` | `chores` | none | Phone and laptop |
| CHR-055 | Passed-on chores show "Passed on by {name}" | Chore row | note | `choreRowHtml` | `chores` | none | Phone and laptop |
| CHR-056 | "How to complete" steps and Supplies list shown per chore | Chore row | How to complete, Steps, Supplies | `inferGuidance`, `choreRowHtml` | `chores` | none | Phone and laptop |
| CHR-057 | Open a chore / jump to it from the next card or a link | Today | Open chore, View board | `jumpToChore` | none | none | Phone and laptop |

## All Chores

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHR-070 | List every chore with frequency, room, assigned people, next due, status | All Chores | list | `renderAll`, `freqLabel`, `nextDueFor`, `dueSorter` | `chores` | none | Phone and laptop |
| CHR-071 | Filter: All / My chores / each person; by room; search "Search chores, rooms or notes…"; Clear filters | All Chores | filter pills, search, ✕ Clear filters | `renderAll`, `personClass` | none | none | Phone and laptop |
| CHR-072 | Add a chore: name, room, frequency (every day, specific weekdays, every N days, as needed), N days, start date, time of day, minutes, assigned person(s), hand it to someone, steps, supplies, notes | All Chores | + Add a chore, Chore name, Room, Frequency, N days, Start date, Time of day, Minutes, Hand it to someone, Completion steps, Supplies needed, Notes, Add chore, Cancel | `addFormHtml`, `wireAddForm`, `validateChoreInput`, `showFormError`, `inferCategory`, `saveChores` | `chores` | Schedule | Phone and laptop |
| CHR-073 | Edit a chore (all fields, Save changes) | All Chores | ✎, Save changes | `editFormHtml`, `normalizeChore` | `chores` | Schedule | Phone and laptop |
| CHR-074 | Delete a chore | All Chores | ✕ | chore handlers `attachChoreHandlers` | `chores` | Schedule | Phone and laptop |
| CHR-075 | Link a chore to a Schedule block so the chore is only due on days that block exists, and ticking either ticks both ("Matched with Schedule", Schedule links, Link / Unlink / Not linked) | All Chores | Attach to Schedule, "Block(s) — check every one that applies", Link, Unlink | `linkChore`, `unlinkChore`, `attachLinkHandlers`, `renderLinksSection`, `scheduleBlockChecklistHtml`, `suggestedMatchesFor`, `scheduleHasKeywordOn`, `isDueTodayByScheduleSync`, `loadScheduleDayTemplates`, `preloadScheduleSyncData` | `chores` (`scheduleSync`); Schedule `dayTemplates` | Schedule | Phone and laptop |
| CHR-076 | Chores created in Schedule appear here (and the other way) | All Chores | none | `loadScheduleChores`, `syncCompletionToSchedule` | Schedule `chores` | Schedule | Phone and laptop |
| CHR-077 | Weekday parity (alternating weeks) for rotating chores | Background | none | `weekParity` | none | none | Phone and laptop |

## History and performance

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHR-090 | Performance: per-person stats and consistency chart for the last n weeks | History | Performance, Consistency | `personStats`, `computeStats`, `activityHeatmapHtml` | `history` | none | Phone and laptop |
| CHR-091 | Completion log with search ("Search completed chores, notes, people…"), person filter (Everyone / each), From and To dates | History | Completion log, search, person pills, From, To | `renderHistory` | `history` | none | Phone and laptop |
| CHR-092 | Edit a past completion (who, date, time, note) | History | ✎, edit panel, Save changes | `historyEditPanelHtml`, `saveHistory` | `history` | none | Phone and laptop |
| CHR-093 | Select several records and Delete selected, Select all shown, Cancel select | History | Select multiple, Tap records to select them, Delete selected | `historySelectMode` handlers | `history` | none | Phone and laptop |
| CHR-094 | Delete one completion | History | ✕ | history handlers | `history` | none | Phone and laptop |
| CHR-095 | Activity heatmap with tooltip "n completed" per day | History | heatmap | `activityHeatmapHtml` | `history` | none | Phone and laptop |

## People, backup, reset

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHR-110 | Add a person to the household (Enter adds); remove a person | People sheet | "Add a person", Add, ✕ | `addPerson`, `removePerson`, `renderPeopleList`, `savePeople`, `allPeople` | `people` | none | Phone and laptop |
| CHR-111 | Export a backup (chores + history as JSON) | People sheet | ⬇ Export backup | `exportBackup` | `chores`, `history` | none | Phone and laptop |
| CHR-112 | Restore from a backup file (validated; replaces all, safety copy kept) | People sheet | ⬆ Restore from backup | `importBackup`, `validateBackup`, `saveSafetyCopy` | `chores`, `history` | none | Phone and laptop |
| CHR-113 | Undo the last restore or reset | People sheet | ↩ Undo last restore or reset | `undoRestore`, `refreshUndoRestoreButton` | safety copy | none | Phone and laptop |
| CHR-114 | Reset to original demo data (danger zone) | People sheet | ↺ Reset to original demo data | `resetDemo` | `chores`, `history` | none | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHR-130 | Hub Chores widget completes, moves later (snooze) and undoes chores | (Hub) | none | `completeChoreFromWidget`, `snoozeChoreFromWidget`, `undoChoreFromWidget`, `chUndo` | `chores`, `history` | Hub | See widgets.md |
| CHR-131 | Calendar shows chores on due days | (Calendar) | none | `loadChoresEvents` | `chores` | Calendar | See integrations.md |
| CHR-132 | Pledge reads chore completions | (Pledge) | none | `sourceDone`, `loadChoices` | `chores`, `history` | Pledge | See integrations.md |
| CHR-133 | Schedule ticks Chores from routine blocks | (Schedule) | none | `syncChoreToHousehold` | `chores`, `history` | Schedule | See integrations.md |
