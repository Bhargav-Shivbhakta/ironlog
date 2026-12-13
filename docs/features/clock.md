# Clock: feature list

App: `apps/clock.html` + `apps/clock-v2.js` / `clock-v2.css`. IDs `CLK-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/clock.md](../system-map/clock.md).

Notes:
- Data: `clock-profiles/{P}/data/` with `alarms`, `timers`, `focusSessions`, `focusGoal`, `history`, `stopwatch`, `worldCities`. A running focus session is also kept in browser storage per profile so leaving the app does not lose it. Browser key `hub-active-profile`.
- Alarms and timers only ring while the app (or the Hub's alarm watcher) is open; the page says so ("Rings while this is open somewhere").
- Phone: bottom tab bar (Now, Alarms, Timers, Focus) with a More sheet (World time, Stopwatch, History) from `clock-v2.js`. Laptop: all seven tabs at the top.
- `../assets/ink.js` is referenced by the page but missing from the repo (see report).


## Sign-in, profile, navigation

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-001 | Sign in or create an account when not signed in | Sign-in | Email, Password, Sign in, "Create an account" / "Sign in instead" | auth handlers | Firebase Auth | none | Phone and laptop |
| CLK-002 | Choose who is using the Clock (two people); remembered | Who's this? | profile cards, "Switch profile" | `showProfilePicker`, `enterProfile` | browser `hub-active-profile` | Hub profile | Phone and laptop |
| CLK-003 | Hub navigation bar inside the app: Home Hub, Today, Planner, Health, Home, Insights, Clock | Header | nav links | `wireHubNavLinks`, `wireNav` | none | Hub | Laptop; phone uses back to Hub |
| CLK-004 | Seven tabs: Now, Alarms, Timers, Focus, World time, Stopwatch, History | Tab bar | tab buttons | `showTab` | none | none | Phone: 4 tabs plus More sheet |
| CLK-005 | Phone "More" sheet with World time, Stopwatch, History | Sheet | More, rows | `clock-v2.js` `ready` | none | none | Phone only |
| CLK-006 | Header date (phone) that refreshes every minute | Header | none | `clock-v2.js` | none | none | Phone only |
| CLK-007 | Enable notifications button (hides after allowing) | Header | Enable notifications | `notif-btn` handler, `notify` | Notification permission | none | Phone and laptop |
| CLK-008 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Now (dashboard)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-010 | Big local time with seconds ring, date, time zone name, greeting (morning/afternoon/evening) | Now | clock card, "Local time" tag | `renderDashboard`, `tickDashboard`, `renderGreeting` | none | none | Phone and laptop |
| CLK-011 | 12-hour / 24-hour display switch | Now | hour mode buttons | `data-hourmode` handler | browser setting | none | Phone and laptop |
| CLK-012 | Next alarm card with "All alarms →" link | Now | Next alarm | `nextUpcomingAlarm` | `alarms` | none | Phone and laptop |
| CLK-013 | Active timer card with live countdown | Now | Active timer | `renderDashboard` | `timers` | none | Phone and laptop |
| CLK-014 | Running focus session on Now: time, progress, Pause, +1 min, End | Now | dash-focus-pause, +1 min, End | `renderDashboard` | focus state | none | Phone and laptop |
| CLK-015 | World time mini list and mini map with "Manage →" | Now | world card | `worldMiniRow`, `renderCityPinsMap` | `worldCities` | none | Phone and laptop |
| CLK-016 | Status strip summarising what is running | Now | strip | `updateStatusStrip` | none | none | Phone and laptop |

## Alarms

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-020 | List of alarms with time, label, repeat days; note "Rings while this is open somewhere" | Alarms | alarm rows | `renderAlarmsPanel`, `alarmRowHtml` | `alarms` | Schedule (alarms feed Schedule blocks) | Phone and laptop |
| CLK-021 | Add or edit an alarm: time, label, repeat days (S M T W T F S), ringtone | Alarm dialog | add button, Time, Label, day buttons, Ringtone, Save, Cancel | `openAlarmModal`, `saveAlarms` | `alarms` | Schedule | Phone and laptop |
| CLK-022 | Day presets: Every day, Weekdays, Weekends, Once (rings once at the next matching time then turns itself off) | Alarm dialog | preset buttons | `data-preset` handlers | `alarms` | none | Phone and laptop |
| CLK-023 | Four ringtones: Classic chime, Gentle bells, Digital beep, Rising tone | Alarm dialog | Ringtone select | `toneChime`, `toneBells`, `toneBeep`, `toneRising`, `playAlarmSound` | `alarms` | none | Phone and laptop |
| CLK-024 | Turn an alarm on or off with a switch; edit; delete | Alarms | switch, edit, Delete | `data-togglealarm`, `data-editalarm`, `data-delalarm` | `alarms` | none | Phone and laptop |
| CLK-025 | Alarm rings (looping sound), shows a full overlay and Dismiss button, sends a notification, logs to History | Alarm | Dismiss | `checkAlarms`, `fireAlarm`, `startRingingLoop`, `stopRingingLoop` | `history` | Hub (alarm watch rings in Hub too) | Phone and laptop |
| CLK-026 | Audio unlock on first tap so alarms can ring later | Whole app | none | `ensureAudioCtx`, `unlockAudio` | none | none | Phone and laptop |
| CLK-027 | Hub watches Clock alarms and rings even when the Clock page is closed | (Hub) | none | `startHubAlarmWatch` (Hub) | `alarms` (read) | Hub | See integrations.md |

## Timers

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-040 | Create a timer (name, minutes, seconds), e.g. a cooking timer | Timers | New timer, Name, Minutes, Seconds, Create, Cancel | `openNewTimerModal`, `saveTimers` | `timers` | none | Phone and laptop |
| CLK-041 | Several timers; Start, Pause, Delete each; live countdown | Timers | Start, Pause, Delete | `timerItemHtml`, `startTimerById`, `pauseTimerById`, `tickTimers`, `wireTimerButtons` | `timers` | none | Phone and laptop |
| CLK-042 | Timer done: overlay named for the timer, sound, notification, logged in History | Timers | overlay | `fireTimerDone` | `history` | none | Phone and laptop |

## Focus

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-060 | Focus ring timer with work and break phases and cycle, labelled with what you focus on | Focus | ring, "What are you focusing on?" | `renderFocusPanel`, `startFocusSession`, `tickFocus`, `advanceFocus` | focus state | Schedule focus time | Phone and laptop |
| CLK-061 | Presets 25/5, 50/10, 15/5 (work/break minutes) | Focus | preset buttons | `renderFocusPanel` | focus state | none | Phone and laptop |
| CLK-062 | Start focusing, Pause/Resume, Skip, End | Focus | Start focusing, Pause, Resume, End | `startFocusSession`, `endFocusSession` | focus state | none | Phone and laptop |
| CLK-063 | Daily focus goal in minutes and progress toward it, today's focused minutes | Focus | "Daily goal ___ minutes" | `saveFocusGoal`, `todayFocusMinutes` | `focusGoal` | Hub focus minutes | Phone and laptop |
| CLK-064 | Finished sessions recorded (Schedule and Hub read them) | Focus | none | `saveFocusSessions`, `loadFocusData` | `focusSessions` | Schedule (focus sessions), Hub (`linkFocusMin`) | Phone and laptop |
| CLK-065 | A running session survives leaving the app and coming back | Focus | none | `persistFocus`, `restoreFocus`, `focusStoreKey` | browser per-profile key | none | Phone and laptop |
| CLK-066 | Break and "Focus session done" notifications and chime | Focus | none | `notify`, `playChime`, `playChimeOnce` | none | none | Phone and laptop |

## World time

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-080 | World clock list with live local times per city | World time | World clock card | `renderWorldPanel`, `tickWorldPanel`, `tickOneCity` | `worldCities` | none | Phone and laptop |
| CLK-081 | Add a city by searching any city or region (all time zones) | World time | add city button, "Search any city or region", results | `openAddCityModal`, `allTimezones`, `tzFriendlyLabel`, `renderResults` | `worldCities` | none | Phone and laptop |
| CLK-082 | Pinpoint on the world map (tap to place a pin, nearest time zone chosen); edit the pinned location | World time | "Pinpoint on the map", map, Edit pinned location | `openMapPickerModal`, `placePin`, `nearestTzFromLatLon`, `haversineKm`, `projectLonLat`, `invertXY` | `worldCities` | none | Phone and laptop |
| CLK-083 | World map with day/night and pins for each city | World time | World map | `renderCityPinsMap`, `landPathD`, `decodedLandRings`, `arcPoints`, `ringPoints` | none | none | Phone and laptop |
| CLK-084 | Remove a city | World time | Remove | `saveWorldCities` | `worldCities` | none | Phone and laptop |

## Stopwatch

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-100 | Start, Stop, Lap, Reset a stopwatch; laps listed (newest first) | Stopwatch | Start, Stop, Lap, Reset | `startStopwatch`, `stopStopwatch`, `renderStopwatchPanel`, `fmtStopwatch` | `stopwatch` | none | Phone and laptop |
| CLK-101 | Stopwatch keeps running across reloads and devices (stored with start time) | Stopwatch | none | `loadStopwatch`, `saveStopwatch` | `stopwatch` | none | Phone and laptop |

## History

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-110 | Totals: alarms rung, focus minutes total, timers finished | History | stat tiles | `renderHistoryPanel` | `history` | none | Phone and laptop |
| CLK-111 | Recent activity list; delete one entry | History | Delete this entry | `data-delhist`, `saveHistory` | `history` | none | Phone and laptop |
| CLK-112 | Clear all history | History | Clear all | `clear-history-btn` handler | `history` | none | Phone and laptop |
| CLK-113 | Log entries added automatically when an alarm rings, a timer finishes or a focus session ends | Background | none | `logHistory` | `history` | none | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CLK-120 | Schedule reads and writes focus sessions and shows Clock alarms | (Schedule) | none | `loadFocusData`, `saveFocusSessions` (Schedule) | Clock store | Schedule | See integrations.md |
| CLK-121 | Hub Clock widget, alarm watcher and focus minutes in Insights | (Hub) | none | `startHubAlarmWatch`, `linkFocusMin` | Clock store | Hub | See widgets.md |
