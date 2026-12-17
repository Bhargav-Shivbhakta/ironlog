# Training engine (B2, PLAN "Body slice")

Pure modules, no UI, no DOM. Code in `engines/training/`, tests in `engines/training/test/`. Run: `node --test "engines/training/test/*.test.js"` (Node 22).
Data goes through `data/store` (kinds `workouts`, `checkins`, `cardio`, `trainingPlan`, `body`); events go through `core/bus` (`workout.saved`, `workout.finished`, `cardio.saved`, `checkin.saved`, `training.planChanged`).

| File | What | Ported from |
|---|---|---|
| `plan.js` | phases, deloads, resolved week, warm-ups, cool-downs, warm-up rounds | `assets/plan-engine.js` (not the Diet functions) |
| `history.js` | "last time" by exercise name, last-time text, prior sets, PR check, strength chart series | `gym/index.html` |
| `muscles.js` | muscle group, 7-day volume, back-to-back days, recovery overlap, split, weekly tonnage, exercise order | `gym/index.html` |
| `checkin.js` | readiness score, lift kcal, check-in record | `gym/index.html` |
| `rest.js`, `plates.js` | rest suggestion, pure rest timer (clock passed in), plate calculator (+ owned plates) | `gym/index.html`; timer new |
| `streak.js` | trained dates, streak, best streak, partner compare | `gym/index.html`; compare new |
| `sets.js` | NEW: set types (warm-up, working, drop, failure), RPE/RIR, estimated 1RM, supersets | training-ten #2, #3, #7 |
| `progression.js` | NEW: next session prefilled (double, linear, %1RM, RPE), low readiness and stall deload, +10% cap | training-ten #1, #20 |
| `engine.js` | `createTraining({store, bus, today})`: saveSet, saveWorkout, finishWorkout, cardio.save, saveCheckin, plan, swapDay, customExercise, lastTime, records, pr, strength, progression, readiness, recovery, streak, comparePartner | new |

Rules: an untyped set is a working set, so old records read the same. Warm-up sets are left out of volume, PRs, records and progression. Partner reads use the server (cold cache) and the store's `permit` decides.

## Golden tests (against the live code; made-up data only)
`test/live.js` cuts the live functions out of `gym/index.html` and `gym/gym-v2.js` (read only) and runs them in a sandbox; charts are compared through the data given to the chart.
Plan: all dates 2025-12-31..2026-07-20, 9 session numbers, all days. History, muscles and misc: seeded random histories, many dates, three device zones.

## Part 2 (nothing in the live Training app is left out of the engine, except the items below)

| File | What | Ported from |
|---|---|---|
| `cardio.js` | calorie and step estimates, split sessions, the saved entry, steps breakdown | `estimateCardio*`, `cardioKcalForEntry`, save-cardio, `renderStepsBreakdown` |
| `energy.js` | age, BMR, the energy ring numbers and text | `ageFromBirthdate`, `bmrFor`, `renderEnergyRing` |
| `medals.js` | medal case (+ "new tier" flag), heatmap, session-length chart | `computeMedals`, `renderMedalShelf`, `renderConsistencyHeatmap`, `renderSessionTrend` |
| `session.js` | guided-session state, unsaved-session draft, rest timers kept across reloads (all through the device kv), saving rules, rest chip | `readLive`, `startLiveSession`, `saveWorkout`, `saveOneExercise`, `startRestTimer`, `restoreRestTimers`, `suggestRestFromRow` |
| `histview.js`, `history-edit.js` | history rows, filters, week groups, delete, week delete, edit, 7-second undo, recently deleted (30 days / 50) | `hist*` |
| `csv.js` | CSV export (same columns and escaping), CSV import (own file, Strong, Hevy) | `histExportCsv`; import is new |
| `backup.js` | backup file READ + restore plan of the old format (one-time import), map to the new records | `parseBackup`, `importBackup` |
| `planmeta.js` | start-date override shift (TRN-030/221), Period-mode set + cardio note (061/084), hide / restore exercises (081), warm-up ticks (082), units per exercise (070), tile order + drag move (076) | `applyStartDateOverride`, `loadExerciseRemovals`, `saveWarmup`, `unitForExercise`, `applyExerciseOrder`, `activeWorkoutSetFor` |
| `dashboard.js` | target bars + edits (031/032), goal rings (028), programme-day / weight / to-go tiles (029) | `renderTodayTargets`, `saveTargetOverride`, `renderDashboard`, `renderGoals` (gym-v2.js) |
| `analytics.js` | totals (168), weight trend (162), cardio totals + weekly minutes / kcal (169) | data part of `renderAnalytics` |
| `meta-tools.js` | the plan-settings docs on the store (`startOverride`, `targets`, `removals`, `warmups`, `units`, `order` in `trainingPlan`): `startOverride`, `targets`, `removals`, `warmups`, `units`, `order`, `period` | new |
| `engine-tools.js` | all of the above on the store: `progress`, `energy`, `steps`, `analytics`, `targetInputs`, `history.*`, `importBackup`, `live`, `drafts`, `rests` | new |

