# Rating: Schedule

Date 2026-12-17. Method: [METRICS.md](METRICS.md). Evidence: `features/schedule.md`, `design-system/core-jobs.md` §4, `features/home-map-schedule-calendar.md`, `architecture/17-automations-2.md` (AUT-001…007, 018–023, 041, 050–053), `DATA-MODEL.md` §2, `PERFORMANCE.md`, `CHECKS-BASELINE.md`.

Columns: *Old* = live app; *New (drawn)* = mockups plus decided automation and engine rules; *New (planned)* = every home in the home map drawn and built. Core-jobs §4: 3 of 16 jobs done in the widget now, 1 more designed, 12 missing.

## 1. Scores

| # | Metric (weight) | Old | New (drawn) | New (planned) |
|---|---|---|---|---|
| M1 | Feature completeness (25%) | 5.6 | 3.8 | 7.5 |
| M2 | Automation (20%) | 8.0 | 4.5 | 9.0 |
| M3 | Ease of use (15%) | 6.5 | 7.0 | 8.5 |
| M4 | Cross-app links (10%) | 8.0 | 8.5 | 9.0 |
| M5 | Reliability and data safety (10%) | 4.0 | 7.5 | 8.5 |
| M6 | Speed (5%) | 5.5 | 5.0 | 7.5 |
| M7 | Accessibility and readability (5%) | 4.0 | 7.0 | 8.0 |
| M8 | Sharing and household (5%) | 5.0 | 7.0 | 8.5 |
| M9 | Design quality (5%) | 4.5 | 8.0 | 8.5 |
| | **Weighted total** | **6.1** | **5.9** | **8.3** |

### Evidence
- **M1.** 30-feature list below. Old 17.0/30 (14 Y + 6 partials). New drawn 11.5/30 (10 Y + 3 partials: routine, calendar events, inbox). Planned 22.5/30. Drawn counts what is in the app that stays (routine editor, stats, auto blocks), the day summary, and decided rules (missed-block move, chores fitted, shared event record).
- **M2.** Old: 13 of 16 core jobs need no typing = 81% (typing: quick add, edit event, search); strong because ticks flow between blocks, chores, tasks, skin and meals (SCH-044…048, 160, 161). Nothing is planned for you: no auto-reschedule. New drawn: 4 of 16 jobs drawn (list, summary, tick, calendar events) plus AUT-001…007, 050, 052; planned adds AUT-050 (missed block → next free slot), AUT-052 (fit chores into free time), AUT-051 (AI reschedule, paid).
- **M3.** Old: block expand 1 tap, tick 1 tap, add via "+ New" (menu then form, 3), routine editor is a full-screen sheet; no phone layer ("same layout, stacked"). New: day switcher, block sheet, "+" in header (home map: taps 1–2).
- **M4.** Old: the hub of links (chores, tasks, skin, diet, clock focus, calendar) but via the page writing other apps' documents (DATA-MODEL: "13 apps write into other apps' documents"). New: rules with Undo ("from Diet" marks), AUT-007 one guarded pair.
- **M5.** Old: "Blocks have no id" (links are weekday + text), whole arrays written back, `templateLog` and `choreLog` have no merge ("Medium"), load-error banner exists (SCH-006). New: block ids, per-record writes, offline queue; designed, not built.
- **M6.** Old: 257 KB (72 KB gz), fails S-2 ×3.2; first paint 0.81 s, largest 0.82 s, 18 reads on open (limit 20), no long tasks. New: lives in Today (1,471 KB, 65 reads).
- **M7.** Old: no v2 layer; 4 arrow glyphs; emoji icons (🏷 🔎 ⏱); **Schedule is not among the five pages the contrast/touch/sweep checks cover**, so 4.0 is an estimate. New: design-system rules, not yet measured.
- **M8.** Old: events are copied into the partner's array (DUP-4), chores shareable, per-person routine. New: one shared event record, share levels.
- **M9.** Old: "original look", dense panels with collapsible headers. New: premium widget drawn.

## 2. Feature list from the whole market (day planners)

C common, R rare-but-great. Y/P/N = have / partial / missing.

