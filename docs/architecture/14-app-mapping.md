# 14. How each current app maps onto the engines, and the build order

Feature parity is judged against [FEATURES.md](../FEATURES.md) and `docs/features/<app>.md` (1,226 rows, rules
F-1 to F-3). This page shows where each app's features land. It is a map, not the parity proof: the proof is the
row-by-row check done when each app is ported.

## 14.1 App by app

| App (door) | Feature rows | Screen code | Engines that carry its features | Kinds |
|---|---|---|---|---|
| **Today / Hub** | HUB-001…103, WID (308 rows) | `features/today/`, `features/hub/`, `features/settings/` | Widgets, UI, Identity, Settings, Agenda, Tick, Insights, Command, Automations, Weather, Body (water), Tasks (notes, quick add), Media (photos, banners) | `layouts`, `settings/*`, `photos`, `automations`, `dailyScores` |
| **Training** | TRN-001…225 | `features/training/` | Training, Body, Timers (rest, guided session), Goals (streak), Nutrition (Diet tab, read only), Backup, AI | `workouts`, `cardio`, `trainingPlan`, `checkins`, `body`, `water` |
| **Diet** | DIET-001…203 | `features/diet/` | Nutrition, Inventory (pantry), Shopping (add to list), Body (energy), Routines (meal times), Media (barcode, label), AI, Sharing (Cook together) | `foods`, `recipes`, `meals`, `diary`, `goals`, `pantry`, `pantryMoves` |
| **To-Do** | TODO-001…113 | `features/todo/` | Tasks, Repeat, Reminders, Routines (time slots), Goals (streak), Search, Backup, Sharing (hand-over) | `tasks`, `taskLists`, `taskTemplates`, `notes` |
| **Schedule** | SCH-001…162 | `features/schedule/` | Routines, Agenda, Tick, Automations, Timers (focus), Tasks, Chores, Nutrition, Skin, Reminders, AI | `routines`, `blockDone`, `scheduleCategories`, `events`, `focusSessions` |
| **Calendar** (in Schedule and Today; laptop route) | CAL-001…121 | `features/calendar/` | Agenda, Repeat, Routines, Tasks, Chores, Locale (festival and lunar-day data packs), Sharing (meeting for the partner) | `events`, `occasions`, `occasionCategories` |
| **Grocery** | GRO-001…193 | `features/grocery/` | Shopping, Inventory, Money (budget link), Nutrition and Skin (what needs stock) | `shopWeeks`, `shopLines`, `products`, `pantry`, `pantryMoves` |
| **Budget** | BUD-001…271 | `features/budget/` | Money, Repeat (recurring), Reminders (bills), Locale (currency, tax data pack), Backup | the nine budget kinds, `settings/budget` |
| **Skin** | SKN-001…142 | `features/skin/` | Skin, Inventory, Shopping, Routines (block links), Training (day type), Media (photos), Backup | the six skin kinds |
| **Chores** | CHR-001…133 | `features/chores/` | Chores, Repeat, Routines (block links), Agenda, Backup | `chores`, `choreLog` |
| **Pledge** | PLG-001…101 | `features/pledge/` | Goals, Tick, Media (prize image), and read access through providers to Training, Nutrition, Body, Tasks, Chores, Skin | `pledges` |
| **Clock** (laptop route) | CLK-001…121 | `features/clock/` | Timers, Time, Media (sounds), Routines (focus link) | `alarms`, `focusSessions`, `settings/clock` |
| **Checklists** (to retire) | CHK-001…102 | `features/todo/` (lists) and the Notes widget | Tasks (`lists`) | `lists` |
| New: onboarding, account, sharing settings | T-502, T-111 | `features/onboarding/`, `features/account/`, `features/settings/` | Identity, Locale, Entitlements, Sharing, History, Backup, AI, each domain's `starter()` | `account/*`, `shares`, `changes` |

## 14.2 Things that move or change form (each needs a parity note when its app is ported)

