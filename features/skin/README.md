# Skin (feature layer): widget, sheets and app screens

Built beside the live app. Nothing in `apps/`, `gym/`, `assets/`, `index.html`, `sw.js`, `design/kit`, `features/today/catalog.js` or another app's folder was changed. **Not committed.**
The engine is `engines/skin/` (pure logic, no DOM or network). This folder draws it, from the approved mockups `design/widgets/skin.html` (widget and sheets) and `design/skin-10.html` (the 10-plan screens).

## Run
```
node --test engines/skin/test/*.test.js                                   # 78 tests; run under TZ=UTC, America/Los_Angeles, Pacific/Auckland
export NODE_PATH=$(npm root -g)
node tools/test/training-taps.js tools/test/jobs/skin-l.json --page "features/skin/dev.html?widgets=skin:L" --widths 390,1440   # also skin-wide (W), skin-tall (T), skin-m, skin-s, skin-streak, skin-app (?app=today)
node tools/test/ui-check.js "features/skin/dev.html?widgets=skin:L" --widths 390,820,1440 --larger
WIDTHS=390,1440 node tools/test/buttons.js "features/skin/dev.html?widgets=skin:L"
```
Dev page options: `?widgets=skin:L` (S, M, L, W, T; `skin-streak:S`), `?app=today|shelf|photos|insights`, `?look=`, `?long=1`, `?empty=1`, `?clash=1`, `?hard=0`, `?services=0`, `?vault=1` (needs https or localhost: Web Crypto), `?text=large`.

