# Training engine (B2, PLAN "Body slice")

Pure modules, no UI, no DOM. Code in `engines/training/`, tests in `engines/training/test/`. Run: `node --test "engines/training/test/*.test.js"` (Node 22).
Data goes through `data/store` (kinds `workouts`, `checkins`, `cardio`, `trainingPlan`); events go through `core/bus` (`workout.saved`, `workout.finished`, `cardio.saved`, `checkin.saved`, `training.planChanged`).

| File | What | Ported from |
|---|---|---|
| `plan.js` | phases, deloads, resolved week, warm-ups, cool-downs, warm-up rounds | `assets/plan-engine.js` (not the Diet functions) |
| `history.js` | "last time" by exercise name, last-time text, prior sets, PR check, strength chart series | `gym/index.html` |
| `muscles.js` | muscle group, 7-day volume, back-to-back days, recovery overlap, split, weekly tonnage, exercise order | `gym/index.html` |
| `checkin.js` | readiness score, adherence, lift kcal, check-in record | `gym/index.html` |
| `rest.js`, `plates.js` | rest suggestion, pure rest timer (clock passed in), plate calculator (+ owned plates) | `gym/index.html`; timer new |
| `streak.js` | trained dates, streak, best streak, partner compare | `gym/index.html`; compare new |
| `sets.js` | NEW: set types (warm-up, working, drop, failure), RPE/RIR, estimated 1RM, supersets | training-ten #2, #3, #7 |
| `progression.js` | NEW: next session prefilled (double, linear, %1RM, RPE), low readiness and stall deload, +10% cap | training-ten #1, #20 |
| `engine.js` | `createTraining({store, bus, today})`: saveSet, saveWorkout, finishWorkout, cardio.save, saveCheckin, plan, swapDay, customExercise, lastTime, records, pr, strength, progression, readiness, recovery, streak, comparePartner | new |

Rules: an untyped set is a working set, so old records read the same. Warm-up sets are left out of volume, PRs, records and progression. Partner reads use the server (cold cache) and the store's `permit` decides.

## Golden tests (against the live code; made-up data only)
`test/live.js` cuts the live functions out of `gym/index.html` and `gym/gym-v2.js` (read only) and runs them in a sandbox; charts are compared through the data given to the chart.
Plan: all dates 2025-12-31..2026-07-20, 9 session numbers, all days. History, muscles and misc: seeded random histories, many dates, three device zones.

## Not done
See the hand-off message: medals, heatmap, session-length chart, energy ring, cardio kcal/steps estimates, backups/CSV, history edit/trash, floor mode UI, warm-up generator, CSV import, library, quick workout, voice, buddy/group sharing, unsaved-session draft (IndexedDB).
