# Diet feature (`features/diet/`)

The Diet widget (S, M, L, Wide, Tall), its sheets, the first-run setup, the food log with the allergen check, the Energy card, the meal plan from the pantry with a money slider, habits and the Diet insight cards. Plain JS modules on top of the Diet engine (`engines/diet/`), registered only through `register.js`. Made-up sample data only.

## Run
- Dev page: `features/diet/dev.html?widgets=diet:L` (`S|M|L|W|T`; `&look=daylight|almanac`; `&keys=1` the pretend server has its keys; `&setup=0` first run; `&allergies=0` unanswered; `&long=1&many=1` the long-content data).
- Today door: `registerDiet({ registry, bus, today, kv, engine?, grocery?, ports?, transport?, onOpen, prefill, firstRun })` from `register.js` (the same shape as `registerWater`). With no `engine` it builds the in-memory dev engine and a Grocery stub. With real data pass the engine, the Grocery `{read, write}` port, `ports.grocery {listed, addLines, removeLines}`, `ports.todo {add}` and `transport = serverTransport({ call, flags })` from `server-transport.js`.
- CSS to load: `diet.css`, `setup.css`, `extra.css` (all generated from or written for the two approved mockups; `python3 features/diet/extract_css.py` regenerates the first two).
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

## Server contract
The client talks to the server through `serverTransport({ call, flags })`, which uses what `functions/` has today. `call(name, payload)` is the callable door (rejects with `{code: 'functions/<grpc>', details: {code}}`, per `functions/lib/errors.js`).

