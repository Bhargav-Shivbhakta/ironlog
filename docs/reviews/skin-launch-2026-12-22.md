# Skin: launch check, lines A3, A6, A9, A11, A15 (2026-12-22)

I'm a fresh verifier (P-5; I did not build this), working from `docs/briefs/app-verifier-brief.txt` and `docs/LAUNCH.md`. Skin already passed its own checks (`skin-verify-2026-12-21.md`, `skin-confirm-2026-12-22.md`), so this pass covers only A3, A6, A9, A11 and A15.

- **Code tested:** HEAD `d5f0fcd`, in a clean worktree at `/tmp/lv-wt`.
- **Changes:** none to app code, nothing committed.
- **Clicks:** real clicks and keys at 390 and 1440, on the real door `app/skin/index.html`. The door now opens the app screens (`doors-open.js`: skin phone and laptop PASS, deep link `#skin-shelf` PASS).
- **Evidence:** `/home/claude/work/review/launch/` (scripts in `scripts/`, screenshots in `skin/`, rules in `rules/`).

## Verdict: FAIL (A6, A9, A11, A15). A3 passes.

| Line | Result | Short reason |
|---|---|---|
| A3 | **PASS** | Full-width laptop page with two panes on every tab, and the whole app is reachable |
| A6 | **FAIL** | Labels, order, sheets and reduced motion are fine. Focus drops to `<body>` in 3 places |
| A9 | **FAIL** | A view-only partner can start a routine, tick steps and add products. The skin kinds are shared at view without a grant |
| A11 | **FAIL** | Opens and works offline (PASS). Sync when back online is not proven |
| A15 | **FAIL** | 10-plan rows not finished (8, 14, 16, 19, face guide). Competitors win on product database, scanning, dupes, face analysis and community |

## A3: phone and laptop: PASS
- **The layout:**
  - At 1440, `#main` is 1168 px wide beside the sidebar.
  - The header tabs are Today, Shelf, Photos and Insights.
  - Every tab draws `.scr--lap` with 2 panes (`a3d.js`), with no sideways scroll and 0 JS errors (`skin/routine-1440.png`, `tab-1440-*.png`).
- **The whole app, by clicks on the door:**
  - Start a routine, then Keep it simple: the routine is made and the toast has Undo.
  - Start opens the player, and the steps tick.
  - The settings sheet opens.
  - Shelf: Add product.
  - Insights: Milestones, Month review and the metric chips.
  - Photos: Set up the photo vault.
- **Notes (other lines):**
  - **A4:** on the Insights tab, the Hub nav turns blue (Water/Today blue) instead of Skin's pink, and the sidebar's Skin item loses its highlight (`skin/tab-1440-Insights.png`).
  - **A7:** the routine card is titled "Morning routine routine".
  - The laptop's header tabs, where the mockup has a side rail, still need the CEO's OK (already known).

## A6: accessible: FAIL
- **Labels:** the accessibility tree has 0 unnamed controls:
  - Today 19, Shelf 14, Photos 12, Insights 17;
  - Skin settings 14, Add a product 10, Milestones 8, Month review 16, the player 9.
- **Reading order** at 390: Skin settings, Start, Morning/Night routine, Done: Cleanser, Moisturiser, Sunscreen, the Photos row, the Patterns row, then the tabs and the tab bar. Sensible. At 1440 the header tabs come before the content.
- **Keyboard:**
  - Enter on a tab changes the screen and keeps focus on that tab.
  - Space on "Done: Cleanser" ticks it, focus stays (the control now reads "Untick Cleanser"), and the toast reads "Cleanser done · Undo".
  - Enter on a metric chip sets `aria-pressed` and keeps focus.
  - Sheets: Enter opens, focus moves in, 25 Tabs never leave the sheet, and Escape closes it and returns focus. Checked for settings, Milestones and Month review (`a6sk3.js`).
- **FAIL: focus lost to `<body>` in 3 places** (`a6sk.js`, `a6sk3.js`, `sk-play.js`):
  1. After choosing a starter routine (Enter on "Keep it simple").
  2. After Start: the player draws, but focus is not moved into it.
  3. After Escape from "Add a product".
  - **Smallest fix:** focus the new screen's heading or main control after each of these.
- **Notes:**
  - The player has no Escape (only Stop).
  - Escape from Milestones sends focus to the other opener, "Programme start", which uses the same `data-act`.
- **Reduced motion: PASS.** With `reduce`, no animation longer than 1 ms ran through the start routine, player and Escape steps (`rm.js`). The control run without `reduce` does show motion.

## A9: sharing: FAIL
- **The view-only partner screen** (`app/skin/index.html?partneredit=0`, viewing Sam). The bar says "You can only view it", yet (`a9sd.js`, `skin/partner-view-started-*.png`, 390 and 1440):
  - "Start a routine" is offered and works, with the toast "Routine started · Undo".
  - The step ticks are offered and work ("Cleanser done").
  - Shelf offers Add product, and the settings sheet is offered.