Deleting is a soft delete; "recently deleted" is the soft-deleted records of the last 30 days. Restore uses the store's own `restore` op (`data/store`): it keeps createdAt / createdBy / v, clears `deleted`, bumps updatedAt and logs a "restored" change entry. `firestore.rules` allows the "restored" entry op (an owner restore is a plain stamped update). Ask the data layer owner for a proper `restore` op.
`finishWorkout` writes `sessions[]` and `sessionDurationSec` like the old app (the chart and the energy ring read them).

## Left to the Diet engine (B5), with their live lines in `assets/plan-engine.js`
`rebuildPlanned` line 116, `applyDietPhase` line 124, `restoreDietMenu` line 150, `menuTotals` line 166 (they are not called from `gym/index.html`; Training only reads the phase).

## Not ported on purpose (CEO rule P-1): listed for a decision
- **Floor mode** (full-screen set logger, `openFloorMode`): the new Guided mode replaces it. Its only engine logic (rest -15/+15, hint text) is kept in `session.js`.
- **Wake lock, vibration, rest-done beep/notification**: device features, not engine logic; the UI shell does them.
- **Water card and Diet tab inside Training** (`renderWater`, `renderDiet*`): Water and Diet are their own engines now; Training only reads them.
- **Plate-button and unit-toggle UI**: UI behaviour; the data rules (units per exercise, tile order, hidden exercises, warm-up ticks) are ported in `planmeta.js`.
- **Nutrition averages on the Progress tab (TRN-170, `loadNutritionAnalytics`)**: left to the Diet engine (B5); Training's `analytics()` returns no nutrition numbers.

## Ported but flagged: may not make sense any more
- **Old on-device backup format** (`records` with `ironlog:` keys in `parseBackup`): from an earlier app version; probably unused.
- **Energy ring "Eaten / Surplus / Deficit"**: duplicates the Diet energy numbers once Diet is its own engine.
- **"Add Apple Watch details" cardio fields** (distance, active/total kcal, heart rate, pace typed by hand): replaced by the Health bridge when it arrives.
- **Weekly tonnage and Training split charts, 7-day muscle "radar"**: three views of the same volume data.

## Dropped by the CEO (not in the code any more)
- **Adherence %** and the habit tick-list score (check-in record, daily-edit recompute, CSV `adherence_pct` column, Progress tile and chart). Old check-ins keep their stored fields; `habits.workout` still counts a day as trained when reading old data (`streak.js`).
- **Medal "Weight down"**.
- **Writing the old backup file format** (`buildBackup`, `fromRecords`, `exportBackup`): the old format is only READ for the one-time import (`parseBackup`, `readBackup`, `restorePlan`, `toRecords`). The data export is CSV.

## Progression cap
The next-weight suggestion never rises more than 10%: the cap is rounded DOWN to the step (2.5 kg / 5 lb). At light weights that leaves no room, so the weight holds and the tip says "add reps first".

## API changes in this pass
Removed: `adherence`, `buildBackup`, `backupFileName`, `fromRecords`, `exportBackup`; `buildCheckin` / `saveCheckin` no longer store `habits` or `adherence` (extra arguments ignored); `editDaily(id, form)` no longer takes a profile; `computeMedals` ignores `startWeight`. Added: `restore` on the store, `createMeta` and its tools (`startOverride`, `targets`, `removals`, `warmups`, `units`, `order`, `period`), `analytics`, `targetInputs`, and the pure functions in `planmeta.js`, `dashboard.js`, `analytics.js`. `comparePartner` now reads the partner's check-ins from the server (like workouts).

## Not done
Unverified: Strong and Hevy column names were written from memory, not checked against real export files. Not built (new items): warm-up generator, library/swap ranking, quick workout, voice logging, buddy/group sharing, Watch and Live Activity (native).
