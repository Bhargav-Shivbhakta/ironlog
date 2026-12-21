# Data copiers: second fresh verify (commit 4702569)

Verifier (P-5), Opus 5.5, 2026-12-21. I did not build the copiers. I changed no code and committed nothing. I tested HEAD from a clean
`git archive` in `/tmp/v2`, because other builders have uncommitted changes in the working tree. The only data I used was the made-up
fixture `test/migration/release-sample.js`. In a few places I added made-up fields that the real old apps write and the fixture lacks.
My probe scripts are outside the repo, in `/tmp/probe2/`:
- `run.js`: plan, write and `verify` in memory, the same `core.verify` that `--verify` runs.
- `*.mjs`: load the copied records into each new app's store and draw its peek (widget) and its engine or model (main screen).
- `mutate.py`: breaks one converter field at a time and runs verify again.

## Verdict: FAIL (3 apps: Training, Chores, To-Do), plus one M note on Today (water)

All the findings in the first review are fixed. But reading each copy through the new app turned up three things the new `--verify`
cannot see:
- Training settings land at ids the app never reads.
- Chores keep people as names, while the new app keys people by uid.
- To-Do keeps the old sub-step and shared-assignee fields, which the new app reads under other names.

| App | Result | Why |
|---|---|---|
| Training | **FAIL (H)** | Workouts, check-ins, cardio and body now open correctly. Main screen from the copy: history 3 days, 3 lifts, 6 cardio; analytics 3 workouts, 9 sets, 3 weigh-ins; body `heightCm` read. Old workout ids are `date:regular:day` (gym `getLift(date, liftMode+':'+day)`), which is the same as the new `workoutId`. **New finding:** 5 old `meta` docs go through `backup.toRecords` to `trainingPlan/meta-<oldId>`: `meta-exerciseUnits`, `meta-exerciseRemovals`, `meta-exerciseOrder`, `meta-warmups` and `meta-startOverride`. The app reads `units`, `removals`, `order`, `warmups` and `startOverride` (read.js:60-63, meta-tools.js:13-51). The shapes are the same (`byId`, `perm/once`, `byKey`, `byDate`, `{date}`); only the id differs. So the copy loses the per-exercise kg/lb choice, the hidden exercises, the tile order, the warm-up ticks and the programme start date. None of this is declared. Proof: `/tmp/probe2/trmeta.js`. The fixture has no meta docs, so verify and e2e never see this. `customExercises` → `custom` and `workoutOverrides` → `overrides` are correct |
| Today (water) | **PASS, one M note** | Widget from the copy: S "0.3 of 2.5 L" (2027-01-05) and "2.5 of 2.5 L Goal reached" (2027-01-07, a day that only Training logged). Engine view: total 300 / goal 2500 and 2500 / 2500 with streak 1. Settings go to `waterPlan/settings` and the template to `{items}`. `goals` and `bonus` go on the day. **M:** the old app treats `log` as a source. A day with only `log`, or whose `sips` sum differs from it, is rebuilt from `log` (assets/app.js:733-737). The copier ignores `log`. Proof `/tmp/probe2/wlog.js`: a log-only day is not copied, and a day where the two differ shows 300 instead of 500 ml. The gap says `log` "is not needed (it rebuilds them)". That is true for the new app's own `log`, but not for old days. Low risk, because every old save writes the normalised `sips`. Low: health sums are printed in verify (`ml drunk … (sum)`), although migrate-core.js says "never values". This is fine on the owner's machine, but not in a review or SIGNOFF |
| Diet | **PASS** | Widget from the copy: Alex "1,644 kcal left, Protein 0 / 120 g, Eggs Eaten · 156 kcal" (1800 − 156). Sam "1,180 left, 0 / 100 g, Bowl · 520". `model.load()` gives left 1644 with row Eggs:156:eaten. Targets are read from `goals/targets`, and `profileId` = uid. Items without an id now get their id from their position, which is reported. Low: the fixture's planned entry has no `mealId`, so the day view does not show it. Real old planned entries carry `mealId` (diet.html `d-plan-…`), but a "copy day" entry cloned from an extra can lack it, and the new app hides it as well |
| Chores | **FAIL (H)** | Fields, completions without `kind` and `doers` are fixed, and the app view passes. But the new app keys people by **uid**: doors/door.js:61 passes `me: uid, people: member uids`, and the sample uses `assignedTo:['alex']`. The copier keeps old **names** (`assignedTo:["Alex","Jo"]`, `rotationMembers`, `by`/`doers`). With real-style people (`alex, sam, pJo` + nameOf), the widget for Alex says "You are clear. Others have 2 left", although Bins is his. The board has `mine: []` and the week counts are `{alex:0, sam:0, pJo:0}` despite 3 completions this week. `ctx.uidOf`/`personOf` exist (Budget uses them for `who`). The app-view check compares the names with the old names, so it confirms the bug. Low: the old `apps/chores/data/people` list is read but not used and not listed as a gap |
| To-Do | **FAIL (M)** | Lists are copied first and the app view passes. Main screen with real-style fields: 4 tasks, 3 open, 1 done, Errands(1), and today = 2. The widget lists the due tasks. **(1)** Old sub-steps are `{id, text, done}` (todo.html `escapeHtml(s.text)`), but the new app shows `s.title` (model/views `n: s.title`). A copied step shows with no label: probe prints `shownAs:""` for "Buy stamps". **(2)** Old shared tasks store the assignee and giver as names (`a`, `by`, `doneBy`). The new `logic.owner` reads `t.a` as an id, so Alex's own shared task (`a:"Alex"`) shows to Alex as `theirs`. `assignees`/`givenBy` stay empty. Neither is declared. Low: old done tasks without `completedOn` are copied but never loaded (the engine loads done tasks by `completedOn`). The fixture uses `doneAt`, which the old app never writes |
| Schedule | **PASS** | Converter unchanged since the first review (PASS). No app view: verify checks counts only (see the mutation table) |
| Budget | **PASS** | Engine and model from the copy, as Alex on 2027-01-06: 6 rows (personal and shared, Dec 30 included), month limit 700 (300 + 400), spent 80 (Alex's share), "Sam owes you $45" (st1 half, unsettled; st2 settled), left 1154.31 (account − bill). The book has every list (personal 3 transactions, 1 + 1 categories, 1 account; shared 3 transactions, 1 bill, 1 recurring). Converter unchanged |
| Grocery | **PASS** | Unchanged apart from two new reports (orphan purchaseLog, `budget: 0` → 150) |
| Pledge | **PASS** | Text cut to 120 or 300 characters is now reported. `meta` and `u` are declared |
| Skin | **PASS** | Skipped and capped products are reported. The gap wording is corrected (start date is copied) |

## First-review findings: all fixed
| # | Finding | Now |
|---|---|---|
| 1 | Training: exercises map, `dayKey`, id, `weightKg`, `body/main` | Fixed: written by `backup.toRecords`; `lastExerciseLog` finds 4/4, weights 6/6, `body/stats` (see the new meta finding above) |
| 1 | Chores: `freq{}`, `lastDoneAt`, `kind:'done'`, `by` array, links dropped | Fixed: old fields as they are, no `kind`, `by` string + `doers`, `links`/`scheduleSync` copied and the gap updated (see the new uid finding above) |
| 1 | Water: `waterPlan/main`, goals/bonus/cup settings dropped | Fixed: `settings` (every SETTING_KEY), `template {items}`, day `goalMl`/`bonusMl`, `sync` reported |
| 2 | Verify does not read like the app | Fixed for 5 apps (`tools/release/app-view.js`); bites (see below) |
| 3 | Diet goals to `goals/nutrition` | Fixed: `goals/targets {kcal, protein, carbs, fat}` and the widget shows them |
| 4 | To-Do lists | Fixed: copied before tasks (`order`), in the personal or household space |
| 5 | Low silent cases | Fixed: Diet id from position (reported), Skin, Pledge and Grocery reports, Skin gap wording |

## Does verify bite? (`/tmp/probe2/mutate.py`, one break at a time in a hard-linked temp copy)
| App | Break | Verify |
|---|---|---|
| Training | check-in `weight` → `weightKg` | **FAIL** (weights the app reads 6 → 0) |
| Today | settings `goal` → `defaultGoal` | **FAIL** (goal the app uses 2 → 0) |
| Diet | targets `kcal` → `calories` / `profileId` dropped | **FAIL** (2 → 0) / **FAIL** (diary 3 → 0, kcal 676 → 0) |
| Chores | `lastCompleted` dropped / log `kind:'done'` | **FAIL** (2 → 1) / **FAIL** (completions 3 → 0) |
| To-Do | list id changed / task `listId` dropped | **FAIL** (1 → 0) / **FAIL** |
| Budget | `amount` + 1 | **FAIL** (money totals differ) |
| Grocery | pantry `onHand` + 1 | **FAIL** (4 → 7) |
| Pledge | `log` emptied | **FAIL** (3 → 0) |
| Skin | `remaining` − 1 | **FAIL** (stock differs) |
| Schedule | tick `blockId` wrong / block `start` dropped | **PASS (does not bite)**: counts only |

These breaks were not caught (verify still PASS): Training workout `exercises[].id` dropped (the name fallback still finds it), cardio
`duration`, water per-day `goalMl`, Diet recipe `items`, chore `name`, task `title`, Budget `categoryId`, Grocery product `name`,
Pledge `title`, Skin `startDate`. So app-view.js bites on the fields it checks. Verify still compares the copy only with the converter's
own output, so a wrong field outside those checks passes. Schedule has no field-level check at all.

## Safety (all 10): unchanged, PASS
- `writes` regexes and `NEVER` are unchanged (apps.js diff).
- `write` is still one transaction per chunk that reads first and sets only what is missing. The new `order` sort only reorders.
- migrate-app.js is unchanged: COPY prompt, then plan again (`p2`), write, verify.
- Money and stock are still `hidden`/`match`.
- Local run: every app plans, writes and verifies, and a second plan has only `already`.

## Evidence
| Check | Result |
|---|---|
| e2e on GitHub (README command), `ci/rel-e2e-mxxchpjc` | **61/61 PASS, ALL PASS**. App-view rows in `--verify`: training 4, today 4, diet 3, chores 2, todo 2 |
| Rules on GitHub, `ci/rules-copiers2-mxxchpr2` | **185/185 pass** |
| Local `node --test tools/release/*.test.js test/migration/*.test.js` (HEAD archive) | 69 pass, 2 skipped, 0 fail |
| In-memory verify, all 10 apps (`run.js`) | VERIFY PASS ×10 |

The CI snapshots are HEAD plus the other builders' uncommitted changes (submit.js). None of those changes touches src/migration,
tools/release/{apps,app-view,migrate-*,e2e-emulator}.js, test/migration, firestore.rules, or the training, water, diet or chores engines.
engines/time/civil.js is the exception: water's read code uses it.

## Fixes, most important first
1. **Training (H):** map the old meta ids to the ids the app reads: `exerciseUnits`→`units`, `exerciseRemovals`→`removals`, `exerciseOrder`→`order`, `warmups`→`warmups`, `startOverride`→`startOverride`. The best place is `backup.toRecords`, so the app's own restore is fixed too. Add one of these to the fixture and an app-view row (`units.all`, `startOverride.get`).
2. **Chores (H):** map names to uid or person id (`ctx.uidOf`/`personOf`) in `assignedTo`, `rotationMembers`, `passedBy`, the log's `doers`, and `by` if the app needs it. Make the app-view check run with uid people (as the probe does) and count "mine" and the week counts.
3. **To-Do (M):** sub-steps `text` → `title`. Shared tasks: `a` → `assignees:[uid]` and `by` → `givenBy:uid` (or drop `a`). Check `doneBy`. Add both to the fixture and the app view.
4. **Water (M):** rebuild `sips` from `log` as the old app does (untimed, `src:'old'`) before copying, and fix the gap text.
5. **Low:** a Schedule field-level check (ticks point at a block that exists in the copied routine; block times). Stop printing health sums in verify. List the Chores `people` doc as a gap.

## What I could not test
- I did not open any page in a browser. Widget and main screen are the apps' own peek, engine and model code in Node, with DOM stubs (`h.mjs`), over a memory store.
- Training's widget shows no exercises from the copy, because the old programme lives in code (PROFILES and BHARGAV_PLAN), not in data, so there is no `trainingPlan/plan` to copy. I did not check the new app's programme setup.
- I did not test against real data (there is none here, and there should be none).