- **Rules emulator (GitHub `lv-rules-wsd-mxy8ftlf`, 218/218 pass):**
  - The 6 shareable skin kinds (`skinPlan`, `skinDone`, `skinProducts`, `skinCheckins`, `skinTracking`, `skinReviews`):
    - with no share doc, the partner can't read or create;
    - at view, the partner reads only;
    - at edit, the partner writes;
    - at `none`, the partner gets nothing;
    - a stranger, a friend without a grant and a signed-out user get nothing (ok 142-147).
  - `skinPhotos` and `skinVault` stay closed to the partner even with a share doc at edit (ok 152-153, and 122/123/126).
- **Health data without a grant:**
  - When a household is made, `functions/sharing/household.js:21` writes a VIEW share doc for every `SHAREABLE` kind, and all 6 skin kinds are on that list.
  - So the partner can read the routine, check-ins (spots, how it felt, reactions) and reviews without the person granting it.
  - Photos and the vault are safe. This **needs a CEO decision** (it is the 2026-12-18 default). The smallest fix is to default the skin kinds to `none`.
- **Smallest fix for the screen:** hide `k.sheet|start`, `k.tick`, `k.draft`, settings changes and the player's ticks when `levelOf(owner) !== 'edit'`.

## A11: offline: FAIL (opening works; sync not proven)
- **Opening and working offline: PASS.**
  - Setup: the release build `dist/` on 127.0.0.1 with the service worker; one visit online, then offline (`a11.js`, `a11e.js`).
  - The door draws, and Start a routine → Keep it simple works ("Routine started · Undo").
  - Insights, Skin settings, Add a product and Month review all open offline at 390 and 1440, with 0 import errors.
- **Sync when back online: not proven, so FAIL.** The release doors run on the dev demo store (`app/config.js` `RELEASED = []`), and no test proves that an offline Firestore write reaches the server after reconnecting. The fix is the same as for Water: one emulator browser test.

## A15: best in class: FAIL
- **10-plan rows not finished** (`docs/product/skin-ten.md`; `features/skin/README.md:47` says so):
  - row 8, reaction memory (warn on a similar ingredient), P1;
  - row 14, clinician link and PDF export: the engine is done, but there is no screen;
  - row 16, shelf scan from a photo;
  - row 19, routine buddy: no screen;
  - row 1, the face guide on the camera (it is a file picker).
  - Barcode, AI label reading, AI compare and UV are client adapters that stay off until the server has its keys, and the server was never deployed. So the live app doesn't have them yet.
- **Where a competitor still wins** (the market file `docs/ratings/market/skin.md` plus App Store listings fetched 2026-12):

| Gap | Competitor that has it |
|---|---|
| A large product database with ingredient analysis. Skin's own table has about 25 clash pairs, plus Open Beauty Facts once switched on | [OnSkin](https://apps.apple.com/app/1630768985) (2 million products, 15,000+ ingredients rated), [SkinSort](https://apps.apple.com/app/id6478040418), FeelinMySkin (150,000+ products) |
| Shelf scan (a whole cabinet in one photo) | OnSkin |
| Dupes, real-user reviews, a match score for your skin type | SkinSort |
| AI face analysis and an AI skin helper | OnSkin. Skin compares photos only, on purpose (no diagnosis) |
| Product recommendations | OnSkin, TroveSkin, SkinSort |
| Community and forum | FeelinMySkin, TroveSkin |
| A live barcode and label fill today (ours is off until the server key) | Skin Bliss, FeelinMySkin |
| Native Home Screen widget that switches days, Lock Screen, Watch | FeelinMySkin (widget). Ours are native rows 20-21, not built |
| Mirror mode in the routine player | Skin Bliss. Skin has the player but no mirror |
| Wishlist | FeelinMySkin |

- **Where Skin wins:**
  - links to sleep, water, diet and Training triggers;
  - Grocery and stock use-up per step;
  - Schedule blocks;
  - a private two-person household;
  - a photo vault sealed end to end, with a recovery key;
  - Undo on every change.
- **Not compared in depth:** Basmo (App Store listing `id1428570992` found, not opened), Mimoglow, MSKD, Skin Satori, Skinside AI, SkinLattice and other small new apps. A deeper scan may find more gaps.

## Not tested
- VoiceOver and TalkBack (Chromium's accessibility tree only).
- Real phones and Safari.
- Real Firebase sync.
- The partner `none` level in the UI (dev has view or edit only; `none` was proved by the emulator).

SIGNOFF: `| 2026-12-22 | Launch check A3/A6/A9/A11/A15: Skin (d5f0fcd, clean worktree) | Verifier (P-5) | Opus 5.5 | FAIL (4 of 5; A3 PASS) | docs/reviews/skin-launch-2026-12-22.md |`
