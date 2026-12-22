# Diet engine (B5, engine part only, no UI)

Pure modules plus one store-and-bus layer. Code in `engines/diet/`, tests in `engines/diet/test/`. Run: `node --test "engines/diet/test/*.test.js"` (Node 22).
Pattern copied from `engines/training`: pure files, store through `data/store`, events through `core/bus`, golden tests that cut the live functions out of `assets/` and `apps/` (read only) and run them in a sandbox (`test/live.js`). Made-up data only (`test/fixtures.js`).
Every rule number is in **`config.js`** with its source; a structure test fails if one appears anywhere else.

## Ported from the live app (golden tests equal)
| File | What | Ported from |
|---|---|---|
| `nutrition.js` | units, `toBasisQty`, nutrients, sums | `assets/diet-core.js`, `apps/diet.html` |
| `recipes.js` | servings, big-pot shares, meal recipes, choice groups, what a meal uses up | same (the pot-aware `diet-core` version that `diet-v2.js` makes the page use) |
| `diary.js` | day rows (planned first), totals, goals, day stat, week, streak, flex bank | `diet-core.js`, `diaryNutrients` |
| `log.js` | seed plan, eat/skip/plan, log a meal / food / saved recipe / plate / customised recipe / quick add, log full day, copy day, plan a day, edit amounts, undo, remove, note | `diet-core.js` + the page functions `updateDiary`, `confirmLog`, `logUniversalFood`, `savePlateToDiary`, `saveQuickAdd`, `saveAmounts`, `copyPreviousDay`, `logPlanForSelectedDay`, `logFullDay` |
| `grocery.js` | the Grocery hand-off: conversion, stock status, `applyJobs` (pure), usage count, unlinked foods, pantry check | `trackGrocery`, `trackPantryConsumption`, `dietQtyToPurchaseUnit`, `pantryCheck` |
| `phase.js` | `rebuildPlanned`, `applyDietPhase`, `restoreDietMenu`, `menuTotals` (`createDietPhase(planData)`) | `assets/plan-engine.js` |
| `trend.js` | trend slope, 30-day rule, days to goal | `apps/diet.html` progress tab |

Golden tests: `golden-core` (5,430 comparisons vs `assets/diet-core.js`), `golden-page` (4,682 vs `apps/diet.html`), `golden-phase` (593 vs `assets/plan-engine.js`). A mutation of one threshold, one string and one comparison each made the matching golden test fail.
The page versions of the log functions ignore big-pot shares (`diet-v2.js` adds them in the browser), so pots are compared with `diet-core`, plain recipes with the page. `logFullDay` and `logPlanForDay` are pot-aware (same numbers when there is no pot).

## New (hand-computed unit tests; the mockup's numbers are the reference)
| File | What |
|---|---|
| `limits.js` | calorie floor (sex floor, never under resting energy), lowest goal weight (BMI 18.5), pace limits that scale with body weight (recommended up to 0.75 %, faster up to 1 % and never over 1.0 kg a week, BMI 25 or more, no flags, not within 3 kg of goal), protein rule ranges |
| `targets.js` | answers -> mode (`targets` / `logOnly` / `blocked` / `needsInfo`), Mifflin-St Jeor x activity, goal offset from pace (7,700 kcal per kg), floor wins and reports the real pace, protein from the rule, fat a quarter, carbs the rest. Reproduces the mockup: 2,161 / 112 / 60 / 293 and faster 1,831 / 51 / 231 |
| `goal-date.js` | goal date as a range (weeks x 0.8 to x 1.35) and its label |
| `adaptive.js` | weekly check: needs 3 weigh-ins and 5 logged days; real burn from trend + intake; one step of at most 150 kcal; never under the floor; below the floor it offers keep / later date / more activity; stops lowering after two weeks of too-fast loss or very low logging (gentle check at most once a week) |
| `pace-state.js` | faster-pace life cycle and the daily warning state: confirm, in-app only (never lock screen), daily card, weekly check, 4-week expiry, 12 weeks in a row then 2-week rest, automatic returns (not eligible, above cap, over cap, "yes"), one tap back, audit line, no answers stored |
| `energy-card.js` | body at rest + moving around (steps, else the chosen activity) + workouts = used; food eaten; the gap as the big number ("711 kcal under today"); workouts never added to the eating target; no praise |
| `copy.js` | the few sentences the engine returns (draft wording from the mockup and compliance doc) |

