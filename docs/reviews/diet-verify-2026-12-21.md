# Diet: fresh verify, first check (2026-12-21)

Verifier (P-5, did not build this), brief `docs/briefs/app-verifier-brief.txt`, COST RULE: first check, so every control of
`apps/diet.html` (about 130 handlers, 112 feature ids in `docs/features/diet.md`) was compared against `features/diet/`, plus
the approved setup `design/diet-setup.html` and the three Cook-together jobs Grocery left to Diet. No app code changed, nothing committed.

## Verdict: FAIL

Safety is mostly sound: the allergen check runs before every log and every plan, and setup will not go past step 4 until the
allergy question is answered. **One label claims safety** (row 1). Ten controls from the original have no home and are not in the P-1 list.

## Fails (all at once)

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Safety.** Cook together's results heading says **"Safe for everyone"**. The result rests only on the label data entered (a mislabelled pack or kitchen cross-contact still lands here), so the heading claims allergen-free. | `features/diet/sheets-app.js:82` | Rename the heading to "No allergen found" and add one line under it: "Based on the labels we have. Check the packs." |
| 2 | DIET-060 Cook: pick which meal slot to cook (`cookPick`). Cook together checks every recipe; there is no slot. | `sheets-app.js:78-85`, `actions-app.js:77` | Add slot chips (default by time of day) that limit `cookTogether` to that slot's recipes. |
| 3 | DIET-062 Tick ingredients while cooking (`cookTick`): no control. | grep `cookTick`/tick in `features/diet`: none | Make the shopping lines in the recipe detail tickable chips. |
| 4 | DIET-065 / DIET-050 **"Create a meal for a person"** (`cookMake`): Meals of the day lists and creates meals only for the signed-in person. There is no way to create or see a slot for a household member. | `sheets-app.js:54` (`profileId === m.me`), `actions-app.js:59` (save sets no owner) | Add a person choice to Meals of the day (household from `engine.household()`), or put a "Create <slot> for <name>" button in Cook together. |
| 5 | DIET-061/066/067/068: Cook shows "N servings" per person only. It does not show kcal and protein to serve, each person's meal rule, or grams of cooked food from a big pot (pot weight and days). | `sheets-app.js:83`, `engines/diet/cook.js:12-15` | Show `servings × kcal/protein` per person, and for `batch.on` recipes `cookedG / (days × perDay) × servings` g. |
| 6 | DIET-051/052 New meal: the original had slot vs meal name, an icon, a rule/reminder and a **Schedule link** (`msSlot msName msIcon msRule msSched*`). The new form has name, time and recipes only. | `sheets-app.js:55` vs `apps/diet.html` new-meal modal | Add a rule/reminder field. Put the icon and the Schedule link in P-1, or wire them to the Schedule port. |
| 7 | DIET-086 cooking-yield calculator (`calculateYield`, `loadYield`, `saveYield`): no home. | no "yield" anywhere in `features/diet` or `engines/diet` | Add raw weight and cooked weight fields to Big pot, with portions worked out from them, or P-1 it. |
| 8 | DIET-101 custom ingredient: no saturated fat, calcium, iron, potassium, vitamin D, piece weight (`fPieceG`) or density (`fDensity`). Today still shows "Vitamins and minerals", so a person's own foods count as 0. | `sheets-app.js:46-47`; `sheets-day.js:16` | Add the 5 nutrient fields, plus "1 piece weighs (g)", to the ingredient form. |
| 9 | DIET-082 recipe builder "Save & add to today" (`saveAndLog`): only Save. | `sheets-app.js:36` | Add a second button "Save and log". |
| 10 | DIET-110 prompt for foods not linked to a Grocery product (`showUnlinkedFoodsPrompt`, dismiss): no home. | grep: none | Add a one-time toast or row after logging, or P-1 it. |
| 11 | DIET-171 History "jump to a date" (`historyJumpTo`): History shows the last 90 days only and has no date field. Older days cannot be reached. | `sheets-app.js:60-62` | Add a date field that opens that day (`a.hgo`). |
| 12 | DIET-020 the meal name opens its slot (`goToMeal`): the meal sheet has no way to the Meals of the day editor. | grep `sheet\|slots` in `sheets-day.js`: 0 | Add an "Edit this meal" row that opens `a.slot\|<id>`. |
| 13 | DIET-185 "Restore original plans" (`resetData`): no home, and not in P-1. Probably right to drop it now that the app is general, but the list must say so. | README P-1 list | Add it to P-1 with a reason. |
| 14 | DIET-162/163/165 Progress: the weight line has no trend or goal line, the 14-day balance (eaten vs burned) is missing, and so is "days at protein target". | `sheets-app.js:64-70` | Add a goal line and a 7-day trend to the weight SVG, plus a "days at protein target" line. |
| 15 | P-9 rules-check FAIL in 3 Diet files. All three are rule numbers or made-up samples, not personal data. | `engines/diet/README.md:64`, `engines/diet/limits.js:14`, `features/diet/sample.js:57` | Add them to the P-9 allowlist with "rule value / made-up sample". |
| 16 | `buttons.js` FAIL: "auto-dark opt-out MISSING (meta=null)" on the dev page at 390, all 3 looks. 0 controls below target. | CI `dv-d-mxxuf5if` #3 | Check that the shell page has `color-scheme` (dev.html line 5 has `only light`; the tool still reads null). |

