# Grocery (with Cook): second fresh verify, 2026-12-21

Verifier (P-5, fresh agent), brief `docs/briefs/app-verifier-brief.txt`, re-check scope (CEO cost rule): the 3 earlier fails, one control-by-control comparison with the original, then the automated checks. Areas that passed in verify 1 were not sampled again. Tree: 1c80dad (Grocery files are the same at HEAD d92a649). Scripts and shots: `/home/claude/work/review/grocery/`, `/tmp/ci/gv2-*/`.

## Verdict: FAIL (1 fail, small)

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **The new Products page has no route.** `pages.js` now lists `products` in `PAGE_TITLES`, so `PAGE_ROUTES` holds `grocery-products`, but `core/router/routes.js:29` `GROCERY_PAGES` was not updated. Q-1 fails because of it: `core/router/router.test.js:55` "every Grocery and To-Do page is a route of its door" fails with `grocery-products: undefined`, so rules-check reports 1580/1581. In the real door on a laptop (>700 px), Products opens as a page and calls `router.go('grocery-products')` (`controller.js:76`). The router sends an unknown name to the landing page (`router.js:24`), and `route()` then closes the open page (`controller.js:89-90`). So More → Products on laptop would most likely open and close straight away, and `#grocery-products` cannot be linked to. The dev page has no router, so the job files pass at 1440 and miss this. Not clicked in the real door: the local browser lock stayed busy (400 s timeout). | `node --test core/router/router.test.js` → `not ok 10`; `/tmp/rc-gv2.txt` Q-1 line | Add `products: 'Products'` to `GROCERY_PAGES` in `core/router/routes.js`, or build it from Grocery's `PAGE_ROUTES` so the two cannot drift. Then run the router test and the Products job once in `app/grocery/index.html` at 1440. |

## The 3 fails from verify 1
1. **NaN on Cook: FIXED.** `html.js:10` `fmtN` now returns `''` for anything that is not a number, and the plate shows "—", "weigh the pot first" and "not weighed yet". Shown at dinner (pot not weighed) in L at 390 and 1440, Wide 1440, and dark 390 (`gv2-ui` shots `gl-cook-390.png`, `wide-1440.png`, `dark-390.png`). `grocery-cook-dinner.json` passes 6/6 at 390/820/1440. Putting the old `fmtN` back made 2 feature tests fail (the NaN sweep, and Cook at dinner); restored, diff empty.
2. **GRO-133 delete a product: FIXED.** More → Products → Edit → Delete product (`g.proddel`) calls `engine.removeProduct`. That keeps week lines as plain items and removes the pantry record and the product, the same as the live `deleteProduct`. Undo is in the unit test (`model.test.js:63`). The job passes 3/3 widths. Its name says "and Undo it", but it does not tap Undo, so Undo was not clicked for real.
3. **GRO-175 trip search: FIXED.** Trips and budget has a search box (`#gh-q`) and "No trips match that search." The job passes 3/3. Making `historyRows` ignore the filter made `model.test.js` test 11 fail; restored.

## Control by control (original `apps/grocery.html` + Cook in `apps/diet.html` against the new app)
All 34 live handlers in `grocery.html` (onclick/onchange/oninput) were matched against the README table (`features/grocery/README.md` §Control by control) and the code. Every one has a home:
- **Moved, judged OK:**
  - The ± steppers became typed numbers in the Item sheet (rule: no up/down arrows).
  - The week `<select>` became arrows plus Coming up rows.
  - Add item became 2 steps: Add, then the Item sheet for quantity, price and brand. Those fields are all still there (`addItem` fields `addQty`, `addPrice`, `addSubName` became Planned, Price each and Different brand).
  - Delete record and Reset week became one button. I checked this: the live `deleteHistoryTrip` and `resetWeekData` (`grocery.html:316-317`) do the same thing, `resetWeekLines` plus removing the history record.
  - The Product dialog: every field of the live `saveProduct` (`pn ps pp pnote pcat plink ppunit ppqty psunit pssize` + macros) is in `sheets-c.js`.
