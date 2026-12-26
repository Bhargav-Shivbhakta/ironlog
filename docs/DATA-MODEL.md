> **Status: revision 7 (2026-12-13).** Revision 6 rules passed; two failure-handling points fixed: household batches capped at 10 product pairs with a max-writes-per-batch table, and resend vs refusal decided by reading back first, with deterministic pantry-move and inbox ids (§3.3 Diet, §3.5). §1–2 unchanged. **Awaiting verification; emulator tests not yet run.** *Update 2026-12-17: the rules now also hold grants, circles, `personalPlan`, `account` and `busySlots`; 57 rules tests are written (`test/rules/README.md`) plus one registry-driven test per kind; section 5 lists every kind and its checks.*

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
   - Sharing spec: [3.4](#34-sharing-spec-t-107); rules and tests: [3.5](#35-security-rules-and-tests-t-108); decisions: [3.9](#39-decisions)
5. [Kinds, rules and engines, checked 2026-12-17](#5-kinds-rules-and-engines-checked-2026-12-17) (every kind, checked by `rules-check --only=DATA`)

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

Not data but worth knowing: each person's **programme** structure (habits, units, exercise lists) is written in code
(`PROFILES` in `gym/index.html`), as is the skin plan (`assets/skin-plan.js`); the personal values in them load from `apps/hub/data/plan` and `apps/hub/data/personal`.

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
| `apps/hub/data/plan` | `{json, v, seeded?, updatedAt}` the owner's phased plan (data only; shape in [PLAN-DATA.md](PLAN-DATA.md)). Read after sign-in by `assets/plan-loader.js`, which sets `window.BHARGAV_PLAN`. Missing for everyone else | the owner's login |
| `apps/hub/data/personal` | `{json, v, seeded?, updatedAt}` the owners' private values: weight and nutrition goals, Training profile values, daily routine, weather place (shape in [PLAN-DATA.md](PLAN-DATA.md)). Read after sign-in by `assets/personal-loader.js` | the login (both people) |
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

Revision 6 (2026-12-13) follows the owner's answers in [DECISIONS.md](DECISIONS.md) ("Household and sharing") and
is aligned with [SECURITY.md §4.3–4.4](SECURITY.md). It covers **T-107** (sharing spec, 3.4) and **T-108** (rules
and tests, 3.5). Where the first drafts and SECURITY.md disagreed, the safer option was taken (3.9).

### 3.1 Principles

1. **Each person signs in as themselves** (own email + password, accounts created by the owner, sign-up closed:
   SECURITY §4.2). Firebase then knows *who* every write is from.
2. **Your data lives in your own space** (`users/{uid}/…`): training, body, water, diet diary, goals, recipes, meal
   plan, routine, personal tasks and events, skin, pledges, personal budget, settings.
3. **You decide, per kind of data, what the other person may do with it**: *Not shared*, *Can view*, or *Can view
   and edit* (edit = add, change, delete, tick). **Default: every shareable kind is "Can view and edit"**, so on day
   one nothing is private, as today. Either person can lower any kind at any time, and it applies live (3.4).
4. **Some kinds are never shareable**, whatever the setting: sign-in, device and app-preference settings, keys,
   push subscriptions, reminders, layouts, photos, automations, task templates, and your inbox and edit history.
   **Plan data that the partner's views need is not "settings"** and is shareable like any other data: training plan
   (overrides, custom exercises, order, units), body stats (Diet's energy maths), water plan, skin programme (3.3).
5. **The household space** holds what belongs to both by nature: shared tasks and lists, chores, the kitchen
   catalogue and shared/pot recipes, grocery and pantry, shared events and occasions, the household budget.
   Both members read and write it, live.
6. **One record per item** (D-3), small and bounded. The only arrays inside a record are bounded by nature: sets in
   one workout, items in one recipe, lines in one checklist.
7. **Stored once** (D-1). Other data points to it by id. Totals and "last done" are computed, or kept as a cache
   written in the same batch as the fact it summarises.
8. **Every record has the same five fields**: `owner`, `createdBy`, `createdAt`, `updatedBy`, `updatedAt`.
   `owner` is always present: the uid in a personal space, `null` (both) or a household person id in the household.
   It **never changes**. The stamps are the uid and server time of whoever wrote it, **including the partner** when
   they edit your data (D-4). Every partner write also adds an entry to your **edit history** (`changes`, 3.4), which
   is what "who changed it" and "undo" use (T-112). Deletes in the app are soft (`deleted: true`) so caches can sync
   changes; a purge removes them after 30 days. A partner can only soft-delete; hard deletes are the owner's (and the purge's).
   **Exceptions** (no `owner` or stamp fields): the person's own doc `users/{uid}`, and the admin-written
   `households/{hid}`, `members/{uid}` and `people/{pid}` docs.
9. **Stable ids** for everything that can be linked (blocks, steps, chores, meals, products). No links by text or position.
10. **People are ids, not names.** A member is a uid. A household person without a login (the third Chores member) is a
    `personId` in `households/{hid}/people`. Display names live only there and in `members`.
11. **Only the `data/` module of a type touches its path** (D-2); widgets call the same module (W-2). Permission
    questions ("can I view / edit kind K of person P?") are answered in one place, `data/sharing.js` (T-109).
    **One partner record per batch:** a write to the other person's space is always its own batch (the record + its
    history entry), which keeps every batch within the rules' 20-call limit (3.5).
12. **Kinds added later are shared by default too:** at every sign-in `data/sharing.js` creates any missing share doc
    at the person's default for new kinds (`edit`, or `none` after "Stop sharing everything"; stored in
    `settings/sharing.newKindsDefault`). Without this, a new kind would be private (missing doc = Not shared).
13. **Offline-safe one-per-day records:** records with a fixed id (a day's water, check-in, skin ticks, block ticks,
    a plan doc) are written with `set(…, {merge: true})` and field-level changes, so two devices that both
    "create" the same day offline merge instead of losing a write (3.6).

### 3.2 Household model

```
users/{uid}                              { displayName, color, householdId }   created by a function; the person edits name/colour
users/{uid}/{kind}/{id}                  the person's records (kinds in 3.3)    the person; the partner per share level
users/{uid}/shares/{kind}                { owner, level: 'none'|'view'|'edit' } the person writes; the partner reads
users/{uid}/changes/{changeId}           edit history (append-only, 30 days)    the partner appends with each edit; the person reads
users/{uid}/inbox/{messageId}            "served to you", hand-overs, notes      the partner creates; the person reads and clears
users/{uid}/pushSubscriptions/{subId}    one per device and door                the person only (never shareable)

households/{hid}                         { name, createdAt }                    members read; Cloud Functions write
households/{hid}/members/{uid}           { uid, displayName, color, joinedAt }  members read; Cloud Functions write
households/{hid}/people/{personId}       { name, color } (no login)             members read; Cloud Functions write
households/{hid}/{kind}/{id}             household records (kinds in 3.3)       members read and write
invites/{codeHash}                       { hid, createdBy, expiresAt, usedBy }  Cloud Functions only (no client access)
```

- **Membership** is the `members/{uid}` subcollection (SECURITY.md). The rules deny **every** client write to it,
  to the household doc, to `people`, to `invites` and to `users/{uid}.householdId`. All changes go through Cloud
  Functions (admin SDK), see 3.2.1.
- **"Partner"** means: another signed-in uid that is a member of the same household as the data's owner. The rules
  check both memberships, so a share can never reach a stranger, even one who writes a household id into their own
  data (3.5).
- **Share settings**: one doc per kind, `users/{uid}/shares/{kind}`. **A missing doc counts as "Not shared"** (the
  rules fail closed). The default "Can view and edit" is made real by **writing a share doc for every shareable kind
  at `edit`** when the person joins (the join function, and the migration in 4.1), and by `data/sharing.js` creating
  any missing ones at sign-in (principle 12). The partner can read your share
  docs, so their app knows what you share with them and can grey out or hide controls (T-113).
- **Household records** have `owner: null` (both) or a household person id. A record that belongs to one person goes
  in that person's space instead, where the share level decides what the partner may do. This keeps one rule for
  each place: household = both edit; personal = owner + share level.
- **Two-person views** (Calendar, Cook together, side-by-side Training, Pledge) open one listener on your space and
  one on the partner's, each only if the level allows it. The same applies to the partner's streak in Training
  (TRN-027/222: their `workouts`, `checkins`), the Recent ticks feed (WID-114: their completion records) and the
  Training backup of both people (TRN-210: only the kinds they share); a kind at "Not shared" is simply left out.

#### 3.2.1 Household setup through Cloud Functions (T-110)

In-app invite, join and leave are **callable Cloud Functions** (App Check enforced, Firebase ID token verified,
SECURITY §4.5). They use the admin SDK, so the rules can keep denying all client writes to membership.

| Function | Who may call | What it does | Checks |
|---|---|---|---|
| `onUserCreated` (auth trigger) | Firebase Auth | Creates `users/{uid}` `{displayName, color, householdId: ''}` | — |
| `createHousehold` | a signed-in user with no household | Creates `households/{hid}`, `members/{uid}`, sets `householdId`, writes the default share docs | caller has no household |
| `createInvite` | a member | Makes a random 8-character code, stores only its **hash** in `invites/{hash}` with `hid, createdBy, expiresAt` (24 h), returns the code (shown as text, link or QR) | max 5 invites per member per day; max 2 members per household; old unused invites of that member are revoked |
| `joinHousehold(code)` | a signed-in user with no household | In one transaction: finds `invites/{hash(code)}`, checks not expired and not used, sets `usedBy`, adds `members/{uid}`, sets `householdId`, writes the default share docs (`edit` for every shareable kind) | max 5 failed tries per uid per hour, then 1 h lock; code single-use; household not full |
| `leaveHousehold` | a member | Removes `members/{uid}`, clears `householdId`. The person's own data stays theirs; the partner loses access at once (the rules check membership) | confirm in the app; the household is deleted when its last member leaves (after export) |
| `removeMember(uid)` | the other member | Same as leave, for the other person | confirm twice; logged |
| `addPerson` / `renamePerson` / `removePerson` | a member | Manages `people/{personId}` (the Chores member without a login) | name length; max 10 people |

Rate limits are counters in an admin-only collection (`limits/{uid}`), not visible to clients. Logs never contain
codes. For the migration, the same functions (or the admin script with the same code) set up the existing two people (4.1).

#### 3.2.2 Replacing the profile pickers: "view the other person"

Today 14 places start with a profile picker (who am I): the 8 app pickers above plus Budget, Chores, Clock, the Hub's "Who's here?" and its switch, and the Calendar widget (all in the table). With two logins, **who you are comes from the login**, so the
picker becomes a **"Me / {partner}" switch** in the app header, shown **only if the partner shares that app's main
kind** with you. What you see and can do in the partner's view follows their level for each kind on the screen:
`view` = read-only (edit controls hidden or greyed, T-113), `edit` = the same controls as in your own view, with your
writes stamped and logged in their history. The choice is remembered per device and door (localStorage), like today.

