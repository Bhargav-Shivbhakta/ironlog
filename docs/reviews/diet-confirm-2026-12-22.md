# Diet: confirm re-check (2026-12-22)

Fresh verifier (P-5, did not build this), brief `docs/briefs/app-verifier-brief.txt`, COST RULE: confirm only. Checked on a clean
worktree of **e4b833c** (2c68681 + 0763159 + e4b833c), with the shared working tree's uncommitted work left out. `main` moved to
945cfd9 while I worked. Where that changes a result, I say so (item 1). No app code changed, nothing committed.
Screenshots: `/home/claude/work/review/diet/confirm-*.png`. My probes: `/tmp/dvprobe/` (outside the repo).

## Verdict: FAIL (3 items)

Items 2 to 5 and 7 pass, and 15 of the 16 earlier fails are fixed. The three that fail: the safety wording is still in Grocery
(row 1 of the earlier review, outside Diet's own files), the same-millisecond log fix does not work in the real engine, and one
weekly job is marked "once".

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | The 16 earlier fails, safety wording first | **FAIL** (Diet's own files PASS) | See "1" below |
| 2 | Create a meal for a household person (Cook, Meals of the day), only with their Diet edit right | PASS | Real clicks at 390 and 1440, see "2" |
| 3 | Restore original plans (copy only), with Undo | PASS | Real clicks at 390 and 1440, the state checked |
| 4 | History on any date | PASS | 14 Jun 2025 opened at 390 and 1440. "Back to today" (H2) passes |
| 5 | Progress: weight trend and goal, days at protein target, 14-day eaten vs burned (DIET-163) | PASS | 390 and 1440, `confirm-progress-*.png` |
| 6 | Two food logs in the same millisecond keep both entries | **FAIL** | My probe: the second log overwrites the first |
| 7 | Automated checks | PASS for Diet | Tests, ui-check light and dark, buttons.js and tap counter all green. 4 non-Diet node tests fail on HEAD |
| 8 | Every "once" job is really one-off setup | **FAIL** (1 job) | `diet-history.json` H3 |

## Fails (smallest fix)

| What | Evidence | Smallest fix |
|---|---|---|
| **Safety wording in Grocery.** At e4b833c the live Grocery Swap sheet still says "Safe for everyone on your list, by the allergen data we have" (`features/grocery/sheets-b.js:90`; the no-result line at `:91` says "safe for everyone" too). On `main` (c610160) the live sheet is fixed ("No allergen found for anyone on your list." plus "Based on the labels we have. Check the packs."). The text is still in the Grocery mockup `design/grocery-10.html` (2 places: the "Use it up" status chip, no packs line) and in the comment at `engines/grocery/substitutes.js:1`. | `grep -rli "safe for everyone"` on e4b833c and on 945cfd9 | Change the mockup chip to "No allergen found" with the packs line, and reword the comment. Then grep again. |
| **Same-millisecond logs collide.** `entryId` keeps the last millisecond in a `WeakMap` keyed by `ctx`, but `engines/diet/engine.js:24` makes a **new** `ctx` object on every change (`const ctx = () => ({ today: today(), now, rand })`). The map never hits, so the id is still `'d-' + now`. Probe `/tmp/dvprobe/same-ms.test.mjs` (real engine, frozen clock): two `diary.logFood` calls one after the other leave 1 entry (`["d-1766000000000"]`, r1 = r2 = that id). Run at the same time, also 1 entry. The pure function with one shared ctx passes, which is what the builder's test reached. That test (`engines/diet/test/log-ids.test.js`) only greps the source, so it cannot catch this. `logMeal` (`log.js:143`, `d-${now}-${i}`) and `'r-' + ctx.now()` (`:130`) have the same exposure. | probe output: tests 2 to 4 fail, 1 passes | In `entryId`, take the next id not already in `S.diary` (pass `S`): `let t = ctx.now(); while (S.diary.some(x => x.id === 'd-' + t)) t++;`. Or key `lastMs` on something that lasts, such as the module. Then replace the grep test with the engine-level probe above. |
| **H3 "History: open a recent day" is marked `once`** (4 taps). Looking back at a recent day happens every week. It is not setup. The other once jobs are setup: a meal for the other person (M1), a new recipe (R1, S1), your own food (F1, S5), a kept guest (S3) and daily goals (S4). | `tools/test/jobs/diet-history.json` H3: `"taps": 4, "once": true` | Drop `once` and bring it to 3 taps or fewer, for example a History row in the ··· menu. The card's day arrow already reaches yesterday in 1 tap, so a job on that path would also do. |

## 1. The 16 earlier fails (`docs/reviews/diet-verify-2026-12-21.md`)

| # | Earlier fail | Now | Evidence |
|---|---|---|---|
| 1 | "Safe for everyone" in Cook together | Diet: fixed. Grocery: see Fails | `features/diet/cook-app.js:8-9` `NO_FINDING = 'No allergen found'`, `CHECK_PACKS = 'Based on the labels we have. Check the packs.'`. The results group heading (`:91`) and the recipe detail with no finding (`:82`) both carry the packs line. No "safe for everyone" anywhere in `features/diet`, `engines/diet` or `apps/diet*`. Model test pins both strings (`model.test.js:113`) |
| 2 | Cook: pick the meal slot | fixed | slot chips `a.cslot`, job C3 PASS at 390 and 1440 |
| 3 | Tick ingredients while cooking | fixed | job C2 PASS at 390 and 1440 |
| 4 | Create a meal for a person | fixed | item 2 |
| 5 | kcal and protein per person, their meal rule, grams from a big pot | fixed | `cook-app.js` `plateLine` and `ruleOf`, job C1 PASS at 390 and 1440 |
| 6 | New meal: rule, icon, Schedule link | fixed | `meals-app.js` `slots()`, job M1 PASS at 390 and 1440 (rule, soup icon, block) |
| 7 | Cooking yield | fixed | `yieldView`, job Y1 PASS at 390 and 1440 |
| 8 | Own ingredient nutrients, piece weight, density | fixed | `sheets-app.js:49` (sat fat, calcium, iron, potassium, vitamin D, piece, density), job F1 PASS |
| 9 | Recipe "Save and log" | fixed | `a.rsavelog`, job R1 PASS |
| 10 | Prompt for foods not linked to Grocery | fixed | `model.js:40-47` one-time note per food (`diet.unlinkedTold`) |
| 11 | History jump to a date | fixed | item 4 |
| 12 | Meal name opens its slot | fixed | `sheets-day.js:34` "Edit this meal", jobs M1/M2 (history and cook files) PASS |
| 13 | Restore original plans | fixed (now a feature, not P-1) | item 3 |
| 14 | Progress: trend, goal, 14-day balance, protein days | fixed | item 5 |
| 15 | P-9 rules-check in 3 Diet files | fixed | `rules-check --no-tests`: P-9 lists no Diet file (the remaining findings are other apps') |
| 16 | buttons.js auto-dark opt-out missing | fixed | GitHub `dc-buttons`: light and dark both "auto-dark opt-out: ok", 318 control states, 0 below target |

## 2. Meal for a household person

- **Cook together, with edit** (`?partner=1&hour=12`), real clicks: "Create lunch for Sam" shows. A tap makes it ("Lunch created for Sam"), and Sam's lunch row appears. Undo brings the button back. 390 and 1440, no JS errors (`confirm-cook-create-*.png`).
- **Cook together, view only** (`?partner=view`): no Create button, and no add or remove chips for Sam. It says "No lunch planned for Sam." 390 and 1440 (`confirm-cook-viewonly-*.png`).
- **Meals of the day**: with edit, the "Sam" chip shows, and a new "Late supper" saves for Sam ("Meal saved", "Sam ·"). View only: no Sam chip. 390 and 1440 (`confirm-slots-sam-*.png`).
- **Port and door**: `mealPeople()` gives `canEdit` from `engine.meals.canEdit` (`engines/diet/meals.js:12-16`). That fails closed: you must be in the household, `mayEdit` must exist and the answer must be exactly `true`. The hub wires `mayEdit` to `h.mayEdit(uid, 'meals')`, which is `levelOf(uid, 'meals') === 'edit'` (`features/integration/hub-core.js:21,35`). The door passes `bk.levelOf` from `createShareLevels` (`doors/door.js:70`, `doors/backends.js:56`). That answers 'view' until the share docs arrive and 'none' for a missing doc, so writing waits for a real 'edit'. The store's permit and the rules check the write again (rules emulator: PASS). On `main`, Grocery's Cook also asks `mealPeople().canEdit` before it offers the button (`engines/grocery/cook-engine.js:18`). That is not part of this check's commits.

## 3. Restore original plans

Real clicks at 390 and 1440 (`/tmp/dvprobe/restore.cjs`, `confirm-restore-*.png`): I took a recipe out of Breakfast ("2 recipes" to "1 recipe"), then pressed Diet settings → Restore original plans. "Your original plan is back" shows with Undo, and Meals of the day reads "2 recipes" again. Second run: the same steps, then Undo, and it reads "1 recipe" again. No JS errors. Job R1 PASS on GitHub at both widths.

## 7. Automated checks (GitHub, one request per job file, page hints from `tapcount-all.js plan`)

| Check | Result |
|---|---|
| Diet tests, local: `node --test engines/diet/test/*.test.js features/diet/*.test.js` | 160/160 pass |
| `--preset node` (`dc-tests-mxy3rr8h`) | 1877/1886. The 4 fails are **not Diet**: `features/integration/training-weight.test.js:18` ('380 380'), and 3 in `src/migration/convert-grocery.test.js` (`engines/grocery/cycles.js` is not in e4b833c; it is on main from c610160). Functions tests PASS. Rules emulator PASS |
| ui-check light, 3 looks × 390/820/1440 × Larger (`dc-ui`) | PASS (15 warnings, all "clipped Diet widget 356>356", the known sub-pixel one) |
| ui-check dark (`&theme=dark`; I checked dark really applies: `data-theme=dark`, background rgb(14,15,16), `only dark`) | PASS (15 of the same warnings) |
| buttons.js light and dark (`dc-buttons`) | PASS: 0 below target, opt-out ok |
| Taps: diet-cook (`&partner=1&hour=12`, 390 and 1440) | 22/22 |
| diet-history (390 and 1440) | 18/18 |
| diet-core (390) | 26/26 (20 daily ≤ 2, 6 weekly ≤ 3) |
| diet-keys (`&keys=1`), diet-pages, diet-train (`&train=1`) (390) | 4/4, 7/7, 2/2 |

## Not tested
- The live Firebase share docs: levelOf was checked in code and through the dev page's view and edit switch, not against a real partner account.
- Grocery's own Cook "make this meal for Sam" on `main` (c610160) by real clicks. It is outside these commits.
- The release build (Training's size failure is known and not Diet's). Areas that passed on 2026-12-21 were not re-sampled.
