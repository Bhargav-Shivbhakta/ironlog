> **Status: revision 2, independently verified 2026-12-13 (pass).** Emulator rule tests in `tools/data/rules.test.js` not yet run. Owner answered D-OWN-1…4 and 8 (DECISIONS 2026-12-13: per-kind sharing with view/edit levels, default all shared, Cook together direct). §3 rules need revision 3 for the edit level (T-107/T-108).

# Data model

Task **T-006** (today's data audit) and the base for **T-007** (new model + migration). Owner: Data lead.
Rules: D-1 … D-6, K-1, K-9, P-9. Status: **draft for the owner's review**; nothing here is built or run yet.

The repo is public, so this file describes **structures only**: no values, no weights, health numbers, money,
emails or product prices. "Bhargav" and "Anusha" appear only as profile labels.

**How this audit was done:** by reading the code (`index.html`, `assets/`, `apps/`, `gym/`) and the test trace
(`tools/docs/firestore-trace.json`). I could **not** see the live database, so document sizes and counts are
**estimates from the code**, not measurements. The first step of the migration plan (section 4) measures the real
numbers with `tools/data/audit-export.js`.

Contents

1. [Today's data model](#1-todays-data-model)
2. [Duplicates and risks](#2-duplicates-and-risks)
3. [Proposed new model](#3-proposed-new-data-model)
4. [Migration plan](#4-migration-plan)
   - Owner decisions: [3.8](#38-decisions-reconciled-with-securitymd) and [3.9](#39-open-decisions-for-the-owner)

---

## 1. Today's data model

### 1.1 The big picture

- **One Firebase login** for both people. Everything lives under `users/{uid}/…`, and the only security rule is
  "a signed-in user may read and write their own `users/{uid}` tree" (HUB_SETUP.md).
- **Who is acting** is not known to Firebase. Each page picks a *profile* (`Bhargav` / `Anusha`) from
  `?profile=`, from `localStorage` (`hub-active-profile`, `todo-last-profile`, `chores-who-am-i`, …) or from a
  picker, and puts that **name** into paths and records.
- **Almost every store is one document with one field**, `{ json: "<the whole array or object as a string>" }`
  (often plus `updatedAt`). Only Training uses real one-record-per-document collections.
- **Saving is read-modify-write of the whole document**: load the string, change it in memory, write the whole
  string back. A few writers merge first or use a transaction (listed in 2.3); most do a plain `set()`.
  `{merge:true}` does not help here, because the whole payload is one field.
- **Live updates are rare.** `onSnapshot` is used only by: the Hub's To-Do widget, Notes widget, Calendar widget and
  alarm watcher, To-Do's sticky notes, the Checklists page, and the tick log. Everything else reads once on open
  (some apps re-read on focus).

`{P}` = profile name with a capital (`Bhargav`, `Anusha`). `{p}` = lower-case (`bhargav`, `anusha`), used by Training
and inside Diet's state. All paths below are relative to `users/{uid}/`.

### 1.2 Every store, document by document

Legend: **Scope** = whose data it is. **Writers / readers** = which app's code touches it (Hub = `index.html` +
`assets/app.js`, `phone-home.js`, `voice.js`, widgets). **Growth** = estimate from the code.

#### Training (`gym/index.html`, real collections)

| Path | Shape (fields) | Scope | Writers | Readers | Growth |
|---|---|---|---|---|---|
| `profiles/{p}` (root doc) | `heightCm, birthdate, sex, activityLevel` (body stats) | per person | Training | Training, Diet | fixed |
| `profiles/{p}/workoutLogs/{date}:{mode}:{dayKey}` | `{date, day, mode, exercises:[{id, name, sets:[{weight, reps, effort}]}], sessions:[{durationSec,…}], sessionDurationSec}` | per person | Training, Hub widget (`trSave`) | Training, Diet, Pledge, Skin, Hub (Insights, link engine) | ~1 doc per training day per person (≈4–6 / week), ~1–4 KB each |
| `profiles/{p}/cardioLogs/{date}` | `{date, entries:[{machine, duration, speed, incline, segments[], distance, elevation, activeCal, totalCal, avgHr, avgPace, effort, notes}]}` | per person | Training | Training, Diet, Hub | ≤ 1 doc per day |
| `profiles/{p}/dailyLogs/{date}` | `{date, day, weight, sleep, knee, energy, hunger, waist, steps, period, water (litres), notes, habits:{key:bool}, adherence}` | per person | Training, **Hub water widget** (`pushWaterToGym`) | Training, Diet, Skin, Pledge, Hub | 1 doc per day per person |
| `profiles/{p}/meta/workoutOverrides` | `{map:{date: dayKey}}` | per person | Training | Training | grows slowly |
| `…/meta/exerciseRemovals` | map of removed exercise ids per day | per person | Training | Training | small |
| `…/meta/exerciseOrder` | `{byKey:{day+mode: [exerciseId]}}` | per person | Training | Training | small |
| `…/meta/exerciseUnits` | `{byId:{exerciseId: 'kg'/'lbs'}}` | per person | Training | Training | small |
| `…/meta/customExercises` | `{byDay:{dayKey:[exercise]}}` | per person | Training | Training | small |
| `…/meta/warmups` | `{byDate:{date:…}}` | per person | Training | Training | ~1 key per training day, never trimmed |
| `…/meta/dietTargetsOverride` | `{label: number, __ph_label: phase}` | per person | Training | Training, Diet | small |
| `…/meta/startOverride` | `{date}` | per person | Training | Training | fixed |
| `profiles/{p}/trash/{auto}` | deleted record + `deletedAt` (undo bin) | per person | Training | Training | trimmed |

Not data but worth knowing: each person's **programme** (dates, phases, habits, units) is written in code
(`PROFILES` in `gym/index.html`, `assets/bhargav-plan.js`), as is the skin plan (`assets/skin-plan.js`).

#### Diet: one whole-state document

`apps/nourish-diet-v2/data/state` = `{json, updatedAt}`. Written by **Diet, the Hub (Diet + Cook together widgets,
voice), Training (`saveDietMealsOrder`) and Schedule (`saveDietState`)**. Read by those plus Pledge.

| Top-level key | What it holds | Growth |
|---|---|---|
| `version`, `featureVersion`, `planSeeded{}`, `bPhaseApplied`, `bMenuBackup` | Format and one-time-seeding markers; `bMenuBackup` is a saved copy of an older menu | fixed |
| `activeProfile`, `selectedDate`, `weekAnchor` | **Screen state** (who and which day is shown). Stored in the shared document, so one device can change what another shows | fixed |
| `profiles{p:{name, goals:{calories, protein, carbs, fat}}}` | Each person's nutrition goals | fixed |
| `foods[]` | `{id, name, basis, unit, calories, protein, carbs, fat, fiber, density?, groceryProductId?, …micros}` | slow (dozens) |
| `recipes[]` | `{id, profileId, name, servings, method, items:[{foodId, qty, unit}], batch?:{on, cookedG, days, perDay, split:{p:%}}}` | slow |
| `meals[]` (the plan) | `{id, profileId, slot, name, time, icon, recipeIds[], rule, scheduleBlocks:[{wd, label}]}` | fixed (~4–6 per person) |
| `diary[]` | `{id, date, profileId, mealId?/recipeId?, name, detail, icon, servings, recipeServings, nutrition{…}, status:'eaten'/'planned'/'skipped', note, consumption:[{foodId, qty, unit}], quick?}` | **~8–12 entries per day for two people, ~0.5–1 KB each, never trimmed** |
| `pantry[]`, `purchases[]`, `pantryUsage{productId:n}` | Diet's own pantry counters (older design) beside Grocery's real pantry | small |
| `recentFoodIds[]`, `groceryLinkDismissed` | UI conveniences | small |
| `progress{p:[]}` | Per-person progress arrays from an older version (weigh-ins now come from Training) | legacy |
| `goals` | Top-level goals from the very first version | legacy |

`apps/nourish-diet-v2/data/aiKey` = `{key}`: a personal Gemini key (also cached in `localStorage`
`nourish-gemini-key`). Diet also keeps a full local copy of the state in `localStorage` (`nourish-state`).

#### Grocery: one whole-state document plus a copy of part of it

| Path | Shape | Writers | Readers |
|---|---|---|---|
| `apps/grocery-v4/data/modernState` | see below | Grocery, Diet (`trackPantryConsumption`, `restockGroceryProduct`, add to list), Skin (`sendItemToGrocery`), Hub (Grocery widget, water → pantry) | Grocery, Diet, Skin, Hub |
| `apps/grocery-v4/data/inventory` | `{json: modernState.inventory}`: **a second copy** of the pantry | Grocery, Diet, Grocery widget | Grocery, Diet |
| `apps/grocery-v4/data/waterDeducted` | `{json:{ 'p|date': ml }}` ledger of water taken out of the pantry | `assets/waterpantry.js` | same |
| `apps/grocery-v4/data/{products, purchases, extras, budget, startDate, tripHistory, priceLog}` | Old (v1) format, read only once by `migrateOld()` when `modernState` is missing | none now | Grocery (one-time) |

`modernState` top-level keys:

| Key | What it holds | Growth |
|---|---|---|
| `version, catalogVersion, startDate, activeWeek, budget` | Settings; the plan runs in 8-week cycles from `startDate` | fixed |
| `products[]` | `{id, name, store, note, price, link, category:'food'/'household'/'skin', purchaseUnit, purchaseQty, servingUnit, servingSize, macros{}}`, refreshed from the `PRODUCTS` list in code | slow |
| `weeks{n:{completed, items:[{id, productId, name?, store?, plannedQty, purchasedQty, unitPrice, actualPrice, carriedQty, dismissedQty, source:'schedule'/'predicted'/'rollover'/…}]}}` | Every shopping week ever generated | **~1 week per 7 days, ~25 lines, ~5 KB each, never trimmed** |
| `inventory{productId:{status, onHand, location, expiry, lastPurchased}}` | The pantry | fixed size |
| `history[]` | Finished trips: `{week, completed, date, planned, actual, lines:[{name, planned, purchased, moved, notCarried, sub…}]}` | ~1 per week, never trimmed |
| `purchaseLog[]` | `{key:'week:lineId', week, name, qty, unitPrice, date}` | per bought line, never trimmed |
| `stockLog[]` | `{pid, date, delta}` for usage prediction | trimmed to 60 days |

#### Chores (household)

| Path | Shape | Writers | Readers |
|---|---|---|---|
| `apps/chores/data/chores` | `[{id, name, category, estimatedMinutes, instructions, supplies, freqType:'daily'/'everyNDays'/'weekly'/'asNeeded'/…, freqDays, days, startDate, dueTime, dueOverride, assignedTo:[name], rotationEnabled, rotationMembers:[name], rotationIndex, passedBy, lastCompleted, snoozedUntil, notes, links:[{profile, scheduleChoreId}], scheduleSync:{profile, keyword}, undo{…}}]` | Chores, Schedule, Hub widget, voice | Chores, Schedule, Calendar, Pledge, Hub |
| `apps/chores/data/history` | `[{id, choreId, date, task (name), by:'Name & Name', rating, notes, recordedBy, kind?:'pass'/'snooze', to?, reason?}]` | Chores, Schedule (`syncChoreToHousehold`), Hub | same + Pledge |
| `apps/chores/data/people` | `[name]`: the people chores can go to. Includes a **third household member who has no login and no profile** | Chores | Chores |

Growth: history ~2–6 entries per day, never trimmed (~150 B each, ~0.3 MB per year).

#### Schedule (per profile)

| Path (`schedule-profiles/{P}/data/…`) | Shape | Writers | Readers |
|---|---|---|---|
| `dayTemplates` | `{Monday:[{start, end, activity, link?:{appKey, url, label}}], …Sunday}`. **Blocks have no id.** Bhargav's Saturday alternates between two variants by week parity (code) | Schedule | Schedule, To-Do, Diet, Skin, Chores, Calendar, Pledge, Hub |
| `templateLog` | `{'date:blockIndex': true}` = block ticked | Schedule, Hub (`schedToggle`, link engine) | Schedule, Pledge, Hub |
| `events` | `[{id, title, date / weekday / startDate, time, endTime, repeat, recurring, shared, mirrored, ownerProfile, notes, location, color, reminderMinutes, link, auto, kind}]` | Schedule, Calendar, Hub Calendar widget | Schedule, Calendar, Hub |
| `chores` | Schedule's **own older chore list** `[{id, title, …, shared}]`; household chores link to it by `scheduleChoreId` | Schedule | Schedule, Chores |
| `choreLog` | `{'scheduleChoreId:date': {done, by, at}}` | Schedule, Chores, Hub | Schedule, Hub |
| `autoConfig` | Schedule's auto-tick settings | Schedule | Schedule |
| `categories` | `{…}` category colours/filters for blocks (`assets/schedcats.js`) | Schedule, Calendar | Schedule, Calendar |

Growth: `templateLog` ~10–20 keys per day per person, never trimmed (~0.1 MB per year); `events` small.

#### To-Do

| Path | Shape | Writers | Readers |
|---|---|---|---|
| `todo-profiles/{P}/data/tasks` | `[{id, title, listId, due, dueTime, startDate, repeat, freqDays, priority 1–3, tags[], est, dependsOn[], subtasks:[{id, title, done}], scheduleBlock{weekday,label} / scheduleBlocks[{wd,label}], link, notes, done, completedOn, completedAt, doneBy, by, spawnedId, order, focus}]` | To-Do, Schedule, Hub (widget, quick add, voice, link engine) | To-Do, Schedule, Calendar, Pledge, Hub |
| `todo-shared/tasks` | same task shape; the "Shared" list, one array for both | same | same |
| `todo-profiles/{P}/data/lists` | `[{id, name, color, shared}]` custom lists | To-Do | To-Do |
| `todo-profiles/{P}/data/templates` | task templates | To-Do | To-Do |
| `todo-profiles/{P}/data/stickyNotes` | `[{id, text (rich HTML), color, pin, u, del, from}]` (limits in `assets/notes-core.js`) | To-Do, Hub Notes widget | same (live) |

Growth: done tasks stay in the array, and repeating tasks spawn a new task each time (~0.2–0.5 MB per year).

#### Skin (per profile, `skin-profiles/{P}/data/…`)

| Doc | Shape | Growth |
|---|---|---|
| `stepLog` | `{'date:section:stepIndex': true}` (written by Skin and Schedule) | ~10–20 keys per day |
| `programStart` | `{startDate}` (plain field) | fixed |
| `blockLinks` | `{sectionKey:[{wd, label}]}`: which Schedule blocks a routine section belongs to | fixed |
| `productState` | `{productId:{capacity, remaining, refills}}` | fixed |
| `usageLedger` | `{stepKey:{productId, weight}}` | per step done, never trimmed |
| `shoppingLog` | `{productName: date}` | fixed |
| `milestoneLog` | `{key: true}` | small |
| `checkins` | `{weight:[], waist:[], photos:[{date}], pimples:[{date, value}]}` (the weight/waist arrays look unused now) | slow |
| `trackingLog` | `{date:{field: value, reactions[], savedAt}}` | 1 per day |
| `weeklyReviews` / `monthReviews` | `{weekStart: text}` / `{month:{results, score, note}}` | slow |

#### Clock (per profile, `clock-profiles/{P}/data/…`)

`alarms` `[{id, time, label, days[], sound, on}]`, `timers` `[{id, name, total, remaining, running, startedAt, remainingAtStart}]`,
`stopwatch` `{elapsedMs, running, startTs, laps}`, `focusSessions` `[{date (ISO time), minutes, task}]` (written by Clock **and**
Schedule's own focus timer, read by the Hub link engine), `focusGoal` `{value}` (plain field), `history` `[{type, title, meta, at}]`
(kept to 200), `worldCities` `[{id, label, tz, lat?, lon?}]`. Alarms only ring while a page is open (Hub watcher); there is no push.

#### Calendar (household) and its events

`apps/calendar/data/reminders` `[{id, name, month, day, categoryId, circle:'C'/'O'}]` (birthdays, anniversaries),
`…/reminderCategories` `[{id, name, …}]`, `…/birthdays` (old format, migrated once into `reminders`). Calendar's own
meetings are **not** here: they are written into each person's `schedule-profiles/{P}/data/events`, and a shared
meeting is **copied** into the partner's array (`mirrorMeetingToPartner`). Calendar also shows To-Do tasks, chores and
Schedule blocks, read-only.

#### Budget (`budget-profiles/{P}/data/…` personal, `budget-shared/…` shared; same keys in both)

| Doc | Item shape |
|---|---|
| `transactions` | `{id, amount, type:'expense'/'income', categoryId, who (name, shared only), date, note, createdAt, splitMethod, owedAmount, settled, billId?, recurId?}` |
| `categories` / `incomeCats` | `{id, name, budget, color}` |
| `bills` | `{id, name, amount, categoryId, dueDay, freq, nextDue, auto, lastLoggedMonth}` |
| `recurring` | `{id, amount, type, categoryId, who, note, splitMethod, owedAmount, freq, startDate, endDate, nextIndex, paused, createdAt}` |
| `debts` | `{id, name, balance, apr, min, dueDay, strategy}` |
| `accounts` | `{id, name, type, balance, balanceAt, apy, compound, term, maturity, note}` |
| `investments` | `{id, name, account, basis, value}` |
| `income` | `{id, name, amount, frequency, nextDate}` |
| `taxReturns` | per-year records |
| `prefs` (personal only) | Budget settings |

Writers: Budget, the Hub (Budget widget, bill-paid link, grocery-trip expense). Growth: transactions ~2–6 per day
across both scopes, never trimmed (~0.3–0.5 MB per year per scope). Budget merges new ids before saving (2.3).
There is also an older copy of the Budget app at the repo root (`budget.html`); the Hub opens `apps/budget.html`.

#### Pledge and Checklists (whole-state documents)

- `apps/pledge-v3/data/state` = `{json:{version:3, pledges:[{id, owner (name), title, why, kind:'own'/'linked', mode, src:{type:'schedule'/'chore'/'steps'/'weightgoal'/…, name/id/min/target}, days[], start, perWeek, misses, prize:{name, url, image}, log:{date:…}, claimed, deleted, u, meta}]}}`.
  `prize.image` can be a **photo stored as a data URL** inside the document; the code refuses new photos once the
  document passes about 900 KB. Written by Pledge (transaction, merge by `u`) and the Hub Pledge widget (transaction).
- `apps/checklist/data/state` = `{json:{version:1, lists:[{id, title, owner:'shared'/name, items:[{id, t, parent, done, a (assignee name)}], due, hide, hist, template, archived, deleted, gone, u}]}}`.
  Written by the Checklists page and the Hub Notes widget (transaction, merge by `u`); `notes-core.js` caps the
  document at 700,000 characters. MEMORY says Checklists will be retired, but the Hub's **Notes & lists widget still
  uses this document**.

#### Hub

| Path | Shape | Scope |
|---|---|---|
| `apps/hub/data/widgets` | `{json:{Bhargav:[widget], Anusha:[widget]}}` one document, one key per person; widget = `{id, type, colSpan, rowSpan, …settings}` | both people in one doc |
| `apps/hub/data/{order, hidden, categories}` | App tile order, hidden tiles, Planner/Health/Home grouping | shared |
| `apps/hub/data/theme-accents` | `{accents}` per-app colours | shared |
| `apps/hub/data/{theme, icons, photos}` | Older shared copies, read once as a fallback | legacy |
| `hub-profiles/{P}/data/appearance` | `{mode, wallpaper:{id, css}, glass}`; a custom wallpaper is a **data URL** inside `css` | per person |
| `…/icons`, `…/bannerTheme`, `…/phonehome` | Custom app icons; banner theme; the fake iPhone home-screen pages | per person |
| `…/photos` | `{byWidget:{widgetId:[{src (data URL), …}]}}`: **photos stored inside a Firestore document** | per person |
| `…/water` | `{goal, unit, repeat, template[], log{date:[ml]}, sips{date:[{id, ml, at, src, plan}]}, plans{date:[{id, time, ml, remind, skipped}]}, goals{date:ml}, sync{date:ml}}` | per person, **~1 KB per day, never trimmed** |
| `…/weather` | `{slots}` | per person |
| `…/reminders` | `{v:1, list:[{id, at, title, body, src, link, meta, state:'pending'/'shown'/'missed'}]}`: generated by the link engine, kept 14 days ahead / 2 days back | per person |
| `…/linkState` | `{v, enabled, rules{id:{on, …params}}, auto{}, off{}, made{}, billsPaid{}, trips{}, tripSince, log[≤80], last}` (automation settings + memory of what it already did) | per person |
| `…/insightPrefs`, `…/overallLog` | Insights settings; daily score log | per person |
| `…/tickLog` | `{v:1, entries:[{t, p, s, k, d, dt, l, x}]}`: every tick/untick in any app, kept 90 days, max 4,000 | per person, **up to ~0.5 MB** |

#### Local only (never synced)

| Key (localStorage) | What | Risk if lost |
|---|---|---|
| `hub-active-profile`, `todo-last-profile`, `budget-last-profile`, `skin-last-profile`, `pledge-profile`, `checklist-profile`, `chores-who-am-i` | **Who the user is**, one per app | Wrong person logged as doer (D-4) |
| `ironlog-gym-live-v12`, `ironlog-gym-rest-v1` | A workout in progress; rest timers | Unsaved sets lost if the phone clears storage |
| `ironlog-gym-medals-seen-v1`, `gym-look`, `gym-simple`, `gym-help-seen` | Training settings | Annoying only |
| `nourish-state` | Full copy of Diet state | None (cloud has it), but it is a second copy |
| `nourish-gemini-key` | AI key cache | None |
| `fscache:<path>` | Read cache of Training/Diet histories (`assets/fscache.js`) | None (re-reads) |
| `hub-phone-home-{P}`, `hub-appearance:*`, `hub-weather-cache-v2`, `hub-alarms-fired`, panel/collapse/view keys, `provision-category`, `cal-*`, `calendar-active-filters`, `sched-cat-hidden`, `schedule-notified-{date}`, `todo-notified-*`, `budget-rent-added-{P}`, `hub-agenda-seeded-{P}`, `hub-voice-*` | UI conveniences, "already notified" markers and one-time-seed markers | Duplicate notifications on a new device; one-time seeds can run again |

### 1.3 Who uses whose data (summary)

The full matrix is in [system-map/integration-matrix.md](system-map/integration-matrix.md). In data terms the
important point is that **13 apps write into other apps' documents**: Schedule writes Diet, Skin, To-Do, Chores and
Clock; Diet and Skin write Grocery; Chores writes Schedule; Calendar writes Schedule; the Hub writes nearly everything.

---

## 2. Duplicates and risks

### 2.1 Data stored in more than one place (breaks D-1)

| # | Data | Where it is stored | How they are kept in step | Risk |
|---|---|---|---|---|
| DUP-1 | **Water** | `hub-profiles/{P}/water` (each drink) **and** `profiles/{p}/dailyLogs/{date}.water` (day total, litres) **and** Grocery pantry (`waterDeducted` ledger + inventory) | `reconcileWater` / `pushWaterToGym` with a `sync{date}` memory; `waterpantry.js` applies differences | Three-way sync; a change on a device without the Hub open is only reconciled later; units differ (ml vs litres) |
| DUP-2 | **Chore done** | `apps/chores/data/history` + `chores[].lastCompleted` **and** `schedule-profiles/{P}/data/choreLog` | `syncCompletionToSchedule` (Chores → Schedule), `syncChoreToHousehold` (Schedule → Chores), Hub widget does both | Schedule's copy adds a history entry **without `id` or `choreId`** (matched by name later); undo has to remove it in two places; `lastCompleted` is a cached copy of history |
| DUP-3 | **Chore lists** | `apps/chores/data/chores` **and** `schedule-profiles/{P}/data/chores` (older list), joined by `links[{profile, scheduleChoreId}]` and `scheduleSync.keyword` | Text and link matching | Two definitions of the same chore |
| DUP-4 | **Events** | `schedule-profiles/Bhargav/data/events` and `…/Anusha/data/events`; a shared event is **copied** into both (`mirrored:true, ownerProfile`) by Schedule, Calendar and the Hub Calendar widget | `mirrorToPartner`, `mirrorMeetingToPartner` | Edit one copy and the other goes stale if the mirror write fails; three writers |
| DUP-5 | **Reminders** | Hub `hub-profiles/{P}/reminders` (generated), Calendar `apps/calendar/data/reminders` (birthdays), Clock `alarms`, Schedule `events.reminderMinutes`, To-Do `dueTime` (+ local "notified" markers), water plan `remind` | Each app notifies on its own while open | Five reminder systems, none works with the app closed |
| DUP-6 | **Ticks** | Each app's own tick (templateLog, stepLog, choreLog, task `done`, diary `status`, pledge `log`) **and** `hub-profiles/{P}/tickLog` (a side copy of every tick) **and** `overallLog` | `ticklog.js` watches documents and writes the difference | A second history of the same facts; 0.5 MB cap per person |
| DUP-7 | **Pantry** | Grocery `modernState.inventory` **and** `apps/grocery-v4/data/inventory` **and** Diet `state.purchases / pantry / pantryUsage` | Every Grocery writer writes both docs; Diet keeps its own counters | The `inventory` doc is a pure copy; Diet's counters drift |
| DUP-8 | **Product catalogue** | `PRODUCTS` in Grocery code → copied into `modernState.products`; **also** `groceryProducts` + `productPackQty` in Diet code; Diet `foods[].groceryProductId` links | `migrateCatalog()` refreshes from code | Changing a product means editing two code files |
| DUP-9 | **Weight / body** | Training `dailyLogs.weight / waist`; Skin `checkins.weight / waist` (default shape, looks unused); Diet `state.progress` (legacy) | — | Old copies to drop in migration |
| DUP-10 | **Diet goals** | Diet `state.profiles[p].goals` **and** Training `meta/dietTargetsOverride` | Training override wins in some views | Two places to set the same targets |
| DUP-11 | **Plans in code** | Skin step text "ported verbatim" into Schedule; Diet meal logic in `diet-core.js` (good) | Copy-paste | Plan edits must be made twice |
| DUP-12 | **Hub layout** | `apps/hub/data/widgets` (both people in one doc) + `phonehome` + local `hub-phone-home-{P}` | — | Two layouts per person |
| DUP-13 | **Focus sessions** | One store, but two writers with copied timer code (Clock and Schedule) | — | Code duplicate, not data |

### 2.2 Whole-state documents and the 1 MiB limit

Firestore refuses a document over **1 MiB** (1,048,576 bytes), and the `json` string field counts in full.
When that happens the save fails, and since most saves fail silently (`catch(e){}`) the user only sees it as
"my changes didn't stick".

| Document | Grows with | Trimmed? | Estimated size after 1 year (two people) | Risk |
|---|---|---|---|---|
| `apps/nourish-diet-v2/data/state` | diary entries (~10 per day, each ~0.5–1 KB with `nutrition` and `consumption`) | **No** | **~2–3.5 MB** | **High: likely to pass 1 MiB within roughly 4–8 months of daily logging.** Must be measured now |
| `apps/pledge-v3/data/state` | prize photos as data URLs | soft cap ~900 KB | at the cap if photos are used | High |
| `hub-profiles/{P}/photos` | photo widget images as data URLs | total length checked | at the cap quickly with photos | High |
| `hub-profiles/{P}/appearance` | custom wallpaper as data URL | — | one image | Medium |
| `apps/grocery-v4/data/modernState` | `weeks{}`, `history[]`, `purchaseLog[]` | only `stockLog` | ~0.4–0.6 MB | Medium (≈2 years) |
| `hub-profiles/{P}/water` | `sips`, `plans`, `log`, `sync` per day | **No** | ~0.3–0.5 MB | Medium (≈2–3 years) |
| `hub-profiles/{P}/tickLog` | 4,000 entries max | yes | ~0.4–0.5 MB | Low–medium (capped) |
| `apps/checklist/data/state` | lists and items | 700,000-char cap | capped | Low–medium |
| `todo-profiles/{P}/data/tasks`, `todo-shared/tasks` | done + spawned repeat tasks | **No** | ~0.2–0.5 MB | Low–medium |
| `budget-*/transactions` | transactions | **No** | ~0.3–0.5 MB each | Low–medium |
| `schedule-profiles/{P}/data/templateLog`, `skin-profiles/{P}/data/stepLog`, `usageLedger`, `apps/chores/data/history` | ticks per day | **No** | ~0.1–0.3 MB each | Low |

### 2.3 Read-modify-write races (lost updates)

With one whole document, two writers that read, change and write at overlapping times lose one change
(last write wins). This happens between two devices, two people, or **two apps on the same phone** (the Hub frame +
an app page).

| Document | Writers | Protection today | Gap |
|---|---|---|---|
| Diet state | Diet, Hub widgets, Training, Schedule | **Diet** merges by id against what it last saw. **Hub widget** reads fresh and writes. **Training** (`saveDietMealsOrder`) and **Schedule** (`saveDietState`) write back a copy **loaded when the page opened** | **High:** Schedule or Training can overwrite diary entries logged elsewhere since they opened |
| Grocery `modernState` | Grocery, Diet, Skin, Hub widget, water→pantry | Grocery merges (inventory deltas, new lines, new products). Others read fresh and write | Medium: a Diet/Skin/water write can land between Grocery's read and write |
| Chores `chores` + `history` | Chores, Schedule, Hub | None (plain `set`) | **High:** Chores and Schedule both hold the arrays in memory |
| To-Do `tasks` (personal + shared) | To-Do, Schedule, Hub, voice, link engine | Hub/widget use merge or transactions; **To-Do itself, Schedule and voice write their in-memory array** | **High:** To-Do open on two devices, or To-Do + Schedule, loses tasks |
| Schedule `events` (mirrored) | Schedule, Calendar, Hub widget | Hub widget uses transactions | Medium |
| Schedule `templateLog`, `choreLog`; Skin `stepLog`; Clock `focusSessions` | owner app + Schedule/Chores/Hub | None | Medium |
| Budget docs | Budget, Hub | Budget adds ids it hasn't seen | Low–medium (edits/deletes can still clash) |
| Pledge, Checklist, tick log | page + Hub widget | Transactions + merge by `u` | Low |
| `apps/hub/data/widgets` | both people's Hubs | read-then-write of the shared map | Low |

### 2.4 Things keyed by profile-name strings

Names are used as identifiers everywhere, in two spellings: path segments (`schedule-profiles/Bhargav`,
`profiles/bhargav`), map keys (`widgets.Bhargav`, `progress.bhargav`, `batch.split.bhargav`, `waterDeducted['bhargav|date']`),
and record fields (`profileId`, `owner`, `ownerProfile`, `who`, `by` (`"Name & Name"` as free text), `assignedTo`,
`rotationMembers`, `doneBy`, `recordedBy`, tick-log `p`, checklist item `a`, chore `links[].profile`).
`otherProfile()` is hard-coded as "the one that isn't me" in Schedule, To-Do, Budget and Calendar.

Consequences: a name can't change; a third person (the Chores member without a login) only half-fits; and nothing
proves **who** actually did something, because the "who" is whatever the device last chose.

### 2.5 Links by text and position (fragile references)

- **Schedule blocks have no id.** Links to them are `{weekday, activity text}` pairs (To-Do `scheduleBlocks`,
  Diet `meals[].scheduleBlocks`, Skin `blockLinks`, Pledge `src.name`) or keyword matches (Chores `scheduleSync`,
  link engine rules). Renaming a block silently breaks every link.
- **Ticks are stored by position:** `templateLog['date:blockIndex']`, Skin `stepLog['date:section:stepIndex']`.
  Inserting or reordering a block or step moves the ticks to the wrong item, including in the past.
- Chores history entries from Schedule carry only the chore **name** (`task`).

### 2.6 Why To-Do sharing between two logins failed

1. **Every path starts with `users/{uid}`, and the only rule is "your own uid".** When each person had their own
   login, each had a separate tree. `todo-shared/tasks` is not shared between people: it is shared between the
   *profiles inside one login*. Anusha's login had its own, empty `users/{her uid}/todo-shared`, and the rules
   (correctly) stopped either login from reading the other's tree. There was no place both logins could reach.
2. **The fix chosen was to share the login**, which made everything "shared" but turned the person into a
   device setting (2.4) and lost any record of who did what (D-4).
3. Even under one login, sharing isn't **live**: To-Do loads tasks once and writes the whole array back (2.3), so two
   devices overwrite each other, and only the Hub widget listens for changes.

None of this is a Firebase limitation: Firestore supports a shared path with rules that name both users, plus
live listeners. Section 3 does exactly that.

### 2.7 Other findings

- **Screen state in shared data:** Diet's `activeProfile`, `selectedDate`, `weekAnchor` live in the shared document.
- **Silent failures:** most `save*()` functions catch errors and only log to the console (C-3).
- **No backup covers everything.** Training can export its own data. `migrate.html` copies a fixed list of app
  folders (`hub, chores, calendar, grocery-v4, nourish-diet-v2, pledge-v2`) and so **misses `pledge-v3` and
  `checklist`**, and a browser can't list unknown documents.
- **Dead duplicate code:** `apps/app.js` is an old copy of the Hub script that nothing loads; it still contains
  Firestore paths (it matters for the D-2 path check).
- **Personal AI key** is stored in the shared app area (`apps/nourish-diet-v2/data/aiKey`) and in localStorage (K-4).
- **Automations run on the client:** the link engine creates tasks, ticks blocks and logs expenses only while a Hub is
  open, and remembers what it did in `linkState`. Two Hubs open at once can both act.

---

## 3. Proposed new data model

This section is aligned with [SECURITY.md §4.3–4.4](SECURITY.md). Where the two first disagreed, the safer option
was taken and is listed as a decision for the owner in [3.8](#38-decisions-reconciled-with-securitymd).

### 3.1 Principles

1. **Each person signs in as themselves** (own email + password, accounts created by the owner, sign-up closed:
   SECURITY §4.2). Firebase then knows *who* every write is from.
2. **Private by default.** Health and body data, the diet diary, personal tasks, personal budget, pledges and all
   settings live in the person's own space `users/{uid}/…`. The partner can't read them unless the owner
   **chooses to share** a kind of data (read-only, can be turned off at any time, 3.2).
3. **One household space** for what is shared by nature (shared tasks and lists, chores, the kitchen, grocery,
   calendar and routines, shared budget). Both members read and write it **live**.
4. **One record per item** (D-3), small and bounded. The only arrays inside a record are bounded by nature:
   sets in one workout, items in one recipe, lines in one checklist.
5. **Stored once** (D-1). Other data points to it by id. Totals and "last done" are computed, or kept as a cache
   written in the same batch as the fact it summarises.
6. **Every record has the same five fields**: `owner` (a uid, a household person id, or `null` = both; **always
   present, never missing**), `createdBy`, `createdAt`, `updatedBy`, `updatedAt` (uid + server time, enforced by
   the rules, D-4). Deletes are soft (`deleted: true`, an update) so caches can sync changes; a purge removes them
   after 30 days.
7. **Stable ids** for everything that can be linked (blocks, steps, chores, meals, products). No links by text or position.
8. **People are ids, not names.** A member is a uid. A household person without a login (the third Chores member) is
   a `personId` in `households/{hid}/people`. Display names live only there and in `members`.
9. **Only the `data/` module of a type touches its path** (D-2); widgets call the same module (W-2).

### 3.2 Household model

```
users/{uid}                              { displayName, householdId, color }            only the person
users/{uid}/{kind}/{id}                  private records (kinds listed in 3.3)          only the person
users/{uid}/shares/{kind}                { owner: uid, readers: [partnerUid] }          the person's choice
users/{uid}/pushSubscriptions/{subId}    push subscriptions (one per device and door)   only the person, never shareable

households/{hid}                         { name }                                       members read; admin writes
households/{hid}/members/{uid}           { uid, displayName, color }                    members read; admin writes
households/{hid}/people/{personId}       { name, color }  people without a login        members read; admin writes
households/{hid}/{kind}/{id}             shared records (kinds listed in 3.3)           members read and write
```

- **Membership is a subcollection** `members/{uid}` (as in SECURITY.md), written only by the owner's admin script.
  The rules check it with one `exists()` per request, and nobody can add themselves.
- **Who owns a household record:** `owner: null` = both (either may edit or delete); `owner: <uid>` = one member's
  item that both can see, but **only that member may change it** (for example a person's recipes, meal plan or
  routine); `owner: <personId>` = belongs to the person without a login (either member may record it).
- **Sharing private data:** to let the partner see, say, workouts, the owner writes
  `users/{uid}/shares/workouts = {owner: uid, readers: [partnerUid], …stamps}`. The rules then allow the partner
  to **read** `users/{uid}/workouts/*`, never write. Some kinds can never be shared (keys, push subscriptions,
  reminders, settings, layouts, photos, automations, task templates). A "Sharing" screen in each app turns this on or off.
- **What needs a share to keep today's features** (P-1, nothing lost). Under one login everything was visible, so
  these features depend on reading the partner's data. Each one keeps working once the owner turns on that share;
  until then it shows only your own data:

| Feature today | Reads the partner's | Share needed |
|---|---|---|
| Calendar shows both people's tasks | personal `tasks` | `tasks` |
| Training's view of the other profile, partner streak (TRN-027, TRN-222), Insights comparisons | `workouts`, `checkins` | `workouts`, `checkins` |
| Pledge checks for a pledge you can both see | the pledge owner's data | `pledges` (+ the tracked kind) |
| Cook together pot split by calorie goals | `goals` | `goals`, or store the split on the recipe (default, 3.3) |
| Budget: the partner's personal view | personal budget kinds | the budget kinds |
| Recent ticks widget, "Both of us" (WID-114, WID-299) | the partner's completion records (`workouts`, `diary`, `skinDone`, personal `tasks`, `pledges`, …) | each of those kinds; household completions (`choreLog`, `blockDone`, shared `tasks`) show without a share |
| Training backup of both profiles (TRN-210) | the partner's Training kinds | `workouts`, `cardio`, `checkins` (`settings` can never be shared, so the partner's settings are left out) |

### 3.3 Collections and record shapes

**Where** = `U` (private: `users/{uid}/…`, shareable unless marked "never") or `H` (household:
`households/{hid}/…`). The five common fields (`owner, createdBy, createdAt, updatedBy, updatedAt`, plus `deleted`)
are on **every** record and are left out of the tables. In `U`, `owner` is always the uid. In `H`, `owner` is given in
the table. Ids are random unless shown; deterministic ids make "one per day" records safe against double-creation.

#### Training, body, water (private)

| Kind | Where | Id | Fields | Replaces |
|---|---|---|---|---|
| `workouts` | U | `{date}_{mode}_{dayKey}` | `date, mode, dayKey, exercises:{exerciseId:{name, unit, order, sets:[{weight, reps, effort}]}}, sessions:[{startedAt, durationSec}], durationSec, warmup?` | `workoutLogs`, `meta/warmups` |
| `cardio` | U | random | `date, machine, durationMin, speed, incline, segments[], distance, elevation, activeCal, totalCal, avgHr, avgPace, effort, notes` | `cardioLogs` (one per session) |
| `checkins` | U | `{date}` | `date, weightKg, waistCm, sleep, energy, hunger, knee, steps, period, notes, habits{key:bool}` (adherence computed) | `dailyLogs` (without water) |
| `water` | U | `{date}` | `date, goalMl, sips:[{id, ml, at, planId?, src}], plan:[{id, time, ml, remind, skipped}]` | Hub `water`, `dailyLogs.water`, `waterDeducted` |
| `settings` | U, never | `training`, `water`, … | Training: `workoutOverrides, exerciseRemovals, exerciseOrder, exerciseUnits, customExercises, startOverride, body{heightCm, birthdate, sex, activityLevel}`; water: `unit, defaultGoal, template, repeat` | `meta/*`, `profiles/{p}` root |

Exercises are a map keyed by exercise id, so saving one exercise is a field update, not a rewrite.
Training's check-in, Pledge and Insights read the day's water total from `water` (no copy).

#### Diet

| Kind | Where | owner | Fields | Replaces |
|---|---|---|---|---|
| `foods` | H | `null` | `name, basis, unit, density?, nutrients{calories, protein, carbs, fat, fiber, …}, productId?` | `state.foods` |
| `recipes` | H | uid or `null` | `name, servings, method, items:[{foodId, qty, unit}], pot?:{cookedG, days, perDay, split:{uidOrPersonId: percent}}` | `state.recipes` |
| `meals` (plan) | H | uid | `slot, name, time, icon, recipeIds[], rule, blockIds[]` | `state.meals` |
| `diary` | U | (uid) | `date, mealId?, recipeId?, name, detail, icon, servings, recipeServings, nutrition{…} (snapshot, on purpose), status, note, consumption:[{foodId, qty, unit}]` | `state.diary` |
| `goals` | U | (uid) | id `nutrition`: `calories, protein, carbs, fat, …` | `state.profiles[].goals`, `meta/dietTargetsOverride` |
| `private` | U, never | (uid) | id `aiKey`: `{key}` | `apps/nourish-diet-v2/data/aiKey` |

The plan (meals, recipes) is in the household so Cook together can show both side by side; what each person
**ate** (diary) and their goals are private. The pot split is stored on the recipe as percentages (migration
computes it once from today's goals), so Cook together doesn't need to read the partner's goals.
Screen state (`selectedDate` etc.) moves to the device.

#### Grocery and pantry (household, `owner: null`)

| Kind | Id | Fields | Replaces |
|---|---|---|---|
| `products` | stable product id | `name, store, note, price, link, category:'food'/'household'/'skin', purchaseUnit, purchaseQty, servingUnit, servingSize, macros{}` | `PRODUCTS` in Grocery and Diet code, `modernState.products` |
| `pantry` | productId | `onHand, status, location, expiry, lastPurchased` | `modernState.inventory`, `inventory`, Diet `purchases/pantry/pantryUsage` |
| `pantryMoves` | random | `productId, delta (+ bought, − used), reason:'meal'/'water'/'skin'/'manual'/'trip', sourceKind, sourceId, date` (kept 60 days) | `stockLog`, `waterDeducted`, `pantryUsage` |
| `shopWeeks` | week number | `startDate, completed, completedAt, planned, actual, budget` | `weeks{n}` header, `history[]` |
| `shopLines` | random | `week, productId?, name?, store?, plannedQty, purchasedQty, unitPrice, actualPrice, carriedQty, dismissedQty, substitute?, source, boughtAt?` | `weeks{n}.items`, `purchaseLog[]` |
| `settings` | `grocery` | `startDate, activeWeek, weeklyBudget, catalogVersion` | `modernState` settings |

`pantry.onHand` changes **only** with `FieldValue.increment(delta)`, in the same batch as its `pantryMoves`
record, so Diet, Skin, water and Grocery can change stock at the same time without losing a change. A move made from
a private record (a meal eaten, water drunk) stores only `sourceKind` + `sourceId`, never what was eaten.

#### Chores (household)

| Kind | owner | Fields | Replaces |
|---|---|---|---|
| `chores` | `null` | `name, category, estimatedMinutes, instructions, supplies, freq:{type, every, days[], startDate, dueTime}, dueOverride, assignedTo:[uid/personId], rotation:{on, members:[…], index}, snoozedUntil, passedBy, blockIds[], lastDoneAt (cache)` | `apps/chores/data/chores`, `schedule-profiles/{P}/data/chores` |
| `choreLog` | `null` | `choreId, date, kind:'done'/'pass'/'snooze', by:[uid/personId], rating, notes, to?, reason?` (who recorded it = `createdBy`) | `apps/chores/data/history`, `schedule-profiles/{P}/data/choreLog` |

Marking done = one batch: a new `choreLog` record + the chore's `lastDoneAt` / rotation. Schedule shows the block as
done by reading `choreLog`.

#### Schedule, events, calendar (household)

| Kind | owner | Id | Fields | Replaces |
|---|---|---|---|---|
| `routines` | uid | `{uid}_{weekday}` | `weekday, blocks:[{id, start, end, activity, categoryId, link?:{app, url}}], variants?:{rule:'weekParity', a:[…], b:[…]}` | `dayTemplates` |
| `blockDone` | uid | `{uid}_{date}_{blockId}` | `date, blockId, done, source:'manual'/'auto:gym'/'auto:meals'/…, at` | `templateLog` |
| `scheduleCategories` | uid | `{uid}` | categories and colours | `categories` |
| `events` | `null` (with both) or uid | random | `title, start:{date, time}, end:{date, time}, repeat:{freq, interval, weekdays[], until}, attendees:[uid], location, notes, color, remindMinutes[], link, source` | both `events` arrays (one record, no mirror copies) |
| `occasions` | `null` | random | `name, month, day, categoryId, circle:'close'/'other'` | Calendar `reminders`, `birthdays` |
| `occasionCategories` | `null` | random | `name, icon` | `reminderCategories` |

Routines and block ticks stay visible to both (Calendar shows both people's routines today, P-1). Only the owner
changes them. Moving them to private is owner decision **D-OWN-4**.

#### Tasks, notes, checklists

| Kind | Where | owner | Fields | Replaces |
|---|---|---|---|---|
| `tasks` (shared) | H | `null` | `title, listId, assignees:[uid], due, dueTime, startDate, repeat:{freq, every}, priority, tags[], est, dependsOn[], subtasks:[{id, title, done}], blockIds[], link, notes, done, doneAt, doneBy, spawnedFrom?, order, remindMinutes?` | `todo-shared/tasks` |
| `tasks` (personal) | U | (uid) | same fields | `todo-profiles/{P}/tasks` |
| `taskLists` | H (shared) / U (personal) | `null` / uid | `name, color` | built-in + `lists` |
| `taskTemplates` | U | (uid) | template fields | `templates` |
| `notes` (sticky) | U | (uid) | `text, color, pin` | `stickyNotes` |
| `lists` (checklists) | H (shared) / U (private) | `null` / uid | `title, items:[{id, text, parent, done, assignee (uid)}] (≤ 150), due, hidden, template, archived` | `apps/checklist/data/state` |

#### Skin (private)

| Kind | Id | Fields | Replaces |
|---|---|---|---|
| `skinDone` | `{date}` | `date, steps:{stepId:{done, at, productId?, amount?}}` | `stepLog`, `usageLedger` |
| `skinProducts` | random | `name, productId? (Grocery), capacity, remaining, refills, lastBought` | `productState`, `shoppingLog` |
| `skinCheckins` | random | `date, kind:'pimples'/'photo', value?, photoPath?` | `checkins` |
| `skinTracking` | `{date}` | `date, fields{…}, reactions[]` | `trackingLog` |
| `skinReviews` | `{kind}_{period}` | `kind:'week'/'month', period, text / results, score, note` | `weeklyReviews`, `monthReviews` |
| `settings` (never shared) | `skin` | `programStart, milestones{}, sectionBlocks:{sectionKey:[blockId]}` | `programStart`, `milestoneLog`, `blockLinks` |

Step ids come from the plan (each step in `skin-plan.js` gets an id), not from its position. "Send to Grocery" adds
a household `shopLines` record with the product id only.

#### Budget

Same record kinds in both places: `transactions` `{amount, type, categoryId, date, note, paidBy (uid/personId), split:{method, owed}, settled, billId?, recurId?}`,
`budgetCategories` `{kind:'expense'/'income', name, budget, color}`, `bills`, `recurring`, `debts`, `accounts`,
`investments`, `incomeSources`, `taxReturns` (today's fields, one record per item). **Shared** ones are in `H` with
`owner: null`; **personal** ones are in `U` (private by default; owner decision **D-OWN-3**). Budget preferences go
in `U/settings/budget`.

#### Pledge, clock, hub, automations (private)

| Kind | Id | Fields | Replaces |
|---|---|---|---|
| `pledges` | random | `title, why, kind, mode, src:{type, refKind, refId, min, target}, days[], start, perWeek, misses, prize:{name, url, imagePath}, log{date:1/0}, claimed` | `apps/pledge-v3/data/state` |
| `alarms` | random | `time, label, days[], sound, on, tz` | Clock `alarms` |
| `focusSessions` | random | `startedAt, minutes, task, source:'clock'/'schedule'` | `focusSessions` |
| `settings` (never shared) | `clock`, `appearance`, `hub`, `notifications` | clock: `timers[], stopwatch{}, worldCities[], focusGoal, history[≤200]`; appearance: `mode, wallpaper:{id, imagePath?}, glass`; hub: `icons, weather, insightPrefs, banner` | Clock docs, `appearance`, `icons`, `weather`, `insightPrefs`, `bannerTheme` |
| `layouts` (never shared) | `compact`/`medium`/`expanded`/`large` | `widgets:[{id, type, size:'S'/'M'/'L', col, row, settings}]` | `apps/hub/data/widgets` |
| `photos` (never shared) | random | `widgetId, imagePath, order, caption` (the image is in Firebase Storage) | `photos` (data URLs) |
| `automations` (never shared) | `rules` | `rules{id:{on, …params}}` | `linkState.rules` |
| `dailyScores` | `{date}` | Insights score cache, recomputable | `overallLog` |

Household-wide look: `H/settings/theme` (`owner: null`): `accents{app: colour}` (replaces `theme-accents`).

**The tick log is retired.** Each completion record (`blockDone`, `choreLog`, task `doneAt`, `skinDone`, diary
`status`, pledge `log`) already holds who and when, so it *is* the history.

**Images** (pledge prizes, photo widget, wallpaper, skin photos) move to **Firebase Storage**, under `users/{uid}/…`
(private) or `households/{hid}/…`. Storage rules mirror the Firestore ones (images only, max 5 MB per file).
Documents keep only the path.

### 3.4 Security rules (Firestore)

The full rules text is in **[`tools/data/firestore.rules`](../tools/data/firestore.rules)** (draft, not deployed),
with emulator tests in **[`tools/data/rules.test.js`](../tools/data/rules.test.js)**. It builds on SECURITY.md §4.3.
**K-1 must be amended** ("own `users/{uid}` only" → "own `users/{uid}`, own household, and kinds the owner has shared"),
and the security lead reviews the file (K-1, K-10).

What the rules do:

| Area | Read | Create | Update | Delete |
|---|---|---|---|---|
| `users/{uid}` (own doc) | self | self | self | self |
| `users/{uid}/**` (incl. **old-model data**) | self | — | — | — |
| `users/{uid}/{kind}/{id}` (new private kinds) | self; the partner **only** if the kind is shareable and `shares/{kind}.readers` contains them | self, known kind, `owner == uid`, stamped, ≤ 60 fields | same, and `owner` unchanged | self |
| `households/{hid}`, `members/*`, `people/*` | members | admin only | admin only | admin only |
| `households/{hid}/{kind}/{id}` | members, known shared kind | members, `owner` present and `null` / self / a household person, stamped, ≤ 60 fields | members, `owner` unchanged and `null` / self / a person, stamped | same owner condition |

Details that matter:

- **Every rule reads `owner` with `data.get('owner', 'MISSING')`.** A record without `owner` can't be created, and an
  old one without it can be read by members but not changed or deleted. A missing field therefore never makes the
  rule error, and never opens access.
- **Stamps:** create needs `createdBy == updatedBy == me` and `createdAt == updatedAt == request.time` (server time,
  so a client can't backdate). Update needs `updatedBy == me`, `updatedAt == request.time`, and unchanged
  `createdBy` / `createdAt`.
- **Writes reach only `{kind}/{id}` two levels down, on named kinds.** That is why the old data under
  `users/{uid}/apps/…/data/…`, `profiles/…`, `*-profiles/…` is **read-only** with these rules: no write rule matches it.
  Firestore allows a request if *any* rule allows it, so the file has no `{document=**}` write rule anywhere (it
  would reopen the old tree).
- **Never shareable:** `private` (AI key), `pushSubscriptions`, `reminders`, `shares`, `settings`, `layouts`,
  `photos`, `automations`, `taskTemplates`. A share document for those kinds has no effect.
- Admin scripts and Cloud Functions use the admin SDK, which bypasses rules; they are reviewed separately (SECURITY §4.5).
- Cost: membership is one `exists()` per request, a share check one `exists()` + one `get()` (cached within a request).
  If S-4 needs it later, a custom claim `hid` set by the admin script can replace the membership lookup.
- Per-kind rules (field types, allowed values, "only the payer edits a transaction") are added per data module in
  T-102, each with tests (SECURITY §4.3).

**Emulator tests** (`tools/data/rules.test.js`, 15 tests): member reads shared records; non-member and signed-out
are denied read and write; nobody can write the household, `members` or `people`; unknown kinds are denied;
`owner` must be present and `null` / self / a person (not the other member); only the owner edits an owned record,
both edit shared ones; `owner` can't change; a record without `owner` is read-only; stamps enforced on create and
update (missing, forged user, client time, rewritten `createdBy` / `createdAt`); > 60 fields denied; private data
denied to the partner by default; private writes need `owner == uid` and stamps; a share opens read-only access for
the named reader only; never-shareable kinds stay closed even with a share doc; old-model paths are readable but
not writable. How to run them is at the top of the file.
**Not run yet:** the sandbox used for this audit can't download the Firestore emulator. The security lead or
verifier must run them before the rules are accepted.

### 3.5 How live sync works

- Each `data/` module opens **one listener per screen** with a narrow query, for example the shared tasks for this
  week, or *your* diary for today, with `onSnapshot`. A change from the other person or another device shows up in
  about a second, with no reload.
- **Persistence on** (persistent cache), so the app opens from the local copy first, works offline and queues writes.
- **Delta sync for big, slow lists** (foods, products, recipes, history views): the core cache keeps a local copy and
  listens to `where('updatedAt', '>', lastSeen)`. Only changed records are billed, so an app open stays under the
  S-4 budget of 20 reads. Soft deletes make removals visible to this query.
- **Writes are per record and per field**: `set` for new records, `update({'field': …})` for changes,
  `FieldValue.increment` for counters (pantry, skin product remaining), `arrayUnion/arrayRemove` for id sets.
  Transactions only where one action changes two records that must agree (chore done + rotation). No more
  whole-document read-modify-write, so no lost updates.
- **Conflicts:** last write wins **per field**, and `updatedBy` / `updatedAt` show who changed what. Two people ticking
  different items never collide, because they are different documents.
- **Who am I** comes from the login, so the profile picker and all the `*-last-profile` keys go away. The partner's
  shared data appears as a second column or filter, not as a different identity.

### 3.6 Push reminders (Blaze + Cloud Function + web push)

Stored data (all private, per person):

| Path | Fields |
|---|---|
| `users/{uid}/pushSubscriptions/{subId}` | `owner, endpoint, keys{p256dh, auth}, door ('today', 'diet', …: which home-screen app), uaFamily, createdAt, lastUsedAt, failCount` + stamps. The endpoint is a bearer address: never shown or logged (SECURITY §4.4) |
| `users/{uid}/reminders/{id}` | `owner, fireAt (Timestamp), title, body (short and generic), link, door, sourceKind, sourceId, repeat?, state:'pending'/'sent'/'done'/'cancelled', sentAt` + stamps |
| `users/{uid}/settings/notifications` | quiet hours, which kinds are on (today's link-engine reminder rules) |

How it works:

1. Each `data/` module keeps the **next** reminder for its item up to date when the item changes (alarm, task
   `dueTime`, meal time, event `remindMinutes`, bill due date, birthday). For a shared item (an event with both
   attendees) there is one reminder **per attendee**, each in that person's own space: the module writes yours, and
   the function writes the other attendee's (the rules let a client write only its own space).
   Repeating items store only the next occurrence.
2. A **scheduled Cloud Function** (Cloud Scheduler, every minute, no public endpoint) runs
   `collectionGroup('reminders').where('state', '==', 'pending').where('fireAt', '<=', now)`, sends a web push (VAPID
   key in Secret Manager) to that person's subscriptions (the matching `door` first, then Today), sets
   `state: 'sent'`, and writes the next `fireAt` for repeats. Subscriptions answering 404/410 are deleted, as are all
   of a person's subscriptions on sign-out.
3. **Automations move to the server**: the link engine's rules (bill task, grocery-trip task, birthday tasks,
   restock, nudges) run in a second scheduled function, so they work with the app closed and run once, not once per
   open Hub.
4. `sw.js` gets `push` and `notificationclick` handlers.

On iPhone, web push works only for apps added to the Home Screen (iOS 16.4+), and **each icon has its own
subscription** (matches the two-icon test). Lock-screen text stays generic: no weights, amounts or health details.
Cost: one empty query a minute is ~43,000 reads a month, inside the free quota. Budget alert and `maxInstances` caps as in SECURITY §4.5–4.6.

### 3.7 Alternative: keep one shared login

| | **Household, two logins (proposed)** | **One shared login (today)** |
|---|---|---|
| Who did it (D-4) | Proven by Firebase (`request.auth.uid`), enforced by the rules | Only what the device's profile setting says |
| Profile picker | Gone; sign in = you | Needed in every icon; easy to log as the wrong person |
| Privacy | Health, diary, personal budget private by default; shared by choice | None: both see and can change everything |
| Push reminders | Per person, per icon | One account's subscriptions get both people's reminders unless filtered by a device setting |
| Password | Each has their own | Shared; changing it signs both out |
| Rules | More complex; draft + tests exist (K-1 amended) | One simple rule |
| Live sync | Same either way (depends on per-record docs + listeners, not on logins) | Same |
| Risk | A rules mistake could block a person (tests and the emulator cover it) | A lost or leaked password exposes everything for both |

**Recommendation: the household model with two logins.** The sharing failure came from the path layout, not from
having two logins, and the per-record layout fixes it either way. With two logins, "who did it", privacy, owner-only
health data and per-person push come free and can be proven.

### 3.8 Decisions reconciled with SECURITY.md

| # | Topic | DATA-MODEL first draft | SECURITY.md §4.3–4.4 | Now (safer option) | For the owner |
|---|---|---|---|---|---|
| R-1 | Membership | `members: [uid]` array on the household doc | `households/{hid}/members/{uid}` subcollection | **Subcollection**, admin-written only | — (technical) |
| R-2 | Health and personal data | In the household, readable by both, owner-only writes | Only listed shared kinds in the household; private space otherwise | **Private by default** (`users/{uid}`), shared read-only only if the owner turns it on | **D-OWN-1**: which kinds each of you shares (3.2 lists the features that need a share) |
| R-3 | Push subscriptions | `pushSubs` | `pushSubscriptions` | **`pushSubscriptions`**, private, never shareable | — |
| R-4 | Stamps | createdAt checked too | createdAt not checked | **Both checked** (`createdAt == updatedAt == request.time`) | — |
| R-5 | Delete in shared space | owner or shared only | any member | **Owner or shared only** (`owner` null / self / person) | — |
| R-6 | Document size | no check | ≤ 60 fields | **≤ 60 fields** kept | — |
| R-7 | Reminders | household `reminders` | not specified | **Private** `users/{uid}/reminders`, one per person | — |
| R-8 | `owner` field | some kinds had none | not used | **On every record**, read with `get('owner', …)` | — |
| R-9 | Cook together logging for the partner | allowed | n/a | **Not allowed** (diary is private; you can't write another person's private data) | **D-OWN-2**: needed? If so, the partner logs it themselves from a "served to you" prompt |

### 3.9 Open decisions for the owner

| # | Question | Proposed answer |
|---|---|---|
| D-OWN-1 | Which private kinds do you each share with the other (read-only)? | Nothing by default. Turn on `tasks` to keep Calendar's view of both people's tasks |
| D-OWN-2 | Should Cook together log a meal into the other person's diary? | No; the other person confirms it on their own device |
| D-OWN-3 | Personal budget: private (default) or shared? | Private |
| D-OWN-4 | Routines and block ticks: visible to both (needed by Calendar today) or private? | Visible to both, only the owner edits |
| D-OWN-5 | Old block ticks may land on a neighbouring block where a day's template was edited (4.4). Acceptable? | Yes, with the report |
| D-OWN-6 | The Chores member without a login: keep as a household person? | Yes |
| D-OWN-7 | Training phases and the skin plan are in code today: keep them there, or make them editable data? | Make them private data (Bhargav approved moving personal data out of the code, T-014) |
| D-OWN-8 | Two logins in one household, or keep one shared login? | Two logins |

---

## 4. Migration plan

Rule D-5: backup, dry run, conversion, before/after counts, rollback, and the owner approves before it runs.
The Migration engineer writes the scripts (T-007), the Data checker runs the counts, the owner signs off in SIGNOFF.md.
**No export, dump or count report with real values goes into the repo** (P-9). They stay on the owner's machine or
in a private Cloud Storage bucket.

**No side-by-side period** (owner decision, DECISIONS 2026-12-13): the old app isn't in use, so the new app replaces
it directly. Backups still come first, and the old data stays available **read-only for 30 days** as a fallback.

### 4.1 Steps

| # | Step | How | Done when |
|---|---|---|---|
| 0 | **Go-ahead** | Owner picks the day; nobody uses the old app during the run | Owner says go |
| 1 | **Backup A: managed export** | On Blaze: `gcloud firestore export gs://<private-bucket>/pre-migration-<date>` (restorable as a whole). Turn on point-in-time recovery (SECURITY §4.6). Keep at least 30 days | Export finished |
| 2 | **Backup B: readable JSON** | Node admin script (service account, run locally) walks **every** collection recursively with `listCollections()` (unlike `migrate.html`, which misses `pledge-v3` and `checklist`) and writes `{exportedAt, uid, docs:{path: data}}` | File written, document count printed |
| 3 | **Measure** | `node tools/data/audit-export.js export.json` | Sizes recorded **privately**; confirms or corrects 2.2 |
| 4 | **Before counts** | Converter in "count" mode prints the checks in 4.3 | Count report A |
| 5 | **Accounts and household** | Bhargav keeps his login (uid unchanged). The owner creates Anusha's login in the console (sign-up stays off). The admin script creates `households/{hid}`, `members/{uidB}`, `members/{uidA}`, `people/{personId}` for the Chores member, and sets `users/{uid}.householdId` | Both can sign in |
| 6 | **Rules tests** | `tools/data/rules.test.js` passes in the emulator; security lead signs | Signed in SIGNOFF.md |
| 7 | **Dry run** | Converter reads the JSON and writes into the **emulator** (or a throwaway project), never production | Count report B equals A, with expected differences explained; the new app pointed at the emulator shows the owner's data (owner spot-checks 10 items per app) |
| 8 | **Owner review** | Owner reads the reports and the list in 4.4 and approves | Signed in SIGNOFF.md |
| 9 | **Switch the rules** | Publish `tools/data/firestore.rules` **in place of** today's rule (a full replacement, not an added block; see below) | Rules Playground: old paths read OK, write denied |
| 10 | **Real run** | Same converter with the admin SDK, target production `households/{hid}` and `users/{uid}/{kind}`. Batches of ≤ 400. The old tree is only read | Count report C equals B |
| 11 | **Release** | Deploy the new app (it reads only the new paths) | Owner confirms on both phones |
| 12 | **Fallback window, 30 days** | Old data readable by Bhargav's login, not writable | — |
| 13 | **Retire** | After 30 days and the owner's OK: admin script deletes the old tree; the JSON and managed export are kept privately for as long as the owner wants | Logged in DECISIONS.md |

**Why step 9 makes the old data read-only.** Firestore allows a request if *any* matching rule allows it, so adding
a read-only rule next to today's `match /users/{userId}/{document=**} { allow read, write: … }` would change nothing.
Today's rule has to be **removed**, and the new file is published instead. In the new file, `users/{uid}/{document=**}`
has `allow read` only, and writes exist only on `users/{uid}/{kind}/{id}` for the named new kinds. The old paths are
deeper (`apps/{app}/data/{doc}`, `profiles/{p}/workoutLogs/{id}`, …) or use kinds that are not on the list
(`profiles`, `apps`, `todo-shared`, `budget-shared`), so no write rule reaches them. The test "old-model paths are
readable by their owner but not writable" checks this. The real run (step 10) uses the admin SDK, so it is not
affected by the rules.

### 4.2 Conversion: old store → new collection

`P→uid` = map profile names (`Bhargav`/`bhargav`, `Anusha`/`anusha`) to the two uids; names that are not logins →
`personId`. Every new record gets `owner` (always), `createdAt` = the best old time (`createdAt`, `at`, `u`, date),
`createdBy = updatedBy` = the owner's uid (or the recorder's, where known), and `migratedFrom: '<old path>#<old id>'`.
New ids are derived from the old path + id, so the run can be repeated without duplicates.

| Old store | New (U = `users/{uid}`, H = household) | Conversion notes |
|---|---|---|
| `profiles/{p}/workoutLogs/*` (+ `meta/warmups`) | U `workouts` | `exercises[]` → map by exercise id; warmups onto the matching day |
| `profiles/{p}/cardioLogs/*` | U `cardio` | one record per entry |
| `profiles/{p}/dailyLogs/*` | U `checkins` (+ U `water` only for days the Hub has none) | `adherence` dropped; water compared with Hub water |
| `profiles/{p}` root, `meta/*` | U `settings/training` | |
| `profiles/{p}/trash/*` | archive only | |
| Diet `foods` | H `foods` (`owner: null`) | |
| Diet `recipes`, `meals` | H `recipes`, `meals` (`owner` = uid, or `null` for shared/pot recipes) | `meals.scheduleBlocks{wd,label}` → `blockIds` (match by weekday + text); pot split written as percentages from today's goals |
| Diet `diary` | U `diary` of each person | `profileId` → whose space |
| Diet `profiles[].goals`, Training `dietTargetsOverride` | U `goals/nutrition` | the override wins where present |
| Diet `pantry/purchases/pantryUsage/progress/goals/bMenuBackup`, UI keys | archive only | `purchases.remainingQty` compared with Grocery `onHand` (report) |
| Diet `aiKey` | U `private/aiKey` (Bhargav) | K-4 |
| Grocery `products` (+ code `PRODUCTS`) | H `products` | |
| Grocery `modernState.inventory` | H `pantry` | separate `inventory` doc compared, then ignored |
| Grocery `stockLog`, `waterDeducted` | H `pantryMoves` (60 days) | water moves point at the U `water` doc by kind + id |
| Grocery `weeks{}`, `history[]`, `purchaseLog[]` | H `shopWeeks`, `shopLines` | `purchaseLog` checked against `purchasedQty`, then dropped |
| Grocery v1 docs | archive only | |
| Chores `chores` + Schedule `chores` | H `chores` | linked Schedule chores merge into the household chore; unlinked ones become chores with `assignedTo` = that person |
| Chores `history` + Schedule `choreLog` | H `choreLog` | `by:"A & B"` split into ids; entries without `choreId` matched by name; a Schedule tick + history entry for the same chore and day become **one** record |
| Chores `people` | H `people/{personId}` (no-login people) + `members` | |
| Schedule `dayTemplates` | H `routines` (`owner` = uid) | each block gets an id; Saturday variants → `variants` |
| Schedule `templateLog` | H `blockDone` | `date:index` → blockId with the current template (4.4) |
| Schedule `events` (both) | H `events` | mirrored copies deduped by id; `shared` → `owner: null`, `attendees: [both]` |
| Schedule `categories`, `autoConfig` | H `scheduleCategories`, U `automations` | |
| Calendar `reminders`, `reminderCategories` (`birthdays` if no reminders) | H `occasions`, `occasionCategories` | |
| To-Do personal `tasks`, `lists`, `templates`, `stickyNotes` | U `tasks`, `taskLists`, `taskTemplates`, `notes` | `scheduleBlock(s)` → `blockIds` |
| `todo-shared/tasks` | H `tasks` (`owner: null`) | tasks that To-Do flagged as misplaced are reported, not guessed |
| Checklist `state.lists` | H `lists` (shared) / U `lists` (private) | item `a` → uid |
| Skin `stepLog` + `usageLedger` | U `skinDone` | `date:section:index` → stepId with the plan for that date (exact, the plan is date-based) |
| Skin other docs | U `skinProducts`, `skinCheckins`, `skinTracking`, `skinReviews`, `settings/skin` | `blockLinks` → blockIds |
| Clock `alarms`, `focusSessions` | U `alarms`, `focusSessions` | alarms also create their next `reminders` record |
| Clock other docs | U `settings/clock` | |
| Budget personal docs | U budget kinds | `who` → ids |
| Budget shared docs | H budget kinds (`owner: null`) | |
| Pledge `pledges` | U `pledges` of the pledge owner | `src.name` (block text) → `refId`; images → Storage |
| Hub `widgets{P}` | U `layouts/*` | current layout copied to every size as a start |
| Hub `appearance`, `icons`, `weather`, `insightPrefs`, `bannerTheme` | U `settings/*` | wallpaper → Storage |
| Hub `photos` | Storage + U `photos` | |
| Hub `theme-accents` | H `settings/theme` | `order/hidden/categories` retire with the fake home screen |
| Hub `water` | U `water` | one doc per day with any data |
| Hub `linkState.rules` | U `automations/rules` | the rest of `linkState` dropped |
| Hub `reminders`, `tickLog`, `overallLog`, `phonehome` | archive only | reminders regenerated; ticks already in the completion records |

### 4.3 Before/after count checks

The Data checker runs these on the export (A), the dry run (B) and production (C). Each line must match, or differ
only by an amount explained in the run log. The report shows **counts and pass/fail only**, never values (P-9).

| Check | Old | New |
|---|---|---|
| Workouts / sets | `workoutLogs` docs; Σ sets | `workouts`; Σ sets |
| Cardio sessions | Σ `entries` in `cardioLogs` | `cardio` |
| Check-ins | `dailyLogs` docs | `checkins` |
| Water per day | Hub total per person per day | `water` day total (+ list of days where Training differed) |
| Diary | `diary.length` per person and status | `diary` per person |
| Calories per day | Σ `nutrition.calories` per person per day | same, exactly |
| Foods / recipes / meals | lengths | counts |
| Products / pantry | `products.length`, inventory keys, Σ `onHand` | same |
| Shopping | Σ week lines, finished trips | `shopLines`, completed `shopWeeks` |
| Chores / completions | household + unlinked Schedule chores; history + unmatched Schedule ticks − merged pairs | `chores`; `choreLog` |
| Routine blocks / ticks | Σ blocks; `templateLog` true keys | Σ `routines.blocks`; `blockDone` (+ unmapped keys) |
| Events | unique ids across both arrays | `events` |
| Tasks | personal (each) + shared, done/open | U `tasks` + H `tasks` |
| Notes / lists / items | lengths | counts |
| Skin ticks | `stepLog` true keys | Σ steps in `skinDone` |
| Budget | count **and** Σ amount per scope per month (checked, not printed) | same |
| Pledges, alarms, focus sessions, occasions | lengths | counts |
| Every new record | — | has `owner`, `createdBy`, `createdAt`, `updatedBy`, `updatedAt` (0 missing) |

### 4.4 What can't be converted exactly

| Item | Why | Plan |
|---|---|---|
| Old `templateLog` ticks | Stored by block **position**; edits to a day's template move old positions, and the edit history isn't stored | Map with the current template; report ticks past the end; owner decides (D-OWN-5) |
| Links by block text | A meal/task/skin section linked to text no block has any more | Reported as unlinked; the item keeps working |
| Chores history from Schedule | No `choreId` | Match by name; unmatched ones reported |
| Chores "by" free text | `"Name & Name"` | Split on `&`; unknown names reported |
| Water mismatch | Hub and Training totals can disagree | Hub's drinks win; differences reported |
| Mirrored events edited on one side | Two versions of one id | Keep the owner's copy; report |
| Shared tasks flagged as misplaced by To-Do | No record of which person they belong to | Kept as shared; listed for the owner |

### 4.5 Rollback

- The old tree is **never written** by the migration (step 10 only reads it) and is read-only for 30 days after.
- **Before the release (steps 9–10 fail):** re-publish today's rule, delete the new `households/{hid}` and new
  `users/{uid}/{kind}` records with the converter's `--undo` mode (it removes only records with `migratedFrom`).
  The old app works as before.
- **After the release, inside the 30 days:** `git revert` the release (R-3), re-publish today's rule, and the old app
  reads its untouched data. Anything entered in the new app since is exported first (Backup B script on the new
  paths), so it can be re-imported after a fix.
- **If the old tree were ever damaged:** restore from Backup A (`gcloud firestore import`) or point-in-time recovery,
  or re-import Backup B with the admin script.
- Anusha's new login can stay; it has no data outside the new paths.

### 4.6 Helpers in this repo

| File | What |
|---|---|
| `tools/data/audit-export.js` | Reads an export JSON; prints document sizes, % of 1 MiB, items inside, totals per store (steps 3–4; works on new-model exports too) |
| `tools/data/firestore.rules` | Draft rules for the new model (3.4) |
| `tools/data/rules.test.js` | Emulator tests for those rules; run command at the top of the file. **Not yet run** (see 3.4) |
