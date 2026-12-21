# Data copiers: fresh verify (commit 9dc5c5b)

Verifier (P-5), Opus 5.5, 2026-12-21. I did not build the copiers. I changed no code and committed nothing. The only data I used was
the made-up fixture `test/migration/release-sample.js`, which already covers all 10 apps, so I did not need to add a fixture. My probe
script lives outside the repo (`/tmp/probe/p.js`). It runs `convertApp` on that fixture and feeds the copied records into the new
engines' own read functions.

## Verdict: FAIL (6 of 10 apps)

The kit itself is safe: it only copies, only creates, can be run again without harm, plans again after COPY and does not print
private values. But six converters write records in a shape that the new app does not read. These are the converters that came before
the engines existed: they write the DATA-MODEL 4.2 shape, not the engine's own shape. `--verify` still says PASS for them, because it
compares counts against the converter's own output and never opens a record the way the app does. The four new converters (Budget,
Grocery, Pledge, Skin) go through the engines' own code and pass.

| App | Result | Why |
|---|---|---|
| Training | **FAIL (H)** | Workouts are written with `exercises` as a map (keyed by id) where the app expects an array, with `dayKey`/`durationSec` where it expects `day`/`sessionDurationSec`, and with id `date_mode_day` where the app uses `date:mode:day` (engines/training/read.js `workoutId`). Proof: `history-core.lastExerciseLog(copied)` throws `(w.exercises \|\| []).find is not a function`, and dashboard.js `.some` would break the same way. Check-ins use `weightKg`/`waistCm`, but the app reads `weight`/`waist` (analytics.js, checkin.js), so the weight trend is empty. Body goes to `body/main`, but the app reads `body/stats` (engine-tools.js:42). The engine's own mapping already exists: `engines/training/backup.js toRecords` |
| Today (water) | **FAIL (H)** | Day records can be seen (they have `sips` and `plan`). But the settings go to `waterPlan/main` {unit, defaultGoal, template, repeat}, and the app reads `waterPlan/settings` (SETTING_KEYS) and `waterPlan/template {items}` (read.js `stateFrom`), so the goal, unit and template are lost. The old doc also has `goals` (per-day goal), `bonus`/`bonusDate`, `log`, `sync` and cup, bottle and reminder settings (assets/app.js:745). The copier drops these without saying so: they are neither copied nor listed as gaps |
| Diet | **FAIL (M)** | Goals are written to `goals/nutrition`. The app reads only fixed ids (`targets`, `setup`, `pace`, `proposal`; engine-state.js:2, read.js:19), so the targets are not seen. Foods, recipes, meals and diary keep the old field names, which the app reads. Low: a recipe, meal or diary item without an id gets the id `derivedId(path+kind, JSON length)`, so two such items of the same length collide and one overwrites the other without a report |
| Chores | **FAIL (H)** | Chores are written as `freq{}`, `rotation{}` and `lastDoneAt`. The app reads `freqType`, `freqDays`, `days`, `startDate`, `dueTime`, `rotationEnabled`, `rotationMembers`, `rotationIndex` and `lastCompleted` (infer-lite.js, actions.js:87, board.js). The log gets `kind: h.kind \|\| 'done'`, but the app counts a completion only when `!h.kind` (rules.js:16 `isCompletion`), so not one copied completion counts. `by` is written as an array of uids, but the app writes the string `by` plus `doers[]` (history.js:32). `links` and `scheduleSync` are dropped. The gap says only "not merged yet" |
| To-Do | **PASS, one M note** | Tasks are copied as they are, in the same field names the app uses. Shared tasks go to the household with owner null. Note: lists are a declared gap, but the effect is not declared. A task whose `listId` names a list that was not copied shows in no group of the List view (views.js:85: neither its list nor "No list"). It does still show by date |
| Schedule | **PASS** | Uses the engine's own `migrateOld`, `withIds`, `sorted` and `legacyTicks`, and the same block mapping and routine ids as `importLegacy` (`main` → weekday id). Low: an app link `{appKey, url, label}` becomes `{app:'url', url, label}`, so `appKey` is lost (the engine does the same) |
| Budget | **PASS** | Every list, personal and shared, keeps its ids. `createdAt` becomes `madeAt` as in engine `toRec`. Income categories become `budgetCategories kind:'income'`, which cache.js splits back. `who` changes from a name to a uid, and the app compares it with `me`. Money is compared in cents per person, space and month, and never printed. The old app deletes by removing the item, so there are no deleted items to carry. Low: if an id appears twice (`budgetIdTwice`), the item gets a new id, so a transaction's `categoryId` or `prefs.acct` key that points to it stops matching (this is reported, not silent) |
| Grocery | **PASS** | Uses the engine's own `fromLegacy`/`toRecords` (= `importLegacy`). Line ids include the week, so they are unique. `stockLog` deltas are always positive in the old app (logStockUse), so `-abs` is correct. Counts, quantities and cents are compared. Low: a `purchaseLog` entry whose line no longer exists is dropped without a report (its qty and price already sit on lines). `budget: 0` becomes 150 (`m.budget \|\| 150`) |
| Pledge | **PASS** | Uses the engine's own `migrate`/`fromLive`. A deleted pledge is copied as `deleted: true`, and the kit keeps it (`data.deleted === true`). Low: `meta` (the cached weigh-in figures, worked out again later) and `u` are dropped without being listed. `title` is cut to 120 characters and `why` to 300 without a report |
| Skin | **PASS** | Uses the engine's own `fromOld`. Tracking is stored as `{date, fields: JSON}`, exactly as `saveTracking`, and check-ins one per day and kind. Low: a product with capacity ≤ 0 is skipped on both sides without a report, and `remaining > capacity` is cut down to capacity. The gap says the programme start is "kept in the old app", but it is in fact copied into each product's `startDate` |