| Today | New home | Feature ids | P-1 note |
|---|---|---|---|
| Profile pickers in 14 places | Sign-in decides who you are; the Me/partner switch from Sharing | DIET-001, TRN-001, SKN-001, SCH-001, TODO-001, CAL-001, CHK-001, PLG-001, BUD-001, CHR-001, CLK-002, HUB-003, HUB-004, WID-056 | Mapped in DATA-MODEL §3.2.2 |
| Apps opened in a frame inside the Hub | Routes inside the Hub door; no frames | HUB "App frame" section, INT-061 | Back, flush and deep links become router calls |
| The fake iPhone home screen | Retired (owner decision); its widgets live on Today | HUB "Phone home screen" rows, HUB-075 | Each row needs "moved to" or an owner-approved removal (F-3) before T-312 |
| Links rules ("automatic ticking") | Automations | HUB-062…066, INT-062 | Rules keep their switches; time-based ones also run on the server |
| Tick log | Tick's feed from the completion records | INT-019, HUB-066, WID "Recent ticks" | The log is retired; the feed shows the same history |
| Water stored in the Hub and copied to Training | Body: one `water` record a day | HUB-079…081, INT-002, INT-003, INT-018, INT-023 | Reconciling disappears because there is one copy |
| Voice ("Jarvis") | Command (voice input + rules grammar; free-form through the AI door on Plus) | HUB-070…074, INT-066 | Free-form voice used the person's Gemini key; now a Plus feature |
| Diet AI: label photo, "Ask AI" for restaurant food | AI tasks `diet.readLabel`, `diet.estimateFood` | DIET-105, DIET-106 | Keep working on Gemini until Diet is rebuilt, then move (DECISIONS) |
| "Save, change and remove the AI key" | No personal key exists any more | DIET-107, INT-020, HUB-071 (key part) | **A removal: needs the owner's decision under F-3** (OD-10) |
| Alarms ringing from the Hub | Timers emits `alarm.fired`; the shell of whichever door is open rings; closed app = push | HUB-077, HUB-078, INT-015 | Now also works with the app closed |
| Weather | Weather engine | HUB-017…024 | Same service (Open-Meteo) |
| Themes: about 50 palettes, modes, wallpapers, glass, per-app accents, custom icons | Design tokens + `settings/appearance`; the owner decided "only Training is dark, every other app light" | HUB "Settings: appearance" rows, HUB-044, INT-059 | **Conflict to settle in the design system (T-009):** which appearance choices survive must be decided by the owner row by row (OD-10) |
| Banners | Media + appearance; original art before launch | HUB Today rows, LEG-001/002 | Owner: keep for now, replace before public launch |
| Built-in personal plans in code (training phases, skin programme, diet plan) | Generic templates in `engines/*/templates/`; the two current users' plans become their data in the migration | HUB-103, TRN "Plan, phases" rows | D-OWN-7 is still open; A-12 forbids personal plans in code |
| Calendar festival and lunar-day tables, Budget tax tables | Regional data packs in `locales/packs/` | CAL "Panchang and festivals", BUD "Tax calculator" | Yearly refresh task stays |
| Backups per app (Training, Skin, Chores, Budget, To-Do) | Backup engine with each app's `backup.kind` provider; the app keeps its own button | TRN "Backup and import", SKN "Backup", CHR "People, backup, reset", TODO "…backup" | Old backup files must still import (schemas kept) |
| Diet Habits page | Rebuilt in the Diet phase | DIET-190, T-001 | Never existed in the repo; rebuild from the owner's description |
| Category pages of app tiles (Planner, Health, Home): grid, rearrange, edit categories and order, "new app" banner, hide a tile | `features/hub/apps` page on the laptop Hub and the phone's More sheet, built from UI's app catalogue (`nav.apps()`); order, categories and hidden apps saved in `settings/hub` | HUB-039…043 | Same controls; "hide" also drives which apps onboarding switched on. A newly released app shows under "New" until placed (HUB-042) |
| Count badges for To-Do and Chores on the phone home screen | `nav.badge` slot: Tasks and Chores give a count; UI shows it on the navigation item and widget header, and on the home-screen icon where the system's badge API exists | HUB-095 | Badge on the real icon depends on the phone; the in-app badge always works |
| App list read from GitHub (`api.github.com`: any page dropped into `apps/` appears as a tile) | **Replaced** by the static app catalogue in `doors/doors.config.js` and the route table. No call to GitHub | HUB-102 (GitHub part), HUB-042 | "Drop a page in and it appears" ends: a removal for the owner's OK (OD-10). The other services in HUB-102 stay: weather through Weather, AI through the AI door |
| Pledge sources that are values (a weight reached, steps, protein, water ml, N tasks) | Goals' `goal.proof` slot, filled by Body, Training, Nutrition, Routines, Tasks, Chores, Skin | PLG-040…059 | Every source type keeps its rule; done/undone ones also flow through Tick |
| Sync and cache helpers | Data and Sync | HUB-099, INT-065 | — |
| Install as an app, offline | Doors and the service worker | HUB-067, HUB-068 | One install per icon |