## Files
**First paint (peek).** `peek.js` draws today's first screen from the pure read model `engines/skin/read.js` (windowed reads: the routine, the day's changes, the shelf, the last 62 days of ticks, tonight, this week's review; no writes, nothing kept on the device, nothing from the vault or photos). Views: `widget-views-core.js` (S/M/L, shared lines) and `widget-views-wide.js` (Wide/Tall, loaded only for those); `model-read.js` holds the model's pure helpers that both the peek and `model.js` use; `model-core.js` the date words and reaction list. Styles: `skin-widget.css` (the peek's), `skin-wide.css` (Wide/Tall, also used by sheets), then `skin.css`, `skin-app.css`. Left for the upgrade (not on the first screen anyway): the weekly draft, the wait timer's restore, the sheets. A tap before the full widget is in is held and replayed once (lazy.js `c.hold`). Check: `node tools/test/peek-compare.js skin [--at 21:40] [--taps]`.

`register.js` (the one entry point: `registerSkin(deps)`; nothing else is registered) · `widget.js` (registry, sheets, menu, routing, clock) · `widget-views.js` (S/M/L/Wide/Tall) · `sheets-a.js` (step, routine, tonight, weekly, products, start) · `sheets-b.js` (add product, product, compare, vault, key, new key, photo, settings) · `ui.js` (the lazy entry for sheets and screens) · `pages.js` + `model-app.js` (Today, Shelf, Photos, Insights, routine player) · `model.js` · `fit.js` · `html.js` · `skin.css`, `skin-app.css` (lifted from the mockups, scoped to `[data-app="skin"]`) · `sample.js`, `dev.js`, `dev.html` (made-up data, in-memory store).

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
- [~] Control-by-control parity with the original app (all 44, below) and the mockups (list below). #28 is dropped, #43 imports everything but old ticks, #1-2 became one owner per account: waiting for CEO OK (docs/DECISIONS.md, 2026-12-22).
### 2. Does the whole job
- [x] Core jobs with real clicks on GitHub (2026-12-22), daily ≤ 2 taps, weekly ≤ 3: see the tap table below (moving the start date is a one-off setup job, 4 taps).
- Wide and Tall on a phone: the shell draws them as Large (`core/widgets/sizes.js`), so there is no inline spots stepper or reaction chip at 390; they are behind Details (2 taps, ≥ 44 px). Inline stepper and chips exist at 820 and 1440 (`skin-wide-inline.json`, `skin-tall-inline.json`). An earlier claim that all Wide and Tall jobs passed at 390 was wrong.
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
- [ ] Speed budget on a throttled phone profile: measured 2026-12-22 (slow phone, noisy machine): cold 1.4 to 2.3 s, warm 0.5 to 1.6 s, shell bytes 113 KB before ready. See Builder B above.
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
Widget (`design/widgets/skin.html`): look/device/reset page tools (n/a, mockup chrome) · S next step (Done) and S streak (Routine) · M (two next steps, streak, feel when done) · L (section switch, rows with tick, amount, due note, wait chip, basket; weekly moment; feel; Details; More menu with Tick all, All steps and other days, Tonight's check-in, Weekly check-in, Products and stock) · Wide (two columns, feel, spots stepper, reaction chips, weekly moment) · Tall (28-day map, Running low) · drop logic and the More-button dot (`fit.js`) · sheets: step (instructions, amount, how often, today, wait timer Start/Pause/Reset, product with Refilled and Add to Grocery, Mark done/untick), routine (day arrows, date field, Today, section switch, Tick all/Untick all, streak, days complete in the last 90, 56-day map), tonight (feel, spots, reactions, observation, photos taken, weekly moment, Done), weekly (counts, weight from Training, spots, two notes, Save), products (By what's left, Send all, Refilled). **Different on purpose**: the streak counts through yesterday while today is unfinished (the mockup's rule; the live app shows 0 — `stats.streak` keeps the live value); S "next step" and S "streak" are two registry types (`skin`, `skin-streak`).
Screens (`design/skin-10.html`): s1 Today (routine card, Start, adapt notice with Accept and Why?, steps list, Photos row, Pattern row, four tabs) · s2 player (big step, ring timer, Pause, Next, list marks the current step, Stop) · s3 adapt (one Accept style, source icon only) · s4 add a product (name, barcode, clash note with "Use <day>", size, expiry, 30-day reminder, patch-test and not-a-dermatologist lines) · s5 shelf (All / Ending soon, expiry and stock, Add to Grocery) · s6 photos (grid, Take photo, Compare, vault row) · s7 compare (side by side / slide, AI describe with consent) · s8 insights (cards with Why?, learning cards) · s9 recovery key (Copy, Print, I saved it) · s10 who can see photos (reworded line; Delete all photos, keep on this phone, new key). Laptop windows l1 to l4 are the same screens in a wider column: the screens are one responsive column here (**different on purpose**: no separate laptop layout was built; the widget has Wide and Tall).

## Results table

| Check | Result |
|---|---|
| Engine unit tests (3 time zones) | 55 pass |
| Jobs (real clicks) | see the tap table below (2026-12-22); the earlier Wide/Tall claim at 390 was wrong |
| ui-check 2026-12-22: app Today and Insights 390/820, widget L 390/820/1440, Larger | PASS; L has 2 sub-pixel warns |
| buttons.js 2026-12-22: app Today 390/1440 | 0 below target |
| Long-content rows below | from the earlier build; not re-run on the new screens |
| ui-check, widget L 390/820/1440, 3 looks, Larger | PASS, 3 sub-pixel Daylight warns ("358>358") |
| ui-check, Wide, M, S | PASS, 0 warns |
| ui-check, Tall | PASS, 2 sub-pixel Daylight warns |
| ui-check, app screens (Today) 390 and 820, both sizes | PASS |
| ui-check, Shelf with long content, 390 and 1440 (Larger on 1440 crashed in the harness) | PASS except the one crashed run |
| ui-check, L with long content, 390/1440 | PASS, 2 sub-pixel warns |
| ui-check, Tall with long content (Daylight look) and Today at 1440 | NOT confirmed: four runs were started at once and the browser closed. Re-run one at a time. |
| buttons.js | 0 below target (L, Shelf) |

## Builder B (2026-12-22): vault, laptop, dark, speed
- **New recovery key**: two steps; the old key works until "I saved it". With a spare of the photo key in memory it needs a fresh sign-in (password), not the old key (`core/identity` `reauth`, port `io.reauth`). Without a spare it asks for the current key. Locked and key lost: the photos cannot be recovered, and the screen says so.
- **The spare key, and its trade-off**: a sealed copy of the photo key, held in a variable in `engine-more.js`, never in any storage. It is made when the vault is set up or unlocked with the recovery key, and dropped on Lock, on sign-out, after 15 minutes with the app hidden, and whenever the app is reloaded or closed. **Gain**: nothing left on the device can be turned back into the raw key. **Cost**: a lost recovery key can be replaced only during that window. Afterwards the photos stay open on the device (its stored key cannot be exported) but no new key can be made, and Lock then closes them for good; the new-key sheet says this. While the spare is in memory, code running on this site could read the raw key.
- **Key store fix**: the app's key-value store keeps JSON, which turned the stored key into `{}`; keys are now kept in IndexedDB as they are.
- **Vault record**: in `skinVault` (never shared); copied from `skinPlan/vault`, which the rules also close to a partner. A confirmed new key removes the old copy.
- **Laptop (701 px and wider)**: `design/skin-laptop.html`, `pages-lap.js`, `skin-lap.css`. Header tabs beside the Hub sidebar, not the side rail of `design/skin-10.html`: **needs the CEO's OK**.
- **Dark**: kit tokens; dev page `?theme=dark|auto`.
- **Loading**: sheets, screens, charts and laptop layout are `ui.js` (fetched on first use); vault, photos and insights load when asked for; `dev.js` is not in the shipped app (the dev page passes `makeDev`). Full-app download after the first paint: 83.5 to 39.3 KB gzip.
- **Not met: the door budget.** `app/skin/` sends 113 KB gzip before ready, all shell and kit (every door does; Skin adds nothing before ready), against 80 KB.
- **Not wired: the app screens.** `app/skin/` shows the Skin widget only; nothing in the shell calls `mountApp`, so Today, Shelf, Photos, Insights and the laptop layout can be reached on the dev page only.

## Added on 2026-12-21 (verifier items 1–7, 10, 12–15)
- **Milestones, month review, programme start** (`engines/skin/milestones.js`, `engine-progress.js`; `progress-views.js`, `model-progress.js`, `skin-progress.css`): Insights tab > Progress; Settings > Programme also opens the start date. These three rows and the trend card are **not in an approved mockup**: they restore original features and need the CEO's OK on placement.
- **Symptom trend**: Insights > Symptom trend. Spots, how it felt, reactions, plus any 0–10 scale found in old records; the last five spot counts under the chart.
- **Old data**: the copier carries month reviews, ticked milestones and the old programme's months (`src/migration/convert-skin.js`, `convert-plans.js`, test `test/migration/skin-programme.test.js`). Importing an old backup file keeps ticked milestones too. A copy already made before this change is not rewritten (copies are create-only).
- **Product**: Uses left, Uses in a full one and Size on the label, saved together, with Undo.
- **Routine sheet**: any date (past or future), Today, 56-day map, days complete for 90 days.
- **Today**: one "We changed today/tonight for you" card (two rows, the rest behind Why?, Accept per row, Not today for all or for one under Why?), Photos row, Pattern row.
- **Also fixed**: a spot count set in the weekly check-in is now that day's count (it was only kept in the review); weekly check-in and Not today have Undo; month reviews are in the backup and are read from old backup files.

### Tap table (GitHub, 2026-12-22)
| Jobs file | Page, widths | Runs passed |
|---|---|---|
| skin-l | L, 390 and 1440 | 38/38 |
| skin-wide, skin-tall | W, T, 390 and 1440 | 32/32 each |
| skin-wide-inline, skin-tall-inline | W, T, 820 and 1440 | 4/4 each |
| skin-m, skin-s, skin-streak | 390 and 1440 | 12/12, 6/6, 4/4 |
| skin-app | app Today, 390 (and 1440 in an earlier run) | 8/8 (16/16) |
| skin-progress | app, 390 | 12/12 |
| skin-days | L, 390 and 1440 | 6/6 |

## Control by control: the original `apps/skin.html` (44)
| # | Original | Here |
|---|---|---|
| 1 | Profile cards "Whose skin plan?" | Start a routine (anyone builds one). P-1 |
| 2 | Switch profile | One owner per account. P-1 |
| 3 | All apps | Shell back |
| 4 | Tabs Today / Shopping / Milestones / Check-ins / Progress | Today / Shelf / Photos / Insights; Milestones and Progress under Insights; check-ins are sheets |
| 5 | Check-in button and dot | Details / Tonight's check-in |
| 6 | Streak, days complete, completion | Streak badge; Routine sheet (days complete, 90); Insights trend (check-ins, better, worse) |
| 7 | Day arrows | Routine sheet arrows, no limit |
| 8 | Day picker | Routine sheet "Go to date" |
| 9 | Today button | Routine sheet "Today" (shown on any other day) |
| 10 | Change start | Milestones sheet > Change (also Settings) |
| 11 | Save / Cancel start | Save / Cancel; Undo in place of the confirm box |
| 12 | Step tick | L row, Today row, step sheet |
| 13 | Start wait timer | Wait chip, step sheet, player |
| 14 | Timer Start / Reset / Close | Step sheet Start / Pause / Reset; player Pause / Stop |
| 15 | Attach section to Schedule | AUT-003 automation. P-1 |
| 16 | Attach dialog, Save, Cancel | AUT-003. P-1 |
| 17 | Grocery / Diet links | Shell navigation |
| 18 | Tracking sliders (5) | Tonight sheet: feel, spots, reactions, note (approved sheet). Old scale values show in the trend |
| 19 | Better / Same / Worse | Feel chips |
| 20 | Reaction buttons | Reaction chips |
| 21 | Save tonight's tracking | Saves on tap; Done |
| 22 | Close tracking | Sheet Close |
| 23 | Amount left input | Product sheet "Uses left" |
| 24 | Refilled | Product, step and Products sheets |
| 25 | Send to Grocery | Basket, step, Shelf, Products |
| 26 | Edit size | Product sheet "Uses in a full one" |
| 27 | Shopping sub-tabs | Products sheet "By what's left". P-1 (fixed lists) |
| 28 | Shopping month view | Dropped. P-1 (fixed month plan) |
| 29 | Send / Send again | Add to Grocery / On the list (tap twice to send again) |
| 30 | Send everything | Products "Send all" |
| 31 | Milestone checkboxes | Milestones sheet ticks, plus add and remove |
| 32 | Pimple count, Log today | Weekly sheet spots stepper + Save check-in; last five counts under the symptom trend chart |
| 33 | Weight link to Training | Weekly sheet reads weight from Training |
| 34 | Mark photos taken today | Tonight sheet switch; Photos tab |
| 35 | Chart metric select | Symptom trend chips |
| 36 | 56-day heat map | Routine sheet, 56 days |
| 37 | What the data can tell you | Insight cards with Why? |
| 38 | Weekly review text, Save | Weekly sheet two notes + Save check-in |
| 39 | Month score slider | Month review sheet slider |
| 40 | Save month review (Better / Same / Worse, note) | Month review sheet. Without a programme the periods are calendar months and the fields Dryness, Redness, Breakouts, Texture |
| 41 | Backup open / close | Settings > Your data |
| 42 | Export backup | Settings > Export backup (download not opened in a browser check) |
| 43 | Import backup | Settings > Import backup (old ticks cannot be imported. P-1) |
| 44 | Days complete, last 90 | Routine sheet |

## Launch round, 22 Dec 2026 (skin-ten rows 8, 14, 16, 19 and the face guide)

New: reaction chips on a product, with a warning when a new product shares an ingredient or class with one that hurt; product database (Open Beauty Facts, off until switched on; only the barcode or search words are sent); barcode and shelf scan; similar ingredient lists; wishlist; guided front camera; AI notes on one face crop (yes each time, the whole photo never leaves); clinician link and printable PDF; routine buddy inside the household (streak and done today only). Focus stays put after a starter routine, Start and Escape.

Code: `sheets-c.js`, `extra.js` (lazy, with `ui.js`), `camera.js`, `engines/skin/{database,ingredients,buddy}.js`. Checks: `engines/skin/test/extras.test.js`, `node tools/test/water-skin-new.js skin`.

Needs the server or a decision: AI notes (flag `skinAi`, task `skin.face`) and clinician links need the functions deployed and the door to pass `services` (the released doors do not yet, so both say they are off); a buddy outside the household needs a skin circle (CEO); community, reviews and match scores (CEO). The buddy record is read only if the household's Skin sharing lets the partner view.

### Laptop pages (≥701px, design/laptop-pages-b.html)

`pages-lap.js` draws Today, Routine, Shelf, a product, Photos, Insights, the empty start and the player, with the phone's `k.*` actions; `skin-lap.css` and `../lap.css` style them.
Routine is a laptop-only tab (`#skin-routine`): steps are reordered by dragging or Alt and an arrow key, and changed in the side panel. Not built from the drawing, because nothing
stores it yet: a monthly photo reminder switch, "Remind me 30 days before it expires", and a clash note beside a step. Check: `node tools/test/water-skin-lap.js skin`.

### Community (CEO 2026-12-22)

Share a routine as a template (step names only; anonymous or with my first name), browse and copy others', and star reviews with a short text. Off until turned on. No ingredient Q&A.
Engine `engines/skin/community.js`, Firestore calls `createCommunityPort` in `data/store/firestore-backend.js`, sheets `sheets-community.js` + `community-acts.js`, dev data `community-dev.js`.
Data: `community/{routines,reviews}/items` (no user id), `community/owners/items` (who wrote it, readable by them alone), `community/people/users` (day counter, one review a product),
`community/reports/items` (write-only). Rules: `firestore.rules`; tests: `test/rules/community.test.js`. **Everything new waits for a moderator**: the owner approves, rejects or hides in the admin site (Community page;
`functions/admin/community.js`, admin claim and a fresh sign-in, logged, with Undo). `functions/scripts/community-queue.js` still works. Account deletion and export include it (`functions/data-rights/community.js`). Before release: the privacy notice and terms must mention it, and the rules must be deployed.
