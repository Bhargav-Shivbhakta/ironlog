# Diet feature (`features/diet/`)

The Diet widget (S, M, L, Wide, Tall), its sheets, the first-run setup, the food log with the allergen check, the Energy card, the meal plan from the pantry with a money slider, habits and the Diet insight cards. Plain JS modules on top of the Diet engine (`engines/diet/`), registered only through `register.js`. Made-up sample data only.

## Run
- Dev page: `features/diet/dev.html?widgets=diet:L` (`S|M|L|W|T`; `&look=daylight|almanac`; `&keys=1` the pretend server has its keys; `&setup=0` first run; `&allergies=0` unanswered; `&long=1&many=1` the long-content data).
- Today door: `registerDiet({ registry, bus, today, kv, engine?, grocery?, ports?, transport?, onOpen, prefill, firstRun })` from `register.js` (the same shape as `registerWater`). With no `engine` it builds the in-memory dev engine and a Grocery stub. With real data pass the engine, the Grocery `{read, write}` port, `ports.grocery {listed, addLines, removeLines}`, `ports.todo {add}` and `transport = serverTransport({ call, flags })` from `server-transport.js`.
- **Peek (first paint):** `peek.js` draws today's first screen from the pure read model `engines/diet/read.js` (windowed reads, no writes; planned rows are virtual `v:<mealId>`; the engine's `seedPlan` writes them on upgrade). Widget rules live in `diet-widget.css` (peek loads only this), Wide/Tall rules in `diet-wide.css`. Deferred to the upgrade: low-stock pantry line, faster-pace line, training-day offer. Check: `node tools/test/peek-compare.js diet [--taps]`.
- CSS to load: `diet-widget.css`, `diet-wide.css`, `diet.css`, `setup.css`, `extra.css` (all generated from or written for the two approved mockups; `python3 features/diet/extract_css.py` regenerates the first two).
- Tests: `node --test "engines/diet/test/*.test.js" features/diet/*.test.js` (92 engine + 33 feature). Taps (needs `export NODE_PATH=$(npm root -g)`): `node tools/test/training-taps.js tools/test/jobs/diet-core.json --page "features/diet/dev.html?widgets=diet:L" --widths 390,1440` and `diet-keys.json` with `...&keys=1`. Look and contrast: `node tools/test/ui-check.js "features/diet/dev.html?widgets=diet:L" --widths 390,820,1440 --larger --no-toast`. Every sheet, long content: `node features/diet/sheets-check.cjs --larger [--long]`.

## Modules
| File | Job |
|---|---|
| `model.js` | Loads the day from the engine, derives what the screens show, runs every action (eat, skip, choices, log, plate, quick, saved, replace, habits, pinned food, pantry, allergen guard). Undo is the engine's snapshot revert. |
| `widget.js`, `widget-views.js` | Registers the widget; routes every `data-act="d.<name>|<arg>"`; opens and redraws sheets; toasts with Undo; Enter-to-lookup; Automations hooks. |
| `sheets-day.js`, `sheets-log.js`, `sheets-plan.js`, `why.js`, `energy-view.js`, `insights.js` | Day, meal, week, habits, menu / Log, allergen check, New food / Pantry, Running low, Plan my week, Weekly check, Settings / Why? texts and the allergy picker / Energy card / insight cards. |
| `actions-log.js` | The Log and New food actions. Every outside call goes through `services.js` and has its own error state and fallback. |
| `setup.js` | First-run flow: before we start, steps 1 to 6, protein rule, pace zones, required allergy question, faster-pace confirmation, Why? sheets. Numbers come from `engine.setup`. |
| `services.js`, `server-transport.js`, `dev-transport.js` | The outside services (below). |
| `register.js`, `dev.js`, `sample.js`, `dev.html` | Registration, in-memory dev wiring, made-up foods and Grocery stub. |

## Outside services (all built on the client, all off until the server has the key)
Photo of a label, photo of a meal, voice, AI meal plan, AI swaps, food search, barcode. `services.js` keeps seven switches (Diet settings, **off by default**; a switch can only be turned on when `capabilities` says the server has the key). Every failure maps to one of the codes in `ERRORS` (`not_configured, offline, timeout, rate_limited, quota, not_found, bad_input, upstream, key_invalid, consent_required, sign_in, paid, blocked, safe_path, unknown`), each with a plain message and a fallback (add by numbers, saved foods, rules plan). Nothing is sent while a switch is off. A photo never claims allergens (source `photo`, so the allergen check treats them as unknown). The plan and swaps: the AI only **chooses recipes**; each choice is checked against the meal's own recipes and the person's allergies, then the rules engine prices and lists it (`planWeek` with `force`).