| Feature | Today | New | Shown when the partner shares | Kinds used in the partner's view |
|---|---|---|---|---|
| DIET-001 | Switch between the two people's plans and data | Me / partner switch | `meals` or `diary` | `meals`, `recipes`, `diary`, `goals`, `body` + `checkins` (energy maths) |
| TRN-001 | Who's training? | Me / partner switch | `workouts` | `workouts`, `cardio`, `checkins`, `trainingPlan`, `body`, `water` |
| SKN-001 | Whose skin plan? | Me / partner switch | `skinDone` | `skinDone`, `skinPlan`, `skinProducts`, `skinCheckins`, `skinTracking`, `skinReviews` |
| SCH-001 | Who's checking their schedule? | Me / partner switch | `routines` | `routines`, `blockDone`, `scheduleCategories`, `events`, `tasks` |
| TODO-001 | Whose list? | Me / partner switch (the shared household list is always visible) | `tasks` | `tasks`, `taskLists`, `notes` |
| CAL-001 | Whose calendar? | Me / partner / both switch | `events` or `routines` | `events`, `routines`, `blockDone`, `tasks` |
| CHK-001 | Switch between the two people's private lists | Me / partner switch (shared lists always visible) | `lists` | `lists` |
| PLG-001 | Switch between the two people's pledges | Me / partner switch | `pledges` | `pledges` + the kinds each pledge tracks |
| BUD-001 | Choose whose budget | Me / partner switch for the personal budget; the household budget is always visible to both | `transactions` | the personal budget kinds (`transactions`, `budgetCategories`, `bills`, `recurring`, `debts`, `accounts`, `investments`, `incomeSources`, `taxReturns`) |
| CHR-001 | Say who you are in the household | **No switch needed**: "who am I" is the login. Chores are household data, so both always see and record them; the "done by" chooser still offers you, the partner and the household person without a login (`choreLog.by`) | — (household) | `chores`, `choreLog` |
| CLK-002 | Who is using the Clock | Me / partner switch | `alarms` or `focusSessions` | `alarms`, `focusSessions` (timers, stopwatch, world cities and focus goal are `settings`: device preferences, never shown to the partner) |
| HUB-003 | Choose who is here (Hub "Who's here?") | **No picker needed**: "who am I" is the login (each icon signs in once). Apps that read the active profile (INT-060) read the signed-in uid instead | — | — |
| HUB-004 | Switch profile without signing out (Hub sidebar / app frame) | Becomes the **Me / partner switch on Today**: widgets show the partner's data where they share it (read-only or editable per kind, as above). Switching to the other *account* is "Sign out" (each icon signs in once, MEMORY) | the kind of each widget | per widget, the kinds in the rows above |
| WID-056 | Choose whose calendar to see on the laptop board and add an event | Me / partner / both chooser on the Calendar widget; "add" creates in your events, in the partner's (needs their `events` at edit) or a shared household event | `events` or `routines` | `events`, `routines`, `blockDone`, `tasks` |

**Hand a task to the other person (TODO-063):**

1. Partner's `tasks` at **edit** (the default): the task is created **in the partner's own tasks**, `createdBy` = you
   (the app shows "Handed over by {you}"), with a history entry and an **inbox** message (`type: 'handoff'`) so they
   see it straight away. "Who ticked it" = `doneBy` + `updatedBy`.
2. Otherwise: the task is created in the **household** tasks with `assignees: [partner]` ("for you"), plus the same
   inbox message.

### 3.3 Collections and record shapes

**Where**: `U` = personal (`users/{uid}/…`), `H` = household (`households/{hid}/…`). **Share**: `S` = follows the
owner's share level (3.4); `never` = never shareable; `—` = household (both always). The five common fields (and
`deleted`) are on every record and left out. In `U`, `owner` = the uid; in `H`, `owner` = `null` unless stated.
Ids are random unless shown; deterministic ids make "one per day" records safe against double-creation.

#### Training, body, water

| Kind | Where | Share | Id | Fields | Replaces |
|---|---|---|---|---|---|
| `workouts` | U | S | `{date}_{mode}_{dayKey}` | `date, mode, dayKey, exercises:{exerciseId:{name, unit, order, sets:[{weight, reps, effort}]}}, sessions:[{startedAt, durationSec}], durationSec, warmup?` | `workoutLogs`, `meta/warmups` |
| `cardio` | U | S | random | `date, machine, durationMin, speed, incline, segments[], distance, elevation, activeCal, totalCal, avgHr, avgPace, effort, notes` | `cardioLogs` (one per session) |
| `checkins` | U | S | `{date}` | `date, weightKg, waistCm, sleep, energy, hunger, knee, steps, period, notes, habits{key:bool}` (adherence computed) | `dailyLogs` (without water) |
| `water` | U | S | `{date}` | `date, goalMl, sips:[{id, ml, at, planId?, src}], plan:[{id, time, ml, remind, skipped}]` | Hub `water`, `dailyLogs.water`, `waterDeducted` |
| `trainingPlan` | U | S | `main` | `workoutOverrides{date:dayKey}, exerciseRemovals, exerciseOrder, exerciseUnits, customExercises, startOverride` | `meta/*` |
| `body` | U | S | `main` | `heightCm, birthdate, sex, activityLevel` (used by Training and Diet energy maths) | `profiles/{p}` root |
| `waterPlan` | U | S | `main` | `unit, defaultGoal, template, repeat` | Hub `water` settings |

Exercises are a map keyed by exercise id, so saving one exercise is a field update, not a rewrite. Training's
check-in, Pledge and Insights read the day's water total from `water` (no copy).

#### Diet

| Kind | Where | Share | Fields | Replaces |
|---|---|---|---|---|
| `foods` | H | — | `name, basis, unit, density?, nutrients{calories, protein, carbs, fat, fiber, …}, productId?` | `state.foods` |
| `recipes` (shared, pot) | H | — | `name, servings, method, items:[{foodId, qty, unit}], pot?:{cookedG, days, perDay, split:{uidOrPersonId: percent}}` | shared and pot `state.recipes` |
| `recipes` (personal) | U | S | same fields | personal `state.recipes` |
| `meals` (plan) | U | S | `slot, name, time, icon, recipeIds[], rule, blockIds[]` | `state.meals` |
| `diary` | U | S | `date, mealId?, recipeId?, name, detail, icon, servings, recipeServings, nutrition{…} (snapshot, on purpose), status, note, consumption:[{foodId, qty, unit}], cookedFor?` | `state.diary` |
| `goals` | U | S | id `nutrition`: `calories, protein, carbs, fat, …` | `state.profiles[].goals`, `meta/dietTargetsOverride` |
| `private` | U | never | id `aiKey`: `{key}` | `apps/nourish-diet-v2/data/aiKey` |

**Cook together** (DIET-064/065, T-114): with the partner's `meals` and `diary` at "edit" (the default), Cook together
adds or removes recipes in the partner's meal, creates a missing meal for them, and logs the served plate straight
into their diary, stamped with your uid. With "view" it shows their plan read-only and offers a "served to you"
prompt the partner accepts on their own device. The pot split is stored on the recipe as percentages, so it works
even if `goals` is not shared. Screen state (`selectedDate` etc.) moves to the device.

**Cook together, step by step** (one partner record per batch, 3.5):

| Batch | Contents | Space |
|---|---|---|
| 1 | Your own diary entry (+ your meal change, if any) | yours (0 rule calls) |
| 2 | The partner's diary entry + its history entry (entry id `{actionId}_diary_{docId}`) | partner's (11 calls) |
| 3 | The partner's meal change + its history entry (only if their meal changes) | partner's (11 calls) |
| 4… | Pantry use: for each product, a `pantry` increment + a `pantryMoves` record with id **`{diaryId}_{productId}`**, so a resend can't take stock out twice. **At most 10 product pairs per batch**; a plate with more products is sent as several pantry batches | household (2 calls per pair) |

All ids in an action are **deterministic** (`actionId` is made once, on the cook's device, and kept in the pending
list until the action is done), so any batch can be resent safely.

Batches are sent in that order. Offline, Firestore queues them and sends them in order when back online. If a
batch is **rejected** (not just delayed):

- *Transient error* (network, quota): `data/` retries with back-off, up to 3 times; ids are deterministic, so a retry
  never duplicates a record.
- *Permission denied*: this can mean "the partner lowered their level" **or** "this batch was already applied and
  is being resent" (a fixed-id create that already exists becomes an update with new creation stamps, which the rules
  deny). `data/` tells them apart with the decision table in 3.5 ("Resend or refusal?"). Only a real refusal falls
  back to the **inbox**: the same plate as a message with id **`{diaryId}_served`** (`type: 'served'`, plate in
  `payload`), so the partner can accept it, and a short notice for the cook. Your own entry (batch 1) and the pantry
  batches stay as they are.
- *Still failing after retries*: the step is kept in a local "pending" list (per device), shown as "Not saved yet,
  retry" in Cook together until it succeeds or the cook removes it (C-3: never fails silently).

The same pattern (own batch, then one batch per partner record, inbox on refusal) is used for a task handed over
(TODO-063) and a meeting created for the partner (CAL-052).

#### Grocery and pantry (household)

| Kind | Id | Fields | Replaces |
|---|---|---|---|
| `products` | stable product id | `name, store, note, price, link, category:'food'/'household'/'skin', purchaseUnit, purchaseQty, servingUnit, servingSize, macros{}` | `PRODUCTS` in Grocery and Diet code, `modernState.products` |
| `pantry` | productId | `onHand, status, location, expiry, lastPurchased` | `modernState.inventory`, `inventory`, Diet `purchases/pantry/pantryUsage` |
| `pantryMoves` | `{sourceId}_{productId}`, where `sourceId` names **one event**, not a day or week (a diary entry `{diaryId}`, a drink `{sipId}`, a skin tick `{date}_{stepId}`, a bought line `{shopLineId}`), so two real moves never share an id; manual moves: random | `productId, delta (+ bought, − used), reason:'meal'/'water'/'skin'/'manual'/'trip', sourceKind, sourceId, date` (kept 60 days) | `stockLog`, `waterDeducted`, `pantryUsage` |
| `shopWeeks` | week number | `startDate, completed, completedAt, planned, actual, budget` | `weeks{n}` header, `history[]` |
| `shopLines` | random | `week, productId?, name?, store?, plannedQty, purchasedQty, unitPrice, actualPrice, carriedQty, dismissedQty, substitute?, source, boughtAt?` | `weeks{n}.items`, `purchaseLog[]` |
| `settings` | `grocery`, `theme` | grocery: `startDate, activeWeek, weeklyBudget, catalogVersion`; theme: `accents{app: colour}` | `modernState` settings, `theme-accents` |

