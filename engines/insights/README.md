# Insights engine (B11, "Body slice", no UI)

Pure modules in `engines/insights/`, tests in `engines/insights/test/`. Run: `node --test "engines/insights/test/*.test.js"` (Node 22, 69 tests, about 2 s).
Spec: `docs/product/analytics-ten.md` §3, §4, §7, §9; wording rule U-10; sample words and numbers from `design/analytics-mockup.html` (all made up).

## How it works
Each insight is a **declarative definition** (`defs/*.js`): `inputs` (key + data kinds read), `privacy.partner` (`view` or `never`), `measure(data, ctx)` (the minimum data and the facts; returns `{needs: "1 more weigh-in"}` and never a verdict under the minimum), `outcomes[]` (first `when` that matches wins: headline advice, one supporting line, one action id and label, optional small visual), `why(f)` (numbers, tables, chart with its table, note), `basis`, `early`.
`engine.js` runs them: `createInsights(defs, {bus}).run(data, {today, viewer, owner, levelOf})` returns cards or `{id, needs}`; `cards()` only the cards; `publish()` runs for the owner and emits `insights.updated`. The caller hands in plain series (no store reads here; the app layer maps engines to these inputs).
`card.js` builds the card: `{id, app, topic, question, headline, support, badge ("Just a hint" on early cross cards), confidence early|ok, basis, dataNote (the note behind Why?), visual, why, action{id,label,params}, visibility, outcome, updated}`.

| File | Job |
|---|---|
| `config.js` | every threshold, minimum and word limit; the t table (two-sided 2%) |
| `stats.js`, `pairs.js` | median, split-and-compare against normal ups and downs (no fitted model); days to weeks, change, pairing (same week or next) |
| `wording.js` | `lint(card)`: no `%`, no jargon, no causal word, length limits, "may be linked" on cross cards, no arrows. The engine throws if a card fails it |
| `privacy.js` | `mayView`: owner always; others only if the definition allows partners and every kind read has a grant of at least view. Skin, money, photos never. Missing answer = no |
| `defs/training.js` | T1 stronger, T3 push or ease off (needs sleep), T2 balance, T4 plan |
| `defs/diet.js` | D1 today (the Energy card in words), D2 diet working, D3 goal date as a range (uses `diet/trend.js`, `diet/goal-date.js`) |
| `defs/cross.js` | X1 sleep and training, X3 protein and squat |
| `custom.js`, `catalog.js` | `customDef({first, second, weeks 4/8/12, lag same/next})`, `dataCheck()` ("You have 7 weeks of both. Enough for a hint."), the list of pickable series |

Input shapes are in the definitions' `measure` (T1 `e1rm`, T3 `sleep.nights` + `legs`, T2 `muscles`, T4 `plan`, D1 `energy` = the Diet `energyCard()` result + `meals`, `band`, D2/D3 `weighIns` + `weightGoal`, X1 `sleep` + `sessions`, custom `series[id]`). Samples: `test/fixtures.js`.

## Tests
Mockup parity (headline, support, action, data note and every table of the 9 cards + the builder question equal the HTML, read from the file), thresholds and minimums just under and over (T1 to X3, custom), wording on every outcome and a lint check that catches bad text, privacy (partner without share gets nothing, each grant, cross cards need every grant, custom and Skin/Budget never), noise (200 seeded series: X1, X3 and custom each at or under 10 cards; a true link is found 28 of 30), table parity, ties and flat data, 2 years of data under 100 ms, bus event, structure (under 300 lines, no network/DOM/store).

## Decisions
- **Hint level.** The mockup shows X1 with "only 3 short nights" and X3 with 7 weeks, under the spec's sure minimum (21 nights, 8 per side; 8 weeks). So: hint from 3 per side (X1) or 6 weeks (X3 and custom), `confidence: ok` from the spec minimum. Both show "Just a hint".
- **Cross cards are shown only for a real link in the helpful direction;** otherwise `needs: "No clear link yet"` (a custom insight shows "No clear link yet." as a card, because the person asked).
- **Noise guard:** a two-group comparison with a two-sided 2% t test plus a gap of at least 10% of the range (custom) or 10% of the lower side (X1). 5% gave 7% false cards on noise.
- X3 is the custom factory with a fixed 100 g split; its mockup twin is the custom card, so they share words.
- Weights are told to 0.1 kg (the mockup shows 70.5 and 0.9), not the 0.5 kg of the spec.
- D2 and D3 (weights) and T3 (sleep) are never shown to a partner; custom insights never.

