# Grocery (with Cook) — fresh verify, 2026-12-21

Verifier (P-5, fresh agent, did not build it), brief `docs/briefs/app-verifier-brief.txt`, tree at 1115b5e + working changes.
Screenshots and scripts: `/home/claude/work/review/grocery/` (not in the repo).

## Verdict: FAIL

3 fails: a visible bug (NaN on Cook) and 2 lost features that are not in the P-1 list.

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Cook shows "NaN" as each person's portion** whenever the pot is not weighed yet (the dinner pot dish in the dev data, default hour). Wide also shows "Dal about NaN g". Seen in Cook L, Tall and Wide, and in the Cooking sheet at every size, light and dark. S and M are fine. The job files and ui-check use `&hour=12` (lunch, no pot), so they never hit this. | `cook-L-dinner.png`, `dark-390.png`, `light-390.png`; `nan.js` counts: L 2, T 2, W 4, sheet 2 per size. Cause: `features/grocery/cook-views.js:23` `${fmtN(+pl.big) \|\| pl.big}`: `plateBig` gives `big: '—'`, and `fmtN(NaN)` returns the string "NaN" (`html.js:10`, `Math.round(n).toLocaleString()`), which is truthy, so the `—` fallback never shows. The same happens at line 20 (`fmtN(pl.big) g`). | Make `fmtN` return `''` for a non-finite number, or test `pl.big === '—'` first, as `people2` already does at line 33. Add a Cook job without `&hour=12` (dinner, pot not weighed) that expects no "NaN". |
| 2 | **GRO-133 "Delete a product" has no control.** Its home is "Grocery app: Product catalog". `engine.removeProduct` exists (`engines/grocery/engine.js:61`), but no Grocery sheet, page or action calls it. Only Skin calls it. The Prices sheet and the Item sheet have no delete. It is not in the README's P-1 list. | `grep -rn removeProduct features/grocery` finds nothing; the list of every `g.*` action has no product delete; `sheet-prices-390.png`. | Add a "Delete product" button (with Undo) to the product or price row, or add a P-1 line for the CEO. |
| 3 | **GRO-175, trip search, is gone.** "Trips and budget" lists past trips with Refresh and Delete, but there is no search box and no "No trips match that search" message. Not in the P-1 list. | After a real Finish → Complete trip, the sheet's controls are `sheet.close, g.refreshrec\|1, g.delrec\|1, g.export\|lines, g.export\|pantry, g.export\|json`, with no input (`trip.js`, `history-after-trip-390.png`). | Add a search field over Past trips plus the empty message, or add a P-1 line. |

Smaller points (not fails):
- Words (U-10): "1 trips · average $0.00" (singular). The toast "Cycle 1 · Week 1 completed — saved to History" is long and uses an em dash. Cook M says "— Alex · estimated" when nothing is weighed, which reads oddly.
- `engines/grocery/services.js:13` maps `permission-denied` to "This needs a paid plan.", which is wrong for a household member who lacks rights. Plainer: "You can't do this here."
- Docs drift: the README says ZXing loads "from jsDelivr", but `camera.js:8` uses a vendored file with SRI (good). The README also says "engine 55" tests: there are 48 engine tests plus 7 feature tests = 55.

## Checks and evidence

