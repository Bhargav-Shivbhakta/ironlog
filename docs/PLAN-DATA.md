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

Check after any change to the engine: `node` parity script compared the old file and engine+data on 66,900 outputs (dates, warm-ups, diet apply/restore);
`node tools/test/plan-move.js` (needs `BASE` = a checkout that still bundles the plan) covers the pages.