## Fixes, most important first

1. **Training, Chores, Today water (H):** change the converters to write what the engines write. Use the engines' own mappings: training `backup.js toRecords` (workouts as they are, id `date:mode:day`, check-ins with `weight`, body `stats`), the Chores old shape as the engine stores it (`freqType`…`lastCompleted`, completions with no `kind`, `by` string + `doers`), and water `waterPlan/settings` (all SETTING_KEYS), `waterPlan/template {items}`, and day `goalMl`/`bonusMl`. Copy the old `goals` map, or list it as a gap.
2. **Verify reads like the app (H):** for each app, add a check to `--verify` and to the e2e that loads the copied records through the engine's own reader (training `lastExerciseLog` and dashboard, chores `stateFrom`, water `stateFrom`, diet `loadState`) and compares what it sees with the old counts. This would have caught all of the above. Today's verify passes the wrong shapes.
3. **Diet (M):** write goals to `goals/targets` (the `goalsFromTargets` shape).
4. **To-Do (M):** copy `taskLists` before tasks, or say in the gap that tasks in an old list disappear from the List view until the lists come over.
5. **Low:** report the silent cases (Diet id-less collisions, skipped Skin products, Pledge truncation, Grocery orphan purchaseLog, the Pledge `meta` gap), and correct the wording of the Skin "programme start" gap.

## Safety (all 10): PASS
- Copy only: `readOld` only reads. Writes must match the app's `writes` and must not match `NEVER`. The e2e shows the old tree byte-identical afterwards.
- Create only: one transaction per chunk reads every target first and then sets only those that are missing. A record that appeared meanwhile is kept (`appeared`).
- Can be run again: a second dry run has 0 left to copy for every app (e2e).
- Plans again after COPY: migrate-app.js:98.
- Totals compared without printing: money and stock are shown as `hidden` / `match`.
- `deleted:false` and `v:1` are set on every record, and an old `deleted:true` is kept.

## Evidence
| Check | Result |
|---|---|
| e2e on GitHub (README command), `ci/rel-e2e-mxxb8iyq` | **61/61 PASS** (10 apps × dry run, gaps stop, run+verify, verify again, second dry run 0; old tree unchanged; not-ready refused; wrong account stops) |
| Rules on GitHub, `ci/rules-copiers-mxxb8j6u` | **185/185 pass** |
| Local `node --test tools/release/*.test.js test/migration/*.test.js` | 69/69 pass |
| Probe (`/tmp/probe/p.js`) on the fixture | Shapes as listed above. `lastExerciseLog` throws on the copied workouts. Water ids are `waterPlan/main`, goals are `goals/nutrition`, and chore keys are `freq`/`rotation`/`lastDoneAt` with log `kind:'done'` |

The CI snapshots were taken from HEAD plus other builders' uncommitted changes in the working tree. None of those changes touches
src/migration, tools/release/{apps,migrate-core,migrate-app,e2e-emulator}.js, test/migration, firestore.rules, or the training, chores,
water or diet engines (`git diff --stat` is empty for those paths).

## What I could not test
- I did not open any app in a browser with the copied data. Every new-app finding is from reading the engine code, plus one pure-function run (Training).
- The fixture's old water doc has only `goal`, `unit`, `sips` and `plans`. The dropped fields come from reading assets/app.js, not from data.
- I did not trace field by field the To-Do fields beyond the main ones, or the Diet diary, recipe and meal fields the new views read.
- I did not test against real data (there is none here, and there should be none).
