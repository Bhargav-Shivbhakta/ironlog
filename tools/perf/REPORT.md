# Performance report (2026-12-17)

Targets: `docs/DONE.md` §3 Speed. All data is made up. Nothing here is committed.
Re-run: `NODE_PATH=$(npm root -g) node tools/perf/profile.js --jobs` (doors, about 15 min), `node tools/perf/hotpaths.js` (5 years of data, about 1 min), `node tools/perf/bytes.js` (static bytes, 1 s).

## How it was measured, and what it cannot tell you

- **Doors** (`profile.js`): Chromium, 4x CPU slowdown, slow 4G (1.6 Mbps, 150 ms RTT), median of 2 runs. Playwright's `route.fulfill` skips the network stack, so each response is delayed by RTT plus queueing on one shared link, by its gzip size. Cold = empty cache. Warm = second visit, files answered from a local cache with no delay (the doors register no service-worker cache yet, so real warm will differ). Ready = `boot()` finished (`window.__today` set). Google Fonts CSS is counted as an estimated 1.2 KB gzip.
- The sandbox CPU is slower than a mid-range phone's would be at 1x. The absolute seconds are therefore pessimistic. The bytes, file counts and request waterfalls are not affected, and those alone fail the budget.
- **Hot paths** (`hotpaths.js`): node, no DOM, engines on the in-memory store (`data/store`) filled with about 5 years (1,826 days) of records. "Phone ms" = node ms x 4. Medians of 5. Single runs vary by about 30% (garbage collection with 60k records in memory).
- "Reads" are rows the store returned from the **device cache**. Billed Firestore reads happen only on a cold cache or through the delta listener (`data/sync/sync.js` `watchDelta`). A new device or an evicted cache pays the full count, so the unbounded reads below still matter.
- Firestore reads on open through the stub log: **0 for every door** (the doors still use the device store and dev backends), so the "3 to 5 reads" target is not measured yet. Re-measure after Firebase is wired.
- Not tested: a real phone, real network, the live Firebase project, the Firestore emulator, the service worker, offline, Today with many widgets, or any door except the first screen. Pledge, Skin and Chores doors are the same shell with a placeholder app.

## 1. Doors, measured

Budget: bytes <= 80 KB gzip (Today 150), ready cold <= 1.5 s, warm <= 0.5 s, no task > 50 ms. **Every door fails every line.**

| Door | Phone: KB gzip / files | cold s | warm s | Long tasks cold (n / worst ms) | Laptop: KB gzip / files | cold s | warm s |
|---|--:|--:|--:|--|--:|--:|--:|
| today | 253 / 133 | 3.7 | 2.3 | 8 / 2287 | 510 / 268 | 7.2 | 4.1 |
| training | 277 / 135 | 3.6 | 3.9 | 11 / 1067 | 459 / 252 | 7.0 | 6.8 |
| diet | 272 / 133 | 3.9 | 2.5 | 8 / 1164 | 450 / 250 | 8.4 | 7.4 |
| todo | 272 / 133 | 3.7 | 3.0 | 9 / 1015 | 445 / 248 | 8.3 | 6.6 |
| schedule | 260 / 132 | 4.7 | 3.2 | 11 / 1473 | 481 / 256 | 9.0 | 4.9 |
| grocery | 260 / 132 | 4.3 | 2.7 | 12 / 1113 | 459 / 254 | 8.8 | 8.3 |
| budget | 260 / 132 | 5.1 | 3.5 | 12 / 2033 | 441 / 246 | 10.0 | 8.0 |
| skin | 260 / 132 | 3.9 | 6.0 | 8 / 1011 | 452 / 247 | 8.0 | 7.5 |
| chores | 480 / 257 | 6.6 | 4.8 | 10 / 322 | 444 / 248 | 7.5 | 5.2 |
| pledge | 452 / 247 | 7.3 | 6.2 | 13 / 469 | 453 / 253 | 8.3 | 6.4 |

Reads on open 0, JS errors 0, 404s 0 on every door.

Why it is heavy (`bytes.js`, static import graph from `doors/boot.js`):

