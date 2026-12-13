# Calendar: feature list

App: `apps/calendar.html` (original look, no v2 layer yet) with `assets/calendar-core.js` (festival and tithi data, shared with the Hub Calendar widget) and `assets/schedcats.js`. IDs `CAL-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/calendar.md](../system-map/calendar.md).

Notes:
- Calendar owns two stores: meetings are written into Schedule's own `events` (`schedule-profiles/{P}/data/events`), so a meeting made here shows in Schedule and the other way round; reminders (birthdays, anniversaries, etc.) live in `apps/calendar` (`reminders`, `reminderCategories`). It reads To-Do tasks with due dates, Chores, Schedule events, and its own built-in Panchang (tithi, festivals, auspicious timings; the data is a dated table that must be refreshed each year).
- Browser keys: `calendar-active-filters`, `cal-mode`, `cal-grid-daymode`, `hub-active-profile`.
- Two display modes: Grid (default; sidebar with mini month, filters, categories) and Classic.

| ID | Feature (what the user can do, in plain words) | Screen / tab | Controls (labels) | Code (main functions) | Data (store) | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| CAL-001 | Pick whose calendar; remembered; switch any time | Header | "Switch profile" badge | `detectActiveProfile`, `setWhoBadge` | browser `hub-active-profile` | Hub profile | Phone and laptop |

## Navigation and modes

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CAL-010 | Back to the Hub | Header | "← All apps" | link | none | Hub | Phone and laptop |
| CAL-011 | Switch between Grid and Classic modes (remembered) | Header | 🗓 Grid, Classic | `setCalendarMode`, `applyModeUI` | browser `cal-mode` | none | Phone and laptop |
| CAL-012 | Four views in Classic mode: Month, Week, Day, Agenda | Classic | Month, Week, Day, Agenda | `showView`, `renderMonthView`, `renderWeekView`, `renderDayView`, `renderAgendaView` | none | none | Phone and laptop |
| CAL-013 | Previous, Today, Next | Classic / Grid | ‹, Today, › (also Grid: grid-nav) | `navigate`, `jumpToToday` | none | none | Phone and laptop |
| CAL-014 | Date title for the current range | Header | title | `setDateTitle` | none | none | Phone and laptop |
| CAL-015 | Grid mode: choose Day or Week columns (remembered) | Grid | Day / Week toggle | `setGridDayMode` | browser `cal-grid-daymode` | none | Phone and laptop |
| CAL-016 | Grid mode scrolls to the current time | Grid | none | `scrollGridToNow` | none | none | Phone and laptop |
| CAL-017 | Grid sidebar: mini month (click a day), My calendars filter list, Schedule categories, Options | Grid | sidebar cards | `renderGridSidebar`, `renderMiniMonthHtml`, `currentMiniYM`, `renderSidebarFilterListHtml` | none | Schedule categories | Sidebar is laptop-first; stacked on phone |

## Sources, filters and categories

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CAL-030 | Seven source toggles: Meetings, Todo, Chores, Schedule, Panchang, Auspicious, Reminders; remembered | Filters | circular toggles, "Clear all" / "Show all" | `renderFilterToggles`, `loadFilters`, `saveFilters`, `FILTER_DEFS` | browser `calendar-active-filters` | Schedule, To-Do, Chores | Phone and laptop |
| CAL-031 | Schedule category bars: show or hide events by Schedule category | Filters | category chips | `renderCatBars`, `SchedCats.chipsHtml` | Schedule `categories` | Schedule | Phone and laptop |
| CAL-032 | Edit Schedule categories from here | Filters | edit categories | `SchedCats.openEditor` | Schedule `categories` | Schedule | Phone and laptop |
| CAL-033 | To-Do tasks with due dates appear on their day (linked tasks also show on Schedule blocks) | Calendar | task pills | `loadTodoEvents`, `todoTasksLinkedToBlock` | To-Do store (read) | To-Do | Phone and laptop |
| CAL-034 | Chores appear on the days they are due | Calendar | chore pills | `loadChoresEvents` | Chores store (read) | Chores | Phone and laptop |
| CAL-035 | Schedule events and weekly routine blocks appear (recurring weekday handling, times) | Calendar | schedule pills | `loadScheduleEvents`, `eventsForRecurringWeekday`, `fmtScheduleTime` | Schedule `events`, `dayTemplates` | Schedule | Phone and laptop |
| CAL-036 | Tap an item to see its title, time, source and link; tasks open in To-Do and chores in Chores | Calendar | pills, "Open link" | `addEvent`, `eventsFor` | none | To-Do, Chores, Schedule | Phone and laptop |

## Meetings

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CAL-050 | Schedule a meeting: title, date, start and end time, location, link (video call or doc URL), notes (agenda), colour, repeat (just once, daily, weekly, monthly, yearly) and repeat until, reminder offset (no reminder, at time of event, minutes/hours before) | Meeting dialog | + Schedule a meeting, Title, Date, Start time, End time, Location, Link, Notes, Color, Repeat, Repeat until, Reminder, Save, Cancel | `openEventModal`, `addEvent`, `saveNativeMeetingEvents` | Schedule `events` | Schedule | Phone and laptop |
| CAL-051 | Edit or delete a meeting | Meeting dialog / pill | ✎, Delete | `findNativeEvent`, `openEventModal` | Schedule `events` | Schedule | Phone and laptop |
| CAL-052 | Choose whose meeting it is (Bhargav / Anusha toggle) and mark it shared so it is mirrored into the other person's Schedule events | Meeting dialog | owner toggle (Bhargav, Anusha), shared option | `draw(owner)`, `mirrorMeetingToPartner` | both profiles' `events` | Schedule | Phone and laptop |
| CAL-053 | Conflict warning when a meeting overlaps another event | Meeting dialog | warning | `findScheduleConflicts`, `checkConflictsNow` | none | Schedule | Phone and laptop |
| CAL-054 | Drag a meeting to a new day/time in the grid; drag its edge to resize | Grid | drag body, drag handle | `applyNativeMove`, `applyNativeResize`, `onMove`, `onUp`, `colForClientX` | Schedule `events` | Schedule | Mouse and touch drag |
| CAL-055 | Click an existing meeting to edit (suppressed right after a drag) | Grid | meeting block | `renderGridCalendarView` | none | none | Phone and laptop |
| CAL-056 | Quick "+ Schedule a meeting" in the sidebar | Grid sidebar | + Schedule a meeting | `sb-new-event-btn` | none | none | Phone and laptop |
| CAL-057 | Meeting reminders (notification before the meeting) | Background | none | reminder field on event, notified by Schedule/Hub | `events` | Schedule | See integrations.md |

## Reminders (birthdays, anniversaries, others)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CAL-070 | Open reminders panel | Header / sidebar | 🔔 Manage reminders | `openBirthdaysPanel` | none | none | Phone and laptop |
| CAL-071 | Add a yearly reminder: name or title, day and month, category, and circle (C close or O outside) | Reminders panel | Name / title, DD, MM, category select, circle select, Add | `reminderRowHtml`, `saveReminders` | `reminders` | Hub Calendar widget | Phone and laptop |
| CAL-072 | Circle meaning: C close person (gift reminder a week ahead plus wish), O outside person (night-before reminder plus wish) | Reminders panel | tooltip | `reminderHitsDate`, `reminderEventsFor` | `reminders` | Hub widget | Phone and laptop |
| CAL-073 | Add or delete a reminder category (Birthday and Anniversary default); delete confirms | Reminders panel | New category field, Add, ✕ | `saveReminderCategories`, `categoryName`, `categoryIcon` | `reminderCategories` | none | Phone and laptop |
| CAL-074 | Edit a reminder in place (name, month, day, category, circle; Save / Cancel) or delete it; list grouped by month | Reminders panel | ✎, ✕, Save, Cancel | `reminderRowHtml`, `reminderDaysInMonth` | `reminders` | none | Phone and laptop |
| CAL-075 | Existing birthdays migrated into a Birthday category automatically | Background | none | `loadReminders` | `reminders` | none | Background |
| CAL-076 | Banner showing upcoming reminders in the next 30 days ("Nothing in the next 30 days") | Top | banner | `renderBirthdayBanner` | `reminders` | none | Phone and laptop |
| CAL-077 | Reminders appear on their day in every view | Calendar | pills | `reminderEventsFor` | `reminders` | none | Phone and laptop |

## Panchang and festivals

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CAL-090 | Tithi (lunar day) shown per day, computed from dated anchors | Month/Week/Day | tithi text | `getTithiInfo` (also in `calendar-core.js`) | built-in table | Hub Calendar widget | Anchors need yearly refresh |
| CAL-091 | Festivals and observances per day | Month/Week/Day | festival pills | `festivalList`, `FESTIVALS` | built-in table | Hub Calendar widget | Phone and laptop |
| CAL-092 | Auspicious timing per day ("Auspicious all day / until / after …") | Month/Week/Day | pill with tooltip | `auspiciousInfo`, `AUSPICIOUS_TIMING` | built-in table | none | Table ends at year end |
| CAL-093 | Toggle Panchang and Auspicious independently of other sources | Filters | toggles | `FILTER_DEFS` | browser | none | Phone and laptop |

## Views detail

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CAL-100 | Month view: cells with item pills, "+n more", today highlight, other-month dimming; click a day to open it | Month | month grid | `renderMonthView`, `monthCellHtml` | none | none | Phone and laptop |
| CAL-101 | Week view: seven day columns with items | Week | week columns | `renderWeekView` | none | none | Phone and laptop |
| CAL-102 | Day view: one day with all items by time | Day | day list | `renderDayView` | none | none | Phone and laptop |
| CAL-103 | Agenda view: upcoming items in a list with display times | Agenda | rows | `renderAgendaView`, `agendaRowHtml`, `displayTime` | none | none | Phone and laptop |
| CAL-104 | Grid view with hour labels and current-time line, all-day row | Grid | grid | `renderGridCalendarView`, `gridHourLabel` | none | none | Phone and laptop |
| CAL-105 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CAL-120 | Hub Calendar widget shows agenda, festivals, tithi and reminders from the same data | (Hub) | none | `calendar-core.js`, `calendar-widget.js` | Calendar store | Hub | See widgets.md |
| CAL-121 | Hub reads Calendar for banners and soft refresh | (Hub) | none | `hubSoftRefresh`, `loadDashboard` | Calendar store | Hub | See integrations.md |