`pantry.onHand` changes **only** with `FieldValue.increment(delta)`, in the same batch as its `pantryMoves` record,
so Diet, Skin, water and Grocery can change stock at the same time without losing a change. A move made from a
personal record (a meal eaten, water drunk) stores only `sourceKind` + `sourceId`, never what was eaten.

#### Chores (household)

| Kind | Fields | Replaces |
|---|---|---|
| `chores` | `name, category, estimatedMinutes, instructions, supplies, freq:{type, every, days[], startDate, dueTime}, dueOverride, assignedTo:[uid/personId], rotation:{on, members:[…], index}, snoozedUntil, passedBy, blockRefs:[{uid, blockId}], lastDoneAt (cache)` | `apps/chores/data/chores`, `schedule-profiles/{P}/data/chores` |
| `choreLog` | `choreId, date, kind:'done'/'pass'/'snooze', by:[uid/personId], rating, notes, to?, reason?` (who recorded it = `createdBy`) | `apps/chores/data/history`, `schedule-profiles/{P}/data/choreLog` |

Marking done = one batch: a new `choreLog` record + the chore's `lastDoneAt` / rotation. Schedule shows the block as
done by reading `choreLog`.

#### Schedule, events, calendar

| Kind | Where | Share | Id | Fields | Replaces |
|---|---|---|---|---|---|
| `routines` | U | S | `{weekday}` | `weekday, blocks:[{id, start, end, activity, categoryId, link?:{app, url}}], variants?:{rule:'weekParity', a:[…], b:[…]}` | `dayTemplates` |
| `blockDone` | U | S | `{date}_{blockId}` | `date, blockId, done, source:'manual'/'auto:gym'/'auto:meals'/…, at, moveTo?, moveStart?, moveEnd?, moves?, skipped?` (moved today to another start/end; `moves` counts moves; `skipped` set when the block is skipped for the day) | `templateLog` |
| `scheduleCategories` | U | S | `main` | categories and colours | `categories` |
| `events` (personal) | U | S | random | `title, start:{date, time}, end:{date, time}, repeat:{freq, interval, weekdays[], until}, location, notes, color, remindMinutes[], link, source` | personal `events` |
| `events` (shared) | H | — | random | same + `attendees:[uid]` | shared `events` (one record, no mirror copies) |
| `occasions` | H | — | random | `name, month, day, categoryId, circle:'close'/'other'` | Calendar `reminders`, `birthdays` |
| `occasionCategories` | H | — | random | `name, icon` | `reminderCategories` |

**Calendar's meeting dialog** (CAL-052): choosing the other person as owner creates the meeting in *their* `events`
(needs their `events` at "edit"); marking it shared creates one household event with both attendees.

#### Tasks, notes, checklists

| Kind | Where | Share | Fields | Replaces |
|---|---|---|---|---|
| `tasks` (shared) | H | — | `title, listId, assignees:[uid], due, dueTime, startDate, repeat:{freq, every}, priority, tags[], est, dependsOn[], subtasks:[{id, title, done}], blockRefs:[{uid, blockId}], link, notes, done, doneAt, doneBy, spawnedFrom?, order, remindMinutes?` | `todo-shared/tasks` |
| `tasks` (personal) | U | S | same fields | `todo-profiles/{P}/tasks` |
| `taskLists` | H (shared) / U (personal) | — / S | `name, color` | built-in + `lists` |
| `taskTemplates` | U | never | template fields | `templates` |
| `notes` (sticky) | U | S | `text, color, pin` | `stickyNotes` |
| `lists` (checklists) | H (shared) / U (personal) | — / S | `title, items:[{id, text, parent, done, assignee (uid)}] (≤ 150), due, hidden, template, archived` | `apps/checklist/data/state` |

#### Skin (personal)

| Kind | Share | Id | Fields | Replaces |
|---|---|---|---|---|
| `skinDone` | S | `{date}` | `date, steps:{stepId:{done, at, productId?, amount?}}` | `stepLog`, `usageLedger` |
| `skinProducts` | S | random | `name, productId? (Grocery), capacity, remaining, refills, lastBought` | `productState`, `shoppingLog` |
| `skinCheckins` | S | random | `date, kind:'pimples'/'photo', value?, photoPath?` | `checkins` |
| `skinTracking` | S | `{date}` | `date, fields{…}, reactions[]` | `trackingLog` |
| `skinReviews` | S | `{kind}_{period}` | `kind:'week'/'month', period, text / results, score, note` | `weeklyReviews`, `monthReviews` |
| `skinPlan` | S | `main` | `programStart, milestones{}, sectionBlocks:{sectionKey:[blockId]}` | `programStart`, `milestoneLog`, `blockLinks` |

Step ids come from the plan (each step in `skin-plan.js` gets an id), not from its position. "Send to Grocery" adds a
household `shopLines` record with the product id only.

#### Budget