- 408 files exist; 89 are loaded eagerly: 409 KB raw, 154 KB gzip of JavaScript. Browser totals above are higher because they include CSS, `icons.svg` and the HTML. Modules are unbundled, so the first screen waits on one RTT per import level. The plan is a CI bundle step (A-6), so file count is partly expected. **Bytes are not.**
- **`doors/door.js:20` imports `features/integration/seed.js` statically** (used at `door.js:42` only when `bk.devSeed`). `seed.js:3` imports `features/training/sample.js`, which imports the whole Training engine (24 files, 48 KB gzip) and Diet sample data. Every door pays for it. What-if (`bytes.js --without features/integration/seed.js`): eager JS drops from 154 to **91 KB gzip** and 32 fewer files. Fix: `const { seedHub } = await import('../features/integration/seed.js')` inside the `if (bk.devSeed ...)` branch. Applying it needs a mockup-free bug fix, but `doors/` is being edited, so it is left to the builder.
- Phone loads 133 files; laptop and tablet 250. The extra widget views for the L, W and T sizes load whether or not they are on screen. Load a widget's views only when its size is shown.
- `features/today/today.css` is 29 KB raw (7 KB gzip) and `features/training/training.css` 16 KB; every door loads both. Split per door.
- Boot long tasks of 0.3 to 2.3 s (8 to 13 per door). Not profiled by function yet (no DevTools trace in this sandbox). Candidates: the dev seeding above (about 200 workouts and diary rows written one by one), building every registered widget before the first paint, and parsing 150 KB of unbundled JS. Re-measure after the seed fix.

Tap to feedback (`profile.js --jobs --jobfiles training-core`, phone, 4x CPU, Event Timing from pointer down to the next paint, budget 100 ms): only **15 of the 44 Training core jobs ran to the end** before the 10 minute limit (the other 29 timed out waiting for a control, mostly because 4x CPU makes each page reload take 5 s or more in this sandbox, or were cut off). Of those 15, **14 have a tap over 100 ms; the worst is 768 ms**. Taps that open a sheet or a chart are the slow ones (History and the merged volume chart 432 ms, Insights "Why?" 248 ms, switch to lb 232 ms); logging a set was 64 ms. Treat this as indicative only: the sandbox CPU inflates it, and the other seven job files (water, diet, budget, chores, grocery, to-do, schedule) were **not measured**. Run them one at a time with `--jobfiles`.

## 2. Hot paths at 5 years of data

Phone ms = node ms x 4; budget 100 ms. Data: `tools/perf/sample/gen.js` (training 3.5k records, diet 9.9k, budget 5.6k, to-do 14.6k, chores 7.3k, grocery 11.1k, schedule 12.5k).

| Call | Phone ms | Rows read | Verdict |
|---|--:|--:|---|
| todo `load()` on open | 635 | 14,608 | OVER, reads every task ever |
| budget `derived()` (Budget screen and widget) | 487 | 5,619 | OVER |
| budget `book()` (runs again on every add, edit, delete, pay) | 227 | 5,619 | OVER |
| grocery `allLines()` | 373 | 10,440 | OVER (used for price book and recents) |
| training `analytics()` (Progress tab) | 247 | 3,496 | OVER, reads all history |
| training `progress()` | 114 | 768 | OVER |
| training `lastTime()` x 6 (workout screen) | 135 | 1,716 | OVER, reads 286 rows per exercise (N+1) |
| training `recovery()` | 107 | 286 | OVER (just) |
| insights `compute()` (before this work) | 6,459 | 34,099 | OVER |
| insights `compute()` (after) | about 330 | 4,093 | OVER on phone; `engine.run` itself is 15 ms |
| training `streak()` | 49 | 2,184 | ok on time, reads every check-in ever |
| schedule `day(date)` | 86 | 926 | ok, but reads every event ever on each day |
| todo search per keystroke | 58 | 0 | ok |
| training history search per keystroke | 1 | 0 | ok |
| training history list (group by week) | 27 | 0 | ok |
| todo views (today, upcoming, board, tags, recap, digest) | 0 to 57 | 0 | ok |
| chores `plan()` | 14 | 388 | ok |

No n log n violation was found in a pure function. The costs are **reads of whole histories** and **repeated full scans**. Search while typing is fast because it filters in memory; it also has no debounce need today.

## 3. Fixes made (shared code, not committed)

1. `data/store/memory-backend.js`: queries and watch snapshots copied every document of the collection and then filtered. They now filter and order the stored data, copy only the answer, and read through a per-collection index instead of scanning the whole cache. Training reads of 286 rows: 30 to 7 ms. 62 data tests pass (1 skipped, as before).
2. `data/store/query.js`: every query carries `['deleted','==',false]`, which ran `JSON.stringify` twice per document. Primitives now compare directly.
3. `engines/insights/adapters/index.js`: `loadRecords` read **every transaction, shopping line, focus session, task and event ever**. Now windowed by the field each adapter reads (`WINDOWED`): 34,099 rows to 4,093, 1.6 s to about 0.1 s (node). Test `engines/insights/test/windows.test.js` compares cards on 5 years of data: headline, support, action and outcome are identical on all 38 cards. **Decision for Bhargav:** the "From N ... in W weeks" basis and Why? numbers of four cards (X6 meals out, X9 focus, O1 tasks, K2 focus) now count the last 4 months, not every record since the first. The test pins exactly those four.
4. `engines/insights/adapters/body.js`: `sessionsInput` rebuilt the unit map once per set (n squared), 25 ms to 0.5 ms; `legsInput` scanned every lift for each of 56 days, 5.2 ms to 0.7 ms.
5. `functions/index.js`, `functions/runtime/groups.js`: modules load on first use (`lazy()`); `minInstances: 1` for the calls a person waits on (`HOT`: myCircles, createHousehold, joinHousehold, foodSearch, foodBarcode, weatherForecast, healthWidget, registerPush, startTrial). **Off** until `HUB_WARM=on` is set at `firebase deploy` (README updated). Honest size of the lazy-import win: own modules cost only 9 ms of the 150 to 190 ms index load; the rest is `firebase-functions` itself (139 ms), so the real cold-start answer is minInstances. 159 of 161 function tests pass; the 2 failures (`catalog` and `firestore.indexes.json`) fail the same way without my change, from the uncommitted `data/kinds.js` edit.
6. New tools: `tools/perf/profile.js`, `hotpaths.js`, `bytes.js`, `sample/gen.js`. The older `measure.js` is untouched.

