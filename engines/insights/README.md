# Insights engine (B11, "Body slice", no UI)

Pure modules in `engines/insights/`, tests in `engines/insights/test/`. Run: `node --test "engines/insights/test/*.test.js"` (Node 22, 38 tests, about 1 s).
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

## Not done
D4 protein, D5 water, T5-T6, Budget, Chores, Pledge, Skin, X2 and X4 to X10 (same factory, need data inputs), `recap.js`, `rank.js` (which card goes to Today). No adapter from the store and engines to the input shapes. No UI or charts (the chart records are data only). Sleep source (Health bridge or Clock) is an open CEO question; the engine reads `sleep.nights`. Muscle-group "Details" tables (weekly volume, split share) stay with the Training engine.