## Part 2: every app, X2 and X4-X10, recap, rank, adapters (38 definitions)
| Where | What |
|---|---|
| `defs/diet2.js` | D4 protein, D5 water (app `water`) |
| `defs/budget.js` | B1 on plan (uses `engines/budget/pace.js`), B2 bills before payday, B3 normal month, B4 saving. Never shared with a partner |
| `defs/home.js` | C1 fair share (by effort), C2 slipping, C3 this week; P1 how am I doing, P2 which day, P3 easier; S1 improving, S2 new product (never claims a cure), S3 routine. Skin never shared |
| `defs/slots.js` | pattern factory (busiest part of the day or week must beat an even spread, z test): X6 weekend meals out, X9 focus time, O1 To-Do weekdays |
| `defs/other.js` | K1 Schedule tomorrow, K2 Clock focus, K3 Grocery spend, K4 Calendar busiest day, K5 Notes pinned |
| `defs/cross2.js` | X2 food and weight, X4 skin and sleep, X5 water and energy, X7 snacks and diet, X8 chores after leg day, X10 sleep and pledges: the weekly or daily pair factory in `custom.js` (`grain`, `min`, `want`, `text`) |
| `recap.js` | `recap(metrics, today, {hide})`: Body, Home, Day; 3 sentences at most, chart record, one action, basis "From 5 of 7 days"; skipped under 3 days; weight and sleep lines drop when the person hides them; `isRecapDay` (Sunday) |
| `rank.js` | `rank(results, {screen: today / app / widget, app, size, today, shown, off, recaps})`: Today = one strongest cross card (not shown in 7 days, never a second in a day, recap on Sunday); app tab = own cards (and cross cards that use the app) best first, 6 max, 1 column phone and medium, 2 expanded and large; widget = one; `missing` lists what a "needs" card lacks |
| `adapters/` | `loadRecords(store, today, {owner})` (dated kinds read a 120-day window; no household or no grant gives an empty kind), `buildData(rec, ctx)` (pure, every input of every definition), `recapMetrics`, `compute({store, ctx, owner, viewer, levelOf, household, view, extraDefs})` = load, build, run, recap, rank |

Adapters use the Training engine (`bestE1rm`, `muscleVolume`, `muscleGroupFor`, `setVolumeKg`, warm-ups left out), Diet (`trendOf` slope, goal range) and Chores (`share` by effort). Budget, Grocery, Pledge, Skin, To-Do, Schedule, Clock, Calendar and Notes engines have no insight-ready functions or do not exist, so those adapters read the kinds as written in `docs/DATA-MODEL.md` §3.3 (not the apps' internal "book" shapes).
Privacy added: household kinds (`chores`, `choreLog`, `shopLines`, shared `tasks`) are visible to a household member (`household: true`) without a level; everything else needs a grant of at least view for every kind it reads.

### Assumptions (field names the model leaves open; change in the adapter, not the definitions)
`checkins.sleep` is hours and `checkins.energy` a number; `budgetCategories[].limit` (or `monthlyLimit`) is monthly; `incomeSources[].nextDate`, `bills[].nextDue`, `accounts[].balance/type 'savings'/goal/monthly/startDate`; `skinProducts[].startDate`; a skin night is done when any step is done; `skinCheckins` kind `pimples` with `value`; `pledges[].log {date: 1|0}` (the pledge with most check-ins); `tasks.doneAt` an ISO string (a number needs the caller's `dateOf`); `focusSessions.startedAt` an ISO local string; `trainingPlan.week[dayName].status === 'Train'`; 16 waking hours for Schedule; `choreLog` kind missing = done. Products' snack words are guessed (`/snack|chips|biscuit|.../`).

## Not done
- D3-style "Early" badge: shown on cross and custom cards only, as in the mockup.
- Recurring calendar events are not expanded (K4 counts stored events only). To-Do `dependsOn`, subtasks, Weekly "Today" widget layout and the dailyScores cache are not used.
- Chart records are data only (no drawing). No UI. The Training "Details" tables (weekly volume, split share) stay with the Training engine.
- Not run against the Firestore emulator: `loadRecords` is tested with a fake store that mimics `query(kind, where, {owner})`, not the real store or rules.
- Sleep source is still the open CEO question (`checkins.sleep` today; the Health bridge will replace the adapter line).
- `engines/water` tests were failing in one full-suite run (another builder's work in progress); not touched here.