1. **Parity (10 random ids, seeded shuffle of `home-map-grocery-budget.md`)**
   - GRO-070 tick and "n of m bought": PASS. A real click on the first tick changed "0 of 4 bought $0 of $60" to "1 of 4 bought $3.80 of $60" and showed the toast "Bought oat milk / Undo".
   - GRO-073 purchase raises the pantry: PASS. `pantryMap` changed after the tick.
   - GRO-074 grouped by store: PASS (Supermarket 3 left / Market 1 left).
   - GRO-016 theme: PASS (`?theme=dark` gives `data-theme=dark`, widget background rgb(23,24,26), text rgb(242,242,242)).
   - GRO-170 completed trips list: PASS after a real Finish → Complete ("1 trips · Week 1 · $0.00 · 21 Dec · 4 items · planned $17.20").
   - GRO-152 planned vs spent: PASS in part. Planned and spent are shown per trip, and the cycle shows spent against budget. No chart was checked.
   - GRO-133: **FAIL** (#2). GRO-175: **FAIL** (#3).
   - GRO-114 one pantry record: engine-only. Covered by the golden tests, not clicked.
   - GRO-191 Skin to list: lives in Skin L, so not tested here.
   - rules-check P-1: 1226 ids, 0 lost or homeless (WARN, 5 UNHOMED, all HUB-0xx). Note that the check counts a home row, not a working control, so #2 and #3 pass it.
2. **Correctness**
   - Golden tests: `node --test engines/grocery/test/*.test.js features/grocery/*.test.js`: 55 of 55 pass.
   - Breaks bite (both restored, and the diff was empty afterwards): `cycleWeek` off by one gave 10 fails; `itemStore` ignoring `x.store` gave 3 fails.
   - Undo: PASS. Undo after a tick brought back exactly the same widget text.
   - JS errors: none in 4 page loads plus the sheet runs.
   - Tap jobs with real clicks: the full set was sent to GitHub (`ci/grocery-verify-taps-mxxeq4uu`, 11 job files at 390/820/1440, Tall and Wide at 820/1440, plus buttons.js in dark). That run was still going when this was written: see "Not tested". A local start (no lock, then stopped by me, not pkill) got grocery-s 10/10 runs PASS, 5 jobs, daily ≤ 2, weekly ≤ 2.
3. **Look** (GitHub run `grocery-verify-ui-mxxe2l62`, 3 looks × 390/820/1440 × Larger text, `--no-toast`). All 6 runs PASS:
   - L+Cook L light: PASS.
   - L+Cook L **dark**: PASS.
   - `mode=long` light and dark: PASS.
   - `mode=empty` dark: PASS.
   - S/M Grocery and Cook at `hour=12`: PASS.
   - Contrast PASS on every row. Warnings only in daylight at 390 and 820: a 0 px clip of "Supermarket 3 left / Oat milk" (358>358), as before.
   - ui-check keeps `data-theme`: it sets only `data-look` (`tools/test/lib/open.js:6`). Dark was confirmed from computed colours.
   - The dark Item sheet reads well (`dark-item-sheet-390.png`).
   - Against the approved mockup (`mockup-grocery.png`): the same structure (count + budget bar, list by store, Running out, Pantry / Finish trip). Cook matches too, apart from the NaN.
4. **Words**: Settings options each have one short, plain line ("Reads prices and what you bought."), with no jargon or filler. Error messages are short. Exceptions are listed above.
5. **Privacy and security**:
   - No real names, emails or personal data in `features/grocery`, `engines/grocery` or the mockups (grep, and P-9 has no Grocery rows).
   - Receipts, AI, offers and pantry photo all go through `call()` to callable functions (`services.js:67,75,82,89`). No key is in the client.
   - ZXing is vendored with `integrity` (`camera.js:8,14`).
6. **Speed**:
   - `tools/release/build.js`: grocery (peek) first paint 5.4 KB against the 8 KB budget.
   - `hotpaths.js --only grocery` (5 years, 11,101 records): products 3 ms, current week 9 ms, weeks 1 ms (phone ms). `allLines()` 161 ms with 10,440 reads is OVER, but it is only called by export and backup (`engine-views.js:54,56`).
7. **rules-check** (`node tools/check/rules-check.js`, then `--verbose`), overall FAIL repo-wide (7 PASS, 5 WARN, 2 SKIP, 9 FAIL). The rows for Grocery's own files:
   - K-5 unsafe HTML writes (heuristic): `features/grocery/controller.js` 1 flagged (14 writes), `features/grocery/pages.js` 1 (1 write). Both put in HTML built by escaped sheet builders (`esc`).
   - U-2 tokens: `features/grocery/shared.css` 4 hand-written values (the `#000` mask gradients at lines 46 and 85, and the `#fff` fallback at line 90).
   - None of Grocery's new files is over the A-2 line cap, and none appears in P-9, K-2 or K-6.
   - Old app only: R-1 `apps/grocery-v2.css` missing from the `sw.js` precache; S-1 `apps/grocery.html` landing 115 KB against 80; D-2 `apps/grocery.html` 13 Firestore calls; K-5 `apps/grocery.html` 26.
   - The summary line says "do not push: Q-1" although Q-1 shows 1557/1557 pass, so the runner's wording looks off.

## Not tested
- The full tap-job results: the GitHub run was not finished when this was written. Read them with `node tools/ci/fetch.js grocery-verify-taps-mxxeq4uu 5c3ed29571937b1da1096f08c35803b56d5ba641`. The same run holds buttons.js in dark.
- `tools/perf/profile.js` (the 50 ms task check), insight card actions, a real camera, microphone and Open Food Facts, the Firestore rules for the helper link, and GRO-114/191 by clicks.
