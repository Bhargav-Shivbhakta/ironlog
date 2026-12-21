# Skin: fresh verification (first full pass), 2026-12-21

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5, brief `docs/briefs/app-verifier-brief.txt`, COST RULE: first check, so every control of the original `apps/skin.html` was compared, not a sample.
Checked `features/skin` and `engines/skin` at HEAD (`main`, 2026-12-21). No app code changed, nothing committed. Mutations were made in place and restored (md5 checked: `stock.js OK`, `vault.js OK`).
Evidence: `/home/claude/work/review/skin/` (`controls.json` = every visible control on L, Today, Shelf, Photos, Insights and each sheet; `vault.txt`; screenshots `*-390.png`, `*-1440.png`, `mock-*.png`, `vault-key.png`, `vault-setup.png`), GitHub logs `/tmp/ci/skin-verify-mxxs6r2o/` (layout) and `/tmp/ci/skin-verify-taps-mxxsvkv0/` (tap counter).

## Verdict: FAIL

The automated layout checks are green (ui-check, contrast, text size, targets, JS errors). It fails on parity: seven original features have no screen and no CEO word in DECISIONS.md. It also fails on one broken privacy control ("New recovery key" shows an empty key), on the approved mockup (Today's adapt card and the laptop layout), and on one golden test gap, and the tap counter fails 2 inline jobs on Wide and Tall at 390.

## Fails (all in one pass)

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Milestones tab gone** (SKN-080): month cards with items to tick (`data-mskey`, skin.html:1705-1720). Home map says "Skin app: Milestones and Progress screens" | No screen, sheet or control mentions milestones (`controls.json`; no match in `features/skin/*.js`). P-1 list in README does not name it | Add milestones to routine phases (Settings or Insights), or get the CEO's word and log it in DECISIONS |
| 2 | **Month-end review gone** (SKN-081): score slider, notes, "Save month review" (`data-mrsave`, skin.html:1926-1960) | Same as above. The weekly sheet is the only review | A monthly review sheet (reuse the weekly sheet with a month range), or the CEO's word |
| 3 | **Programme start date gone** (SKN-037): week banner Change / Save / Cancel (`wb-start-*`, skin.html:1235-1260). Home: "Skin app: Programme start date" | No date field anywhere (no `type=date` in the build) | A "Started on" field on the routine/phase in Settings |
| 4 | **Symptom trend chart gone** (SKN-102): metric picker + chart (`chart-metric`, skin.html:1848) | Insights shows cards only (S3 + "Open your routine"); no chart or metric picker | One trend card on Insights with a metric chip row |
| 5 | **Edit size and "how much is left" gone** (SKN-061): `data-capacityfor` "Edit size", `data-remainingfor` amount input (skin.html:1072-1125) | Product sheet has only Refilled and Remove (`sheets-b.js:27-30`); size can be set only when adding. `engine.updateProduct` exists but has no screen | "Edit" on the Product sheet: size and amount left |
| 6 | **Day picker gone** (SKN-030): `day-picker` date input and `day-today` (skin.html:980-981) | Routine sheet has only Previous / Next day. Going back 30 days takes 30 taps | A date chip in the Routine sheet header that opens a date field; "Today" button |
| 7 | **Heatmap cut from 56 days to 28; days complete for 90 days gone** (SKN-101, SKN-104) | Routine sheet and Tall show a 28-day map; no 90-day count on any screen | Show 56 days in the routine sheet (or Insights) and a 90-day count; or CEO word |
| 8 | **"New recovery key" shows an empty key** (mockup s10, privacy) | Photos > vault row > New recovery key: the key box is empty after 1, 4, 10 and 20 s (`vault-key.png`). `widget.js` maps `newkey` straight to `B.key` without calling `rotateRecovery`; Copy then copies "". First-time setup does show the key (`vault-setup.png`: 20 characters) | Call `engine` rotate (needs the old key or the open master key) before opening the key sheet; disable Copy/Print/I saved it while the key is empty |
| 9 | **Vault doc is in `skinPlan`, not `skinVault`** (privacy: private data in private kinds) | `engine.js:42` `readDoc` / `writeDoc` use kind `skinPlan` (share `S`, follows the share level); `data/kinds.js:46` now has `skinVault U never`. The wrapped key + salt can reach a partner with a share level | Write the vault doc to `skinVault` (photos already pick `skinPhotos`, `engine-more.js:113`) and migrate the old doc |
| 10 | **Today does not match the approved mockup** (`design/skin-10.html` s1/s3) | Mockup: one grouped "We changed tonight for you · Why?" card, one Accept style, then the steps, Photos row, Pattern row. Build (`today-390.png`): 4 separate pink notices, each with grey Accept, Not today, and Why? on its own line; steps start at y≈1110 at 390 px; no Photos row and no Pattern row on Today | One grouped adapt card (max 2 rows, "more" behind Why?), Why? inline, add the Photos and Pattern rows |
| 11 | **No laptop layout** (mockup l1-l4) | At 1440 the app is the 390 column centred on an empty page (`today-1440.png`); README calls this "different on purpose" but there is no CEO OK (rule: mockup before any layout change) | Build l1-l4, or get the CEO's OK and log it |
| 12 | **Golden gap: a broken `refill` passes all tests** | `stock.js:36` changed to `p.remaining = p.capacity - 1` → 59 of 59 still pass. (Two other breaks bite: `normaliseKey` length → 1 fail; `use` ledger guard → 2 fail; sealBytes returning plain bytes → 6 fail) | One assert that Refilled sets remaining to capacity and counts the refill |
| 13 | **"Locked" badge while photos are open** (U-10 words) | Photos header shows "Locked" with the photos visible, and "Locked" again after Lock now (`vault-sheet.png`, `vault.txt`) | Say "Private" (open) and "Locked" (closed) |
| 15 | **Wide and Tall at 390: Spots + and reaction chips cannot be tapped** (README says all jobs pass at 390) | tap counter, precision 390: "Wide: 7 Spots today: plus, inline" and "Wide: 8 Reaction chip, inline" `locator.click: Timeout 3000ms`; same two on Tall. Both pass at 1440 | Make the inline stepper and chips reachable at 390 (or drop them by `fit.js` at that width and send the job to the sheet) |
| 14 | **Copy button has no icon** on the recovery key sheet (real icons rule; Print has one) | `vault-key.png`; source asks for `ic('copy')` (`sheets-b.js`), so the icon is missing from the sprite | Add `copy` to the icon set |

## Control-by-control: original `apps/skin.html` vs the new app

| # | Original control (skin.html) | New app | Result |
|---|---|---|---|
| 1 | Profile cards "Whose skin plan?" (`data-profile`, 600) | routines anyone builds (Start a routine) | P-1 (README "Generalised"), DECISIONS 2026-12-21 line 5 |
| 2 | Switch to Bhargav/Anusha (618) | one owner per account | P-1 |
| 3 | ← All apps | shell back | PASS (Engine-only, shell) |
| 4 | Tabs Today / Shopping / Milestones / Check-ins / Progress (1177-1181) | Today / Shelf / Photos / Insights; check-ins are sheets | Shopping, Check-ins, Progress homed; **Milestones FAIL #1** |
| 5 | Check-in FAB + dot (1192, 1476) | L night section "Details" / Tonight's check-in | PASS (1 tap) |
| 6 | Stats row: streak, days, completion | streak badge (L, Today) | PASS |
| 7 | Day ‹ › (978-979) | Routine sheet Previous / Next day | PASS |
| 8 | Day picker date input (980) | none | **FAIL #6** |
| 9 | Today button (981) | `k.day|0` in code, not shown in the routine sheet at 390 | **FAIL #6** |
| 10 | Week banner: Change start (1235) | none | **FAIL #3** |
| 11 | Week banner: Save / Cancel (1239-1243) | none | **FAIL #3** |
| 12 | Step tick checkbox (1289) | L row tick, Today row, step sheet "Mark done" | PASS (Undo shown, untick restores: `Tick Moisturiser` after Undo) |
| 13 | Step "Start n-min wait timer" (1306) | wait chip on L, step sheet "Start 2-min wait", player | PASS |
| 14 | Timer Start / Reset / Close (1184-1186) | step sheet Start / Pause / Reset, player Pause / Stop | PASS |
| 15 | Section 🔗 Attach to Schedule (499) | AUT-003 automation | P-1 (README); home map still says "App: Attach sections" → fix the home row |
| 16 | Attach dialog checkboxes, Save, Cancel (486, 1182-1183) | AUT-003 | P-1 (as 15) |
| 17 | Grocery ↗ / Diet ↗ links (327) | shell navigation | PASS (Engine-only) |
| 18 | Tracking sliders ×5 (1403) | Tonight sheet: feel, spots stepper, reactions, note | PASS (sliders narrowed to Better/Same/Worse + spots; matches the approved sheet) |
| 19 | Overall Better / Same / Worse (1412) | L feel chips, Tonight sheet | PASS |
| 20 | Reaction buttons incl. "No reaction" exclusive (1421) | Tonight sheet reaction chips (8) | PASS |
| 21 | Save tonight's tracking (1435) | Tonight sheet Done (saves on tap) | PASS |
| 22 | Tracking modal ✕ / backdrop (1193-1194) | sheet Close | PASS |
| 23 | Product amount-left input (1078) | none | **FAIL #5** |
| 24 | Refilled (1087) | Product sheet, step sheet, Products sheet | PASS (refill not covered by tests: FAIL #12) |
| 25 | Send product to Grocery (1098) | L basket, step sheet, Shelf, Products "Add to Grocery" | PASS |
| 26 | Edit size (1115) | none after adding | **FAIL #5** |
| 27 | Shopping sub-tabs (1646) | Products sheet "By what's left" | P-1 (fixed plan lists) |
| 28 | Shopping month view (1668) | none | P-1 (fixed month plan) |
| 29 | Send to Grocery / Send again per item (1597) | Add to Grocery → "On the list" | PASS (Send again = untap then add; `engine.unsend`) |
| 30 | Send everything not yet sent (1613) | Products "Send all" | PASS |
| 31 | Milestone checkboxes (1709) | none | **FAIL #1** |
| 32 | Check-ins: pimple count + Log today (1740) | Weekly sheet spots stepper + Save check-in | PASS (last-5 history list not shown: note) |
| 33 | Weight: link to Gym (1760) | Weekly sheet reads weight from Training | PASS |
| 34 | Mark photos taken today (1750) | Tonight sheet "photos" toggle; Photos tab | PASS |
| 35 | Progress chart metric select (1848) | none | **FAIL #4** |
| 36 | Heatmap 56 days | 28-day map | **FAIL #7** |
| 37 | Insights "What the data can tell you" | Insights cards with Why? | PASS |
| 38 | Weekly review text + Save weekly review (1855) | Weekly sheet two notes + Save check-in | PASS |
| 39 | Month review score slider (oninput) | none | **FAIL #2** |
| 40 | Save month review (1938) | none | **FAIL #2** |
| 41 | Backup open / Close (1187-1188) | Settings "Your data" | PASS |
| 42 | Export JSON backup (1189) | Settings "Export backup" | PASS (control present; download not opened) |
| 43 | Import JSON backup + file (1190-1191) | Settings "Import backup" file input | PASS (present; old ticks not importable: P-1 in README) |
| 44 | Days complete for 90 days (Anusha progress) | none | **FAIL #7** |

New controls with no original (all present and drawn): Start / player, adapt Accept / Not today / Why?, Shelf filter, Add product (name, barcode, size, expiry ±, 30-day reminder, clash note with "Use <day>"), Photos (Take photo, Compare, vault, Lock now, New recovery key, Delete all, Keep on this phone), Settings (partner level Nothing / Streak / Routine, cycle, 5 service toggles).

## Other checks

- **Engine tests:** 59 pass, 0 fail in UTC, America/Los_Angeles and Pacific/Auckland.
- **Mutations:** 4 breaks tried. Three bite: `normaliseKey` accepting any length → 1 fail; `use` without the ledger guard → 2 fail; `sealBytes` storing plain bytes → 6 fail. One survives: `refill` (FAIL #12). Everything restored and md5-checked.
- **E2E photos and vault:** the photo file, thumbnail and record are sealed with AES-GCM on the device (`photos.js:22-29`). The master key is wrapped with the recovery key through PBKDF2 at 310,000 rounds and is never sent (`vault.js:29-34`). Storage rules allow opaque bytes only, owner only (`storage.rules:4-10`). `skinPhotos` and `skinVault` are `never` shareable. First setup shows a 20-character key once, with Copy, Print and I saved it, and needs https or localhost (the harness at http://hub.test says so in plain words). The real UI was run on localhost: setup works. A wrong key cannot be typed into the locked screen while the vault sheet stays on top: the scrim blocks Unlock, so the wrong-key and right-key UI test is **not confirmed**. It is covered by `photos.test.js` test 1. Fails #8 and #9 are listed above.
- **Clash table is draft:** `reference/skin-clash.json` has 2 entries, both `"verified": false`. `clash.js:47` returns `draft: true`, and every warning note says "Draft. General guidance…" (`sheets-b.js:17`). PASS. Note: "Draft." is hard-coded and does not read `c.draft`, so it would stay after the table is verified. The "fine" lines carry no Draft label.
- **Layout (GitHub, `skin-verify-mxxs6r2o`): 12 of 12 PASS.** ui-check ran 3 looks × 390/820/1440 × Larger on L, L long, Wide, Tall long, Today, Shelf long, Photos and Insights, plus Today with the clash note. Text was ≥13 px, targets were ≥44 px, there was no scroll overflow, and there were no JS errors. The only warns are 7 sub-pixel "clipped Skin widget 358>358 / 461>461 / 388>388" in the Daylight look, as the builder reported. contrast.js gave 0 low on Today 390, L 390 and Photos 1440.
- **Tap counter (GitHub, real pointer clicks, 390 and 1440)** (`/tmp/ci/skin-taps2-*`, `skin-taps-s-*`, `skin-taps-streak-*`):
  - L: 38/38 pass (19 jobs: daily max 2 taps, weekly max 3)
  - App: 16/16 pass (daily max 2)
  - M: 12/12 pass
  - S: 6/6 pass
  - Streak: 4/4 pass
  - **Wide 30/32 and Tall 30/32: FAIL #15.**

  The counter is slow, about 63 s per job run. L took 40 min on GitHub, and a 10-job batch was cancelled at the 60-minute job limit, so each widget size was sent as its own request. A local run was stopped because the shared machine was too slow.
- **Undo:** a tick on L shows Undo, and Undo restores the row ("Tick Moisturiser").
- **rules-check:** the result is FAIL overall, but none of the failures is in a skin feature or engine file. The one skin line is under R-1: `sw.js` precaches `apps/skin-v2.css`, which does not exist (8 such entries across apps). P-1: 0 lost or homeless. DATA passes. FRESH: the clash entries are unverified (WARN, on purpose). Q-1 has 1 failing test, in Grocery/To-Do.
- **Words (U-10):** short and plain overall. The issue is #13 ("Locked" when open). The adapt notices read well, but there are too many of them (#10).
- **Privacy in repo:** the samples use made-up products and the user "alex". The P-9 scan has no skin file among its failures.

## Not tested

- Dark theme: the kit has none for Skin.
- Screen reader and keyboard walk of every sheet.
- Throttled-phone speed. `node tools/release/build.js` gave no Skin line, and Skin has no door yet, so `profile.js` / `taps.js` have nothing to measure. Engine hot paths with 5 years of data were not run.
- Real Firebase, Storage upload and rules on the emulator (K-1 SKIP here).
- AI compare, barcode, weather and the clinician link against real services: they are off by flag.
- Export was not downloaded and Import was not run with a real old backup.
- Wrong-key and right-key unlock through the UI (see above).