| Client need | Callable and payload | Answer used | Notes |
|---|---|---|---|
| Food search | `foodSearch { q }` | `{ source, items: [{ name, brand, barcode, per100: { kcal, proteinG, carbG, fatG, fiberG, sugarG, sodiumMg }, serving: { g, desc } }] }` | Open Food Facts free, FatSecret when keyed (server chooses). 400 ms debounce, at least 2 letters, no search-as-you-type below that (OFF rule). |
| Barcode | `foodBarcode { barcode }` (8 to 14 digits) | `{ source, item }` (same item) | The camera scan is native (see below); typing the number works now. |
| Label photo | `aiRun { task: 'diet.readLabel', input: { image: { mediaType, data(base64, at most 2.2 MB) } } }` | `proposal { name, kcal, proteinG, carbG, fatG, fiberG, sugarG, sodiumMg, confidence }` | confidence under 0.3 = "could not read". |
| Voice and dish | `aiRun { task: 'diet.estimateFood', input: { description } }` once per food (text split into at most 4) | `proposal { name, kcal, proteinG, carbG, fatG, isEstimate, confidence }` | Speech to text is on the device (Web Speech where it exists, else the keyboard's dictation). |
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
- [ ] Every Diet feature id has a home and works: the widget, sheets, setup, log, pantry, plan, insights, habits and automations are built. The **Diet app pages** are not (see Not done): recipes and ingredient library, history, progress charts, goals editing, export and import, meal-slot editing, Cook together widget.
- [x] Golden tests (engine): core 5,430 comparisons, page 4,682, phase 593, 3 deliberate breaks fail (engine README). New engine files (`allergen`, `meal-plan`, `automations`, `recents`, `engine-undo`) have hand-computed tests (92 pass). Four deliberate breaks each made a test fail (allergen strength, pantry weight, the AUT-040 lose rule, undo of a delete).
- [x] Control-by-control parity with `design/widgets/diet.html`: all 52 mockup actions exist (list below). Not covered by the mockup: setup `design/diet-setup.html` (every step, Why? and allergen screens built).
### 2. Does the whole job
- [x] Core jobs by real clicks (`diet-core.json`: 26 jobs, 52 runs at 390 and 1440: **52 of 52 pass**; the run found and fixed a toast sitting over a new sheet's buttons). Daily jobs at most 2 taps, the weekly ones at most 3. `diet-keys.json` (barcode, dish, voice, database search): 4 jobs, **8 of 8 pass**. Adding a new food by scan, dish or voice takes 3 taps (a weekly job, not daily).
- [ ] Must and Should features in `docs/product/diet-ten.md` and `diet-next.md`: allergen check, energy card, plan from pantry with money, AI logging with fallbacks, automations, insights are built; not every item in those files was checked against the list (no one has ticked them).
- [x] Outside services are complete client adapters behind toggles that are off until the server has the key. [ ] Not run against the live server (it was never deployed).
- [x] Automations AUT-031, AUT-033, AUT-034 (rules plan, AI when on), AUT-040 (engine and tests; **no UI yet**), AUT-002 (engine and test; needs a Schedule port). Mode Do it / Ask me / Off in Diet settings, one Undo in the toast.
- [x] Insight cards D1 (today), D2 (diet working), D3 (goal date) from `engines/insights` with real weigh-ins; plain advice first, numbers behind Why?. D4 protein, D5 water not built (the engine has no definitions yet).
- [ ] Cross-app links both ways, sharing levels: not done here (Grocery port is a stub, no partner views).
### 3. Quality
- [x] `ui-check` on the widget, 3 looks x 390/820/1440 x Larger text: **PASS**, 15 warnings (a sub-pixel "clipped Diet widget 356>356" with no element past the edge). [x] `sheets-check.cjs` (every sheet, setup excluded): precision at 390/820/1440 with and without Larger text **PASS**; almanac and daylight at 390 PASS; the long-content pass (`--long`: German-length words, a 45-letter word, 5-digit kcal, 100-row lists) at 390 and 1440 with Larger text found chips running off the sheet (fixed) and now passes for day, meal, plan, log, pantry, habits (the other views passed before the fix). The first-run setup screens are not in that script and were not run with long content. Not run: 820 and almanac/daylight with long content.
- [x] Text over 13 px, 44 px targets, contrast: checked by the same tools. [ ] Screen reader and keyboard: labels and roles are set, not tested with a reader. [ ] Reduced motion: not checked. [ ] Speed (80 KB) and offline: not measured. [ ] Dark mode: not run. [x] `buttons.js` 390 and 1440, 3 looks: 0 below target (the empty ring track needed a darker hairline, a small change from the mockup). [ ] `rules-check.js`: U-2 still lists 6 hand-written values in the generated `diet.css` (from the mockup) and A-2 is clean for these files; the full sweep was not run (it takes minutes).
### 4. Safe and legal
- [ ] Security, compliance and privacy reviews: not done. Needed: Firestore rules and tests for the new `goals` ids (`allergies`, `prefs`); the health warnings in `docs/legal/health-compliance.md` are wired through the engine copy (Not medical advice, floor, support) but a reviewer has not checked them.
### 5. Built for everyone
- [x] Removed or generalised (below).
### 6. Proven with people
- [ ] Not done.

## Made general (nothing fixed to the first two owners)
- **Habits.** The live app has a fixed habits list; here habits are the person's own: none at the start, add (with ideas to pick from), tick, streak, remove with Undo. Stored on the device (`diet.hab.*` in the device store): not shared between devices yet.
- **Protein shake button** (the mockup's "Whey · 24 g"). Now a **pinned food**: the person pins any food in Log food ("Pin to Today") and it becomes the one-tap button. Nothing is pinned at the start.
- **No fixed names or profiles.** The sample person ("Alex") exists only in `dev.js` and `sample.js`. The engine works on the signed-in person; the partner is optional (`partnerUid`).
- **Meal plan and targets** are never fixed: targets come from setup, the plan from the person's own meals and recipes. Foods, cuisines, patterns, allergies and country are asked in setup (stored in `goals` ids `prefs` and `allergies`).
- **Calendar-style personal data**: none in this feature.

## Parity with `design/widgets/diet.html`
All 52 action names of the mockup exist as `d.<name>`: `sheet, sheet.close, open, day, wsel, wk, menu, eat, skip, unrow, buy, buyall, whey, logall, wcopy, wplan, habit, m.opt|eat|port|qty|st|tag|rep|replace|remove|addfood|done, l.tab|for|open|amt|log|plate|custom|pclear|psave|plog|planadd|preset|new|lookup|retry|manual|nsave|namt|nrm|nback|back|dish|say|speak|remote, c.safe|anyway, p.open|amt|full|tolist|use, r.tick|dest|add, w.check|keep|accept, s.svc|auto, al.*, su.*, ins.why|do, hb.*, pin`. Four mockup names have a different home: `undo` is the toast's Undo button, `l.found` is the result state of New food, `noop` is nothing, `water` belongs to the Water widget (context only in the mockup). New controls the mockup does not have: Swap ideas, Pin to Today, habits add/remove, service switches, automation modes, the Plan sheet.
Live app feature ids (`docs/features/diet.md`, 112 ids): the widget and sheets cover DIET-010 to 030 (except 018 star, dropped: CEO), 040 to 044, 056, 057, 103 to 106, 109, 110, 120 to 128, 140 to 142, 190, 202. Engine-only (done in the engine): 014, 128, 143, 187, 188. Not built here: the rest (see below).

## Not done
- **Diet app pages** (DIET-050 to 054 meal slots, 080 to 087 recipe builder and big pots, 100 to 102 and 108 ingredient library and Grocery links, 160 to 173 progress and history, 180 to 185 goals, export, import, restore, 186 help card, 191, 192 app navigation) and the **Cook together widget** (DIET-060 to 068): outside this brief.
- AUT-040 has no screen (the engine returns the proposal; workouts never raise a losing person's eating target). AUT-002 needs the Schedule port.
- Cross-app: Training workouts into the Energy card are read from the store (works with the Training engine's records); the live Hub link to Schedule, Pledge and Water was not wired.
- Plate photo needs a server task. Photo and barcode need the camera on a real phone (below).
- No dark-mode or reduced-motion run, no throttled-phone speed test, no offline test.
- D4 protein and D5 water insight cards (not in the engine yet).

## Needs native or paid
- **Native (`native/ios` or listed):** live barcode scanning with the camera (the web page has the number field and the photo path; `BarcodeDetector` is not on every phone), steps and workouts from Health, push reminders for meals, offline photo queue.
- **Paid / keyed:** every AI item (label photo, voice, dish, plan, swaps) needs the Anthropic key and the Plus bundle; FatSecret needs its key; Open Food Facts needs a contact address in server config.

## P-1 list (for the CEO)
- DIET-015 Quick add vs Log meal mode switch: dropped (one meal sheet does both).
- DIET-018 Star a meal as one-tap: dropped (the pinned food replaces it).
- DIET-182 Phase menu (one profile with a fixed plan): not built; the general version is "a plan the person builds" (meals and recipes) which the Diet app pages will edit.
- DIET-001 Switch between two plans: replaced by Identity (Me or partner).
- DIET-107 Own AI key in Diet: moved to Settings (`byok*` callables exist).
- AUT-040 conflicts with C 2.6.5 for people who lose weight: protein goes up on training days, calories only for Keep or Gain; default Ask me.

## Kit changes needed (not made)
None blocking. The kit has no `octagon-alert` or `hand-heart` icon (`circle-alert` and `heart` are used). The widget header needs `extra.css` (title shrinks before the day buttons; negative margin removed on the tools).

## Questions
- **Server builder:** (1) a `diet.estimatePlate` vision task (image in, items out) for the plate photo; (2) `allergens` and `mayContain` arrays (the 14 declared names) in `foodSearch` and `foodBarcode` items, from Open Food Facts `allergens_tags` and `traces_tags`; without them every packaged food is "unknown" for people with allergies; (3) a small `dietStatus` callable (or `config/flags` readable by signed-in users) that says which services are on, with `aiKeyPresent`; (4) Firestore rules and tests for `goals/allergies` and `goals/prefs` (health data: owner only, never shared without a grant); (5) the `ai.safePath` answer carries `message`: the client ignores it and shows its own text.
- **Lead:** which Hub module owns `diet.hab.*` and `diet.pin` (device store now; they should sync); where the Grocery port (`read`, `write`, `listed`, `addLines`, `removeLines`) and Schedule port (`tick`, `untick`) will come from.
