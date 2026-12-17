# Rating: To-Do (including Up next)

Date 2026-12-17. Method: [METRICS.md](METRICS.md). Evidence: `features/todo.md`, `design-system/core-jobs.md` §3 and §16, `features/home-map-todo.md`, `architecture/17-automations-2.md`, `DATA-MODEL.md` §2, `PERFORMANCE.md`, `CHECKS-BASELINE.md`.

**Columns.** *Old* = live app. *New (drawn)* = what the approved mockups, the decided automation map and the engine decisions already cover. *New (planned)* = when every home in the home map is drawn, approved and built. Core-jobs.md says 14 of 18 To-Do jobs are not drawn yet (marked Missing), so "drawn" is low by rule; "planned" is the target.

## 1. Scores: To-Do

| # | Metric (weight) | Old | New (drawn) | New (planned) |
|---|---|---|---|---|
| M1 | Feature completeness (25%) | 6.5 | 2.8 | 7.5 |
| M2 | Automation (20%) | 7.0 | 3.0 | 8.5 |
| M3 | Ease of use (15%) | 6.5 | 5.5 | 8.5 |
| M4 | Cross-app links (10%) | 6.5 | 8.0 | 9.0 |
| M5 | Reliability and data safety (10%) | 4.0 | 7.5 | 8.5 |
| M6 | Speed (5%) | 6.0 | 5.0 | 7.5 |
| M7 | Accessibility and readability (5%) | 4.5 | 7.0 | 8.0 |
| M8 | Sharing and household (5%) | 4.5 | 7.0 | 8.5 |
| M9 | Design quality (5%) | 5.5 | 8.0 | 8.5 |
| | **Weighted total** | **6.1** | **5.0** | **8.2** |