## 4. Exact fixes for the builders (app folders, not applied)

Ordered by impact.

1. **`doors/door.js:20` and `:42`**: load `seed.js` with `import()` only in the `devSeed` branch (-63 KB gzip, -32 files on every door). Then split `today.css` and `training.css` per door, and load widget views for L, W, T on demand.
2. **`engines/todo/engine.js:35-44` `load()`**: reads all tasks, all deleted tasks twice (mine and household) and the partner's. Load open tasks plus tasks done in the last 90 days (`done == false`, and `doneAt >= from`) and keep older done tasks behind a "Done" screen that queries on demand. **`:47`** `watch` does `S.tasks.findIndex` per change: index by id (`Map`), or a first sync of 15k records is 100M comparisons. **`:28` `live()`** filters all tasks on every view call; keep a cached array that `put`/`add`/`del` update. `:30` `byId` is a linear `find`; use the same Map.
3. **`engines/budget/engine.js:25-34` `book()`**: 22 queries of everything, called again by `addTxn` (`:44`), `editTxn` (`:49`), `deleteTxn`, `againTxn`, `repeatTxn`, `payBill`, `unpayBill`, `put`, `settle` (`:59-106`). Cache the book and update it from the write that was just made (every write already returns the record); re-read only when the bus reports a remote change. Read transactions with `['date','>=', first day of last month]` for `derived()`, and the rest on demand for history, search and tax.
4. **`engines/budget/figures.js:11` `mySpendIn` and `engines/budget/month.js:13` `categorySpend`**: one full scan of all transactions per category and per scope (12 x history). Group once: `Map(categoryId -> total)` for the month. **`figures.js:59` `recent`** sorts every transaction to take 8; pick the top 8 in one pass.
5. **`engines/training/engine-tools.js:39` `analytics()` and `:31` `progress()`**: `logs(36500)` and `logs()` read all check-ins, workouts and cardio on each open of Progress. Keep running totals in one record (`trainingPlan/totals`, updated by `saveWorkout` and `saveCheckin`) and read the last 400 days for charts.
6. **`engines/training/engine.js:91-92` `lastTime`**: runs `lifts()` (the 400-day query) once per exercise, and `history.js:15` re-sorts it each time. For the 6 to 10 exercises of a workout screen that is 6 to 10 queries. Read once per workout (pass `lifts` in, or memoise per day) and build a `Map(exerciseKey -> last log)` in one pass. **`engine.js:124` `streak()`**: `store.query('checkins', [])` reads every check-in ever; `workoutStreak` looks back 500 days at most, so add `['date','>=', today - 500]`.
7. **`engines/grocery/engine-trips.js:16`, `engine-views.js:27` and `:51`** call `allLines()` (every line ever, `engine.js:34`) to build the price book and recents on each add or open. Keep a price-book record per product (last and average price, updated when a line is bought) and read only the last 8 weeks for recents.
8. **`engines/schedule/engine.js:49` and `:51`** `dayData` calls `eventsAll()` for every `day(date)`. The week view calls it 7 times. Query `['start.date','==',date]` plus the recurring events separately (they are few).
9. **`engines/insights/adapters/home.js:91` `pledgeSeries`** (6 ms of the 16 ms `buildData`): ignore log entries older than 120 days. Optional.
10. **`functions/adapters/plaid.js:70-71` `commit`** writes each bank transaction with its own awaited `set` (500 transactions = 500 round trips in a row), and **`functions/data-rights/purge.js:18` and `:25`** deletes one document at a time (up to 2,000 in a row). Use `ctx.db.bulkWriter()` or 400-document batches. Background jobs, not the 300 ms callables, so lower priority.

Insights on the phone still needs a plan: a full run is about 330 ms. Compute it off the first paint (idle callback or after the widgets draw) and cache the result per day; the engine part (15 ms) is fine.