## Meals for another person, and ports
`meals-app.js` (Meals of the day, cooking yield) and `cook-app.js` use `engine.meals` (`engines/diet/meals.js`). Other apps call `mealCreate` / `mealPeople`: [PORTS.md](PORTS.md). The engine takes `mayEdit(uid)` and fails closed without it; the door must pass `levelOf` from the share documents. Dev page: `&partner=1` (edit) or `&partner=view`, `&hour=12`. Jobs: `tools/test/jobs/diet-cook.json`.

## Server contract
The client talks to the server through `serverTransport({ call, flags })`, which uses what `functions/` has today. `call(name, payload)` is the callable door (rejects with `{code: 'functions/<grpc>', details: {code}}`, per `functions/lib/errors.js`).

| Client need | Callable and payload | Answer used | Notes |
|---|---|---|---|
| Food search | `foodSearch { q }` | `{ source, items: [{ name, brand, barcode, per100: { kcal, proteinG, carbG, fatG, fiberG, sugarG, sodiumMg }, serving: { g, desc } }] }` | Open Food Facts free, FatSecret when keyed (server chooses). 400 ms debounce, at least 2 letters, no search-as-you-type below that (OFF rule). |
| Barcode | `foodBarcode { barcode }` (8 to 14 digits) | `{ source, item }` (same item) | The camera scan is native (see below); typing the number works now. |
| Label photo | `aiRun { task: 'diet.readLabel', input: { image: { mediaType, data(base64, at most 2.2 MB) } } }` | `proposal { name, kcal, proteinG, carbG, fatG, fiberG, sugarG, sodiumMg, confidence }` | confidence under 0.3 = "could not read". |
| Voice and dish | `aiRun { task: 'diet.estimateFood', input: { description } }` once per food (text split into at most 4) | `proposal { name, kcal, proteinG, carbG, fatG, isEstimate, confidence }` | Speech to text is on the device (Web Speech where it exists, else the keyboard's dictation). |
| Ask Wren (no match in Log food) | `aiRun { task: 'diet.estimateFood', input: { description } }` once, for the typed text (path `ai/diet/estimate`) | `proposal { name, servingDescription, kcal, proteinG, carbG, fatG, isEstimate, confidence }` | First option when a search finds nothing (switch `estimate`, on by default where the server has AI). The estimate fills the Add it yourself form, marked Wren's estimate, to check and edit; saved to your foods with Undo. Off, no plan (`paid`) or allowance used up (`quota`): Add it yourself is the option, with one line saying why. Tests: `own-food.test.js`. |
| Meal plan | `aiRun { task: 'diet.mealPlan', input: { targets, days, recipes: [{ id, name, kcal }], pantry: [names], budgetPerDay } }` | `proposal { days: [{ day, meals: [{ slot, recipeId, name, kcal }] }] }` | Only `recipeId` is used; unknown or unsafe ids are dropped. |
| Swaps | `aiRun { task: 'diet.swap', input: { food: { name, kcal, ... } } }` | `proposal { options: [{ name, why }] }` | Names are matched to the person's own recipes; the rest is dropped. |
| What is on | the `config/flags` document (read by the app) | `adapters.openfoodfacts.enabled`, `adapters.fatsecret.enabled`, `killSwitch.ai`, optional `aiKeyPresent` | Without it every switch stays unavailable. |

Error handling on the client: every `aiRun` answer with `source: 'rules'` is treated as a failure with its `reason` (`ai.capped`, `ai.unavailable`, `ai.safePath`, `ai.consentRequired` ...). Server code to client code: see `CODE` and `GRPC` in `server-transport.js` (for example `food.off, feature.off` to not configured, `ai.capped, food.outOfCredit` to quota, `entitlement.required` to paid, `blocked` (under-18 Diet AI) to blocked). Timeouts are 15 s; offline never calls. No keys, prompts or model names are in the client.

**What the server still needs (Questions below):** a plate-photo task, allergens in food answers, a status callable.

## Allergen check (Diet must-pass)
Before any log (eat, choice, food, saved meal, plate, new food, log all, copy) `model.js` runs `allergenCheck` on the foods. Red: allergy, may-contain or unknown (photo, restaurant, no label data). Amber: intolerance. The safe choice ("Find something else" / "Add ingredients") is the primary button, "Log anyway" is secondary, the source ("From the package label", "AI estimate") is shown. If the question is unanswered the check blocks with "Answer now". The meal plan never plans an allergen (`blocked: 'allergies'` until answered). Tested in `model.test.js` and `engines/diet/test/allergen.test.js`.

## Done (copy of `docs/DONE.md`, with evidence)
Nothing is claimed that was not run. [x] = run here, [ ] = not done or needs someone else.
### 1. Nothing lost
- [ ] Every Diet feature id has a home and works: the widget, sheets, setup, log, pantry, plan, insights, habits and automations are built. The **Diet app pages** are built as sheets from the ··· menu → *Recipes and more* (`sheets-app.js`, `actions-app.js`, engine `engine-library.js`, `cook.js`, `programme.js`): recipes with big pots, ingredients with allergens and a Grocery link, meal slots, history with delete-a-day, progress, goals editing, Cook together, programme menu, save and restore a file.
- [x] Golden tests (engine): core 5,430 comparisons, page 4,682, phase 593, 3 deliberate breaks fail (engine README). New engine files (`allergen`, `meal-plan`, `automations`, `recents`, `engine-undo`) have hand-computed tests (92 pass). Four deliberate breaks each made a test fail (allergen strength, pantry weight, the AUT-040 lose rule, undo of a delete).
- [x] Control-by-control parity with `design/widgets/diet.html`: all 52 mockup actions exist (list below). Not covered by the mockup: setup `design/diet-setup.html` (every step, Why? and allergen screens built).
### 2. Does the whole job
- [x] Core jobs by real clicks (`diet-core.json`: 26 jobs, 52 runs at 390 and 1440: **52 of 52 pass**; the run found and fixed a toast sitting over a new sheet's buttons). Daily jobs at most 2 taps, the weekly ones at most 3. `diet-keys.json` (barcode, dish, voice, database search): 4 jobs, **8 of 8 pass**. Adding a new food by scan, dish or voice takes 3 taps (a weekly job, not daily).
- [ ] Must and Should features in `docs/product/diet-ten.md` and `diet-next.md`: allergen check, energy card, plan from pantry with money, AI logging with fallbacks, automations, insights are built; not every item in those files was checked against the list (no one has ticked them).
- [x] Outside services are complete client adapters behind toggles that are off until the server has the key. [ ] Not run against the live server (it was never deployed).
- [x] Automations AUT-034 (rules plan, AI when on), AUT-040 (engine, tests and the training-day banner; AUT-031 and AUT-033 moved to the shell), AUT-002 (engine and test; needs a Schedule port). Mode Do it / Ask me / Off in Diet settings, one Undo in the toast.
- [x] Insight cards D1 (today), D2 (diet working), D3 (goal date) from `engines/insights` with real weigh-ins; plain advice first, numbers behind Why?. D4 protein, D5 water not built (the engine has no definitions yet).
- [ ] Cross-app links both ways, sharing levels: not done here (Grocery port is a stub, no partner views).
### 3. Quality
- [x] `ui-check` on the widget, 3 looks x 390/820/1440 x Larger text: **PASS**, 15 warnings (a sub-pixel "clipped Diet widget 356>356" with no element past the edge). [x] `sheets-check.cjs` (every sheet, setup excluded): precision at 390/820/1440 with and without Larger text **PASS**; almanac and daylight at 390 PASS; the long-content pass (`--long`: German-length words, a 45-letter word, 5-digit kcal, 100-row lists) at 390 and 1440 with Larger text found chips running off the sheet (fixed) and now passes for day, meal, plan, log, pantry, habits (the other views passed before the fix). The first-run setup screens are not in that script and were not run with long content. Not run: 820 and almanac/daylight with long content.
- [x] Text over 13 px, 44 px targets, contrast: checked by the same tools. [ ] Screen reader and keyboard: labels and roles are set, not tested with a reader. [ ] Reduced motion: not checked. [ ] Speed (80 KB) and offline: not measured. [x] Dark (the kit's reserved `data-theme="dark"`, not shipped): dev page Light / Dark switch or `&theme=dark`; `ui-check` 390/820/1440 x 3 looks, `buttons.js`, `contrast.js` and `sheets-check.cjs --dark` pass (2026-12-22). [x] `buttons.js` 390 and 1440, 3 looks: 0 below target (the empty ring track needed a darker hairline, a small change from the mockup). [ ] `rules-check.js`: U-2 still lists 6 hand-written values in the generated `diet.css` (from the mockup) and A-2 is clean for these files; the full sweep was not run (it takes minutes).
### 4. Safe and legal
- [ ] Security, compliance and privacy reviews: not done. Needed: Firestore rules and tests for the new `goals` ids (`allergies`, `prefs`); the health warnings in `docs/legal/health-compliance.md` are wired through the engine copy (Not medical advice, floor, support) but a reviewer has not checked them.
### 5. Built for everyone
- [x] Removed or generalised (below).
### 6. Proven with people
- [ ] Not done.

## Made general (nothing fixed to the first two owners)
- **Habits.** The live app has a fixed habits list; here habits are the person's own: none at the start, add (with ideas to pick from), tick, streak, remove with Undo. Stored as a record (`goals` id `habits`: `{list, log}`, the log is cut to the last 120 days), so they follow the person to another device.
- **Protein shake button** (the mockup's "Whey · 24 g"). Now a **pinned food**: the person pins any food in Log food ("Pin to Today") and it becomes the one-tap button. Nothing is pinned at the start. Stored as `goals` id `pin`, so it syncs.
- **No fixed names or profiles.** The sample person ("Alex") exists only in `dev.js` and `sample.js`. The engine works on the signed-in person; the partner is optional (`partnerUid`).
- **Meal plan and targets** are never fixed: targets come from setup, the plan from the person's own meals and recipes. Foods, cuisines, patterns, allergies and country are asked in setup (stored in `goals` ids `prefs` and `allergies`).
- **Calendar-style personal data**: none in this feature.

## Parity with `design/widgets/diet.html`
All 52 action names of the mockup exist as `d.<name>`: `sheet, sheet.close, open, day, wsel, wk, menu, eat, skip, unrow, buy, buyall, whey, logall, wcopy, wplan, habit, m.opt|eat|port|qty|st|tag|rep|replace|remove|addfood|done, l.tab|for|open|amt|log|plate|custom|pclear|psave|plog|planadd|preset|new|lookup|retry|manual|nsave|namt|nrm|nback|back|dish|say|speak|remote, c.safe|anyway, p.open|amt|full|tolist|use, r.tick|dest|add, w.check|keep|accept, s.svc|auto, al.*, su.*, ins.why|do, hb.*, pin`. Four mockup names have a different home: `undo` is the toast's Undo button, `l.found` is the result state of New food, `noop` is nothing, `water` belongs to the Water widget (context only in the mockup). New controls the mockup does not have: Swap ideas, Pin to Today, habits add/remove, service switches, automation modes, the Plan sheet.
Live app feature ids (`docs/features/diet.md`, 112 ids): the widget and sheets cover DIET-010 to 030 (except 018 star, dropped: CEO), 040 to 044, 056, 057, 103 to 106, 109, 110, 120 to 128, 140 to 142, 190, 202. Engine-only (done in the engine): 014, 128, 143, 187, 188. Not built here: the rest (see below).

## Automations at shell level
AUT-031 (low stock to list) and AUT-033 (plan to list) now run in `engines/automations` (host rules win): their rows and handlers are gone from `engines/diet/automations.js` and the widget no longer runs them. The *Add to list* button on a plan still adds by hand through `ports.grocery`, with its own Undo. Diet keeps AUT-002 (Schedule tick), AUT-034 (AI plan, off) and AUT-040 (training day).

## Speed, pages, household allergies (latest round)
- **First load.** `register.js` loads only `model`, `widget`, `widget-views`, `html`, `ref`, `pages`; sheets, app pages, insights, why, the actions, `services.js` (behind a lazy proxy), `setup.js` and `dev*` load the first time they are needed (the widget loads the sheets one file at a time when the phone is idle). Diet's own first load: JS 22.1 KB + CSS 5.3 KB (diet + extra) + engine 49.2 KB = **76.6 KB gzip** (measured by the import graph; the shell, `core/ui`, `core/widgets` add about 12 KB shared). `setup.css` (3.2 KB) is linked by `setup.js` when setup opens: the shell may drop `setup` from `CSS.diet` in `features/integration/lazy.js`.
- **Hot paths** (`tools/perf/hotpaths.js` has no Diet calls that match the engine's API, so I timed the real ones on its 5-year sample, 9.9k records, phone = node x 4): widget load 61 ms, week 13, streak 13, history(90) 13, progress(90) 28, export 42, insight cards 8 (was 114: D4 now reads the 7 days in one call). Nothing above 100 ms.
- **Tasks over 50 ms.** Module loads no longer sit in one task (load: worst 395 to 159 ms). Opening a sheet still shows tasks of 60 to 200 ms at 4x CPU on this shared machine: they are style and layout of the sheet (`core/ui/sheet.js openSheet` is the top JS cost), not Diet code. Not fixed here.
- **App pages as routed pages.** Laptop (over 700 px) and any `#diet-<page>` route open the app views full height (`pages.js`); a phone without a route keeps the sheets. `PAGE_ROUTES` (exported from `register.js`) is the table to merge into `core/router/routes.js`: `diet-library`, `diet-recipes`, `diet-foods`, `diet-slots`, `diet-history`, `diet-progress`, `diet-goals`, `diet-cook`, `diet-programme`, `diet-backup` (door `diet`). The shell calls `diet.widget.route(route)` from `onRoute`, and passes `router: {go}` to `registerDiet` so opening a page updates the address.
- **Add water (D5).** `ports.water.add(ml, {src})` (the Water adapter's `add`) turns on the "Add 250 ml" button. The integration contract's `diet` needs list does not name `water.add` yet and `dietPorts()` must pass it.
- **Household allergies.** Setup's allergy sheet (and Diet settings) asks "Share your allergies with your household so shared meals are checked for them?" (default Yes, `share` on `goals/allergies`). `engine.allergies.of(uid)` returns the list only (key and strength) or `{hidden: true}` when the person keeps it private or the rules refuse. Cook together lists household members from `engine.household()` (names from `ports.people()`), and a hidden one shows "Ask <name> to confirm this meal" with a per-meal confirm chip. Guests stay typed. Tested with two accounts on one server; the real rules for reading a household member's `goals/allergies` (list only, only when `share` is true) are for the server builder.
- **Setup screens in `sheets-check.cjs`**: 13 views (before we start, Why? ask, steps 1 to 6, faster pace, protein rule and its Why?, allergy sheet with and without a pick), also with `--long`.

## Launch round (LAUNCH A3, A6, A9, A11, A15; 2026-12-22). Screens are NOT yet OK'd by the CEO
- **Laptop screens** (701 px and up, approved design/laptop-pages-b.html): Day, Meals, Recipes, a recipe, Cook together, Progress and the empty day are drawn by `desk-views.js`; `desktop.js` has the tabs, `diet-desktop.css` the layout. Sheets open as panels over the page (check, weekly check and plan as dialogs). The Diet door opens on Day. Differences from the drawing: the sheets keep their own contents and order; Recipes has no "Quick" or "Saved foods" filter (no cook time is stored); the meal chips, guests and allergy answers of Cook together sit in a fold below.
- **Keyboard**: what a page covers is `inert`, Escape closes it, focus goes to the title and back; the ··· menu has `menuitem` roles.
- **View only** (`features/view-only.js`): Log food, weekly check, allergies, settings, plan, import, medicines and fasting are not offered.
- **Offline**: the release build precaches Diet's lazy code and CSS (`tools/release/build.js`).
- **New** (`more.js`, engines `fasting`, `meds`, `micros`, `recipe-import`, `report`): fasting timer, medicines, all nutrients, keto view (net carbs), recipe import (share link or pasted list; a web page needs the server), "Cook this too" / Send / Poke, PDF report through the print window.
- **Food databases** (`food-db.js`, off until turned on in Diet settings): Open Food Facts and USDA straight from the device. `https://api.nal.usda.gov` added to the door pages' `connect-src`. Never run against the real hosts (blocked where it was built).
- **Server tasks needed**: `diet.importRecipe {url}` -> `{name, servings, ingredients: [text]}` (SSRF-safe fetch).
- **Poke** is a message through the phone's share sheet, not a push notification.

## Calorie ring by meal (A1, restored 2026-12-22)
The old Hub ring is back on S, M, L, Wide and Tall: one segment a meal, sized by its calories, added food after them, small gaps; skipped dim, the next meal heavier, "over" in the warning colour; a tap (or Enter) opens the meal, the middle opens the day. Diet settings has "Ring: By meal / Single" and "Ring centre: Left / Eaten of goal" (there, because the shell does not pass the widget gear menu's settings to widgets). Maths: `ringSegments` in `engines/diet/ring.js`, drawn by `widget-views-ring.js` (loaded before the first draw), checked against the old code (`engines/diet/test/ring.test.js`). Differences: "next" is the widget's own next meal (the old one had a 45-minute grace); each segment takes a tap over a 24 px or wider invisible band. Not OK'd as a mockup.

## A1: every original control and its place (checked in code, not by a click-by-click replay of the old app)
| Original (apps/diet.html, diet-v2.js, old Hub widget) | Now |
|---|---|
| Ring by meal, tap a segment, centre left / eaten | Ring (above) |
| Ate it, Skip, Undo, meal choice | Meal rows, meal sheet (`d.eat`, `d.skip`, `d.unrow`, `d.m.opt`) |
| Change amounts, add/remove an ingredient, replace a meal | Meal sheet (`d.m.qty`, `d.m.addfood`, `d.m.remove`, `d.m.replace`) |
| How it felt, note | Meal sheet |
| Log food, search, plate builder, presets, quick add, saved meals, custom food | Log sheet (`d.l.*`) |
| Label photo, barcode, AI lookup, voice | Log sheet, behind the switches; live camera scan is native |
| Quick-log the whole day, copy yesterday | `d.logall`, `d.wcopy` |
| Today / week view, date picker, move week, past days | Week sheet (`d.wk`, `d.wsel`), History date field |
| History list, delete a day | History sheet (`d.a.hdel`) |
| Meal slots: add, edit, delete | Meals of the day (`d.a.slot`, `d.a.sdel`) |
| Extra planned meal, recipe to / from a meal | Meals of the day, Plan my week |
| Recipes: add, edit, delete, save and log | Recipes (`d.a.recipe`, `d.a.rsave`, `d.a.rdel`, `d.a.rsavelog`) |
| Cooking yield (calculate, load, save) | `d.a.yield`, `d.a.ysave` |
| Family cook (pick, add, remove, tick, make) | Cook together (`d.a.co`, `d.a.ci`, `d.a.cm`, `d.a.cgo`, `d.x.cstart`, `d.x.plates`) |
| Foods: add, edit, delete | Food list (`d.a.food`, `d.a.fsave`, `d.a.fdel`) |
| Pantry, running low, restock, buy | Pantry and Running low (`d.p.*`, `d.buy`, `d.buyall`) |
| Bundles (open, add, change, units, confirm) | Plate builder and saved meals |
| Daily goals | Daily goals (`d.a.gsave`) |
| Phase menu: apply, restore | Programme menu (`d.a.puse`, `d.a.pback`), made general |
| Progress charts | Progress (`d.a.range`) |
| Export, import | Backup (`d.a.save`, `d.a.restore`) |
| Restore original plans | Diet settings (`d.a.orig`), copies only |
| Reset data | Diet settings → Data (`d.a.reset`): asks first, then Undo. History and what you added since the start go; Grocery stock stays |
| Protein shake button | Pinned food (`d.whey`, `d.l.pin`) |
| **Changed or missing** | |
| "Reset data" also reset the pantry | Grocery owns the stock now, so Reset data leaves it |
| Profile switch (two fixed people), own AI key | Identity (Me / partner); key moved to Settings |
| Quick add / Full plan mode switch, star a meal, collapse the macros card | Dropped (P-1 list below) |

## Not done
- **Diet app pages**: see Launch round above. DIET-186 (help card), 191 and 192 (app navigation) are for the Hub door. The page routes work only once the shell's route table has them.
- **Programme menu** (DIET-182, made general): a person builds phases (dates, calories, protein) and uses one; Diet swaps the daily numbers and keeps the old ones. It does not swap recipes or the planned meals of a phase (the original did); a phase only carries numbers. A Training programme attaches its phases with `engine.library.menus.attach({id, name, link: {app: 'training', id}, phases: [{id, name, from, to, kcal, protein, carbs?, fat?}]})`; nothing in Training calls it yet.
- **Cook together** (`cook-app.js`): meal picked by the time of day, recipes added or taken out per person, a meal created for a household member (needs their Diet edit right), per-person kcal, protein, rule and big-pot grams, tickable ingredients (ticks last while the app is open). Guests are not part of a pot split.
- AUT-040 screen is built (banner on a training day: "Use it" / "Not today", Undo). The training-day numbers are kept for that day on the device. AUT-002 needs the Schedule port.
- **D5 water** card reads the Water app's records (`water`, `waterPlan/settings`) through `engine.library.waterDays`; the "Add 250 ml" button needs the water port (above).
- Cross-app: Training workouts into the Energy card are read from the store; the live Hub link to Schedule, Pledge and Water was not wired.
- Photo and barcode need the camera on a real phone (below).
- No throttled-phone speed test.

## Needs native or paid
- **Native (`native/ios` or listed):** live barcode scanning with the camera (the web page has the number field and the photo path; `BarcodeDetector` is not on every phone), steps and workouts from Health, push reminders for meals, offline photo queue.
- **Paid / keyed:** every AI item (label photo, voice, dish, plan, swaps) needs the Anthropic key and the Plus bundle; FatSecret needs its key; Open Food Facts needs a contact address in server config.

## History, meal link, original plans, Progress (verify fixes 2026-12-22)
- **History** has a date field: any past day opens (the model no longer stops at 7 days back; the engine widens its diary window for that day, and Undo compares the same window). A day far back shows "Back to today".
- **The meal's name** at the top of the meal sheet opens its slot in Meals of the day (DIET-020).
- **Restore original plans** (Diet settings, DIET-185), copy-only: the person's meals, recipes and daily numbers are kept once, just before their first change (`goals/original`, owner only). Restoring writes copies back, keeps a changed recipe as "name (your version)", never deletes and never overwrites an ingredient. One Undo (`engines/diet/original.js`).
- **Progress**: weight by date with the trend line and goal line; "Days at protein target" (90 % of the goal) with a protein chart. "Eaten and burned" (DIET-163): the last 14 days, eaten as bars and burned (body at rest + moving + workouts, the same figures as the day's energy card) as a line, with the daily average gap; hidden in log-only mode. Progress opens at the range picked last (kept in `diet.range`). A past day with entries has "Delete ...'s log" in the ··· menu, with Undo.
- Job file: `tools/test/jobs/diet-history.json`. `diet-cook.json` needs `&partner=1&hour=12` on the page.

## P-1 list (for the CEO)
- DIET-015 Quick add vs Log meal mode switch: dropped (one meal sheet does both).
- DIET-018 Star a meal as one-tap: dropped (the pinned food replaces it).
- DIET-182 Phase menu: made general as the **programme menu** (any person's phases, numbers only; see Not done).
- DIET-001 Switch between two plans: replaced by Identity (Me or partner).
- DIET-107 Own AI key in Diet: moved to Settings (`byok*` callables exist).
- AUT-040 conflicts with C 2.6.5 for people who lose weight: protein goes up on training days, calories only for Keep or Gain; default Ask me.

## Kit changes needed (not made)
None blocking. The kit has no `octagon-alert` or `hand-heart` icon (`circle-alert` and `heart` are used). The widget header needs `extra.css` (title shrinks before the day buttons; negative margin removed on the tools).

## Questions
- **Server builder:** (1) a `diet.estimatePlate` vision task (image in, items out) for the plate photo; (2) `allergens` and `mayContain` arrays (the 14 declared names) in `foodSearch` and `foodBarcode` items, from Open Food Facts `allergens_tags` and `traces_tags`; without them every packaged food is "unknown" for people with allergies; (3) a small `dietStatus` callable (or `config/flags` readable by signed-in users) that says which services are on, with `aiKeyPresent`; (4) Firestore rules and tests for `goals/allergies`, `goals/prefs`, `goals/habits`, `goals/pin` and `goals/menus` (health data: owner only, never shared without a grant); (6) the Cook together screen could read a partner's allergies if the rules allowed it with a grant. (5) the `ai.safePath` answer carries `message`: the client ignores it and shows its own text.
- **Integration builder:** Diet's own port signatures are Grocery `{read(), write(state), listed(), addLines(lines), removeLines(tokens)}` and Schedule `{tick, untick}`; please map the ports in `features/grocery/README.md` ("Needs from other apps") onto these, or tell me the signatures to adopt. **Training builder:** call `engine.library.menus.attach(...)` to offer a programme's phases to Diet.