## Engine on the store and bus (`engine.js`, `engine-state.js`, `engine-setup.js`, `engine-energy.js`)
`createDiet({store, bus, today, now, rand, kv, inventory, estimators, partnerUid, appVersion, textVersion})` returns `diary`, `recipes`, `foods`, `setup`, `weekly`, `pace`, `targets`, `energy`.
- A change loads a copy of the state, runs the pure function, writes only the difference (create / update / soft delete by record id) in one batch, hands stock to `inventory`, then emits.
- **Kinds used** (all already in `data/kinds.js`, no new kind): reads `foods recipes meals diary goals checkins workouts cardio`; writes `foods recipes meals diary goals`. Fixed ids in `goals`: `setup`, `targets`, `pace`, `proposal`.
- **Events** (all already in `core/bus/catalogue.js`, no new type): emits `meal.logged`, `meal.skipped`, `recipe.saved`, `nutrition.goalsChanged`. Listens to nothing: reads are on demand with no cache, so there is nothing to clear on `body.statsChanged`, `workout.finished`, `cardio.saved` or `checkin.saved`.
- The safety-screen ticks are never stored. Only the mode (with version and date) is kept, on the device (`kv` key `diet.mode`). The store keeps the birth year, not the birth date.
- Partner: reads use `{owner}` and the server; the store's permit decides. Writes are always the signed-in person.
- `inventory` is an interface (`read()`, `write(groceryState)`); without it the hand-off is skipped and the diary still saves. `estimators` carries the Training engine's `cardio(entry, kg)` and `cardioSteps(entry)`; without them only watch values saved on the cardio entry count.

## Not done
- No UI, no AI, no photo/voice, no plan-from-pantry, no money slider (later B5 parts). No food search/barcode (server food store).
- `phase.js` works on the old state shape; the adapter that loads recipes/meals/goals from the store, applies it and writes the difference is not built.
- `pantryUsage` (usage counts) is computed but not stored anywhere yet (needs a home).
- Recipe and food CRUD is only `save`/`list`. No recents, saved meals, trash or undo window (Training has them; Diet's live app has none either except `undoLogMealWith`).
- Emulator not run (as for core).

## Left for the CEO (RULES P-1: not ported, or ported with a flag)
Not ported:
1. **Gemini key / AI food-label code** in `apps/diet.html` (`ffKey`, `geminiCall`, `nutritionWarnings`): replaced by the AI door; the user-key flow does not fit paid AI.
2. **Open Food Facts barcode lookup** (`lookupBarcode`, `offFetch`): belongs to the server food store (diet-next 11).
3. **Local seed data and migrations** (`makeFinalState`, `migratePlanV5`, `migrateFeatures*`, `adoptPersonalGoals`, built-in Grocery links): personal seed data; replaced by the one-time data migration (T-007).
4. **Two fixed profiles and profile switch** (`activeProfile`, `setProfile`): replaced by the signed-in person and the partner view.
5. **Diet's own pantry list** (`state.pantry`, low-stock insight for foods not linked to Grocery): duplicates Inventory. Kept inside `applyConsumption` only so the golden tests match; the engine passes an empty list.
6. **Yield calculator** (`calculateYield`, `saveYield`) overlaps the big-pot `batch` fields.
7. **`C.energy`, `C.cardioKcal`, `C.liftKcal` in `diet-core.js` and the "Burned (TDEE) / Surplus / Deficit" tiles** in the Progress tab: replaced by `energy-card.js` (and they duplicate the Training ring).
8. **`confirmBundle`** (page): same job as `logMealWith`; the page version reads the form, so there is no separate golden test.
9. **Export JSON, charts, DOM render code, the missing Habits tab**: UI or Backup engine.
Ported with a flag:
10. **Streak** (days with protein at 90 %): with an eating-disorder flag the engine says `showTotals: false`; the UI must hide streaks and totals there. A streak must never reward the faster pace (compliance 2.6.5 #6).
11. **Calorie floor for gain and keep**: the floor is also applied (cannot bite in practice).

## Decisions made / open for the CEO
- **O-1 pace cap.** The CEO set 0.75 % and 1 %. Compliance 2.6.2 also has "never above 1.0 kg a week". Kept: it only bites above one hundred kilos of body weight (at one hundred and twenty it gives 1.0, not 1.2). Change in `config.js` if the CEO wants pure 1 %.
- **O-2 age gate.** With a birth year only, age is the year difference (the mockup rule), so someone who turns 18 later in the year passes up to a year early. Accepting a full birthdate is supported (`birthdate`); the screen should ask for month and day, or the legal lead accepts the margin.
- **O-3 "On track".** The CEO's Energy-card wording ("On track: 711 kcal under") against compliance 2.6.5 #6 (no praise for restriction): the card says "On track" only when eaten is within the target band; under the floor it shows the floor sentence; `praise` is always false. Needs a read by the clinician.
- **O-4 protein weight.** g per kg uses current weight (as the mockup); compliance suggests goal weight or a cap for high body-fat share. Dietitian to decide.
- **O-5 mode on the device only.** A second device asks the safety screen again (by design, compliance 2.2). `goals` is a shareable kind, so the mode is not put there.
- Proposal records and the pace record sit in `goals` with fixed ids, not new kinds.