Smaller notes (not counted as fails):
- "Also search the web" for Ask AI (`ffSearchWeb`) is gone. AI now runs on the server, so add it to P-1.
- The peek is 8.6 KB against a budget of 8.0 (0.6 over, inside its recorded debt).

## Cook-together jobs Grocery left to Diet (`features/grocery/README.md:81,158`)
- **Take a recipe out of a meal**: works. Meals of the day → meal → tap a pressed recipe chip → Save. Real clicks, 390: PASS (job P4, 6 taps).
- **Add a recipe to a meal**: works the same way (job P3, 6 taps, PASS). Neither job can be done from inside Cook together.
- **Create a meal for a person**: FAIL for anyone but yourself (row 4). Creating your own meal: PASS (job P5, 5 taps).

## Setup mockup (`design/diet-setup.html`)
- Allergy step required: step 4's Continue becomes `needallergy` ("Answer this first. We need this to avoid your allergens.") until answered (`setup.js:52,79`). "Skip for now" (also in the mockup) leaves the answer empty, and every log then blocks with "Answer now". Checked in code and screens, **not by a real click through setup**.
- Allergen check before every log or plan: `model.js` runs `allergenCheck` on every log path; `engines/diet/meal-plan.js:35` blocks the plan until the question is answered. Real clicks: job 13 (peanut food: "Before you eat", the safe choice first) and job 22 (plan) PASS.
- Pace zones with warnings: faster-pace banner and Why? w16 (`setup.js:32`); protein rule choice with an acknowledgement above the limit (`setup.js:72,75`, `engine.setup.save` refuses `highProtein` without the ack). All 13 setup screens rendered in sheets-check: pass.
- Wording never claims allergen-free, apart from row 1. "The label lists no allergens" is the person's own statement about the label.

## Checks run (evidence)
- Tests: `node --test engines/diet/test/*.test.js features/diet/*.test.js`: **143/143 pass**.
- Tests catch breaks (both restored, `cmp` identical): may-contain ignored in `allergen.js:42` → test 16 fails; Cook "confirm" not treated as a warning in `cook.js:21` → test 68 fails.
- Taps, real pointer clicks (GitHub runners, `diet-core.json` split in 3): **52/52 pass** at 390 and 1440. Daily ≤ 2, weekly ≤ 3. `diet-keys.json` 4/4 at 390.
- My page jobs (`/tmp/dv/diet-pages.json`: library, recipe, meal add/remove/create, Cook check, peanut guest, history delete + Undo, goals, progress, ingredient): 11/11 at 390.
  At 1440 the tap tool failed 10/11 on the third click. A direct Playwright click on the same control works (`/home/claude/work/review/diet/lib-1440.png`, `recipes-1440.png`, no JS errors), so I count this as a harness problem, not an app fail.
- ui-check L, 3 looks × 390/820/1440 × Larger: PASS (15 warnings, all a sub-pixel "clipped widget 388>388"). W 1440: PASS. Long + many 390/1440 Larger: PASS.
- contrast.js 390 and 1440: PASS (0 low). buttons.js 390: 0 below target (FAIL only on row 16).
- sheets-check `--larger --long` 390/1440 precision: PASS (184 views, setup included). `--larger`, all looks and widths: 414 views pass, 0 fail, but it **timed out at 25 min** before the end.
- Privacy: no names, emails or keys in `features/diet`, `engines/diet` or the setup mockup. No direct AI or fetch calls in the client: AI goes through `aiRun` on the server (`server-transport.js`).
- rules-check (`--no-tests`): P-9 FAIL (row 15). A-2 new files PASS. C-1 new toISOString PASS. P-1 WARN (5 unhomed are other apps' CEO items).

## Not tested
- **Dark mode**: `features/diet/dev.html` hard-codes `data-theme="light"` and `color-scheme: only light`, and has no parameter for dark, so no tool could run Diet in dark.
- The setup flow by real clicks. Screen reader, keyboard, reduced motion. The live server (never deployed). Offline. A throttled phone.
- Words (U-10): read on the screens in the code; plain and short, no jargon found. Not reviewed by a person.
- sheets-check at 820 with long content, and almanac/daylight with long content.
