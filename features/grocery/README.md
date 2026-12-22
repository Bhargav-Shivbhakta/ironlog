# features/grocery (Grocery and Cook together)

The real Grocery widget (S, M, L, laptop Wide and Tall), the Cook together widget (same sizes) and their sheets, built from
`design/widgets/grocery.html` and `design/widgets/cook.html` (both approved), on `engines/grocery`. Made-up sample data only.

## Files
- `shared.css`, `grocery.css`, `cook.css`: the mockups' CSS (`.wsheet` is `.sheet`). `html.js`: helpers. `fit.js`: rows marked `xr` show only while they fit.
- `model.js`: the data and every action for the widget and sheets (over the engine; one Undo per change). `widget.js` registers the `grocery` and `cook` widgets; `controller.js` opens sheets and pages and routes `data-act="g.*"` / `c.*`.
- `widget-views.js`, `cook-views.js`: the five sizes. `sheets-a.js` (list, item, add, pantry, finish), `sheets-c.js` (Products: list, add or edit, delete with Undo), `sheets-b.js` (scan, receipt, assistant list, prices, more, settings, trips and budget, insights, allergen warning, set up my pantry, helper link, cooking, cooked weight).
- `controller.js` (everything after first paint: sheets, pages, camera, insights, every control's action; loads on the first tap or when idle), `widget.js` (first paint only: registers the widgets and draws the bodies), `peek.js` (cached first screen), `pages.js` (routed pages).
- `camera.js`: barcode reading (BarcodeDetector, else ZXing from our own origin (`vendor/zxing`, pinned, checked by its hash) only when needed), photo shrinking (longest side 1600 px, 1.4 MB), speech check.
- `register.js` (the door calls `registerGrocery`; **the lead wires it in `doors/door.js` / `features/today/catalog.js`: this feature does not edit them**), `dev.js` (in-memory store, made-up Diet), `dev.html` + `dev-page.js` (test page: `features/grocery/dev.html?widgets=grocery:L,cook:L`; `&nokey=1` = servers say "no key"; `&hour=12`, `&shared=0`).

## Wiring (for the lead)
`registerGrocery({ registry, today, model?, cook? })`. With real data pass `model = createModel({ engine, services, automations, people, today })` and `cook = createCook({ diet, kv, today, hour, me, canEditPartner })`.
- `engine`: `createGrocery({ store, bus, today, now })` (`engines/grocery`). `services`: `createServices({ call, fetchJson, kv, online })` where `call(name, payload)` is the callable-function client (below). `automations`: `createAutomations({ grocery, bus, store, today, io })`, `io` = `{ tasks, budget, schedule, reminders }` adapters (each optional: a rule whose adapter is missing is skipped, not faked).
- `people()` returns `[{ id, name, allergies: [{ allergen, strength }] }]` for **everyone in the household** (any number): the allergen check is run for all of them.
- Diet adapter (`diet` in `createCook`): `{ state(), logMine(date, mealId, recipeIds), logPartner?(…), askPartner(…), undoMine?(), saveCookedWeight(recipeId, grams) }`. `state()` returns the Diet state the live `cookSlots`/`renderCook` read (`meals`, `recipes`, `profiles`, `foods`). `engines/diet` has no such adapter yet: **question for the Diet builder below**.
- Diet reads the pantry and catalogue (with `allergens`, `mayContain`, `allergenSource`) through `engine.dietInventory()` (`{ read(), write(g) }`, the legacy shape), so Diet's own copies can go (DUP-7, DUP-8).

## Server contract (for the builder of `functions/`)
The client calls `call(name, payload)`; a failure is a callable-function error whose `.code` is `functions/<code>` (`unauthenticated`, `permission-denied`, `resource-exhausted` (allowance used), `unavailable`, `deadline-exceeded`, `failed-precondition` (no key), `invalid-argument` (could not read), `internal`, `aborted`). Every code has a plain message and a fallback in `engines/grocery/services.js` (`MESSAGES`). Switches stay **off** in Settings until `grocery.status` says the key is there AND the person turns them on (Barcode: on by default, no key needed).
1. `grocery.status {}` → `{ barcode, receipts, ai, helper, offers, vision }` (all bool) (is the key / service ready). Called when the sheet opens, 6 s timeout, a failure keeps "not available".
2. `receipts.read { image: { mime: 'image/jpeg', base64, w, h }, hints: { currency, stores: [≤10], productNames: [≤200] } }` → `{ store, date: 'YYYY-MM-DD', total, currency, confidence, lines: [{ text, qty, unitPrice, lineTotal }] }`. Image ≤ 1.5 MB; **delete the photo as soon as it is read**; do not log it. Timeout 30 s. The adapter lives in `functions/adapters/receipts`.
3. `ai.run { task: 'grocery.listFromText', input: { text: ≤2000 chars, known: [≤200 product names] } }` → `{ proposal: { lines: [{ name, qty, unit }] }, usage: { left } }`. Follows `docs/architecture/10-ai.md`: rules first (the client already did), AI only proposes, the person accepts line by line, daily cap (`resource-exhausted` when used), no personal data in the prompt. Adapter `functions/adapters/ai`.
4a. `offers.list { stores: [≤10 names], productNames: [≤200], country }` → `{ offers: [{ store, productName, price, was?, from?, to?, cardRequired?, url? (https only) }] }`. Adapter `functions/adapters/offers` (retailer feed or aggregator; the key stays on the server). The client keeps only offers running today on products the person has, drops card-only offers when no card is held, and never sends the loyalty card numbers anywhere (cards stay in the household settings on the device and in Firestore).
4b. Pantry photo: `ai.run { task: 'grocery.pantryFromPhoto', input: { image: { mime, base64, w, h }, known: [≤200 names] } }` → `{ proposal: { items: [{ name, level: 'plenty'|'some'|'low', confidence? }] }, usage }`. Same rules as the receipt: ≤1.5 MB, deleted after reading, vision model, AI proposes and the person confirms; offline photos are queued. Status key `vision`.
4. `helperLink.create { week }` → `{ id, url, expires }` and `helperLink.revoke { id }`. The link sees the **list only**: it may tick items and add a note. It ends after the trip is completed or after 24 h. Firestore rules test needed: the link cannot read pantry, prices, Budget or anything else.
5. Open Food Facts (barcode) is a plain `GET https://world.openfoodfacts.org/api/v2/product/<code>.json` from the browser, no key, cached per barcode on the device; 12 s timeout.
Client behaviour you can rely on: offline receipt photos are queued on the device (max 20) and sent when the signal returns; a failed AI call falls back to the rule-based list with the reason shown; nothing is applied until the person confirms.

## Tests
- Engine: `node --test "engines/grocery/test/*.test.js"` (golden tests against the live `apps/grocery.html` / `apps/diet.html` code, 3 time zones).
- Taps with real clicks (needs `export NODE_PATH=$(npm root -g)`): `node tools/test/training-taps.js tools/test/jobs/grocery-l.json --page "features/grocery/dev.html?widgets=grocery:L" --widths 390,820,1440`; also `grocery-s|m|tall|wide.json` (`:S|M|T|W`) and `grocery-cook-s|m|l|tall|wide.json` (`cook:` sizes).
- Look and contrast: `node tools/test/ui-check.js "features/grocery/dev.html?widgets=grocery:L,cook:L" --widths 390,820,1440 --larger --no-toast`; `WIDTHS=390,1440 node tools/test/buttons.js <same page>`.
- Repo-wide: `node --test "features/**/*.test.js" "engines/**/*.test.js" …`.

## Generalised (made for the first two owners, now for any household)
1. Cook together was Alex and Sam, two plates (`A`/`S`): now **any number of people** with a meal in the slot; "Serve to both" reads Serve / both / all; each person's log is kept by person id.
2. The fixed 8-week cycle is a **setting** (1 to 12 weeks, Settings → Cycle length); the live 8-week schedule is data in `settings/grocery.cycle`, never code.
3. `$` is a **currency symbol setting**; the weekly budget (150 live default) is a setting; stores are free text (Supermarket / Market / Pharmacy are only the suggested names).
4. The live catalogue (personal brands and stores) is not copied into the repo; "Set up my pantry" (US and UK starter lists, Plenty / Some / Low / None) replaces it for anyone starting out.
5. Allergen checks run for **every** household member with their own strength (allergy / intolerance / dislike); nothing is named after a person.
6. Automations (Do it / Ask me / Off, one Undo each) replace behaviour that was fixed in the live app (auto stock, Budget logging).

## Dropped or changed (P-1: one plain line each for the CEO)
- Live "merge the whole document" sync (`mergeRemote`) is gone: every product, pantry item, trip and line is its own record, so two phones never overwrite each other.
- "Refresh products from code" (`migrateCatalog`): the catalogue is data now; only the one-time id fixes and backfill were ported.
- The second copy of the pantry (`inventory`) and of the catalogue in Diet (DUP-7, DUP-8) are not kept: one model; the old copies are read once by `importLegacy`.
- Diet's own pantry counters and pack sizes are Diet's to remove (they link by `groceryProductId`).
- The v1 `migrateOld` format is not ported beyond `importLegacy` (nobody has data older than the current one).

## Needs outside services, keys or the native app
- Paid or key: receipt photo reading and the assistant list (server adapters above; the client is complete and off until the key exists).
- Free, no key: Open Food Facts lookup. Browser support: BarcodeDetector (Chrome / Android) else ZXing; Safari iPhone uses ZXing (needs the network once to load it).
- Server: helper link (+ Firestore rules test), reliable push alerts.
- Native (`native/ios`, not written here): Siri / Shortcut "add to my list", store-arrival reminder (geofence), lock-screen and Watch list. Not built: retailer hand-off, offers and flyers, loyalty cards, fridge photo to pantry, substitutions, shared lists beyond the household.

## Parity with the mockups
Grocery (`design/widgets/grocery.html`): S, M, L, Wide, Tall bodies; sheets list, item, add, pantry, finish with every control (`g.tick g.item g.list g.add g.pantry g.finish g.cat g.wk g.plan g.addpred g.addp g.addlow g.addc g.newstore g.addnew g.rm g.saveitem g.popen g.pst g.have g.loc g.exp g.rq g.rto g.rollall g.complete`).
Cook (`design/widgets/cook.html`): S, M, L, Wide, Tall; sheets cook and weight (`c.slot c.cook c.weight c.serve c.unserve c.log c.unlog c.tick c.step c.saveweight`). Added on top: More menu, Scan, Receipt, Assistant list, Prices, Settings, Trips and budget, Insights, Check before adding, Set up my pantry, Helper link.
Live app features (GRO-001…193) are covered in `engines/grocery` (golden tests); the control-by-control list is in the engine tests' names.

## Kit changes needed (`design/kit` is not editable here)
None now: `receipt`, `share`, `download`, `printer`, `upload`, `circle-x`, `store`, `trash`, `tag`, `id-badge-2`, `replace`, `fridge`, `barcode` were added from Tabler (MIT) to `design/kit/icons-tabler.svg` (the source `tools/design/build_sprite.py` reads) and the sprite rebuilt. The sheets still use the older icons in places; switching `send` to `download` for exports and `trash-2` to `trash` is a one-line change each. Styles for `.camera`, `.errbox`, `.busy`, `.filebtn`, `.pedit`, `.warn` are in `shared.css` (could move to the kit).

## Not done / not tested
Native items above; insight card actions (cards show advice and Why only); Cook method steps come from the recipe text split by line; real camera, real microphone and real Open Food Facts were not tested (no device, network blocked); the Diet adapter is a dev fake.

## Needs from other apps (exact signatures; the integration builder wires them)
All are injected, every one optional: a missing adapter turns that feature off quietly, nothing is faked.
- **Diet** → `createCook({ diet })`: `diet.state(): Promise<S>` (S = `{ foods, recipes, profiles: { [pid]: { name } }, meals: [{ id, profileId, slot, time, rule, recipeIds }] }`, recipes with `batch: { on, days, perDay, cookedG, potG }`); `diet.logMine(date, mealId, recipeIds): Promise<void>`; `diet.logPartner?(date, pid, mealId, recipeIds)` (only when that person shared their diary at edit); `diet.askPartner(date, pid, mealId, recipeIds)` (creates a request they see); `diet.undoMine?()`; `diet.saveCookedWeight(recipeId, grams)`. People for allergen checks: `people(): [{ id, name, allergies: [{ allergen, strength: 'allergy'|'intolerance'|'dislike' }] }]` from every household member's Diet profile. Diet reads the pantry through `grocery.dietInventory()`. Diet should link its foods by `groceryProductId` and read `allergens`, `mayContain`, `allergenSource` from products. The integration builder calls (no bus listeners exist for these): `automations.onPlan(needs: [{ name, qty, unit }])` when the Diet plan changes (AUT-033 builds the list), and `grocery.use({ productId, qty, reason, sourceKind, sourceId })` when Diet logs a meal that uses stock (idempotent by `sourceId`).
- **Budget** → `io.budget.addExpense({ amount, category: 'Groceries', date, note }): Promise<id>` and `io.budget.removeExpense(id)` (the Undo); event I emit: `shop.weekCompleted` `{ week, actual, planned }`.
- **To-Do** → `io.tasks.add({ title, items: [string], tag, due }): Promise<id>` and `io.tasks.remove(id)` (AUT-032 Restock, AUT-012 the evening before). I emit `stock.low` `{ productId, name }`.
- **Schedule** → none needed yet: AUT-020 (show the trip in Schedule) is a switch only; Schedule should read `settings/grocery.startDate` and the cycle to draw the trip. Tell me if you want an adapter instead.
- **Skin** → call `automations.onSkinLow(name)` when a skin product runs low (AUT-037).
- **Reminders / Notifications** → `io.reminders.schedule({ at, text }): Promise<id>` and `io.reminders.cancel(id)` (use-by alerts, AUT-040).
- **Door** → `onAction(id, params): Promise<boolean>` for insight card actions that belong to another app (today: `diet.planWith` with `{ productId }`); return `true` when handled.

## Questions
- Diet builder: the live Cook page also took a recipe out of a meal, added one, and created a meal for a person (`cookRemove`, `cookAdd`, `cookMake`). Cook only reads Diet; please confirm those three live on Diet's `diet-cook` / `diet-slots` pages.
- Diet builder: please provide the `diet` adapter described above (`state()` in the live `S` shape, `logMine`, `logPartner`, `askPartner`, `saveCookedWeight`) from `engines/diet`.
- Lead: wire `registerGrocery` into the door and catalogue; give the kv (`idbKv`) and `call` (functions client).

## Results (this build)
- `node --test` on the whole repo: 803 tests, 801 pass; the 1 failure is `core/structure.test.js` on `engines/todo/engine-more.js` (not this app).
- Engine: 48 tests (golden suites about 60,000 checks against the live code in UTC, Los Angeles and Auckland; breaking 3 functions made them fail, restored). Feature: 12 tests (includes the NaN/undefined sweep of every sheet, widget size and Cook view, at lunch and at dinner).
- Taps (real clicks, 390 / 820 / 1440): Grocery S 5 jobs, M 8, L 16, Tall 16, Wide 16; Cook S 3, M 3, L 6, Tall 6, Wide 7 jobs. Every job passes; daily jobs 0 to 2 taps, weekly 1 to 3. Tall and Wide only exist on laptop and tablet: their Cook job files were run at 820 and 1440. Not on S/M (by design, as in the mockups): Finish trip, Pantry, Scan; reached from L, Wide, Tall or the M list sheet.
- ui-check (3 looks, 390 / 820 / 1440, Larger text): pass, 0 failures; warnings only in daylight, a 0 px clip of the first store group in the Large list. Long-content pass (very long names, 60 items, huge numbers) and empty list at all widths and Larger text: pass. `buttons.js`: 0 below target, 0 JS errors.

## Finish round (2026-12-18)
- **Provided to other apps** (`engines/grocery/engine-api.js`): `engine.lineApi.add({name, qty, store?, category?, productId?, week?}) → {id, msg, undo}`, `engine.lineApi.remove(id) → {undo}`, `engine.stockIn([{name, qty, section?}]) → {count, undo}` (the Notes `ports.grocery.stockIn`; new names become products, a use-by date is estimated, one Undo). `createCook({ bus })` emits `cook.step {text, recipeId}` when a method step is ticked on (not when ticked off).
- **Routed pages** (laptop and `#grocery-<name>`): `pages.js`, `PAGE_ROUTES` exported from `register.js`; `widget.route(r)` is for the shell's `onRoute`; pass `router: {go}` and `uid` to `registerGrocery`. Dev page: `dev.html#grocery-list`, `?theme=dark`.
- **Dark mode**: the CSS holds no colour of its own (all kit tokens), so it follows `data-theme="dark"` from `design/tokens.css`; `dev-page.js ?theme=dark` turns it on for tests. The kit has no shipped dark scope (DECISIONS 2026-12-17), so this is checked against the reserved scope.
- **Receipts and barcode** stay behind their Settings toggles (receipts off until `grocery.status` says the key is there; barcode on, no key).
- **Speed** (perf REPORT §4.7): the price book, recents, budget, insights and the tick's price prefill read a window (400 days / 8 to 12 weeks) or one product's lines; `allLines` stays only for export and backup. `priceBook` over 5 years of sample data: 12 ms (was 27 ms on every tick). First paint: `widget.js` + views only; sheets, pages, camera, insights and actions load from `controller.js` on the first tap or idle. `register.js` loads `dev.js` only without a model.

## Done (docs/DONE.md; evidence from GitHub runs, 2026-12-21; the builder does not tick the verifier's lines)
- [x] Golden tests: engine 48 and feature 12 pass (3 time zones); 3 breaks of the new code made tests fail, and the earlier 3 breaks of live-ported code.
- [x] Core jobs with real clicks, 390/820/1440 (Tall and Wide 820/1440): Grocery S, M, L, Tall, Wide, extras, Cook S, M, L, Tall, Wide all PASS (daily jobs 0 to 2 taps, weekly 1 to 3). Cook pages need `&hour=12`; extras need `&fake=1&on=receipts,ai,offers,photo`.
- [x] ui-check 3 looks x 390/820/1440 x Larger text: PASS (normal, `mode=long`, `mode=empty`). buttons.js light and dark, 390/1440, rest scene: PASS.
- [x] Journeys J1 to J10 (node tools/ci/submit.js --preset journeys): PASS (run g5-journeys).
- [x] Speed: first paint 5.4 KB (peek) against 8 KB; price book, recents, budget, insights windowed.
- [ ] Dark mode: buttons.js passes in the reserved dark scope; ui-check has no dark option, so dark text, long-content and Larger text are not checked.
- [ ] Sheets in dark, the `hotpaths.js` own run, the 50 ms task check (`profile.js`), rules-check lines for this app (run started, not read), insight card actions, real camera / microphone / Open Food Facts.
- [ ] Verifier (fresh agent, `docs/briefs/app-verifier-brief.txt`), security, compliance, privacy reviews; the CEO trial.

## Fix round 2026-12-21 (after the fresh verify)
- Cook "NaN" before the pot is weighed: `fmtN` returns nothing for a non-number; the plate shows "—" and "weigh pot", the pot line "not weighed yet". Dinner Cook job: `grocery-cook-dinner.json` (page without `&hour=12`; it waits for a page with no "NaN" in it). A node sweep draws every sheet, every widget size and every Cook view at lunch and at dinner and fails on "NaN", "undefined" or "[object".
- GRO-133 Delete a product (with Undo), GRO-130 and GRO-131 the catalogue by category, add and edit a product (name, store, price, note, category, link, unit and quantity as sold, serving unit and size, 11 nutrition numbers), GRO-132 "No nutrition yet": More, Products (`g.products g.pcat g.prod g.prodsave g.proddel`). Jobs: `grocery-products.json`.
- GRO-175 trip search ("No trips match that search."), "1 trip", Clear history, View week, Decisions per trip, the eight weeks of the cycle (bought of planned) and Recent purchases, all in More, Trips and budget.
- Item sheet: Planned number and "Move what is left" to another week. Pantry: On hand number and the category chips.
- Words: the "denied" server message is now "You can’t do this here."; `shared.css` has no hand-written colours.

## Control by control against the live app (`apps/grocery.html`, and the Cook part of `apps/diet.html`)
Live Grocery page by page. "Home" is where the control lives now. Keys: S/M/L widget, list = Shopping list, item = Item sheet, finish = Finish trip, pantry, trips = Trips and budget, products, settings.
| Live control | Home |
|---|---|
| Overview: metrics, This week list, Coming up, budget summary | widget M/L meter, list sheet (`g.list`), Coming up rows in list |
| Overview: Start shopping | the widget itself (ticks) and `g.list` |
| Predicted-needs banner: Add predicted, Add all | Pantry "Running out soon" (`g.addp`, `g.addpred`), widget row `g.pantry` |
| Plan: week arrows, week select | week bar in list (`g.wk`); the select is replaced by the arrows and the Coming up rows |
| Plan: dates, + Add item | list header, Add (`g.add`) |
| Plan: Cycle start date | Settings, First week starts (`g.start`) |
| Plan: plan list by store, category pills | list sheet grouped by store, category chips (`g.cat`) |
| Plan: planned number, purchased number, unit price, brand instead | item sheet: Planned, Bought, Price each, Different brand (`g.saveitem`) |
| The ± steppers on planned and purchased | typing the number in the item sheet; the tick buys the whole line (`g.tick`) |
| Move remainder (↪) on one line | item sheet "Move what is left" (`g.moveline`) |
| Remove (×) | item sheet Remove (`g.rm`) with Undo |
| Plan totals | list meter and item total |
| Shop mode: tick, Finish trip, steppers | list ticks, Finish trip (`g.finish`) |
| Remainder review: Move all, Drop all, tick, number, week | Finish trip sheet (`g.rollall g.rq g.rto g.complete`) |
| Pantry: category pills | Pantry chips (`g.pacat`) |
| Pantry: Add low stock to week | `g.addlow` |
| Pantry: On hand number | pantry row: On hand (`g.onhand`) |
| Pantry: Status, Not counted · I have it | status chips (`g.pst`), I have it (`g.have`) |
| Pantry: Location, expiry, "~N d left" | location (`g.loc`), Use by (`g.exp`), "about N days left" |
| Pantry: Connected to Diet note | not shown (Diet reads the pantry through `dietInventory`; no text needed) |
| Budget: weekly target | Settings, Weekly budget (`g.budget`) |
| Budget: metrics, eight-week cycle, Recent purchases | Trips and budget (stats, Each week, Recent purchases) |
| History: Clear all history | Trips and budget, Clear history (`g.clearhist`) |
| History: search | Trips and budget, search box (`g.histq`) |
| History: View week, Refresh record, Delete record, Reset week | View week (`g.viewwk`), Refresh (`g.refreshrec`), Reset week (`g.delrec`; the live Delete record and Reset week did the same thing, so they are one button) |
| History: View decisions | "Decisions" under each trip |
| Catalog: category pills, rows, Store link, Edit, + Product | Products sheet (`g.products g.pcat g.prod`) |
| Product dialog: every field, Delete product, Cancel | product sheet (`g.prodsave g.proddel`); Cancel is the sheet's close |
| Add item dialog: product or something new, name, store, brand, quantity, price | Add sheet (`g.addc g.addnew g.newstore`), then the item sheet for quantity and price (two steps) |
| Header links Diet, Skin, Gym, Home hub; sync box | Hub navigation and the Today shell (not this feature) |
| Provision brand, "Shared · two names" pill | dropped: names are never fixed (P-1) |
Cook, from `apps/diet.html` (Cook together):
| Live control | Home |
|---|---|
| Slot tabs (`cookPick`) | `c.slot` |
| Ingredient tick (`cookTick`) | `c.tick` |
| Meal header, rule, To serve count, kcal and protein; carbs and fat | plate cards (carbs and fat in the big views) |
| Recipe method | Method steps (`c.step`) |
| "Cooking for both, you need in total" | totals line |
| × Take out of this meal (`cookRemove`), + Add recipe (`cookAdd`), Create the slot for a person (`cookMake`) | **Diet's own pages** (Meals of the day, Cook together): they change Diet's meals, which Cook only reads. Question below. |
Added by Cook (not in the live app): Serve, Log, weigh the pot, cooked weight.

## Grocery 10, builder A (engine and data), 2026-12-21
API for the other builders: [G10-API.md](G10-API.md). Screens: `g10-a.js` (plugs into the controller through `g10-index.js`). Engine: `cycles.js`, `g10-cycles.js`, `smart.js`, `staples.js`, `stores.js`, `useup.js`, `places.js`; converter `src/migration/convert-grocery.js` (`convertCycles`, copy-only).

### Control by control: every old control the change touches, and the new ones
The table above still holds for every other control. Phone (below 701 px); the laptop pages are builder D's.
| Old control | Now |
|---|---|
| Settings, Cycle length | stays; after the first cycle is saved it sets only the "Cycle · Week" label and the budget period |
| Settings, First week starts | stays; saved cycles move with it |
| The fixed week plan (no editor in the live app) | More, Staples and cycles: list, New cycle, name, every N weeks or months, next date, store, items and amounts, on/off, delete |
| List grouped by store | same, each store's rows now in its aisle order |
| Item sheet (all fields, Save, Swap, Remove, Move what is left) | same, plus Buy at (this trip) and Always buy at |
| Pantry (chips, Running out, Add low, Use first, Past use-by, status chips, On hand, Location, Use by, I have it) | same, plus Use it up, Put in the freezer, Cupboard as a location |
| More: Insights, Trips and budget, Prices, Products, Offers, Pantry photo, Set up my pantry, Settings | same, plus From your meals, Staples and cycles, Stores and aisles, Use it up, Lunchbox |
| Swap sheet "Safe for everyone on your list" | "No allergen found for anyone on your list." and "Based on the labels we have. Check the packs." |
| Cook: slot tabs, ticks, steps, plates, Serve, Log, weight | unchanged |
| Cook (live): Create the slot for a person | Cooking sheet, Create … for …, through Diet's `mealCreate` port, with their edit right (R-9) |
| Cook (live): Take out of this meal, + Add recipe | Cooking sheet, only when Diet offers `addRecipe` / `removeRecipe` (no such port yet: they are on Diet's pages) |
| — new on the list | From meals, Staples, "Staples due or low · Add N", "Skipped N you have · Put back", source chips |
| — new on Today (L) | "Staples due · Add N" when a cycle item of this week is missing |

## Grocery 10: lead fixes and integration list
- One set of automations: the family plugin swaps the model to the shell engine (`model.useAutomations(asGroceryAutomations(...))`); modes saved on the old Settings screen are carried once.
- Photo or screenshot of a list reads through `aiRun` `notes.readImage` (switch: Settings, Assistant list), never the receipt reader.
- Budget port `budget.monthLeft()` -> `{hasLimit, limit, spent, left}`, shown under "Why?" in Shopping.
- Wired (2026-12-22): see the next section.

## Wired into the app (2026-12-22)
- `features/integration/grocery-wire.js` (loaded with the Grocery app only): `setKrogerCall`, `configureFamily` (family-config.js) with the shell's Automations engine and bus, helper links over REST (signed-in household only; ID token and App Check token), notifications, the Budget split, Schedule events as `ports.busy`. The loader has no engine of its own.
- Kroger is gated by the server: `config/flags` is closed to the app, so `krogerStatus` answers "not available" until `adapters.kroger.enabled`. Kroger sends the person back to `app/grocery/?kroger=connected#grocery-send`.
- Who is a child: Family, "Who is a child" (grocery settings `children`); a child does not share the cost of a trip.
- App: share target and shortcuts in `app/home-hub.webmanifest`; `app/sw.js` imports `family-share-sw.js`; the release build ships and precaches the helper page. The helper page uses the doors' App Check (reCAPTCHA Enterprise, site key in `app/config.js`; empty = no token).
- Checks: `node tools/test/grocery-sheets-check.js [--larger]` (every sheet and laptop page, light and dark). Jobs that start on a page address set `"keepHash": true`.
- Not wired: AUT "Busy week: quick meals" (G-BUSY) has no quick-meal port, so it shows as not ready; the busy-week swap on the list from meals does work.




## Every control, and where it lives (launch check A1, 2026-12-22)
Generated from a browser walk of every phone sheet, laptop page and widget on the made-up data pages, plus the tap job files. "Label" is the first label seen
(it names one instance, e.g. one item). "browser" = drawn and visible there; "tap job" = clicked with a real click by `tools/test/jobs/grocery*.json`;
"clicked" = real click in a browser script on the made-up data pages, with the state set up (some states were put in by replacing an engine answer: idea list, skipped list, due staples, offers, receipt and scan results). Visible is not the same as exercised: only "tap job" rows were clicked through.
The old app's controls and their new homes are in "Control by control against the live app" above; three of them moved since:
| Old control | Now |
|---|---|
| Finish trip on the laptop list | still on the list (quiet button) and on Shopping |
| Send to my store (laptop list and Shopping) | the share button in the header |
| Add low stock, Add all predicted | shown only when it would add something the "Running out soon" list does not already offer, or more than one item |

| Control | Label | Where (screens) | Checked |
|---|---|---|---|
| `c.addrec` | Add a recipe for Alex | cook, laptop:cook | browser |
| `c.cook` | Start cooking | cook served and logged, widget | browser, tap job |
| `c.log` | Log mine | cook, laptop:cook | browser, tap job |
| `c.timer` | 12 min timer | drawn by sheets-b.js (Cook method step that names a time) | clicked |
| `c.make` |  | drawn by g10-a.js | clicked |
| `c.rmrec` | Remove | cook, laptop:cook | browser, tap job |
| `c.saveweight` |  | drawn by controller.js, sheets-b.js | tap job |
| `c.serve` | Serve to both | cook, cook served and logged, laptop:cook, widget | browser, tap job |
| `c.slot` | Lunch | cook, cook served and logged, laptop:cook, widget | browser, tap job |
| `c.step` | Step done: 1 | cook, laptop:cook | browser, tap job |
| `c.tick` | Got it: Chicken breast | cook | browser, tap job |
| `c.unlog` |  | drawn by controller.js, cook-views.js | clicked |
| `c.unserve` | Undo | cook served and logged | browser |
| `c.weight` | Big pot of dal: add the cooked weight | cook, laptop:cook | browser, tap job |
| `g.accept` | Do it | laptop:settings | browser |
| `g.add` | Add an item | add from shopping, add sheet words many, add with words, assistant list, browse +32 more | browser, tap job |
| `g.addc` | Add Bread | add, add from shopping, laptop:add | browser, tap job |
| `g.addforce` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.addlow` |  | drawn by controller.js, laptop-pantry.js | clicked |
| `g.addnew` | Add | add with words | browser, tap job |
| `g.addp` | Add | laptop:pantry, pantry row open, waste | browser |
| `g.addpred` | Add all | add from shopping, add sheet words many, add with words, assistant list, browse +31 more | browser |
| `g.addq` |  | add, add from shopping, add with words, laptop:add | browser |
| `g.aiadd` | Add to the list | assistant list | browser |
| `g.aigo` | Make a list | ai, assistant list | browser, tap job |
| `g.ail` | Add Flour | assistant list | browser |
| `g.aisle` | Place of Produce in Market | laptop:stores, stores | browser |
| `g.alwaysat` | Always buy at Market | item at another store | browser |
| `g.approve` | Approve | family, family shares, family trip, laptop:add, laptop:family +2 more | browser, tap job |
| `g.ask` | Ask | family, family shares, family trip, laptop:family | browser, tap job |
| `g.atstore` | Store for Oat milk | item at another store, laptop:add, laptop:list, laptop:send | browser |
| `g.autoback` | Undo | automations, laptop:automations | browser |
| `g.automode` | Do it | automations, laptop:automations | browser, tap job |
| `g.autono` | Not now | automations, laptop:automations | browser |
| `g.autoundo` | Undo | laptop:settings | browser |
| `g.autoyes` | Do it | automations, laptop:automations | browser |
| `g.browse` | Browse and addTap a picture to add it | laptop:more, more | browser |
| `g.budget` | Weekly budget | laptop:settings | browser |
| `g.capadd` | Add 2 | pasted list check | browser, tap job |
| `g.capc` | Oat milk | capture choices | browser |
| `g.capline` | Check 2 items | add sheet words many | browser, tap job |
| `g.cappaste` | Paste | add, add from shopping, add sheet words many, add with words, laptop:add | browser, tap job |
| `g.capphoto` | Photo of a list | add, add from shopping, add sheet words many, add with words, laptop:add | browser, tap job |
| `g.capq` |  | add sheet words many | browser |
| `g.capread` | Check the list | laptop:add | browser, tap job |
| `g.caprecipe` | Recipe | add, add from shopping, add sheet words many, add with words, laptop:add | browser, tap job |
| `g.capt` | Add Kiwi | capture choices, pasted list check | browser |
| `g.captype` | Type | add, add from shopping, add sheet words many, add with words, laptop:add | browser |
| `g.capvoice` | Say it | add, add from shopping, add sheet words many, add with words, laptop:add | browser |
| `g.card` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.carddel` | Remove | offers and cards | browser |
| `g.cardsave` | Save card | offers, offers and cards, offers saved | browser, tap job |
| `g.cat` | All | family trip, laptop:add, laptop:list, laptop:send, list +1 more | browser, tap job |
| `g.claim` | I’ll get it | family, family shares, family trip, laptop:family | browser |
| `g.clearhist` | Clear history | history, laptop:history | browser |
| `g.close` |  | drawn by controller.js, pages.js | clicked |
| `g.complete` | Finish trip | laptop:finish | browser, tap job |
| `g.copylink` | Copy link | helper link | browser |
| `g.country` | US | starter | browser |
| `g.currency` | Currency symbol | laptop:settings | browser |
| `g.cyadd` | Add an item | laptop:staples, staples edit | browser |
| `g.cycle` | Week 1 of 8Every 8 weeks · next 13 Feb3 items: Oat milk, Egg | laptop:staples, staples, staples edit | browser, tap job |
| `g.cyclen` | Cycle length | laptop:settings | browser |
| `g.cydel` | Delete cycle | laptop:staples, staples edit | browser |
| `g.cyf` | Name of the cycle | laptop:staples, staples edit | browser, tap job |
| `g.cyq` | How many Oat milk | laptop:staples, staples edit | browser |
| `g.cyrm` | Remove | laptop:staples, staples edit | browser |
| `g.cysave` | Save | laptop:staples, staples edit | browser, tap job |
| `g.delrec` | Reset week | history, laptop:history | browser |
| `g.dismiss` | Not now | laptop:settings | browser |
| `g.exp` | Use by date of Bread | laptop:pantry, pantry row open, waste | browser |
| `g.export` | Export trips (CSV) | history, laptop:history | browser |
| `g.famchild` | Alex is a child | family, family shares, family trip, laptop:family | browser, tap job |
| `g.famcopy` | Copy link | family links | browser |
| `g.fameven` |  | drawn by family-plugin.js, family-views.js | clicked |
| `g.famlink` | Make a kid link | family links, links | browser |
| `g.famshare` | Share | family links | browser |
| `g.famstop` | Stop | family links | browser |
| `g.finish` | Finish trip | add from shopping, add sheet words many, add with words, assistant list, browse +38 more | browser, tap job |
| `g.finwhy` | Why? | laptop:finish | browser, tap job |
| `g.freeze` | Put in the freezer | pantry row open, waste | browser |
| `g.ftick` | Bought: Oat milk | live trip | browser |
| `g.have` | I have it | laptop:pantry | browser |
| `g.helpermake` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.histq` |  | history, laptop:history | browser |
| `g.idea` |  | drawn by g10-a.js | clicked |
| `g.ideashop` |  | drawn by g10-a.js | clicked |
| `g.item` | Oat milk: amount and price | add from shopping, add sheet words many, add with words, assistant list, browse +32 more | browser, tap job |
| `g.item0` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.kron` | Switch on | kroger | browser, tap job |
| `g.ladd` | Add to Monday | laptop:meals, lunch | browser |
| `g.lapback` | Back | laptop:add, laptop:automations, laptop:cook, laptop:family, laptop:finish +12 more | browser |
| `g.lapcat` | Everything | laptop:pantry | browser |
| `g.lapgo` | List | laptop:add, laptop:automations, laptop:cook, laptop:family, laptop:finish +12 more | browser, tap job |
| `g.lapitem` | Oat milk: amount and price | laptop:add, laptop:list, laptop:send | browser, tap job |
| `g.lapitemclose` | Close item | laptop:add, laptop:list, laptop:send | browser |
| `g.lapmenuclose` |  | laptop:more | browser |
| `g.lapmore` | More | laptop:add, laptop:automations, laptop:cook, laptop:family, laptop:finish +12 more | browser, tap job |
| `g.laponly` | Use soon | laptop:pantry | browser |
| `g.lappick` | Bread | laptop:pantry | browser, tap job |
| `g.lappickclose` | Close item | laptop:pantry | browser |
| `g.lapplace` | All | laptop:pantry | browser |
| `g.lapputback` |  | drawn by laptop-list.js | clicked |
| `g.lapsort` | Sort the pantry | laptop:pantry | browser |
| `g.lapwhy` | Why? | laptop:add, laptop:list, laptop:pantry, laptop:send | browser |
| `g.lastall` |  | drawn by family-plugin.js, family-views.js | clicked |
| `g.list` | Open the whole list: 0 of 6 bought, $0 of $60 spent | add from shopping, add sheet words many, add with words, assistant list, browse +31 more | browser, tap job |
| `g.lkids` | Who takes a lunch | laptop:meals, lunch | browser, tap job |
| `g.loc` | Place of Bread | laptop:pantry, pantry row open, waste | browser |
| `g.lrm` |  | drawn by g10-a.js | clicked |
| `g.lshop` |  | drawn by g10-a.js | clicked |
| `g.lunch` | LunchboxThe school week | laptop:more, more | browser, tap job |
| `g.mic` | Speak | ai, assistant list | browser |
| `g.mode` | Low stock goes on the list | laptop:settings | browser |
| `g.more` | More Grocery actions | add from shopping, add sheet words many, add with words, assistant list, browse +32 more | browser, tap job |
| `g.moveline` | Move 2 | item at another store, laptop:add, laptop:list, laptop:send | browser |
| `g.near` | Store remindersA nudge when you are at a store | laptop:more, more | browser |
| `g.nearforget` |  | drawn by near-plugin.js | clicked |
| `g.nearhere` | I’m here now | near, near here, near saved | browser |
| `g.nearon` | Remind me at a store | near, near here, near saved | browser |
| `g.newstore` | Supermarket | add with words | browser |
| `g.nophoto` | Remove photo | item at another store | browser |
| `g.notnow` | Not now | family, family shares, family trip, laptop:family | browser |
| `g.offadd` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.offers` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.onhand` | How much of Bread you have | laptop:pantry, pantry row open, waste | browser |
| `g.owstore` | Any store | family trip, laptop:family | browser |
| `g.pacat` | All | pantry row open, waste | browser |
| `g.pantry` | Running out soon: Bread. Open the pantry | add from shopping, add sheet words many, add with words, assistant list, browse +31 more | browser, tap job |
| `g.pcat` | All | laptop:products | browser |
| `g.pct` | Alex pays this percent | family, family shares, family trip, laptop:family | browser |
| `g.photo` | Pantry photoCount your pantry from a photo | more | browser, tap job |
| `g.plan` |  | drawn by controller.js, widget-views.js | clicked |
| `g.popen` | Breadnone leftLow | pantry row open, waste | browser, tap job |
| `g.pp` | Count Eggs | pantry photo read | browser |
| `g.ppconfirm` | Confirm | pantry photo read | browser |
| `g.prod` | Edit | laptop:products | browser, tap job |
| `g.proddel` | Delete product | product | browser, tap job |
| `g.prodsave` | Save product | product | browser, tap job |
| `g.products` | ProductsYour catalogue, package sizes, nutrition | laptop:more, more | browser, tap job |
| `g.pst` | Full | laptop:pantry, pantry row open, waste | browser, tap job |
| `g.putback` |  | drawn by g10-a.js, sheets-a.js | clicked |
| `g.qadd` | Add 2 | quickadd url | browser |
| `g.qpick` | Add Oat milk | quickadd url | browser |
| `g.rc` | Include OAT MILK 1L | receipt read | browser |
| `g.rcconfirm` | Confirm | receipt read | browser |
| `g.receipt` | Receipt | add, add from shopping, add sheet words many, add with words, laptop:add +1 more | browser, tap job |
| `g.refreshrec` | Refresh | history, laptop:history | browser |
| `g.revoke` | Stop sharing | helper link | browser |
| `g.rm` | Remove from this week | item at another store, laptop:add, laptop:list, laptop:send | browser, tap job |
| `g.rollall` | Move all | laptop:finish | browser, tap job |
| `g.rq` | How many of Oat milk to move | laptop:finish | browser |
| `g.rto` | Where Oat milk goes | laptop:finish | browser |
| `g.saveitem` | Save | item at another store, laptop:add, laptop:list, laptop:send | browser, tap job |
| `g.scan` | Barcode | add, add from shopping, add sheet words many, add with words, laptop:add +2 more | browser, tap job |
| `g.scanagain` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.scancode` | Look it up | scan | browser, tap job |
| `g.scansave` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.sendcopy` | Copy the listPaste it anywhere | laptop:send | browser, tap job |
| `g.sendmail` | Email itOpens your mail app | laptop:send | browser |
| `g.sendpic` | Share as a pictureOne image of the list | laptop:send | browser, tap job |
| `g.sendprint` | PrintThis store’s list on paper | laptop:send | browser |
| `g.sendstore` | Supermarket · 3 | laptop:send | browser |
| `g.sendtext` | Share as textFor any store’s app or assistant | laptop:send | browser |
| `g.sheet` | Send to my store | add from shopping, family, family shares, family trip, laptop:family +5 more | browser, tap job |
| `g.shop` | Start shopping | family trip, laptop:add, laptop:list, laptop:send, list +1 more | browser, tap job |
| `g.shopadd` | Add an item | add from shopping, laptop:finish, laptop:shop, shop, shop with cart | browser |
| `g.shopback` | Back to shopping | add from shopping | browser |
| `g.shopcart` |  | shop with cart | browser |
| `g.shopitem` | Oat milk: amount and price | add from shopping, laptop:finish, laptop:shop, shop, shop with cart | browser, tap job |
| `g.shopstore` | Supermarket · 3 | add from shopping, laptop:finish, laptop:shop, shop, shop with cart | browser |
| `g.shopwhy` | Why? | add from shopping, laptop:finish, laptop:shop, shop, shop with cart | browser, tap job |
| `g.smadd` | Add 6 to the list | laptop:meals, smart, smart skipped | browser, tap job |
| `g.smart` | From meals | family trip, laptop:more, list, more, smart | browser, tap job |
| `g.smback` |  | drawn by g10-a.js | clicked |
| `g.smkeep` | Cook Dal instead | laptop:meals, smart, smart skipped | browser, tap job |
| `g.smtick` | Do not add Broccoli | laptop:meals, smart, smart skipped | browser |
| `g.smwhy` | Why? | laptop:meals, smart, smart skipped | browser, tap job |
| `g.split` | Split in Budget’s Shared | family, family shares, family trip, laptop:family | browser |
| `g.stadd` | Add a store | laptop:stores, stores | browser, tap job |
| `g.staples` | Staples | family trip, laptop:more, list, more, smart | browser, tap job |
| `g.start` | First week starts | laptop:settings | browser |
| `g.stname` | Name of Market | laptop:stores, stores | browser |
| `g.stock` | Plenty | starter | browser |
| `g.stopen` | Aisle order | laptop:stores, stores | browser |
| `g.stores` | Stores and aislesEach store in its own order | laptop:more, more | browser, tap job |
| `g.streset` |  | drawn by g10-a.js | clicked |
| `g.strm` | Remove store | laptop:stores, stores | browser |
| `g.stsave` | Save my pantry | starter | browser |
| `g.subs` | Swap for something else | item at another store, laptop:add, laptop:list, laptop:send | browser, tap job |
| `g.svc` | Barcode scan | laptop:settings | browser |
| `g.swap` |  | drawn by controller.js, sheets-b.js | tap job |
| `g.tick` | Bought: Oat milk | add from shopping, add sheet words many, add with words, assistant list, browse +38 more | browser, tap job |
| `g.tile` | Dish soap | browse | browser |
| `g.topup` | Add 1 | family trip, list, smart | browser |
| `g.topupone` | Add | laptop:staples, staples, staples edit | browser |
| `g.topupw` |  | drawn by g10-a.js, widget-views.js | clicked |
| `g.tripadd` | Add | live trip | browser |
| `g.tripend` | End live trip | live trip | browser |
| `g.tripstart` | I’m on my way | family trip, laptop:family | browser |
| `g.unclaim` | Not me | family trip | browser |
| `g.useup` | Use it upWhat expires first, and meal ideas | laptop:more, more, pantry row open, waste | browser, tap job |
| `g.viewwk` | View week | history, laptop:history | browser |
| `g.voice` | Assistant | add | browser, tap job |
| `g.waste` | Threw it out | waste | browser |
| `g.why` |  | drawn by controller.js, sheets-b.js | clicked |
| `g.wk` | Previous week | family trip, laptop:add, laptop:list, laptop:send, list +1 more | browser, tap job |