- **Left to Diet, judged OK with one note:** `cookRemove` and `cookAdd` (take a recipe out of a meal, add one) are covered by Diet → Meals of the day (`a.slot`, `a.sr`, `a.ssave` in `features/diet/actions-app.js`). `cookMake` (create the slot *for the other person*) has no exact home: Diet's "New meal" makes a meal only for you. That is fair, since Cook now only reads Diet and each person owns their meals, but it is a small loss to note for the CEO as a P-1 line (not counted as a fail).
- **Dropped with P-1 lines:** the fixed two-name pill and brand, `mergeRemote`, and `migrateCatalog`.
- `cookTick`, `cookPick`, the method, the totals line, and carbs and fat all work (carbs and fat are new in the big views; shown in Wide).

## Automated checks
- Golden and feature tests: `node --test engines/grocery/test/*.test.js features/grocery/*.test.js`: 60/60 pass. Two breaks were made and both were caught (above).
- Taps with real clicks on GitHub (`gv2-taps1/2/3`). No job failed anywhere. Daily ≤ 2 and weekly ≤ 3, except the 3 "once" jobs:

  | Job file | Runs passed | Notes |
  |---|---|---|
  | S | 15/15 | |
  | M | 24/24 | |
  | L | 25 | before the 14-min limit; 0 fails |
  | Tall | 25 | before the limit; 0 fails |
  | Wide | 25 | before the limit; 0 fails |
  | extras | 21/21 | |
  | products | 9/9 | |
  | Cook S | 9/9 | |
  | Cook M | 9/9 | |
  | Cook L | 18/18 | |
  | Cook Tall | 12/12 | |
  | Cook Wide | 8 | before the limit; 0 fails |
  | Cook dinner | 6/6 | |

  The L, Tall and Wide runs were cut off by my time limit, not by a failure. All three passed in full in verify 1.
- **The "once" Products jobs (4 taps), judged honestly:** they are fine. `core-jobs.md` §6 puts the product catalogue (GRO-130…134) and trip history and search (GRO-170…175) under "Stays in the app" (Setup / Deep history), so they are not weekly core jobs. The search job counts Finish + Complete as taps. The search itself is 3 taps (More, Trips and budget, type).
- ui-check (3 looks × 390/820/1440 × Larger text, **light and dark**: normal, `mode=long`, `mode=empty`, S/M, Wide/Tall): every run PASS. Contrast passes on every row, text ≥ 13 px and targets pass. Warnings only:
  - the old 0 px clip of "Supermarket 3 left" in daylight;
  - in dark Wide/Tall at 820 only, a 3 px clip of the meter row "0 of 4 bought $0 of $60 / Add an item" (303 > 300).
- buttons.js, light and dark, 390/1440: 0 below target, no JS errors.
- Against the approved mockup (`design/widgets/grocery.html`): the same structure as in verify 1, and the dinner Cook now matches. Small point: in Wide the macro line wraps as "· 1 / g fat".
- Speed: first paint 5.5 KB (peek) against 8 KB. Hot paths: products 3 ms, current week 5 ms, weeks 1 ms. `allLines()` is 132 ms (OVER, as known), but it is used only for export and backup.
- **The 50 ms task check could not be measured:** `profile.js --only grocery` gave "ready -" and FCP "-" for the door on phone and laptop, so the "0 long tasks" result means nothing. The snapshot included other builders' uncommitted changes to `app/` (`app/index.html`, `old-routing.js`), so the cause may be outside Grocery. Rerun it on a clean tree.
- rules-check (`/tmp/rc-gv2.txt`), rows for Grocery:
  - Q-1 fails: the router test above (#1).
  - K-5: `features/grocery/controller.js` 1 flagged, `pages.js` 1 (escaped builders, as before).
  - U-2: `features/grocery/shared.css` no longer appears (fixed).
  - A-2 (new files) passes.
  - P-1: 0 lost.
  - The old app's R-1/S-1/D-2 rows are unchanged.
- Words: "1 trip" is fixed, and the permission message now reads "You can’t do this here." New Products sheet text is plain. "Serving unit (as logged in Diet)" is fine.
- Privacy: no personal data in the new files (grep).

## Not tested
- Products on the real door at 1440 (fail #1 is from code and the test, not a click).
- The 50 ms task check (door did not report ready on CI).
- Undo of a product delete by a real click (unit test only).
- The rest of the L, Tall and Wide runs and Cook Wide (time limit).
- Camera, microphone, Open Food Facts, insight actions (as before).
