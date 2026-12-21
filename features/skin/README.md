# Skin (feature layer): widget, sheets and app screens

Built beside the live app. Nothing in `apps/`, `gym/`, `assets/`, `index.html`, `sw.js`, `design/kit`, `features/today/catalog.js` or another app's folder was changed. **Not committed.**
The engine is `engines/skin/` (pure logic, no DOM or network). This folder draws it, from the approved mockups `design/widgets/skin.html` (widget and sheets) and `design/skin-10.html` (the 10-plan screens).

## Run
```
node --test engines/skin/test/*.test.js                                   # 55 tests; run under TZ=UTC, America/Los_Angeles, Pacific/Auckland
export NODE_PATH=$(npm root -g)
node tools/test/training-taps.js tools/test/jobs/skin-l.json --page "features/skin/dev.html?widgets=skin:L" --widths 390,1440   # also skin-wide (W), skin-tall (T), skin-m, skin-s, skin-streak, skin-app (?app=today)
node tools/test/ui-check.js "features/skin/dev.html?widgets=skin:L" --widths 390,820,1440 --larger
WIDTHS=390,1440 node tools/test/buttons.js "features/skin/dev.html?widgets=skin:L"
```
Dev page options: `?widgets=skin:L` (S, M, L, W, T; `skin-streak:S`), `?app=today|shelf|photos|insights`, `?look=`, `?long=1`, `?empty=1`, `?clash=1`, `?hard=0`, `?services=0`, `?vault=1` (needs https or localhost: Web Crypto), `?text=large`.

