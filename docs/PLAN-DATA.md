# Plan data (shape only)

The phased plan is data, not code. It lives in Firestore at `users/{uid}/apps/hub/data/plan` as `{json, v, updatedAt}`,
where `json` is the plan as a string. **This file describes the shape; it holds no plan values.**

Flow: `assets/plan-loader.js` (after sign-in, device copy first) -> `PlanEngine.build(data)` in `assets/plan-engine.js`
-> `window.BHARGAV_PLAN` (same API as before) -> window event `plan-ready` (`detail.plan`, null when cleared).
`HubPlan.settled(ms)` lets a page wait briefly for the first load. A device copy is kept in `localStorage`
`hub-plan-cache` (tied to the uid, removed on sign-out).

Every caller must cope with `window.BHARGAV_PLAN` being undefined (other people, offline first start) and redraw on `plan-ready`.
Callers: Training (`gym/index.html`), Diet (`apps/diet.html`), Pledge (`apps/pledge.html`), the Hub (`assets/app.js`, `assets/phone-home.js`).

| Field | Meaning |
|---|---|
| `v` | data version (1) |
| `effective`, `end` | first and last date of the plan (`YYYY-MM-DD`) |
| `startWeight`, `heightCm`, `targetLow`, `targetHigh`, `targetCentral` | body targets |
| `days` | weekday names in plan order |
| `phases[]` | `{n, name, short, start, end, cal, protein, carbs, fat, weight, loss, purpose, effort, cardio, steps, training, keepNote?}` |
| `deloads[]` | `{start, end, label, taper}` |
| `rules[]`, `mealSplit[]` | roadmap decision rules; meal split table |
| `menus` | per phase number: recipe key -> `[{foodId, qty, unit}]` |
| `cat` | exercise catalogue: key -> `[name, equipment, cue]` |
| `dshort` | weekday -> short id used in exercise ids |
| `workouts` | phase number -> weekday -> `[{key, sets, a, b, rest, top?, back?, drop?}]` |
| `warm`, `cool` | warm-up items and cool-down text per weekday |
| `week` | weekday -> `{main, cardioKind or cardio, purpose, status}`; `main`/`purpose` may be `{le, lo, hi}` (value by phase number) |
| `restDayNotes` | weekday -> note |
| `text` | text templates: `topSet`, `deloadPlan`, `taperNote`, `deloadNote`, `coolNote`, `cardioJoin`, `deloadCardio`, `deloadRestMax`, `taperWarmItems` |
| `surya` | warm-up rounds: `taper`, `deload`, `ramp{phase, steps, max, note}`, `windows[]`, `dflt` |
| `prep` | preparation-set notes: `taper`, `deload`, `byPhase`, `windows[]`, `dflt` |
| `diet` | `{profileId, profileName, dinnerMealId, plannedIdPrefix, dinnerRule, recipeFor, recipeText, totalKeys, totalExtras}` |

## Personal values (second private document)

Everything else that is personal lives in a second document next to the plan: `users/{uid}/apps/hub/data/personal` as `{json, v, seeded?, updatedAt}`.
Loaded after sign-in by `assets/personal-loader.js` (device copy first, key `hub-personal-cache`, tied to the uid), published as `window.HUB_PERSONAL`,
event `personal-ready`, `HubPersonal.settled(ms)`, `HubPersonal.get(key, default)`, `HubPersonal.fill(object, key, rename)`.
**This file describes the shape; it holds no values.** Every reader copes with `HUB_PERSONAL` being undefined and redraws on `personal-ready`.

| Key | Meaning | Read by |
|---|---|---|
| `goals` | person name -> `{start, target, startDate, endDate, band?}` (weight goal and dates) | Hub Insights, Pledge, Diet progression |
| `nutrition` | profile id -> `{calories, protein, carbs, fat}` (daily goals) | Diet (new and reset state, phase menu) |
| `water` | person name -> default daily water goal in ml | Hub water, Pledge |
| `gym.profiles` | profile id -> `{tagline, brandB2, heroText, heroEyebrow?, program{startDate,endDate,startWeight,targetWeight}, phases?, plateauRules?, trainingRules, dietTargets, dietRules?, supplements?, waterTarget, habitSubs{key: text}}` | Training |
| `gym.plan` | text and targets that go with the phased plan: `heroText, steps{phase: text}, lifting, cardio, sleep, hydration, phaseChanges, trainingRules` | Training |
| `routine` | person -> weekday -> `[[start, end, activity, category?]]`; `saturday{laundry, deepclean}` (the two alternating Saturday versions) | Schedule, Hub, Pledge (`assets/day-blocks.js`) |
| `weather` | `{lat, lon, label}` fallback place when location is denied | Hub weather |

Release 1 seeds the document once from `assets/owner-personal.js` (either profile of the shared login may seed it); Release 2 (`release2b`) deletes that file and the seed code.
After that the document is created outside the app. With no document the code shows neutral stand-ins (no dates or weights, generic calorie goals, no routine blocks, a neutral weather place).

Check after any change to the engine: `node` parity script compared the old file and engine+data on 66,900 outputs (dates, warm-ups, diet apply/restore);
`BASE=<checkout before the move> node tools/test/plan-move.js` covers the pages (Training, Diet, Pledge, Schedule, Hub) at 390 and 1440, owner and other profile, empty database, late and offline.

## Where these documents live in the new data model (data lead, 2026-12-17)

The paths above (`users/{uid}/apps/hub/data/plan` and `.../personal`) are old-model paths. The rules in `firestore.rules` make every
old-model path **read-only**: no write rule reaches it. So after the new rules are published, nothing could update either document there.

- **Plan:** moves to the kind `personalPlan`, id `main`, at `users/{uid}/personalPlan/main` (owner only, never shared, never granted; `docs/DATA-MODEL.md` section 5).
  Fields stay `{json, v, updatedAt}` plus the five stamps. Sensitivity H+ (it holds body targets).
- **Personal values (`HUB_PERSONAL`):** no kind exists for it. **Proposal, needs the Data lead and the owner:** a second `personalPlan` record, id `personal`
  (same class, same rules, no new rule needed). The alternative, a `settings` record, would be wrong: `settings` also exists at household level and holds only app preferences.
- The loaders (`assets/plan-loader.js`, `assets/personal-loader.js`) must read the new path and fall back to the old one until the migration (DATA-MODEL section 4) has copied the documents. That change needs a mockup-free migration plan (D-5) and is not made here.
