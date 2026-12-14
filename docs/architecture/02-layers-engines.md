# 2. Layers and engines

An **engine** is a named piece of shared logic with one job, a small public API, a list of events and the data
kinds it owns. Screens (features) and widgets are built on engines and never talk to each other directly (A-5).
The owner asked for more than the first nine; this page settles the list at **38 engines in 5 layers**.
Details of each engine are on pages [3](03-engines-foundation.md), [4](04-engines-domains.md) and the event
contract on page [5](05-event-bus.md).

## 2.1 The layers

```
Features (screens, landings, onboarding, account)        features/<app>/        may use any engine
─────────────────────────────────────────────────────────────────────────────────────────────────
5 Presentation   UI · Widgets · Media                                            used by features only
4 Intelligence   Insights · AI · Command · Automations · Search
3 Domains        Inventory · Shopping · Nutrition · Body · Training · Skin · Tasks · Chores · Money · Goals
2 Time & planning Time · Repeat · Routines · Agenda · Reminders · Tick · Timers · Weather
1 Foundation     Bus · Data · Sync · Identity · Sharing · Settings · History · Backup · Locale ·
                 Entitlements · Flags · Telemetry
─────────────────────────────────────────────────────────────────────────────────────────────────
Server (Cloud Functions): household, entitlements, AI door, reminders, export, delete, purge   functions/
```

## 2.2 The settled list