### Evidence per metric
- **M1.** Count over the 32-feature list in section 2 (Y = 1, Partial = 0.5). Old 21/32. New (drawn) 9/32: quick add + preview, today list, tick, undo, repeat (engine), calendar link, reminders (engine), offline (design), streak. New (planned) 24/32. Not counted for New until drawn: subtasks, list chips, tags, week/upcoming, dependencies, templates, bulk, search, reschedule, partner hand-over (core-jobs #2, 6–18 are all "Missing").
- **M2.** Core jobs needing no typing (tap, auto or confirm): Old 13 of 18 = 72% (typing jobs: quick add, add with details, edit title/details, subtasks, search). New (drawn): 3 of 18 drawn (list, tick, undo) plus the decided rules that create tasks with no typing (AUT-010 bill, AUT-012 grocery trip, AUT-013 birthday gift, AUT-032 restock) and AUT-053 "can't do it" choices: 3.0. Planned: 13 tap jobs plus those rules plus voice/command add: 8.5. Old has the bill, grocery and restock tasks too ("parity" rules), so this is a small step, not a leap.
- **M3.** Old: tick 1 tap after opening the app, quick add 2 (focus, Enter), search and stats behind the phone Tools sheet (2), a "whose list" picker on first open; To-Do scrolls sideways at 320px and has 145 sub-44px controls on the first screens across the five checked pages (CHECKS-BASELINE X-3, L-3). New: tick and add are 0 navigation taps from Today (home-map: `taps 0–1`; task sheet 2).
- **M4.** Old links work but are client-side and only fire while the page is open: block ↔ task ticks (TODO-110), Calendar due dates (TODO-111), Pledge (TODO-112), Hub widget (TODO-113). New: AUT-005, 007, 010–013, 018, 032, 053 all run through the engine with Undo; "Hub-wide" gaps remain.
- **M5.** Old: whole task array written back from memory by To-Do, Schedule and voice: "High: To-Do open on two devices, or To-Do + Schedule, loses tasks" (DATA-MODEL §2.3, table row "To-Do tasks"); sharing between two logins failed (§2.6); undo is a toast only; JSON backup exists (TODO-076). New: one record per task with owner, soft delete, edit history and Undo (T-112), offline queue; designed, not built.
- **M6.** Old: 278 KB raw (76 KB gz), fails S-2 ×3.5, first paint 0.80 s phone, largest paint 0.82–0.86 s, 10 reads on open, no long tasks. New: lives in Today, which is 1,471 KB, 65 reads, largest paint 1.04 s (fails S-1 ×9.8); targets 150 KB and code splitting are designed, not met.
- **M7.** Old: contrast and touch checks fail on To-Do; emoji used as icons (📆 🔍 📊 🗺), number inputs with visible spinners, ▶/⏸ glyphs (CHECKS-BASELINE U-6: 6 flagged). New: design-system `accessibility.md`, real icons, 44px targets are rules, not yet measured on built widgets.
- **M8.** Old: shared list, hand-over and "who ticked it" exist but sharing across two logins is broken today (DATA-MODEL §2.6); no live sync for tasks (reads once). New: share levels, inbox requests, live per-record sync; "Give to partner" is Missing in the mockup.
- **M9.** Old: a v2 layer exists but most controls are text/emoji buttons. New: glass design system, premium look drawn for the widget (core-jobs "Yes" rows).

## 2. Feature list from the whole market (To-Do)

Legend: **C** common (most leaders), **R** rare-but-great. Old / New columns: Y have, P partial, N missing; New shows *drawn* / *planned* (planned = Y when drawn is N but a home exists).

| # | Feature | Seen in | Tag | Old | New drawn / planned |
|---|---|---|---|---|---|
| 1 | Natural-language quick add (dates, #list, @tag, !priority) | Todoist, TickTick, Things | C | Y | Y / Y |
| 2 | Voice or AI "brain dump" that splits into tasks | Todoist Ramble, Akiflow Aki | R | P (Hub voice add) | N / Y (rules command, AI paid) |
| 3 | Due date, time, priority | all | C | Y | Y / Y |
| 4 | Repeating tasks | all | C | Y | Y / Y |
| 5 | Subtasks | Todoist, TickTick, Things checklists | C | Y | N / Y |
| 6 | Lists / projects | all | C | Y | N / Y |
| 7 | Tags / labels | Todoist, Things, TickTick | C | Y | N / Y |
| 8 | Saved filters / smart lists | Todoist filters, TickTick Smart Lists | C | N | N / N |
| 9 | Today view with overdue grouped | all | C | Y | Y / Y |
| 10 | Upcoming and week views | Things, Todoist, Reminders | C | Y | N / Y |
| 11 | Tasks on a calendar | TickTick, Todoist, Fantastical | C | Y | Y / Y |
| 12 | Time reminders | all | C | P (only while the app or PWA is open, no push) | Y / Y |
| 13 | Location reminders | Reminders, Todoist, TickTick | C | N | N / N |
| 14 | Share and assign with a partner | Todoist, Reminders, TickTick | C | P (broken across two logins) | N / Y |
| 15 | Comments on tasks | Todoist | R | N | N / N |
| 16 | Dependencies (blocked tasks) | few | R | Y | N / Y |
| 17 | Estimate plus focus timer on a task | TickTick (Pomodoro), Sunsama | C | Y | N / Y |
| 18 | Templates | Todoist | R | Y | N / Y |
| 19 | Bulk select and edit | Todoist, TickTick | C | Y | N / Y |
| 20 | Search | all | C | Y | N / Y |
| 21 | Undo | most | C | Y | Y / Y |
| 22 | One-tap reschedule of overdue | Todoist, Things | C | Y | N / Y |
| 23 | Works offline | all | C | P (untested) | Y / Y |
| 24 | OS widgets, lock screen, watch | Todoist, Things, TickTick | C | N | N / N |
| 25 | OS capture: share sheet, Siri, email-in | Todoist, Things | C | N | N / N |
| 26 | Sections / headings in a project | Things, Todoist | C | N | N / N |
| 27 | Board, matrix or Gantt view | Todoist board, TickTick Eisenhower | R | N | N / N |
| 28 | File attachments | Todoist, TickTick | C | N | N / N |
| 29 | AI help: break a task down, suggest next | Todoist Assistant | R | N | N / Y (AI, paid, off by default) |
| 30 | Progress, streak, motivation | Todoist Karma, TickTick | R | Y | Y / Y |
| 31 | Notes and links on a task | all | C | Y | N / Y |
| 32 | Drag to reorder / move | Things, TickTick | C | Y (laptop) | N / Y |

Totals: Old 21.0/32 (19 Y plus 4 partials at 0.5). New drawn 9/32. New planned 24/32.

## 3. Top 5 missing features, ranked

1. **Saved filters / smart lists** (#8). Todoist and TickTick users live in them; here you can only filter by one list or tag.
2. **Real reminders when the app is closed** (#12 partial). A task with a time is useless if nothing rings; the engine design covers it but it is not built.
3. **OS capture and widgets** (#24, #25). Fastest capture wins daily use; a PWA has no share sheet, Siri or lock-screen widget. Hub widgets are in-app only.
4. **Sections / headings** (#26). Things and Todoist group long lists; here a list is flat.
5. **File attachments and comments** (#28, #15). Needed for shared household tasks ("photo of the quote"); today only a link and notes.

(Location reminders, #13, are impractical in a PWA. Subtasks, search, templates and the like exist in Old and need drawing, not inventing.)

## 4. Manual-entry jobs that could be automated

- Typing a task for a bill, grocery trip, birthday gift, low stock: **already designed** (AUT-010, 012, 013, 032); build them.
- Typing a due date for a task that obviously belongs to a Schedule block: suggest the block when a task title matches a block name (not in the automation map).
- Rescheduling overdue tasks every morning: AUT-053 gives three choices when "can't do it"; add an automatic "move overdue to today, confirm" digest.
- Typing the same task weekly (not a repeat): suggest a repeat after the third identical title.
- Splitting a big task into subtasks: AI suggestion (design 10-ai, paid).
- Handing a task to the partner: suggest the owner from past hand-overs.

## 5. Standout features from the wider market

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| Todoist | **Ramble**: speak or type a brain dump; it becomes structured tasks with projects and dates ([App Store](https://apps.apple.com/app/572688855)) | Capture in one breath, no form | **Fits**: voice already exists in the Hub; needs the paid AI path (10-ai) |
| Todoist | Karma: scores completions, streaks, goals ([ClickUp review](https://clickup.com/learn/topic/task-management/tools/todoist/)) | Gentle motivation | Fits: streak pill exists; low cost |
| Todoist | Board, list, calendar views per project (App Store) | Same tasks, three shapes | Partly: calendar exists; board is a layout cost, low value for two people |
| TickTick | Built-in 25-min focus timer with session tracking and white noise ([ClickUp](https://clickup.com/blog/ticktick-vs-things3/)) | Focus without leaving the task | **Fits**: TODO-049 already; add sessions to Clock history |
| TickTick | Eisenhower matrix; multiple and "annoying" repeat alerts; location alerts (same page) | Priority at a glance; alerts you cannot miss | Partly: repeating alert yes; location no (PWA) |
| Things 3 | Headings, Today/Upcoming/Anytime views, one-time purchase ([wbcomdesigns](https://wbcomdesigns.com/todoist-vs-things-vs-reminders/)) | Calm structure | Fits: headings are a small data change |
| Superlist | Tasks and notes in one nested document, completion sounds ([efficient.app](https://efficient.app/best/todo-list)) | Good for couples; delightful | Partly: tasks inside notes is a bigger change; sounds are cheap |
| Sunsama | Drag a task onto the day, end-of-day shutdown (efficient.app) | Closes the day | Fits Schedule more than To-Do (see schedule.md) |
| Akiflow | One inbox that pulls from Slack, Gmail, Notion; command bar (efficient.app) | One place to triage | No for sources; yes for "inbox" idea (bills, grocery, birthdays already feed tasks) |
| Motion | AI auto-schedules tasks around meetings (efficient.app) | Plans the day for you | Fits as AUT-051 (paid) |

## 6. Up next

Scope: the phone-home "Up next" widget (WID-241…245): the next things across Schedule, Calendar, To-Do, Training.

| # | Metric (weight) | Old | New (drawn) | New (planned) |
|---|---|---|---|---|
| M1 | Feature completeness (25%) | 3.8 | 4.4 | 7.7 |
| M2 | Automation (20%) | 4.0 | 4.0 | 9.0 |
| M3 | Ease of use (15%) | 7.5 | 7.5 | 8.5 |
| M4 | Cross-app links (10%) | 7.0 | 8.5 | 9.0 |
| M5 | Reliability and data safety (10%) | 6.0 | 7.0 | 8.0 |
| M6 | Speed (5%) | 5.0 | 5.0 | 7.5 |
| M7 | Accessibility (5%) | 6.0 | 7.0 | 8.0 |
| M8 | Sharing and household (5%) | 5.0 | 6.5 | 7.5 |
| M9 | Design quality (5%) | 6.0 | 8.0 | 8.5 |
| | **Weighted total** | **5.3** | **5.9** | **8.3** |

Evidence: core-jobs §16 (5 jobs; 2 done now: see next, open in app; missing: do in place, move later, tomorrow). M2 = jobs the widget does today with no typing, 2 of 5 = 4.0 Old; planned 5 of 5 plus engine-fed sources. Reads four stores, so it inherits Today's 64 reads (PERFORMANCE §Today). Features list (9): next item across apps (Y/Y), time and app label (Y/Y), open in app (Y/Y), act in place (N/P), snooze to later (N/P), tomorrow's first items (N/P), lock-screen or Live Activity of the next item (N/N), travel/prep-time aware ordering (N/N), choose which apps feed it (P/Y: Schedule's "Up next line" setting WID-019 exists; Settings sheet designed). Old 3.5/9, drawn 4/9, planned 7/9.

Standout in the market: Structured keeps a Live Activity and interactive widgets for the day ([App Store](https://apps.apple.com/au/app/id1499198946?l=en-au)); Tiimo adds timed subtasks and travel time ([App Store](https://apps.apple.com/app/tiimo/id1480220328)). Fit: "act in place" and tomorrow's items yes; Live Activity no (PWA).

## Sources
- TickTick vs Things 3: https://clickup.com/blog/ticktick-vs-things3/
- Todoist review: https://clickup.com/learn/topic/task-management/tools/todoist/
- Todoist App Store: https://apps.apple.com/app/572688855
- Todoist vs Things vs Reminders: https://wbcomdesigns.com/todoist-vs-things-vs-reminders/
- Best to-do apps (Motion, Sunsama, Superlist, Akiflow, Morgen): https://efficient.app/best/todo-list
- Structured: https://apps.apple.com/au/app/id1499198946?l=en-au ; Tiimo: https://apps.apple.com/app/tiimo/id1480220328

## Limits (what was not checked)
Things 3, Apple Reminders, Superlist and TickTick were read through roundup articles, not their own pages; a feature "not mentioned" on a page was not treated as absent from the app; features are on the list only when at least one source names them. Old offline behaviour and To-Do contrast were not run. "New" scores are on designs and a mockup on sample data (core-jobs Limits), not on built code.