Cross-app links INT-001…066: every one is either (a) a provider slot (Agenda, Tick, Reminders, Search), (b) an
Automations rule, (c) a multi-step action through Sync, or (d) gone because the data is now stored once. Page 5
gives examples; the full table is produced when the event contract is implemented, one row per INT id, and checked
by a verifier.

## 14.3 Build order

Matches PLAN steps 4–7; this adds the order inside the core. Nothing public launches until wave 7 is done.

| Wave | Build | Needs | Gate |
|---|---|---|---|
| **0 Ground** | Environments (dev, staging), pipeline, release step, the new checks (`a9-imports`, `a8-events`), seed data, T-115 (run the rules tests), device test of nested scopes | OD-1, OD-4 answered | Checks run on an empty skeleton |
| **1 Foundation** | Bus, Telemetry, Flags, Locale, Time, `data/store` + Sync, Identity (sign-up, sign-in per door), Settings, UI shell + router, design system (T-103), one door end to end | T-007, T-008, T-009 approved | A signed-in empty Today on phone and laptop within S-1 and S-3 |
| **2 Sharing and account** | Household functions, Sharing, History, Entitlements + billing in the sandbox, Backup (export), Widgets framework, Media | wave 1; security review | Two test people share a kind live; rules tests green |
| **3 Planning** | Repeat, Routines, Agenda, Tick, Reminders + server queue, Timers, Weather, Automations (first rules), Command (rules grammar) | wave 2 | A reminder arrives on a locked phone; a tick shows on the partner's screen |
| **4 Domain cores** | For each domain engine: data modules, logic with unit tests, providers, **widget** (S/M/L). Order: Body → Tasks → Training → Inventory → Shopping → Nutrition → Chores → Skin → Money → Goals → Insights | wave 3 | Each engine verified alone (page 13.4) |
| **5 Today** | Today on phone, tablet, laptop with all 21 widgets; migration dry run, then the real migration for the two current users | wave 4; owner's go | PLAN step 5 gate |
| **6 Apps, one at a time** | Training → Diet → To-Do → Schedule → Grocery → Budget → Skin → Chores → Pledge → Calendar → Clock; each with mockup, build, reviews, checks, verifier, owner's OK | wave 5 | PLAN step 6 gate, per app |
| **7 Public launch work** (can run beside wave 6) | Onboarding, AI door + first tasks, billing live, account deletion and full export, legal texts and consent, localisation check, accessibility sign-off, monitoring and runbooks, load tests L3 | waves 2–3 | Launch checklist: security, legal, quality, performance sign-offs; owner's go |
| **8 Clean-up** | Retire Checklists and the fake home screen, old pages, old data after 30 days; final audit | wave 6 | PLAN step 7 |

Why widgets before apps (wave 4 before 6): a widget forces each engine's read side, events and budgets to be right
on the smallest surface first, and Today is the owner's first proof of the whole design (PLAN step 5).

What can run in parallel: within wave 4 the domain engines are independent except where they use each other
(Inventory before Shopping; Shopping before Nutrition and Skin; Body before Training and Nutrition; Goals last, after every engine that provides a proof). App builders in wave 6 work one
app at a time for the owner, but the next app's mockups can be prepared ahead.

## 14.4 Not verified

- The feature-row ranges are the first and last ids in each file, not a count of mapped rows.
- No row-by-row mapping exists yet; "carried by" is by section, from reading the feature lists' headings and the
  integration list. Rows that fit no engine must be raised as soon as they are found.