| # | Engine (folder) | Layer | Job in one line |
|--:|---|---|---|
| 1 | Bus (`core/bus`) | 1 | Carries events between engines; enforces the contract. |
| 2 | Data (`data/store`) | 1 | The one place Firestore is called: read, listen, write, batch, stamps, cache. |
| 3 | Sync (`data/sync`) | 1 | Delta sync, the pending-action list, resend-or-refusal, online state, listener budget. |
| 4 | Identity (`core/identity`) | 1 | Sign-up, sign-in per door, session, household membership, the partner. |
| 5 | Sharing (`data/sharing`) | 1 | "Can I view or edit kind K of person P?", share levels, Me/partner switch, inbox. |
| 6 | Settings (`core/settings`) | 1 | Per-person settings and per-device preferences, one API for both. |
| 7 | History (`core/history`) | 1 | Edit history of partner changes, undo, soft delete and restore. |
| 8 | Backup (`core/backup`) | 1 | Export, validated import, account deletion request. |
| 9 | Locale (`core/locale`) | 1 | Language, text, units, currency, number and date formats, week start. |
| 10 | Entitlements (`core/entitlements`) | 1 | The person's plan and limits; answers "is this allowed on my plan?". |
| 11 | Flags (`core/flags`) | 1 | Feature flags, staged roll-out, kill switches, minimum version. |
| 12 | Telemetry (`core/telemetry`) | 1 | Error reports, speed marks, privacy-safe usage counts, consent. |
| 13 | Time (`engines/time`) | 2 | "Now", today, time zones, day and week boundaries, date maths. |
| 14 | Repeat (`engines/repeat`) | 2 | Repeat rules: next occurrence, expand a range, plain-words parser. |
| 15 | Routines (`engines/routines`) | 2 | The weekly day templates and their blocks, categories, block links. |
| 16 | Agenda (`engines/agenda`) | 2 | Everything with a time, merged into one day or week; events and occasions. |
| 17 | Reminders (`engines/reminders`) | 2 | The next reminder of every item, push subscription, quiet hours. |
| 18 | Tick (`engines/tick`) | 2 | One way to mark anything done or undone, and one feed of what was done. |
| 19 | Timers (`engines/timers`) | 2 | Alarms, timers, stopwatch, focus sessions, world clock. |
| 20 | Weather (`engines/weather`) | 2 | Forecast for saved places, cached. |
| 21 | Inventory (`engines/inventory`) | 3 | Products, stock on hand, stock moves, low-stock and expiry. |
| 22 | Shopping (`engines/shopping`) | 3 | Shopping weeks and lines, trips, prices, carry-over. |
| 23 | Nutrition (`engines/nutrition`) | 3 | Foods, recipes, meal plan, diary, goals, energy maths, big-pot split. |
| 24 | Body (`engines/body`) | 3 | Check-ins, body stats, water and the water plan. |
| 25 | Training (`engines/training`) | 3 | Workouts, cardio, the training plan, records, progression. |
| 26 | Skin (`engines/skin`) | 3 | Skin routine, products, check-ins, tracking, reviews. |
| 27 | Tasks (`engines/tasks`) | 3 | Tasks, task lists, templates, sticky notes, checklists. |
| 28 | Chores (`engines/chores`) | 3 | Chores, rotation, pass and snooze, the chore log. |
| 29 | Money (`engines/money`) | 3 | Transactions, categories, bills, recurring items, accounts, debts, splits. |
| 30 | Goals (`engines/goals`) | 3 | Pledges, proofs, streaks for every app. |
| 31 | Insights (`engines/insights`) | 4 | Scores, radar, alerts and weekly summaries across apps. |
| 32 | AI (`engines/ai`) | 4 | The client side of the one AI door: tasks, rules-first, caps, review. |
| 33 | Command (`engines/command`) | 4 | A registry of actions; typed, spoken or tapped commands run through it. |
| 34 | Automations (`engines/automations`) | 4 | "When this happens, do that" rules (today's Links). |
| 35 | Search (`engines/search`) | 4 | One search box across everything the person can see. |
| 36 | UI (`core/ui`) | 5 | Shell, router, navigation, sheets, toasts, theme, safe HTML, focus. |
| 37 | Widgets (`core/widgets`) | 5 | Widget frame, sizes S/M/L, the grid, saved layouts. |
| 38 | Media (`core/media`) | 5 | Photos, camera and barcode scanning, image upload, sounds. |

## 2.3 What changed from the working proposal, and why

| Change | Reason |
|---|---|
| **Event bus moved** from Presentation to Foundation. | Everything depends on it; it must be the lowest piece. |
| **Added Tasks.** | `tasks`, `taskLists`, `taskTemplates`, `notes`, `lists` had no owner in the proposal. To-Do, Schedule, Calendar, Today and voice all use them. |
| **Added Chores.** | `chores` and `choreLog` had no owner. Rotation, pass and snooze are their own logic. |
| **Added Skin.** | Six skin kinds had no owner. Schedule, Grocery and Pledge all react to skin events. |
| **Added Timers** (the proposal's "Clock / alarms / timers"). | Alarms ring on any door (HUB-077), Training uses rest timers, Schedule uses focus sessions. |
| **Added Weather.** | Used by the Hub, the Today widget and later by planning. One outside service, one adapter. |
| **Added Entitlements.** | A paid product needs one place that answers "is this on my plan?". Billing itself is server work (page 11). |
| **Added Flags.** | Staged roll-out and kill switches for a public product. Small, but separate from the plan. |
| **Added Telemetry.** | Error reports and speed numbers from real devices; consent handled in one place. |
| **"Goals & Streaks" renamed Goals.** | Shorter; streak maths for all apps lives here. |
| **"Identity & Household", "Sharing & Permissions", "History & Undo", "Backup & Export", "Sync & Offline", "Command & Voice"** keep their jobs under one-word folder names. | Naming only. |
| **Onboarding is not an engine.** | Nothing calls it. It is a feature (`features/onboarding/`) that uses Identity, Locale, Settings, AI and each domain's `starter()` function. |
| **Billing is not a client engine.** | Checkout and webhooks are server side; the client reads the result through Entitlements. |
| **"Progress" (first nine) is not an engine.** | Its parts are Tick (what was done), Goals (streaks) and Insights (scores). |
| **Inventory and Shopping stay separate.** | Stock is changed by Diet, Skin and water; shopping lists are a different life cycle. |
| **Data and Sync stay separate.** | Data is the API every engine calls; Sync is the machinery behind it and has its own tests. |

## 2.4 Dependency rules (who may import whom)

| # | Rule |
|---|---|
| R1 | A file in `features/` may import engines (their `api.js` only), `core/`, `design/` and files of its own feature. Never another feature. |
| R2 | An engine may import: engines in **lower** layers; same-layer engines listed in its `uses` in the manifest; `data/<kind>.js` modules of kinds it owns. |
| R3 | An engine reads another engine's data only through that engine's `api.js`, or through a **provider slot** (2.5). It never imports another owner's `data/<kind>.js`. |
| R4 | Engines never import `features/`, `core/ui`, `core/widgets`, `design/` or the DOM. They return data and emit events. Presentation is used by features only. |
| R5 | Only `data/store/` imports the Firestore SDK. Only `core/identity/session.js` imports the Auth SDK. Only `core/net.js` calls outside our origin. |
| R6 | The whole graph (imports plus `uses`) has no cycle. |
| R7 | Each engine exposes one `api.js`. Other files in its folder are private. |
| R8 | Pure logic (maths, parsing, formatting) has no imports from `data/` or the browser, so it can be unit-tested in Node. |

Same-layer `uses` allowed in the manifest:

| Engine | Uses (same layer) |
|---|---|
| Telemetry, Flags | Bus |
| Data | Bus, Telemetry **only**. It imports no other engine: the session, the permission check, the history-entry builder and the denied-write handler are **plugged in at start-up** (2.4a) |
| Sync | Data, Bus, Telemetry |
| Identity | Data, Bus, Flags |
| Settings, Locale | Data, Identity, Bus |
| Sharing | Data, Sync, Identity, Bus |
| Entitlements | Data, Identity, Flags, Bus |
| History | Data, Sharing, Bus (it plugs its entry builder into Data; Data never imports it) |
| Backup | Data, Identity, Sharing, Locale |
| Repeat | Time |
| Routines, Timers, Weather, Tick | Time |
| Agenda | Time, Repeat |
| Reminders | Time, Repeat |
| Shopping | Inventory |
| Body | Inventory (water bottles in stock) |
| Nutrition | Inventory, **Shopping** (add to the list, INT-027), Body (energy maths needs body stats and weight) |
| Skin | Inventory, **Shopping** (`sendToGrocery`, INT-053) |
| Training | Body |
| Goals | none declared. It reads done/undone through Tick and values through its own `goal.proof` slot (2.5); no layer-3 engine uses Goals |
| Automations | Command |
| Insights, AI, Search, Command | none in layer 4 |
| Widgets, Media | UI |

The check `tools/check/a9-imports.js` reads `engines/manifest.js`, parses every `import` and `import()` and fails
on anything outside these rules. Order that follows from the table (no cycle): Inventory → Shopping → Body →
Nutrition, Skin, Training → Goals.

### 2.4a Start-up plugs (how Data stays at the bottom)

`data/store` must check permissions, add a history entry to a partner write and handle a denied write, yet
Sharing, History and Sync all sit **above** it and use it. Importing them from the store would be a cycle (R6).
So the store imports none of them. It offers four plugs, filled once by `doors/door.js` before any data call:

| Plug on `data/store` | Filled by | Used for | If not filled |
|---|---|---|---|
| `session()` | Identity | who is signed in; claims | no data call is possible |
| `permit(action, kind, ownerUid)` | Sharing (`can`) | every read or write outside your own space | **refused** (fails closed) |
| `historyEntry(op)` | History (`entryFor`) | the entry that travels with a partner write | partner writes refused |
| `onDenied(write, error)` | Sync | the resend-or-refusal decision (DATA-MODEL §3.5) | the write is reported as failed, never dropped silently |

- `store.plug({...})` may be called once; a second call throws. The plugs are plain functions, not imports, so the
  manifest graph stays Data → (Bus, Telemetry) only, and `a9-imports` fails any import of Sharing, History, Sync or
  Identity from `data/store/`.
- Unit tests run the store with fake plugs; one test proves the fail-closed column.

## 2.5 Provider slots (how upper engines plug into lower ones)

A lower engine can't import a higher one, yet Agenda must show meals, Tick must tick a chore, and Search must find a
recipe. The answer is a **slot**: the lower engine defines a small interface, and each higher engine ships a small
provider file for it. The manifest lists the provider files, so the lower engine can `import()` just that file when
it needs it, without loading the whole domain engine.

| Slot (defined by) | A provider gives | Providers |
|---|---|---|
| `agenda.source` (Agenda) | Items with a time for a date range: `{ref, title, start, end, kind, done, color}` | Routines, Tasks, Chores, Nutrition (meals), Money (bills), Training (planned day), Skin (routine), Timers (alarms, focus), Shopping (trip) |
| `tick.provider` (Tick) | `isDone(ref)`, `setDone(ref, done, meta)`, `history(range)` | Routines (`blockDone`), Tasks, Chores, Nutrition (diary status), Skin, Body (planned drinks), Training, Goals, Money (bill paid) |
| `goal.proof` (Goals) | `proof(type, params, date, who)` → `{met, value, target, unit}` for proofs that are **values or counts**, not a tick: reach a weight, on weight pace, weigh-in, steps (PLG-046…049), lift more than last time (PLG-045), protein target and calorie range (PLG-051, 052), share of the day's blocks (PLG-041, 042), finish N tasks (PLG-058), water goal in ml (PLG-059) | Body, Training, Nutrition, Routines, Tasks, Chores, Skin |
| `nav.badge` (UI) | A count for an app's navigation item and home-screen icon (HUB-095) | Tasks, Chores; any engine later |
| `reminder.source` (Reminders) | The next reminder time for an item | Agenda, Tasks, Chores, Timers, Body (water), Money, Skin, Goals |
| `search.source` (Search) | Searchable rows for the kinds it owns | every domain engine, Agenda, Routines |
| `command.set` (Command) | Named actions with arguments and a plain-rules parser hint | every domain engine, Timers, Agenda, UI (open, go) |
| `insight.module` (Insights) | A score and alerts for a day or week | every domain engine, Routines |
| `backup.kind` (Backup) | Schema, export and import validation for a kind | every engine that owns a kind |
| `ai.task` (AI) | The context builder, the rules version and the result checker for one AI task | Agenda, Routines, Nutrition, Training, Command, onboarding |
| `widget` (Widgets) | A widget module (S/M/L) | every feature |
| `starter` (onboarding feature) | A generic starting plan from the sign-up answers | Routines, Nutrition, Training, Skin, Tasks |

Slot rule: a provider file is ≤ 150 lines, imports only its own engine's `api.js`, and has no side effects on import.
A slot's owner may sit in the same layer as its providers (Goals) only if none of the providing engines uses the
owner; the check counts each **same-layer** slot as an edge owner → provider when it looks for cycles. A slot owned
by a lower layer is not counted: loading an upper provider is the one allowed upward step (so Goals may both read
Tick and fill `tick.provider`). Proofs about the partner
follow the partner's share level for the kind behind the proof.

## 2.6 What every engine folder contains

| File | What |
|---|---|
| `api.js` | The public functions. The only file others may import. |
| `events.js` | Names and payload shapes of the events it emits (page 5). |
| `logic/*.js` | Pure functions (maths, rules, parsing). Unit-tested in Node. |
| `providers/*.js` | Its provider files for the slots above. |
| `README.md` | Job, API, events, kinds, which apps use it. Kept current (O-1). |

Data access for its kinds is in `data/<kind>.js` (D-2), not in the engine folder.

## 2.7 Not verified

- The list is a design. Sizes are unknown until the first engines are written; an engine that grows past about
  12 files should be split (reported to the architecture lead).