## Files
**First paint (peek).** `peek.js` draws today's first screen from the pure read model `engines/skin/read.js` (windowed reads: the routine, the day's changes, the shelf, the last 62 days of ticks, tonight, this week's review; no writes, nothing kept on the device, nothing from the vault or photos). Views: `widget-views-core.js` (S/M/L, shared lines) and `widget-views-wide.js` (Wide/Tall, loaded only for those); `model-read.js` holds the model's pure helpers that both the peek and `model.js` use; `model-core.js` the date words and reaction list. Styles: `skin-widget.css` (the peek's), `skin-wide.css` (Wide/Tall, also used by sheets), then `skin.css`, `skin-app.css`. Left for the upgrade (not on the first screen anyway): the weekly draft, the wait timer's restore, the sheets. A tap before the full widget is in is held and replayed once (lazy.js `c.hold`). Check: `node tools/test/peek-compare.js skin [--at 21:40] [--taps]`.

`register.js` (the one entry point: `registerSkin(deps)`; nothing else is registered) · `widget.js` (registry, sheets, menu, routing, clock) · `widget-views.js` (S/M/L/Wide/Tall) · `sheets-a.js` (step, routine, tonight, weekly, products, start) · `sheets-b.js` (add product, product, compare, vault, key, photo, settings) · `pages.js` + `model-app.js` (Today, Shelf, Photos, Insights, routine player) · `model.js` · `fit.js` · `html.js` · `skin.css`, `skin-app.css` (lifted from the mockups, scoped to `[data-app="skin"]`) · `sample.js`, `dev.js`, `dev.html` (made-up data, in-memory store).

## Contracts for other builders (Questions)
1. **Kinds**: add `skinPhotos` and `skinVault` (`U never fixed all` / `single`, never shareable) to `data/kinds.js` and `firestore.rules`. Until then photos and the vault document live in `skinPlan` (ids `photo-*`, `vault`); photo metadata is sealed so nothing leaks.
2. **Bus catalogue**: only `skin.stepTicked`, `skin.productLow`, `skin.reviewSaved` are sent. The engine counts these in `engine.unsent` until added: `skin.planChanged`, `skin.nightSaved`.
3. **Weather**: the Open-Meteo normaliser needs `uv_index_max` (daily) and `relative_humidity_2m`, exposed as `uvMax`, `humidityPct` (`weatherForecast`). Services flag `skinUv`.
4. **AI tasks** in `aiRun`: `skin.readLabel`, `skin.compare` (vision, consent flag, describes change only, no skin task exists today). Flag `skinAi`.
5. **Barcode**: a beauty source (Open Beauty Facts) behind `foodBarcode` (`kind:'beauty'`) or a new callable.
6. **Clinician link**: callables `skinShareCreate`, `skinShareRevoke`, `skinShareOpens` and a static viewer page (key stays in the `#` part). Flag `skinShare`.
7. **Storage**: a bucket and rules for `skinPhotos/{uid}/…` (owner only).
8. **Grocery adapter** `{add({name, qty, from}) -> token, remove(token), line(lineId)}`; **Schedule adapter** `{addBlock, removeBlock}`; **reminders** `{schedule, cancel}`; **training** `{day(date) -> {sessions:[{durationSec}], planStatus}}` and `{weight(date)}` (the door passes these; ids only travel on the bus).
9. **Review**: the clash table (`reference/skin-clash.json`) and the patch-test line need a dermatologist or pharmacist (health-compliance W10). Every clash note says "Draft" until `verified` is true.
10. Kit: none needed.

## Generalised or removed (P-1 / rule "built only for the first two owners")
- Two fixed owner profiles, the fixed month-based plan and the hard-coded product catalogue and retailer shopping lists: now routines anyone builds (starters, any steps, any frequency, phases) and products anyone adds. The retailer "Buy at …" lists are dropped (personal products). "Send everything not yet sent" is "Send all" (Products sheet).
- The old backup's ticks cannot be imported (they name positions in the old fixed plan); products' stock, nightly tracking, check-ins and reviews are.
- Weight is read from Training (`training.weight(date)`), not from a fixed profile.
- Schedule block links are made by AUT-003 instead of a per-step attachment.

## Done (docs/DONE.md + the skin 10 plan). [x] = met with the evidence shown. [ ] = not met, with the reason.
### 1. Nothing lost
- [x] Every live skin feature id has a home: `docs/features/home-map-skin-chores.md` (rules-check P-1: 0 lost or homeless; the 5 UNHOMED are open CEO decisions, not skin).
- [x] Golden tests against the live code in 3 time zones: progress 17,280 + 48 comparisons, stock 9,824 + 11,151 + 11,191 + page functions, tracking 1,171 + 4,408 programme-shift. 3 deliberate breaks fail (stock.use → 2 fail, streak → 2 fail, shiftMap → 1 fail), then restored (files identical).
- [~] Control-by-control parity with the mockups: see the list below. Every control is built; two are different on purpose (marked).
### 2. Does the whole job
- [x] 16 core jobs with real clicks: daily ≤ 2 taps, weekly ≤ 3 (L 19 jobs, Wide 16, Tall 16, M 6, S 3, streak 2, app 8; all pass at 390 and 1440).
- [~] Every Must/Should feature of `skin-ten.md` built: engine and screens exist for rows 1 to 15, 17, 18, 22 (vault, clash, expiry, player, starters, widget jobs, reactions, weekly draft, barcode and label adapters, triggers, weather/UV, cost per use, clinician link, tips, AI compare, cycle link, what's missing). **Not built**: row 16 shelf scan from a photo (AI task `skin.shelf` not defined); row 19 buddy streak nudge has the allow-listed view (`engines/skin/share.js`) but no screen; clinician link and PDF export have no screen (`engine.clinicianLink` and the services are done and tested); the face guide overlay on the camera (the camera is a file picker with `capture`); reaction memory per product (warn on a similar ingredient). Rows 20 and 21 are native (below).
- [x] Automations: AUT-003, 015, 035, 037, 038, 041, 043, plus the UV/weather proposal, expiry reminder and monthly photo nudge, in the real Automations engine with Do it / Ask me / Off and one Undo (`engines/skin/test/automations.test.js`, 9 tests).
- [~] Insight cards from the Insights engine: S1, S2, S3, X4 and the trigger finder (sleep, water, food, lifting lag, cycle with consent) are drawn in the Insights tab with real data and "needs" lines. Tested with synthetic data; not yet with a real month of both owners' records.
- [~] Cross-app links: Training, Grocery (both ways), Schedule, Weather in code and tests; they need the door to pass the adapters (item 8 above). The source colour sits on icons and numbers only.
- [x] Sharing: skin is never shared by default; partner level `none` shows nothing; photos, check-ins, notes are in no level (`SHARING`, allow-list fuzz in `modules.test.js`, `photos.test.js`).
### 3. Quality
- [~] `ui-check` 3 looks × 390/820/1440 × Larger text: PASS for L, Wide, Tall, M, S (0 FAIL). 5 WARN "clipped Skin widget 358>358" in the Daylight look: a sub-pixel width, not reproduced by hand. App screens and the long-text pass: see the table at the end. Dark theme: the kit has none for Skin; not tested.
- [~] Long-text pass: `?long=1` (very long product names, 6-digit sizes) on L, Tall, Shelf.
- [x] `buttons.js`: 0 below target over 216 measurements (L) and 99 (Shelf); 0 not shown.
- [ ] Accessibility beyond the checks above (screen reader pass, keyboard walk of every sheet) not done by a person.
- [ ] Speed budget on a throttled phone profile: not measured. The feature layer is about 800 lines of JS (long lines) in small files, loaded with the widget (no lazy split yet).
- [~] Offline: the engine queues photo uploads and keeps a device copy first (chaos test 100 runs, 0 of 400 photos lost); the rest uses the data layer's offline cache. Not tried on a real device.
- [ ] Design critic (U-9, U-10): not run by a fresh agent. The critic notes on `design/skin-10.html` were fixed (see that page's "Built from").
- [~] `rules-check`: P-9, A-2, O-1, DATA pass for the skin files; C-1, R-1 and P-9 failures listed are in other apps' files (chores, diet, training, `sw.js`). FRESH: the two clash entries are `verified:false` (WARN) on purpose.
### 4. Safe and legal
- [ ] Security review and Firestore rules for the new kinds: not done (item 1). Entitlement checks on paid calls: the flags are off until the server says its key exists.
- [~] Compliance (health-compliance W10): "not a dermatologist", "General guidance, not medical advice", the patch-test line, "Draft" on the clash note, no diagnosis or score words in AI notes (filter + tests), cycle off with explicit consent, AI compare asks every time. Awaiting the expert review.
- [x] Privacy: the new files hold no real names, emails, weights or product names from the live app (made-up samples only).
### 5. Built for everyone
- [x] Nothing fixed for the first two owners remains (list above).
### 6. Proven with people
- [ ] Both owners use it for real and say yes to "$20 for this alone?": not asked. Re-rating by a fresh rater: not done.
### Skin's own must-pass items (skin-ten.md section 5)
- [x] Photos are encrypted before they leave the phone, recovery key shown once, wrong key opens nothing, delete-all leaves no file (`photos.test.js`, browser run through the UI).
- [x] No product name from the live files in new code or tests.
- [x] The AI compare sends nothing without a yes for that call (`modules.test.js`, UI run).
- [ ] Face ID lock on photos, lock-screen and Watch routine, real push: **native**, listed (`native/ios` not touched).

## Parity: approved mockups vs this build
Widget (`design/widgets/skin.html`): look/device/reset page tools (n/a, mockup chrome) · S next step (Done) and S streak (Routine) · M (two next steps, streak, feel when done) · L (section switch, rows with tick, amount, due note, wait chip, basket; weekly moment; feel; Details; More menu with Tick all, All steps and other days, Tonight's check-in, Weekly check-in, Products and stock) · Wide (two columns, feel, spots stepper, reaction chips, weekly moment) · Tall (28-day map, Running low) · drop logic and the More-button dot (`fit.js`) · sheets: step (instructions, amount, how often, today, wait timer Start/Pause/Reset, product with Refilled and Add to Grocery, Mark done/untick), routine (day arrows, Today, section switch, Tick all/Untick all, streak, 28-day map), tonight (feel, spots, reactions, observation, photos taken, weekly moment, Done), weekly (counts, weight from Training, spots, two notes, Save), products (By what's left, Send all, Refilled). **Different on purpose**: the streak counts through yesterday while today is unfinished (the mockup's rule; the live app shows 0 — `stats.streak` keeps the live value); S "next step" and S "streak" are two registry types (`skin`, `skin-streak`).
Screens (`design/skin-10.html`): s1 Today (routine card, Start, adapt notice with Accept and Why?, steps list, Photos row, Pattern row, four tabs) · s2 player (big step, ring timer, Pause, Next, list marks the current step, Stop) · s3 adapt (one Accept style, source icon only) · s4 add a product (name, barcode, clash note with "Use <day>", size, expiry, 30-day reminder, patch-test and not-a-dermatologist lines) · s5 shelf (All / Ending soon, expiry and stock, Add to Grocery) · s6 photos (grid, Take photo, Compare, vault row) · s7 compare (side by side / slide, AI describe with consent) · s8 insights (cards with Why?, learning cards) · s9 recovery key (Copy, Print, I saved it) · s10 who can see photos (reworded line; Delete all photos, keep on this phone, new key). Laptop windows l1 to l4 are the same screens in a wider column: the screens are one responsive column here (**different on purpose**: no separate laptop layout was built; the widget has Wide and Tall).

## Results table

| Check | Result |
|---|---|
| Engine unit tests (3 time zones) | 55 pass |
| Jobs (real clicks): L 19, Wide 16, Tall 16, M 6, S 3, Streak 2, App 8 | all pass; daily 1–2 taps, weekly ≤3 |
| ui-check, widget L 390/820/1440, 3 looks, Larger | PASS, 3 sub-pixel Daylight warns ("358>358") |
| ui-check, Wide, M, S | PASS, 0 warns |
| ui-check, Tall | PASS, 2 sub-pixel Daylight warns |
| ui-check, app screens (Today) 390 and 820, both sizes | PASS |
| ui-check, Shelf with long content, 390 and 1440 (Larger on 1440 crashed in the harness) | PASS except the one crashed run |
| ui-check, L with long content, 390/1440 | PASS, 2 sub-pixel warns |
| ui-check, Tall with long content (Daylight look) and Today at 1440 | NOT confirmed: four runs were started at once and the browser closed. Re-run one at a time. |
| buttons.js | 0 below target (L, Shelf) |