Same kinds in both places: `transactions` `{amount, type, categoryId, date, note, paidBy (uid/personId), split:{method, owed}, settled, billId?, recurId?}`,
`budgetCategories` `{kind:'expense'/'income', name, budget, color}`, `bills`, `recurring`, `debts`, `accounts`,
`investments`, `incomeSources`, `taxReturns` (today's fields, one record per item). **Household budget**: `H`.
**Personal budget**: `U`, shared per kind like everything else (default "edit"; each person may lower it).
Budget preferences: `U/settings/budget` (never shared).

#### Pledge, clock, hub, automations (personal)

| Kind | Share | Id | Fields | Replaces |
|---|---|---|---|---|
| `pledges` | never | random | `title, why, kind, mode, src:{type, refKind, refId, min, target}, days[], start, perWeek, misses, prize:{name, url, imagePath}, log{date:1/0}, claimed` | `apps/pledge-v3/data/state` |
| `pledgeProofs` | never | fixed (`{pledgeId}_{date}`) | `pledge, date, img` (a JPEG data URL, 70,000 characters at most); the last 7 days only, older ones hard-deleted by the app (security review M4) | `proofs{date}` inside the pledge, moved out on load |
| `pledgeProofShares` | named reader | fixed (the pledge id) | `referee, pledge, date, img`: the newest proof of the last 7 days, read only by the referee it names (security review M3) | — |
| `alarms` | S | random | `time, label, days[], sound, on, tz` | Clock `alarms` |
| `focusSessions` | S | random | `startedAt, minutes, task, source:'clock'/'schedule'` | `focusSessions` |
| `dailyScores` | S | `{date}` | Insights score cache, recomputable | `overallLog` |
| `settings` | never | `clock`, `appearance`, `hub`, `notifications`, `budget`, `sharing`, `device` | clock: `timers[], stopwatch{}, worldCities[], focusGoal, history[≤200]`; appearance: `mode, wallpaper:{id, imagePath?}, glass`; hub: `icons, weather, insightPrefs, banner` | Clock docs, `appearance`, `icons`, `weather`, `insightPrefs`, `bannerTheme` |
| `layouts` | never | `compact`/`medium`/`expanded`/`large` | `widgets:[{id, type, size:'S'/'M'/'L', col, row, settings}]` | `apps/hub/data/widgets` |
| `photos` | never | random | `widgetId, imagePath, order, caption` (image in Firebase Storage) | `photos` (data URLs) |
| `automations` | never | `rules` | `rules{id:{on, …params}}` | `linkState.rules` |
| `proposals` | never | random | `ruleId, proposalId, ref, text, data, at, state:'open'/'accepted'/'dismissed'/'expired', chain?` (an Ask me rule's suggestion waiting for a tap; engines/automations) | — |
| `automationRuns` | never | random | `ruleId, runId, chain, at, text, token, undone?` (one row per automatic action; the Undo token and the daily cap read it; engines/automations) | — |
| `reminders` | never | random | see 3.7 | Hub `reminders` |
| `pushSubscriptions` | never | random | see 3.7 | — |
| `changes` | never (owner only) | random | `kind, docId, op:'create'/'update'/'softDelete'/'undo', before:{field: old value} (≤ 60 fields), after?, note?` (who/when = stamps) | — (new, T-112) |
| `inbox` | never (owner only) | random | `from (uid), type:'served'/'handoff'/'note', status:'new'/'seen'/'accepted'/'declined', refKind?, refId?, payload{…}` | — (new, T-114, TODO-063) |

`settings` holds **only** sign-in, device and app-preference data: clock timers/stopwatch/world cities/focus goal/
history, appearance and wallpaper, Hub icons/weather/Insights preferences, notification preferences, Budget
preferences, sharing defaults. Anything another person's view needs lives in a shareable kind instead
(`trainingPlan`, `body`, `waterPlan`, `skinPlan`, `goals`).

**The tick log is retired.** Each completion record (`blockDone`, `choreLog`, task `doneAt`, `skinDone`, diary
`status`, pledge `log`) already holds who and when, so it *is* the history.

**Images** (pledge prizes, photo widget, wallpaper, skin photos) move to **Firebase Storage** under `users/{uid}/…` or
`households/{hid}/…`. Storage rules mirror the Firestore ones (images only, max 5 MB per file; personal images are
not shareable). Documents keep only the path.

### 3.4 Sharing spec (T-107)

**Levels** (one per kind, per person, in Settings → Sharing, T-111):

| Level | The partner can | The partner can't |
|---|---|---|
| **Not shared** (`none`, or no share doc) | nothing: the kind is hidden from them | read, add, change, delete, tick |
| **Can view** (`view`) | see every record of that kind, live | add, change, delete, tick |
| **Can view and edit** (`edit`, **default**) | see, add, change, delete (soft) and tick records of that kind. Their writes are stamped with their uid, and each one adds an entry to your edit history; `owner` stays you | change `owner` or the original `createdBy` / `createdAt` (except a one-per-day record's late create, 3.5); hard-delete; change your share settings; read your history or inbox |

You always have full access to your own data, whatever your levels. Share settings themselves: only you change yours;
the partner can read them.

**What each level means, per kind:**

| Kind | Can view | Can view and edit (adds to view) |
|---|---|---|
| `workouts`, `cardio` | See their sessions, sets, PRs, streaks; side-by-side Training; Pledge checks | Log or fix a set or session for them; delete one |
| `checkins` | See weight, sleep, steps, habits trends | Fill in or correct a day's check-in |
| `trainingPlan` | See their week as planned (overrides, custom exercises, order, units) in their Training view | Swap a day, add or remove an exercise, reorder, change a unit |
| `body` | Their energy numbers in Training and Diet work (BMR needs body stats) | Correct height, birth date, sex, activity level |
| `waterPlan` | See their goal and planned drinks | Change their goal or drink plan |
| `skinPlan` | See their programme week, milestones and which blocks the routine sits in | Move the start date, tick a milestone, attach a section to a block |
| `water` | See their water today and history | Add or undo a drink for them; tick a planned drink |
| `diary` | See what they ate and their totals | **Cook together logs their plate**; mark a meal eaten/skipped; remove an entry |
| `goals` | See their nutrition targets | Change their targets |
| `recipes` (personal), `meals` | See their recipes and meal plan (Cook together side by side) | Add/remove recipes in their meal; create a missing meal (DIET-064/065) |
| `routines`, `scheduleCategories` | See their day in Calendar and Today | Edit their blocks and categories |
| `blockDone` | See which of their blocks are ticked | Tick or untick their blocks |
| `events` (personal) | See their meetings in Calendar | Create a meeting for them (CAL-052), move or delete one |
| `tasks`, `taskLists` (personal) | See their tasks in Calendar and Today | Add, tick, edit or delete their tasks |
| `notes`, `lists` (personal) | See their sticky notes and lists | Edit, tick items, delete |
| `skinDone`, `skinProducts`, `skinCheckins`, `skinTracking`, `skinReviews` | See their routine progress and products | Tick a step, update a product, add a check-in |
| `focusSessions`, `alarms` | See their focus time and alarms | Add a session, switch an alarm on/off |
| `pledgeShares` | See what the owner chose to share of a pledge (status, streak, "A pledge" unless names are on) | Answer an invitation or a claim (the reply fields only; the owner's app applies them) |
| Budget kinds (personal) | See their personal spending, bills, accounts | Add or fix a transaction or bill for them |
| `dailyScores` | See their Insights score | (recomputed by the app; editing it has no lasting effect) |

**Never shareable** (always private, whatever the setting): `private` (AI key), `pushSubscriptions`, `reminders`,
`settings` (sign-in, device and app preferences only), `layouts`, `photos`, `automations`, `taskTemplates`, and the
owner-only stores `changes` and `inbox` (the partner may *append* to them, never read). Household kinds have no
levels: both members always see and edit them.

**Edit history and undo (T-112):** every partner create, change or soft delete is written in one batch with a
`changes` entry in the owner's space (`kind, docId, op, before` = the old values of the changed fields, written by the partner's app: the rules check its size, not its values). The rules
check both directions: the partner's record write is refused unless its new `lastChangeId` names an entry that is
**created in this same request** (it did not exist before, and its `createdAt` is this request's time), by the same
person, for the same kind and record; and a partner's history entry is refused unless the record it names ends the
batch with `lastChangeId` = that entry **and was written in this request** (`updatedAt` = this request's time). An older entry can't be reused, and an entry can't be written on its own. The owner sees "changed by {partner}, {time}" on the record and in a History list,
and **Undo** writes `before` back (an owner write) plus an `undo` entry. Entries can't be changed; the owner can
delete them; a scheduled function purges entries older than **30 days**. Size: `before` is capped at 60 fields, and
large values (long notes) are stored as "changed" without the old text.

**Inbox (T-114, TODO-063):** `users/{uid}/inbox/{id}` is where the partner leaves something for you: a Cook together
plate when your diary isn't at edit (`type: 'served'`, with the plate in `payload`; **Accept** logs it to your own
diary), a task handed over (`handoff`), or a short note. Only a household member can create a message, always with
`from` = themselves and `status: 'new'`; only you read it, mark it (`seen` / `accepted` / `declined`) or delete it.
Messages older than 30 days are purged. Push for new messages goes through the reminders function (3.7).

**Defaults and changes:**

- The join function and the migration write a share doc **at `edit` for every shareable kind**, for both people.
- **Kinds added later:** at sign-in, `data/sharing.js` compares the list of shareable kinds with the person's share
  docs and creates the missing ones at their new-kinds default (`edit`, or `none` after "Stop sharing everything").
  Two devices may do this at the same moment: if a create is denied because the doc now exists (the other device
  won), `data/sharing.js` reads it (your own doc, always readable) and treats it as done, keeping whatever level is
  stored.
- Lowering a level applies at once: the rules check the share doc on every request, and the partner's app listens to
  your share docs and hides or greys out controls without a reload (T-113). Raising it works the same way.
- "Stop sharing everything" sets every share doc to `none` in one batch. Share docs **can't be deleted** (not even by
  the owner): a missing doc would be re-created at the default at the next sign-in, so "not shared" is always `none`.
- When a level drops to `none`, the partner's open listeners on that kind get a permission error; `data/sharing.js`
  ends them quietly and the screen drops the partner's column (no error shown to the user, C-3 still logs it).

### 3.5 Security rules and tests (T-108)

Full text: **[`tools/data/firestore.rules`](../tools/data/firestore.rules)** (draft, not deployed). Tests:
**[`tools/data/rules.emulator.js`](../tools/data/rules.emulator.js)**. The K-1 change is written into
[SECURITY.md §4.3](SECURITY.md) and the same text is in [RULES.md](RULES.md) K-1 (amended 2026-12-13).

| Area | Read | Create | Update | Delete |
|---|---|---|---|---|
| `users/{uid}` (exception 1) | self | function only | self; `householdId` can't change; only `displayName, color, householdId` | function only |
| `users/{uid}/**` (incl. **old-model data**) | self | — | — | — |
| `users/{uid}/shares/{kind}` | self, partner | self, shareable kind, `level` ∈ none/view/edit, `owner == uid`, stamped | same | nobody (set `none`) |
| `users/{uid}/{kind}/{id}` | self; partner if level ∈ view/edit | self, or partner if level = edit **and** a matching `changes` entry is in the same batch; known kind; `owner == uid`; stamped by the writer; ≤ 60 fields | same, `owner` unchanged; day-keyed kinds also accept a "late create" (fresh stamps), and so do the owner's own fixed-id `settings`, `layouts`, `automations` docs | **self only** (partner soft-deletes by update) |
| `users/{uid}/changes/{id}` | self | self; or partner if level = edit for the entry's `kind` **and** the named record ends the batch with `lastChangeId` = this entry; shareable kind; stamped; `before` ≤ 60 fields | nobody (append-only) | self |
| `users/{uid}/inbox/{id}` | self | self or a partner; `from` = caller; `type` ∈ served/handoff/note; `status` = new; stamped | self: only `status` (+ stamps) | self |
| `households/{hid}`, `members/*`, `people/*` (exception 2), `invites/*` | members (invites: nobody) | functions only | functions only | functions only |
| `households/{hid}/{kind}/{id}` | members, household kind | members; `owner` present and `null` / a household person; stamped; ≤ 60 fields | members; `owner` unchanged; stamped (keyed kinds `pantry`, `shopWeeks`, `settings` also accept a late create) | members (owner `null` / person) |

How it works:

- **Partner check** (`isPartnerOf(uid)`): reads `users/{uid}.householdId` and requires **both** the caller and the
  owner to have a `members` doc in that household. A stranger fails even if they write a household id into their own
  data (they can't: `householdId` is admin-set and can't change).
- **Self first:** every personal rule starts with `me() == uid || …`, so the share lookup is skipped when the reader
  is the owner.
- **Share level** is read from `users/{uid}/shares/{kind}`; a missing doc is `none` (fail closed).
- **`owner`** is read with `data.get('owner', 'MISSING')`: a record without it can't be created, and an old one
  without it can't be changed or deleted, so a missing field never errors or opens access.
- **Stamps**: create needs `createdBy == updatedBy == caller` and both times = `request.time`; update needs
  `updatedBy == caller`, `updatedAt == request.time`, unchanged `createdBy` / `createdAt`. That holds for partner
  edits too, so every edit by the other person is attributed to them.
- **Old data is read-only:** writes exist only on `{kind}/{id}` two levels down, for named new kinds; the old paths
  are deeper or use other names. There is no `{document=**}` write rule anywhere (Firestore grants a request if any
  rule allows it, so one would reopen the old tree).
- **History is enforced, not optional:** a partner write must set `lastChangeId` to a new id; that `changes` entry
  must not exist before the request (`exists()` on the old state), must exist after it (`getAfter()`), and must have
  `createdAt == request.time`, `createdBy` = the caller and the same `kind` and record. In the other direction, the
  partner's entry is only accepted if the record named in it has `lastChangeId` = the entry's id after the batch.
- **Late create (offline):** for day-keyed kinds (`workouts, checkins, water, skinDone, skinTracking, skinReviews,
  blockDone, dailyScores, goals, trainingPlan, body, waterPlan, skinPlan, routines, scheduleCategories`), and for the
  **owner's** fixed-id `settings/*`, `layouts/*`, `automations/rules`, an update may carry fresh `createdBy`/`createdAt`
  (= caller, server time) instead of the stored ones. That is what a second device's queued `set(…, {merge: true})` looks like when the
  first device created the record first. The cost is that the record's creation stamp becomes the later writer;
  the content is merged, and partner edits are still in the history. Random-id kinds keep the strict rule.
- Admin scripts and Cloud Functions use the admin SDK (not bound by rules) and are reviewed separately (SECURITY §4.5).
- **Call budget** (Firestore allows 10 `get`/`exists`/`getAfter`/`existsAfter` calls per single-document request
  and **20 per batch or transaction**; Firebase only says some calls "may be cached", so the count below assumes
  **nothing is cached** and every repeated call counts):

  | Rule path | Calls |
  |---|---|
  | Partner **read** of a shared record | 4: share doc `get` (for a missing doc `get` returns null and `.data` on it errors, which denies, so no separate `exists`), owner's user doc, two `members` docs |
  | Partner **record write** (create, update, soft delete, late create) | 6: share doc 1, partner check 3, history entry `getAfter` 1 + `exists` before 1 |
  | Its **history entry** | 5: share doc 1, partner check 3, record `getAfter` 1 |
  | **One partner batch** = one record + its entry | **11** (limit 20) |
  | Partner read of a share doc, or a partner's inbox message | 3: partner check (owner's user doc, two `members` docs) |
  | Household write (`pantry`, `shopLines`, …), **per write** | 1 (`members`), 2 if `owner` is a household person |
  | Owner's own write or read, undo | 0 |

  **Design rule for `data/` modules: one partner record per batch.** Every write to the partner's space is its own
  small batch: the record + its history entry (11 calls). Two partner records in one batch would be 22 calls in the
  worst case, over the limit, so `data/` never does that; your own records and household records go in a separate
  batch. The test "largest allowed partner batch" covers the biggest path (a partner late create of a day record +
  its entry). Cuts made in revision 6: one `get` instead of `exists` + `get` for the share doc, and `getAfter`
  instead of `existsAfter` + `getAfter` (`getAfter` of a missing document returns null and `.data` on it errors, which denies). If S-4 needs it later, custom
  claims can replace the membership lookups.
- **Maximum writes per batch, by rule cost** (the general `data/` rule; worst case, nothing cached):

  | Batch contents | Calls per unit | Max per batch | Larger actions |
  |---|---|---|---|
  | Your own records only | 0 | no fixed count in Firestore (request ≤ 10 MiB); `data/` keeps it to 100 | split by 100 |
  | Household records, `owner: null` (`shopLines`, `chores`, `choreLog`, …) | 1 per write | 20 writes | split by 20 |
  | Household records owned by a household person | 2 per write | 10 writes | split by 10 |
  | Pantry pairs (`pantry` increment + `pantryMoves`) | 2 per pair | **10 pairs** | a big plate or a grocery trip is sent as several batches of ≤ 10 pairs |
  | Partner record + its history entry | 11 | **1 pair** | one batch per partner record |
  | Mixed | — | own records may go with household records (within the household cap); partner pairs always alone | — |

  The tests "largest allowed household batch" (10 pairs) and "largest allowed partner batch" check both caps;
  11 or more pairs are never sent in one batch.
- **Several batches are not atomic.** An action that touches both people (Cook together, hand-over, a meeting created
  for the partner) or many products (a grocery trip) is split into batches, and one can succeed while another fails.
  How the app handles it is in "Cook together, step by step" (3.3, Diet) and in the table below.
- **Resend or refusal?** When a batch is denied, `data/` does not assume the share level changed. It decides like this:

  | Denied write | First check | Result | Then |
  |---|---|---|---|
  | Fixed-id record in **your own** space or the **household** | Read the record by id (always readable to you) | Exists with my `createdBy`/`updatedBy` and the same payload (or `lastChangeId` = my entry id) | **Done** (it was a resend) |
  | | | Exists, written by someone else | Conflict: re-apply my change as a normal update (merge), once |
  | | | Missing | Real error: keep in the pending list, show "Not saved yet, retry" |
  | Partner record (+ entry) | Read the partner record by id | Readable, exists, `lastChangeId` = my entry id | **Done** (resend) |
  | | | Readable but not mine / missing | Their level is now `view`: **inbox fallback** |
  | | | Read denied | Their level is now `none` (or they left): check `households/{hid}/members/{them}`; member → **inbox fallback**; not a member → notice "not in your household any more", drop |
  | Inbox message `{diaryId}_served` (you can't read their inbox) | Only if this is a **resend** (the pending list shows an earlier send with no result); a denial on the first send is a real error (pending list, "Not saved yet") | Resend, both still members | **Done**: the message already exists (deterministic id), the denial was the resend |
  | | | Not members | Notice, drop |
  | Share doc create (`data/sharing.js`) | Read your own share doc | Exists | **Done** (another device created it) |

  Random-id records never hit this case: a resend of a random-id create is not possible, because the id is
  generated once and stored with the pending action.

**Emulator tests** (`tools/data/rules.emulator.js`, 27 tests):

| Test | Checks |
|---|---|
| edit level | partner reads (doc and list), adds, changes and soft-deletes, each with a history entry; hard delete denied |
| edit level, no history | no entry, entry not linked, entry for another record or kind, reused entry id, and **pointing at an older entry without logging** (`old1` + no log): all denied |
| history entry without a record write | a partner entry alone, or for a record that doesn't exist, denied; entry + record in one batch allowed |
| re-created deleted entry | a record still points at a deleted entry id; re-creating that entry on its own (record not written in this request) is denied |
| largest partner batch | one partner late create of a day record + its entry (the most expensive rule path, 11 calls) is allowed |
| largest household batch | 10 product pairs (`pantry` increment + `pantryMoves` `{diaryId}_{productId}`, 20 calls) allowed; resending one move is denied (treated as done by `data/`) |
| inbox resend | a second create of `{diaryId}_served` is denied harmlessly (treated as done) |
| edit level, bad writes | owner set to the partner, forged `createdBy`, owner change, rewritten `createdBy`: denied |
| Cook together | partner logs into the diary at edit; a "served to you" inbox message |
| view level | partner reads; writes denied even with a history entry; can't log history for a view-only kind |
| none / no share doc | reads and writes denied |
| plan data | `trainingPlan` readable and editable at edit (P-1 data the partner's view needs) |
| owner | full access whatever the levels, no history needed; `owner` must be self; unknown kinds denied |
| lowering a level | `edit` → `view` stops writes, `view` → `none` stops reads, at once |
| non-member | can't read, edit or send to the inbox, even claiming the household; members can't read a stranger's data |
| never-shareable | no share doc for `settings` or `private`; partner can't read settings, the AI key or push subscriptions, or write task templates |
| share docs, new kinds | partner reads them; can't write them; invalid level denied; the owner (T-109 at sign-in) creates a missing one at edit and access follows; nobody can delete one |
| history | owner reads and deletes; partner can't read or delete; entries can't be changed; owner logs an undo; no entries for never-shareable kinds |
| inbox | partner creates (hand-over, TODO-063); forged sender or unknown type denied; partner can't read, mark or delete; owner reads, marks (status only) and deletes; inbox not shareable |
| day records offline | a second create of the same day is accepted as a late create and merged (also `skinReviews`); not for random-id kinds; owner still can't change |
| fixed-id private docs offline | the owner's `settings/*` and `layouts/*` accept a late create; the partner can't; `private` doesn't |
| user doc | self updates name only; `householdId` and new fields denied; partner can't read; no client create |
| invites and membership | no client read or write of `invites`, `members`, `people` or the household doc |
| household read | members read; non-member and signed-out denied |
| household owner | `null` / person allowed (incl. a shared task assigned to the partner); a member's uid, missing or unknown owner denied; owner can't change; record without owner read-only; non-household kinds denied |
| household stamps | missing, forged, client-time stamps denied; > 60 fields denied; late create only for keyed kinds (pantry) |
| old-model data | owner can read, nobody can write, partner can't read |

**Not run yet:** this sandbox can't download the Firestore emulator. The security engineer or verifier must run
them (command at the top of the file) before the rules are accepted.

### 3.6 How live sync works

- Each `data/` module opens **one listener per screen** with a narrow query (your diary for today, the shared tasks
  for this week), with `onSnapshot`. For two-person views it opens a second listener on the partner's space, but only
  if their share doc says `view` or `edit`. A change shows up in about a second, with no reload.
- `data/sharing.js` listens to the partner's share docs and to your own, so a level change re-opens or closes those
  listeners live.
- **Persistence on** (persistent cache): the app opens from the local copy first, works offline and queues writes.
- **Delta sync for big, slow lists** (foods, products, recipes, history views): the core cache keeps a local copy and
  listens to `where('updatedAt', '>', lastSeen)`. Only changed records are billed, so an app open stays under the
  S-4 budget of 20 reads. Soft deletes make removals visible to this query.
- **Writes are per record and per field**: `set` for new records, `update({'field': …})` for changes,
  `FieldValue.increment` for counters, `arrayUnion/arrayRemove` for id sets, always with the stamps. Transactions only
  where one action changes two records that must agree. No whole-document read-modify-write, so no lost updates.
  A write to the partner's space is always a batch of exactly one record + its history entry.
- **Conflicts:** last write wins **per field**; `updatedBy` / `updatedAt` show who changed what, and partner edits are
  in the `changes` history (T-112).
- **Offline, one record per day:** a day's `water`, `checkins`, `skinDone`, `blockDone`, a workout (`{date}_{mode}_{day}`)
  and the plan docs have fixed ids. If the phone and the laptop (or two home-screen icons) both start that record
  offline, both queue a create; whichever reaches the server second becomes an **update** of an existing doc. To keep
  that write: (1) these records are always written with `set(data, {merge: true})` and field-level values
  (`arrayUnion` for drinks, `steps.<stepId>` for skin ticks, `exercises.<id>` for a workout), so the second write adds
  to the first instead of replacing it; (2) the rules accept that second write as a **late create** (fresh stamps),
  see 3.5. Records with random ids can't collide, so they keep the strict "createdBy never changes" rule.
  `data/` modules never use a plain `set` without merge on an existing fixed-id record.
- **Who am I** comes from the login, so the profile picker and the `*-last-profile` keys go away.

### 3.7 Push reminders (Blaze + Cloud Function + web push)

Stored data (personal, never shareable):

| Path | Fields |
|---|---|
| `users/{uid}/pushSubscriptions/{subId}` | `owner, endpoint, keys{p256dh, auth}, door ('today', 'diet', …), uaFamily, lastUsedAt, failCount` + stamps. The endpoint is a bearer address: never shown or logged (SECURITY §4.4) |
| `users/{uid}/reminders/{id}` | `owner, fireAt (Timestamp), title, body (short and generic), link, door, sourceKind, sourceId, sourceOwner, repeat?, state:'pending'/'sent'/'done'/'cancelled', sentAt` + stamps |
| `users/{uid}/settings/notifications` | quiet hours, which kinds are on (today's link-engine reminder rules) |

1. Each `data/` module keeps the **next** reminder for its item up to date. Reminders for the **partner** (for
   example a shared event, or a meeting you created in their events) are written **by the Cloud Function** into their
   space, never by your app, since `reminders` is never shareable.
2. A **scheduled Cloud Function** (every minute, no public endpoint) runs
   `collectionGroup('reminders').where('state', '==', 'pending').where('fireAt', '<=', now)`, sends a web push (VAPID
   key in Secret Manager) to that person's subscriptions (matching `door` first, then Today), marks it sent and writes
   the next `fireAt` for repeats. Subscriptions answering 404/410 are deleted, as are a person's subscriptions on sign-out.
3. **Automations move to the server** (bill task, grocery-trip task, birthday tasks, restock, nudges): they work with
   the app closed and run once, not once per open Hub.
4. `sw.js` gets `push` and `notificationclick` handlers.

On iPhone, web push works only for apps added to the Home Screen (iOS 16.4+), and **each icon has its own
subscription**. Lock-screen text stays generic: no weights, amounts or health details. Cost: ~43,000 reads a month for
the per-minute query, inside the free quota; budget alert and `maxInstances` caps as in SECURITY §4.5–4.6.

### 3.8 Alternative: keep one shared login

| | **Household, two logins (chosen)** | **One shared login (old app)** |
|---|---|---|
| Who did it (D-4) | Proven by Firebase, enforced by the rules, including partner edits | Only what the device's profile setting says |
| Profile picker | Gone; sign in = you | Needed in every icon; easy to log as the wrong person |
| Privacy | Per kind, per person: none / view / edit; default view, edit per app (CEO 2026-12-18) | None: both see and change everything |
| Push reminders | Per person, per icon | Both people's reminders on one account |
| Password | Each has their own | Shared |
| Rules | More complex; draft + 27 tests (K-1 amended) | One simple rule |

The owner chose **two logins, one household** (DECISIONS 2026-12-13).

### 3.9 Decisions

**Reconciled with SECURITY.md (safer option taken):**

| # | Topic | Earlier draft | SECURITY.md | Now |
|---|---|---|---|---|
| R-1 | Membership | `members: [uid]` array | `members/{uid}` subcollection | **Subcollection**, admin-written |
| R-2 | Personal data | In the household, both read | Private space + listed shared kinds | **Personal space + per-kind share level** (default view since 2026-12-18; edit per app, see R-9) |
| R-3 | Push subscriptions | `pushSubs` | `pushSubscriptions` | **`pushSubscriptions`**, never shareable |
| R-4 | Stamps | createdAt checked | not checked | **Both checked**, server time |
| R-5 | Delete in household | owner or shared only | any member | **Members**, records with `owner` null / person only |
| R-6 | Document size | no check | ≤ 60 fields | **≤ 60 fields** |
| R-7 | Reminders | household | not specified | **Personal**, never shareable; partner reminders written by the function |
| R-8 | `owner` field | missing on some kinds | not used | **On every record** except the named exceptions; read with `get('owner', …)` |
| R-9 | Default sharing | — | — | **Changed 2026-12-18 (CEO, DECISIONS):** joining a household writes **`view`** share docs for every shareable kind (`functions/sharing/household.js` `writeShares`, `data/sharing-levels.js` `PARTNER_DEFAULT`). **Edit is per app**: the owner's switch (`setPartnerEdit {app, on}`, apps and kinds in `PARTNER_APPS`, same list in `functions/config/sharing.js`) sets that app's kinds to `edit`, and back to `view` (a kind set to `none` stays `none`). Rules unchanged in shape: a partner write needs the owner's share level `edit`; **rules fail closed** (missing share doc = none). Existing two-member households: `migrateR9` (admin) keeps every level and marks all-edit apps as explicit per-app grants (`app`, `grantedVia`); untouched default `edit` docs of people without a partner go to `view`. Tests: `test/rules/security.test.js` (R-9), `functions/test/sharing.test.js`. The per-app switch screen is still to build (integration/shell) |
| R-10 | Who can be a share reader | a `readers` list | — | **Only a member of the owner's household** (both memberships checked); no free-form reader list |
| R-12 | Settings vs plan data | all `settings` never shareable | — | **Split**: `settings` = sign-in/device/app preferences only (never shared); plan data (`trainingPlan`, `body`, `waterPlan`, `skinPlan`) is shareable |
| R-13 | Invite / join / leave | admin script | admin only | **Callable Cloud Functions** with one-time hashed codes (24 h, single use, rate-limited); rules still deny all client membership writes |
| R-14 | Partner deletes | partner may hard-delete at edit | — | **Soft delete only** for the partner (logged, undoable); hard delete is the owner's |
| R-15 | Edit history | last `updatedBy` only | — | **Append-only `changes` log**, enforced by the rules for every partner write, 30-day retention |
| R-16 | Offline day records | strict create/update | — | **Merge writes + late create** for fixed-id kinds only (and the owner's fixed-id private docs) |
| R-17 | History entry freshness | entry only had to exist after the batch | — | Entry must be **new in this request** (`!exists` before, `createdAt == request.time`), and a partner entry must match a record write in the same batch |
| R-18 | Deleting a share doc | owner could delete | — | **Denied**; "not shared" is level `none`, so a deleted doc can't silently come back at the default |
| R-19 | Batch size vs the 20-call limit | Cook together in one batch (up to 32 calls) | — | **One partner record per batch** (11 calls worst case); fewer calls per check; failed partner batches fall back to the inbox |
| R-20 | Entry re-creation | entry checked only against the record's `lastChangeId` | — | The record must also be **written in this request** (`updatedAt == request.time`) |
| R-21 | Household batch size | one pantry batch per plate | — | **≤ 10 product pairs per batch**; pantry move id `{sourceId}_{productId}`; general max-writes-per-batch table |
| R-22 | Permission denied after a resend | always treated as a lowered level | — | **Read back first**; "already written by me" = done; inbox ids deterministic (`{diaryId}_served`) so a resend is harmless |
| R-11 | Owned records in the household | `owner: uid` allowed in household | — | **Not allowed**: a person's records live in their own space under the share level (one rule per place) |

**Owner decisions:**

| # | Question | Answer |
|---|---|---|
| D-OWN-1 | Which kinds each person shares | **Answered:** per kind, by each person, 3 levels; default view for everything shareable, edit per app (R-9, 2026-12-18) |
| D-OWN-2 | Cook together into the partner's diary | **Answered:** yes, directly, when their diary (and meals) are at edit; otherwise a "served to you" prompt |
| D-OWN-3 | Personal budget | **Answered:** each person's choice, same mechanism |
| D-OWN-4 | Routines and block ticks | **Answered:** personal, same mechanism (default edit) |
| D-OWN-5 | Old block ticks may land on a neighbouring block where a day's template was edited (4.4) | **Answered:** acceptable, but avoid it: the conversion matches ticks by block time and name first, position only as a last resort, and reports every tick it had to guess |
| D-OWN-6 | The Chores member without a login | **Answered: remove.** No household person without a login. Simplify in T-102: drop `households/{hid}/people`, `owner` is a uid or null, the 10-write household cap (owner = person) goes away; old chores done by that member convert as 'household' |
| D-OWN-7 | Training phases and the skin plan stay in code for the port? | Open. Proposed: yes (see T-012) |
| D-OWN-8 | Two logins or one | **Answered:** two logins, one household |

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
| 5 | **Accounts and household** | Bhargav keeps his login (uid unchanged). The owner creates Anusha's login in the console (sign-up stays off); `onUserCreated` makes her user doc. The admin script (same code as `createHousehold` / `joinHousehold`, 3.2.1) creates `households/{hid}`, `members/{uidB}`, `members/{uidA}`, `people/{personId}` for the Chores member, sets `users/{uid}` (`displayName, color, householdId`), and writes a **share doc at `edit` for every shareable kind** for both people (the owner's default, 3.4) | Both can sign in; each sees the other's data |
| 6 | **Rules tests** | `tools/data/rules.emulator.js` (27 tests) passes in the emulator; security lead signs | Signed in SIGNOFF.md |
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
| `profiles/{p}` root | U `body/main` | |
| `profiles/{p}/meta/*` | U `trainingPlan/main` | `warmups` go onto the matching workout |
| `profiles/{p}/trash/*` | archive only | |
| Diet `foods` | H `foods` (`owner: null`) | |
| Diet `recipes` | U `recipes` of the person (`profileId`), or H `recipes` for pot / shared ones | pot split written as percentages from today's goals |
| Diet `meals` | U `meals` of the person | `scheduleBlocks{wd,label}` → `blockIds` (match by weekday + text) |
| Diet `diary` | U `diary` of each person | `profileId` → whose space |
| Diet `profiles[].goals`, Training `dietTargetsOverride` | U `goals/nutrition` | the override wins where present |
| Diet `pantry/purchases/pantryUsage/progress/goals/bMenuBackup`, UI keys | archive only | `purchases.remainingQty` compared with Grocery `onHand` (report) |
| Diet `aiKey` | U `private/aiKey` (Bhargav) | K-4 |
| Grocery `products` (+ code `PRODUCTS`) | H `products` | |
| Grocery `modernState.inventory` | H `pantry` | separate `inventory` doc compared, then ignored |
| Grocery `stockLog`, `waterDeducted` | H `pantryMoves` (60 days) | water moves point at the U `water` doc by kind + id |
| Grocery `weeks{}`, `history[]`, `purchaseLog[]` | H `shopWeeks`, `shopLines` | `purchaseLog` checked against `purchasedQty`, then dropped |
| Grocery v1 docs | archive only | |
| Chores `chores` + Schedule `chores` | H `chores` | `links`/`scheduleSync` → `blockRefs:[{uid, blockId}]`; linked Schedule chores merge into the household chore; unlinked ones become chores with `assignedTo` = that person |
| Chores `history` + Schedule `choreLog` | H `choreLog` | `by:"A & B"` split into ids; entries without `choreId` matched by name; a Schedule tick + history entry for the same chore and day become **one** record |
| Chores `people` | H `people/{personId}` (no-login people) + `members` | |
| Schedule `dayTemplates` | U `routines` | each block gets an id; Saturday variants → `variants` |
| Schedule `templateLog` | U `blockDone` | `date:index` → blockId with the current template (4.4) |
| Schedule `events` (both) | U `events` (personal) / H `events` (shared) | mirrored copies deduped by id; `shared` → one H record, `owner: null`, `attendees: [both]`; others to `ownerProfile`'s space |
| Schedule `categories`, `autoConfig` | U `scheduleCategories`, U `automations` | |
| Calendar `reminders`, `reminderCategories` (`birthdays` if no reminders) | H `occasions`, `occasionCategories` | |
| To-Do personal `tasks`, `lists`, `templates`, `stickyNotes` | U `tasks`, `taskLists`, `taskTemplates`, `notes` | `scheduleBlock(s)` → `blockIds` |
| `todo-shared/tasks` | H `tasks` (`owner: null`) | tasks that To-Do flagged as misplaced are reported, not guessed |
| Checklist `state.lists` | H `lists` (shared) / U `lists` (private) | item `a` → uid |
| Skin `stepLog` + `usageLedger` | U `skinDone` | `date:section:index` → stepId with the plan for that date (exact, the plan is date-based) |
| Skin other docs | U `skinProducts`, `skinCheckins`, `skinTracking`, `skinReviews`, `skinPlan/main` | `blockLinks` → blockIds |
| Clock `alarms`, `focusSessions` | U `alarms`, `focusSessions` | alarms also create their next `reminders` record |
| Clock other docs | U `settings/clock` | |
| Budget personal docs | U budget kinds | `who` → ids |
| Budget shared docs | H budget kinds (`owner: null`) | |
| Pledge `pledges` | U `pledges` of the pledge owner | `src.name` (block text) → `refId`; images → Storage |
| Hub `widgets{P}` | U `layouts/*` | current layout copied to every size as a start |
| Hub `appearance`, `icons`, `weather`, `insightPrefs`, `bannerTheme` | U `settings/*` | wallpaper → Storage |
| Hub `photos` | Storage + U `photos` | |
| Hub `theme-accents` | H `settings/theme` (`owner: null`) | `order/hidden/categories` retire with the fake home screen |
| Hub `water` | U `water` + U `waterPlan/main` | one doc per day with any data; `unit, goal, template, repeat` → `waterPlan` |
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
| Every new record | — | has `owner`, `createdBy`, `createdAt`, `updatedBy`, `updatedAt` (0 missing, except the named exceptions) |
| Share docs | — | one per shareable kind per person, all at `edit` |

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
| `tools/data/firestore.rules` | Draft rules for the new model (3.5) |
| `tools/data/rules.emulator.js` | 27 emulator tests for those rules; run command at the top of the file. **Not yet run** (see 3.5) |

---

## 5. Kinds, rules and engines, checked 2026-12-17

Data lead, 2026-12-17. CEO request: "check the database and keep it always updated with what we need". This is the one table of
every data kind: where it lives, which engine owns it, how it is shared, which rules and tests cover it, how long it is kept
and how sensitive it is. **`node tools/check/rules-check.js --only=DATA`** (`tools/check/rc-data.js`) fails when a kind is in
`data/kinds.js` but not in this table (or the other way round), when `firestore.rules` does not list it in the class its
registry row says, or when no rules test covers it. Add the row here **in the same change** as the kind. Structures only: no values (P-9).

Compared: this file (rev 7 and the later notes), `data/kinds.js`, `firestore.rules`, `test/rules/`, `docs/security/ENTITLEMENTS.md`,
`docs/product/sharing-model.md`, `docs/PLAN-DATA.md`, `engines/training` and `engines/diet`. Not measured: the live database
(still not readable from here, see the top of this file); the rules tests have **not been run** (no emulator here; they run in the GitHub job `firestore-rules`).

**Legend.** *Sharing*: `S` follows the person's share level; `never` never shareable; `hh` household (both members, no levels);
`S+hh` / `never+hh` = a personal copy and a household copy. *Rules lists it in* (functions of `firestore.rules`): `S` shareableKind,
`N` neverShareable, `X` specialKind (own match block), `D` dayKind (late create of a one-per-day record), `F` ownerFixedKind,
`Hh` householdKind, `HD` householdDayKind, `C` circleKind. *Tests*: `G` = `test/rules/kinds.test.js`, which reads the registry and
checks one allow and one deny per kind (**not run**); letters = a test file that also names the kind: `p` personal, `g` grants,
`h` household, `c` circles, `f` functions-only. *Owner engine*: `(planned)` = no `engines/<name>/` yet; the engine owns the writes
when it is built. *Sensitivity*: `H` health or fitness data (special-category under GDPR Art. 9, Washington MHMDA), `H+` health that
needs extra care (weight, body, period, birth year, progress photos: opt-in by name when sharing, `sharing-model.md`),
`M` money, `M+` money plus tax identity, `M-low` prices or subscription status (no card data), `T` free text (can hold anything),
`P` habits, places or other people's data, `D` device identifier, `S` secret, `inherits` = copies old values of the kind it records.

**Retention (R-codes).** Soft delete means `deleted: true`; the app never hard-deletes someone else's record.

| Code | What happens |
|---|---|
| R1 | Personal record. Owner soft-deletes; the purge removes soft-deleted records after 30 days (§3.1 point 8; **purge function not built**); owner may hard-delete. The whole `users/{uid}` tree is removed at account deletion (app-store-readiness §5; **`deleteAccount` not built**); backups clear in about 35 days (SECURITY-PLAN §4.10) |
| R2 | Household record. As R1, but at account deletion the partner keeps shared records with the name removed unless the person picks "delete them too" (**CEO decision still open**, app-store-readiness §17 question 1) |
| R3 | Edit history and inbox. Purged after 30 days by a scheduled function (§3.4; **not built**); the owner can delete earlier |
| R4 | Household stock move, kept 60 days (§3.3), then R2 |
| R5 | Device or secret. Deleted when the person signs out that device, switches the feature off, or deletes the account; never in logs |
| R6 | Image file in Firebase Storage. Goes with its record and at account deletion |
| R7 | Share setting. The client can't delete it (a missing doc would be re-created at the default); removed at account deletion |
| R8 | Written by functions inside `users/{uid}`; removed at account deletion |
| R9 | Household shell and member lists, written by functions; the last member out deletes the household (`core/identity`) |
| R10 | Circle space. A closed circle is read-only; content a person created in a shared space is deleted at account deletion (sharing-model §5); circle history 30 days |
| R11 | Entitlement, billing link, block list: kept while the account exists. Anything the law makes us keep (invoices, tax) is **not decided**; the lawyer sets it (health-compliance §5) |
| R12 | Billing event: 400 days, then TTL (ENTITLEMENTS §3.1) |
| R13 | Abuse reports and limit counters: **no retention figure written yet** (open for the Security lead) |
| R14 | Invite: one use, 72 hours, stored as a hash (sharing-model) |

| Kind | Path | Owner engine | Sharing | Rules lists it in | Tests | Retention | Sensitivity |
|---|---|---|---|---|---|---|---|
| `workouts` | `users/{uid}/workouts/{id}` | Training | S | S D | G g h p | R1 | H |
| `cardio` | `users/{uid}/cardio/{id}` | Training | S | S | G p | R1 | H |
| `checkins` | `users/{uid}/checkins/{id}` | Training | S | S D | G g p | R1 | H+ |
| `water` | `users/{uid}/water/{id}` | Water (planned) | S | S D | G g p | R1 | H |
| `trainingPlan` | `users/{uid}/trainingPlan/{id}` | Training | S | S D | G g p | R1 | H |
| `body` | `users/{uid}/body/{id}` | Training | S | S D | G c g p | R1 | H+ |
| `waterPlan` | `users/{uid}/waterPlan/{id}` | Water (planned) | S | S D | G | R1 | H |
| `foods` | `households/{hid}/foods/{id}` | Diet | hh | Hh | G h | R2 | — |
| `recipes` | `users/{uid}/recipes/{id} or households/{hid}/recipes/{id}` | Diet | S+hh | S Hh | G | R2 | — |
| `meals` | `users/{uid}/meals/{id}` | Diet | S | S | G | R1 | H |
| `diary` | `users/{uid}/diary/{id}` | Diet | S | S | G g h p | R1 | H |
| `goals` | `users/{uid}/goals/{id}` | Diet | S | S D | G g | R1 | H+ |
| `products` | `households/{hid}/products/{id}` | Grocery (planned) | hh | Hh C | G | R2 | M-low |
| `pantry` | `households/{hid}/pantry/{id}` | Grocery (planned) | hh | Hh HD C | G h | R2 | — |
| `pantryMoves` | `households/{hid}/pantryMoves/{id}` | Grocery (planned) | hh | Hh | G h | R4 | — |
| `shopWeeks` | `households/{hid}/shopWeeks/{id}` | Grocery (planned) | hh | Hh HD C | G | R2 | M-low |
| `shopLines` | `households/{hid}/shopLines/{id}` | Grocery (planned) | hh | Hh C | G | R2 | M-low |
| `chores` | `households/{hid}/chores/{id}` | Chores (planned) | hh | Hh C | G h | R2 | — |
| `choreLog` | `households/{hid}/choreLog/{id}` | Chores (planned) | hh | Hh C | G | R2 | — |
| `routines` | `users/{uid}/routines/{id}` | Schedule (planned) | S | S D | G | R1 | P |
| `blockDone` | `users/{uid}/blockDone/{id}` | Schedule (planned) | S | S D | G p | R1 | P |
| `scheduleCategories` | `users/{uid}/scheduleCategories/{id}` | Schedule (planned) | S | S D | G | R1 | — |
| `events` | `users/{uid}/events/{id} or households/{hid}/events/{id}` | Calendar (planned) | S+hh | S Hh C | G g | R2 | P |
| `occasions` | `households/{hid}/occasions/{id}` | Calendar (planned) | hh | Hh | G | R2 | P |
| `occasionCategories` | `households/{hid}/occasionCategories/{id}` | Calendar (planned) | hh | Hh | G | R2 | — |
| `tasks` | `users/{uid}/tasks/{id} or households/{hid}/tasks/{id}` | To-Do (planned) | S+hh | S Hh C | G c g h p | R2 | T |
| `taskLists` | `users/{uid}/taskLists/{id} or households/{hid}/taskLists/{id}` | To-Do (planned) | S+hh | S Hh C | G c | R2 | — |
| `taskTemplates` | `users/{uid}/taskTemplates/{id}` | To-Do (planned) | never | N | G p | R1 | T |
| `notes` | `users/{uid}/notes/{id}` | Notes (planned) | S | S C | G | R1 | T |
| `lists` | `users/{uid}/lists/{id} or households/{hid}/lists/{id}` | Notes (planned) | S+hh | S Hh C | G c | R2 | T |
| `listItems` | `users/{uid}/listItems/{id} or households/{hid}/listItems/{id}` | Notes (planned) | S+hh | S Hh C | G c p | R2 | T |
| `skinDone` | `users/{uid}/skinDone/{id}` | Skin (planned) | S | S D | G | R1 | H |
| `skinProducts` | `users/{uid}/skinProducts/{id}` | Skin (planned) | S | S | G | R1 | H |
| `skinCheckins` | `users/{uid}/skinCheckins/{id}` | Skin (planned) | S | S | G | R1 | H+ |
| `skinTracking` | `users/{uid}/skinTracking/{id}` | Skin (planned) | S | S D | G | R1 | H |
| `skinReviews` | `users/{uid}/skinReviews/{id}` | Skin (planned) | S | S D | G p | R1 | H |
| `skinPlan` | `users/{uid}/skinPlan/{id}` | Skin (planned) | S | S D | G p | R1 | H |
| `skinPhotos` | `users/{uid}/skinPhotos/{id}` | Skin (planned) | never | N | G p | R1 | H+ |
| `skinVault` | `users/{uid}/skinVault/{id}` | Skin (planned) | never | N | G p | R1 | S |
| `pledges` | `users/{uid}/pledges/{id}` | Pledge (planned) | never | N | G p | R1 | T |
| `pledgeShares` | `users/{uid}/pledgeShares/{id}` | Pledge (planned) | S | S D | G p | R1 | T |
| `pledgeProofs` | `users/{uid}/pledgeProofs/{id}` | Pledge (planned) | never | N D | G p | R1 | H+ |
| `pledgeProofShares` | `users/{uid}/pledgeProofShares/{id}` | Pledge (planned) | named reader | X | G p | R1 | H+ |
| `alarms` | `users/{uid}/alarms/{id}` | Clock (planned) | S | S | G | R1 | — |
| `focusSessions` | `users/{uid}/focusSessions/{id}` | Clock (planned) | S | S | G | R1 | P |
| `focusPresence` | `households/{hid}/focusPresence/{id}` | Clock (focus together; id is {room}_{uid}) | hh | Hh HD | G h | R2 | — |
| `dailyScores` | `users/{uid}/dailyScores/{id}` | Hub (planned) | S | S D | G | R1 | H |
| `transactions` | `users/{uid}/transactions/{id} or households/{hid}/transactions/{id}` | Budget (planned) | S+hh | S Hh | G h | R2 | M |
| `budgetCategories` | `users/{uid}/budgetCategories/{id} or households/{hid}/budgetCategories/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M |
| `bills` | `users/{uid}/bills/{id} or households/{hid}/bills/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M |
| `recurring` | `users/{uid}/recurring/{id} or households/{hid}/recurring/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M |
| `debts` | `users/{uid}/debts/{id} or households/{hid}/debts/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M |
| `accounts` | `users/{uid}/accounts/{id} or households/{hid}/accounts/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M |
| `investments` | `users/{uid}/investments/{id} or households/{hid}/investments/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M |
| `incomeSources` | `users/{uid}/incomeSources/{id} or households/{hid}/incomeSources/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M |
| `taxReturns` | `users/{uid}/taxReturns/{id} or households/{hid}/taxReturns/{id}` | Budget (planned) | S+hh | S Hh | G | R2 | M+ |
| `settings` | `users/{uid}/settings/{id} or households/{hid}/settings/{id}` | Core: settings | never+hh | N F Hh HD | G c p | R2 | P |
| `clockLog` | `users/{uid}/clockLog/{id}` | Clock (planned) | never | N | G p | R1 | P |
| `layouts` | `users/{uid}/layouts/{id}` | Hub (planned) | never | N F | G p | R1 | — |
| `photos` | `users/{uid}/photos/{id}` | Hub (planned) | never | N | G c | R6 | T |
| `automations` | `users/{uid}/automations/{id}` | Hub (planned) | never | N F | G | R1 | — |
| `proposals` | `users/{uid}/proposals/{id}` | Automations | never | N | G p | R1 | T |
| `automationRuns` | `users/{uid}/automationRuns/{id}` | Automations | never | N | G p | R1 | P |
| `reminders` | `users/{uid}/reminders/{id}` | Hub (planned) | never | N | G | R5 | T |
| `pushSubscriptions` | `users/{uid}/pushSubscriptions/{id}` | Core: notifications | never | X | G f p | R5 | D |
| `changes` | `users/{uid}/changes/{id}` | Core: sharing | never | X | G c g h p | R3 | inherits |
| `inbox` | `users/{uid}/inbox/{id}` | Core: sharing | never | X | G g h p | R3 | inherits |
| `shares` | `users/{uid}/shares/{id}` | Core: sharing | never | X | G f g p | R7 | — |
| `private` | `users/{uid}/private/{id}` | Core: AI | never | N | G p | R5 | S |
| `personalPlan` | `users/{uid}/personalPlan/{id}` | Core: plan loader | never | N F | G g | R1 | H+ |
| `account` | `users/{uid}/account/{id}` | Core: billing | functions-only | X | f | R8 | M-low |
| `grants` | `users/{uid}/grants/{grantee}__{kind}` | Core: sharing | functions-only (owner may lower edit→view) | X | g p | R8 | — |
| `circleRefs` | `users/{uid}/circleRefs/{cid}` | Core: sharing | functions-only | X | c | R8 | — |
| `busySlots` | `users/{uid}/busySlots/{id}` | Core: sharing | functions-only; grantee reads (view) | X | g | R8 | P |
| `households` | `households/{hid}, members/{uid}, people/{pid}` | Core: identity | functions-only | own match | h | R9 | — |
| `circles` | `circles/{cid}, members/{uid}, changes/{id}` | Core: sharing | functions-only; members read; roles write | own match | c | R10 | — |
| `comments` | `circles/{cid}/comments/{id}` | Core: sharing | circle members by role | C | c | R10 | T |
| `entitlements` | `entitlements/{uid}` | Core: billing | functions-only, no client rule | none (denied) | f | R11 | M-low |
| `billingEvents` | `billingEvents/{provider}_{eventId}` | Core: billing | functions-only, no client rule | none (denied) | f | R12 | M-low |
| `billingLinks` | `billingLinks/{provider}_{linkId}` | Core: billing | functions-only, no client rule | none (denied) | f | R11 | M-low |
| `invites` | `invites/{codeHash}` | Core: identity | functions-only, no client rule | none (denied) | f h | R14 | S |
| `blocks` | `blocks/{uid}` | Core: safety | functions-only, no client rule | none (denied) | f | R11 | P |
| `reports` | `reports/{id}` | Core: safety | functions-only, no client rule | none (denied) | f | R11 | T |
| `limits` | `limits/{uid}` | Core: safety | functions-only, no client rule | none (denied) | f | R13 | — |
| `jobs` | `jobs/{id}` | Core: functions | functions-only, no client rule | none (denied) | f | R13 | — |
| `bankFeed` | `users/{uid}/bankFeed/{id}` | Core: bank | functions write; the person reads, marks imported, deletes | X | f | R8 | M |
| `healthInbox` | `users/{uid}/healthInbox/{id}` | Core: health | never | X | f | R8 | H+ |
| `userSecrets` | `userSecrets/{uid}` | Core: ai | functions-only, no client rule (own AI key, encrypted) | none (denied) | f | R5 | S |
| `bankItems` | `bankItems/{id}` | Core: bank | functions-only, no client rule (encrypted provider tokens) | none (denied) | f | R5 | S |
| `bankStates` | `bankStates/{id}` | Core: bank | functions-only, no client rule (one-time link state) | none (denied) | f | R5 | S |
| `healthTokens` | `healthTokens/{hash}` | Core: health | functions-only, no client rule (Shortcut ingest token hash) | none (denied) | f | R5 | S |
| `healthLinks` | `healthLinks/{provider}_{ref}` | Core: health | functions-only, no client rule | none (denied) | f | R5 | — |
| `healthAccounts` | `healthAccounts/{uid}` | Core: health | functions-only, no client rule | none (denied) | f | R5 | H |
| `caches` | `caches/{id}` | Core: functions | functions-only, no client rule (weather, food lookups) | none (denied) | f | R13 | — |
| `idem` | `idem/{key}` | Core: functions | functions-only, no client rule (repeat-call guard) | none (denied) | f | R13 | — |
| `deletions` | `deletions/{uid}` | Core: data rights | functions-only, no client rule (14-day wait, then a tombstone) | none (denied) | f | R13 | — |
| `choreHelpers` | `choreHelpers/{id}` | Chores: functions | functions-only, no client rule (helper links: label, chore ids, expiry, stopped flag; no names or notes; TTL on `expireAt`) | none (denied) | f | R13 | — |
| `skinShares` | `skinShares/{id}` | Skin: functions | functions-only, no client rule (clinician links: owner, expiry, open times, sealed-bytes size; the bytes are in storage and cannot be read by the server; TTL on `expireAt`) | none (denied) | f | R13 | — |
| `helperTicks` | `helperTicks/{id}` | Chores: functions | functions write (a helper's tick, pending); household members read, confirm or dismiss, mark applied (rules); TTL on `expireAt` | own match | f | R13 | — |
| `config` | `config/flags` | Core: functions | functions-only, no client rule (kill switches, adapter toggles) | none (denied) | f | R13 | — |

### 5.1 Mismatches found on 2026-12-17 and what was done

| # | Mismatch | Fix |
|---|---|---|
| 1 | Registry had `debts`, `accounts`, `investments`, `incomeSources`, `taxReturns` as personal only (`U`); §3.3 Budget and `householdKind` in the rules make all nine budget kinds household or personal | Registry: all nine are `UH` (`data/kinds.js`) |
| 2 | Registry had `settings` as personal only; §3.3 Grocery stores household `settings/grocery` and `settings/theme`, and the rules list `settings` in `householdKind` | Registry: `UH never`; registry test relaxed from "never kinds are personal" to "never kinds are not household-only" |
| 3 | `private` (AI key) and `personalPlan` (phased plan, `PLAN-DATA.md`) are in the rules and the tests but not in the registry, so the store could not open them and the sharing defaults did not know them | Both added to the registry (`U never fixed single`); count 58 → 60 (`core/README.md`) |
| 4 | Function-only collections (`account`, `grants`, `circleRefs`, `busySlots`, `entitlements`, billing, `invites`, `blocks`, `reports`, `limits`, `jobs`, `households`, `circles`, `comments`) were in no list | New `SERVER_KINDS` in `data/kinds.js` (not kinds: the store never opens them); all in the table above `busySlots` shape (confirmed with Schedule, `engines/schedule/busy.js`): one doc per merged busy interval, `{date:'YYYY-MM-DD', start:'HH:MM', end:'HH:MM'}` (end `24:00` = midnight), no title, flexible blocks and sleep left out. |
| 5 | The nine budget kinds and `shares` had no row in §3.3 (one prose line) | Rows in the table above |
| 6 | ENTITLEMENTS and architecture page 11 wrote `billing/events/{id}` and `billing/links/{id}`: three path segments, which is a collection, not a document | Renamed `billingEvents/{provider}_{eventId}` and `billingLinks/{provider}_{linkId}` in both docs, the registry and the functions-only test |
| 7 | `docs/PLAN-DATA.md` puts the plan and personal values at `users/{uid}/apps/hub/data/plan` and `…/personal`: old-model paths, **read-only** under the new rules (no write rule reaches them) | Note added to `PLAN-DATA.md`: plan moves to `personalPlan/main`; the personal values document has **no kind yet** (proposal there) |
| 8 | Status line of this file said 27 emulator tests; there are 57 written tests (`test/rules/README.md`) plus the new per-kind test | Status line updated |
| 9 | 35 of 60 kinds had no test that names them; the rules are class-based, so a typo in one kind list would go unseen | `test/rules/kinds.test.js` (one allow and one deny per registry kind) and the `DATA` check |
| 10 | `health-compliance.md` cites Google Play's health policy as answer 13996367 once and 13996823 twice | Both kept in `reference/app-store-rules.json` and flagged for the next review |
| 11 | `engines/training/README.md` omitted the `body` kind the engine reads (`energy.js`); §3.3 says Diet's energy maths use `body`, but the Diet manifest does not read it (Diet takes the answers from its setup record) | Training README fixed; the table lists `body` under Training. Decide whether Diet should read `body` (open, Data lead and Diet) |

### 5.2 Rule changes needed (not made; `firestore.rules` semantics untouched)

| # | Change | Why | Owner |
|---|---|---|---|
| 1 | Add `private` to `ownerFixedKind` | Fixed id (`aiKey`): a second offline device's first write is a "late create" and is denied today (works only as a plain update) | Security engineer |
| 2 | Add `taxReturns` to `dayKind` and `householdDayKind` | Registry says fixed id (one per year); same offline double-create as the other fixed kinds | Security engineer |
| 3 | Decide on `pantryMoves` | Fixed (deterministic) ids but not in `householdDayKind`: deliberate (resend is denied harmlessly, household.test.js); keep, and say so in the rules comment | Data lead |
| 4 | Entitlement checks (`ent` claim, class `free` / `basic` / `paid`) are not in the rules | Designed in ENTITLEMENTS §4 to §5.1; needs `catalog.js` first | Security lead |
| 5 | `grantableKind` = every shareable kind, money and body included | `sharing-model.md`: body, check-ins, photos and money are opt-in **by name**; the rules can't tell, so the grant function must refuse them in a default role | Security lead |
| 6 | Functions the rules and docs rely on do not exist yet: purge (30 days), `deleteAccount`, `reportItem`, `blockUser`, join/leave | Retention codes R1, R3, R8 to R13 are promises until they are built | Core engineer |

Not a rule change but open: **no kind holds the personal values document** (`HUB_PERSONAL`, `PLAN-DATA.md`); proposal there.