| # | Feature | Seen in | Tag | Old | New drawn / planned |
|---|---|---|---|---|---|
| 1 | Visual timeline of the day | Structured, Tiimo | C | P (list with "now" mark, no timeline) | P / Y (Wide grid) |
| 2 | Recurring weekly routine of blocks | Structured Pro (routines), Tiimo | C | Y | Y / Y |
| 3 | Drag blocks to move or resize | Structured, Sunsama, Morgen | C | N | N / N |
| 4 | Fit a task into free time | Sunsama, Motion, Morgen | C | Y (Free-time finder) | N / Y |
| 5 | Auto-schedule by AI or rules | Motion, Reclaim, SkedPal, Structured Pro | R | N | Y (AUT-050, 052) / Y |
| 6 | Replan missed items | Structured Pro "Replan", Reclaim | R | N | Y (AUT-050) / Y |
| 7 | Sync external calendars | Structured Pro, Tiimo, Morgen | C | P (own events only) | P / P |
| 8 | Tasks pulled into the day | Sunsama, Akiflow, Tiimo | C | Y | Y / Y |
| 9 | Inbox to sort later | Structured | C | P (To-Do plays this role) | P / P |
| 10 | Block notes and subtasks | Structured, Tiimo | C | Y | N / Y |
| 11 | Focus timer on a block or task | Structured, Sunsama, Tiimo | C | Y | N / Y |
| 12 | Checklist inside a block (routine steps) | Tiimo | C | Y (meals, skin steps, chores, tasks tick in the block) | N / Y |
| 13 | Visual countdown timer for the current block | Tiimo | R | N | N / N |
| 14 | Recurring events and tasks | all | C | Y | N / Y |
| 15 | Day realism: planned vs open time, overload hint | Motion, Sunsama | R | P (open time shown; no warning) | Y (counts line) / Y |
| 16 | Free-time finder | Reclaim, Morgen | C | Y | N / Y |
| 17 | Overlap warning | all | C | Y | N / Y |
| 18 | Morning plan and evening shutdown ritual | Sunsama | R | N | N / N |
| 19 | Weekly review | Sunsama | R | N | N / N |
| 20 | OS widgets, Live Activity, watch | Structured, Tiimo | C | N | N / N |
| 21 | Reminders before blocks | Structured, Tiimo | C | P (events only, 15 min) | Y / Y |
| 22 | Share timeline with a partner | Structured 5.0, Tiimo (5 profiles) | R | P | Y / Y |
| 23 | Week view or grid | all | C | Y | N / Y |
| 24 | Colour categories and filters | Structured, Tiimo | C | Y | N / Y |
| 25 | Travel and buffer time | Morgen, Tiimo | R | N | N / N |
| 26 | Copy a day to other days | few | R | Y | Y / Y |
| 27 | Time by category stats | Sunsama, Tiimo stats | C | Y | Y / Y |
| 28 | Natural-language or voice add | Structured (beta), Tiimo Siri | C | N | N / Y (rules command) |
| 29 | Blocks created from other apps (workout, grocery, bills) | none match this | R | Y | Y / Y |
| 30 | Tick the block's linked items from one sheet | none match this | R | Y | N / Y |

## 3. Top 5 missing features, ranked
1. **Drag to move/resize blocks and tasks onto the timeline** (#3): the universal planner gesture; here you edit times in a form.
2. **A real visual timeline** (#1): Structured and Tiimo's core view; Wide grid is designed, not drawn.
3. **Auto-replan of missed blocks** (#6): drawn as AUT-050 but not built; the biggest time saver.
4. **OS widgets and Live Activity** (#20): planners are used from the lock screen; a PWA cannot.
5. **Morning plan / evening shutdown** (#18): Sunsama's retention feature; cheap with existing summary data.

## 4. Manual-entry jobs that could be automated
- Building the weekly routine: today fully typed in the editor; propose a routine from last month's ticks and offer "copy last week".
- Adding events: typed; parse natural language like To-Do does ("dentist Tue 3pm").
- Moving missed blocks: AUT-050 (designed).
- Fitting chores and tasks into free slots: AUT-052 (designed) and SCH-120 (live, manual trigger).
- Setting a block's link to an app: guess by name (a "Gym" block already links automatically, SCH-050); extend to meals, skin, groceries.
- Setting wake and sleep: AUT-041 follows the first and last block (designed).

## 5. Standout features from the wider market

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| Structured | Vertical drag-and-drop timeline, Pomodoro, interactive widgets, Live Activities; Pro "Replan" reschedules missed tasks; timeline sharing in 5.0 ([App Store](https://apps.apple.com/au/app/id1499198946?l=en-au)) | Plan by dragging; missed items move themselves | Timeline and Replan fit (AUT-050); widgets and Live Activity do not (PWA) |
| Tiimo | Colour timeline, AI co-planner, timed subtasks each with a timer, snap a paper list into tasks, travel time, share up to 5 profiles ([App Store](https://apps.apple.com/app/tiimo/id1480220328)) | Built for people who lose track of time | Timed subtasks and travel time fit; photo-to-tasks is a good AI add |
| Sunsama | Estimates set block length; guided morning planning, weekly objectives, evening shutdown ([Morgen roundup](https://morgen.so/blog-posts/time-blocking-app)) | A ritual, not just a view | Fits: summary already exists |
| Morgen | "Frames" reserve time for deep work; planner suggests, you approve; tasks split across blocks; travel and buffer time | Approval-first automation | **Fits** the "confirm" design rule |
| Reclaim | Habits and focus blocks that move when meetings change; Preview Mode stages changes | Protects routines | Fits: routine blocks are habits |
| Motion | Auto-schedules by deadline and priority, reshuffles as plans change | Zero manual planning | Paid AI only (AUT-051) |
| SkedPal | Rule-based auto-scheduling by zones (deep work, admin) | Works without AI | **Fits**: category rules already exist |
| Akiflow | Locked blocks show busy; command bar | Power use | No |
| Saner.AI | Talk to an assistant; it drafts the day from notes and email | Natural planning | Later (AI) |

## Sources
- Structured: https://apps.apple.com/au/app/id1499198946?l=en-au
- Tiimo: https://apps.apple.com/app/tiimo/id1480220328
- Time-blocking roundup (Morgen, Sunsama, Akiflow, Reclaim, Motion, SkedPal, Saner.AI): https://morgen.so/blog-posts/time-blocking-app
- Planner comparison: https://routine.co/blog/posts/apps-like-structured (marketing page; used only for named features)
- To-do roundup with Sunsama and Motion: https://efficient.app/best/todo-list

## Limits
Sunsama, Motion, Reclaim and Akiflow were read through third-party roundups (one of them a competitor's own blog), not their official pages. Schedule accessibility and contrast were not machine-checked (not in the five configured pages). New scores are design scores, not measured on built code.
