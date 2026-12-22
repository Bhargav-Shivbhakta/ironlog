# Water: launch check, lines A3, A6, A9, A11, A15 (2026-12-22)

I'm a fresh verifier (P-5; I did not build this), working from `docs/briefs/app-verifier-brief.txt` and `docs/LAUNCH.md`. Water already passed its own checks (`water-verify-2026-12-21.md`, `water-confirm-2026-12-22.md`), so this pass covers only the lines nobody had checked: A3, A6, A9, A11 and A15.

- **Code tested:** HEAD `d5f0fcd`, in a clean worktree at `/tmp/lv-wt`. The shared tree's uncommitted work was not tested.
- **Changes:** none to app code, nothing committed.
- **Clicks:** real Playwright clicks and keys at 390 and 1440.
- **Evidence:** `/home/claude/work/review/launch/`. Scripts are in `scripts/`, screenshots in `water/`, and the rules probe and its log in `rules/`.
- **How Water was opened:** through its real route, `app/index.html#water` (the Today door).

## Verdict: FAIL (A3, A6, A9, A11, A15)

| Line | Result | Short reason |
|---|---|---|
| A3 | **FAIL** | Full-width page at 1440, but Insights and "When you drink" can't be reached there |
| A6 | **FAIL** | Labels, order, sheets and reduced motion are fine. Focus drops to `<body>` after every log or tick |
| A9 | **FAIL** | A view-only partner can log, auto-plan, tick and remove drinks. Water is shared at view with the partner without a grant |
| A11 | **FAIL** | Opens and works offline (PASS). Nothing proves that changes sync when the app is back online |
| A15 | **FAIL** | No 10-plan exists, and competitors still win on drink types, Watch, widgets, pokes, challenges, Health write-back and export |

## A3: phone and laptop: FAIL
- **What passes:**
  - At 1440 the door is a full desktop page. `#main` is 1168 px wide next to the 272 px sidebar, the widget draws Wide (plan on the left, 30-day chart on the right), there is no sideways scroll and there are no JS errors (`water/door-1440.png`).
  - Sheets open as a side sheet (`pastday-1440.png`).
  - `doors-open.js`: water phone PASS, laptop PASS.
- **Not the whole app at 1440.** These are the controls at 1440 (`scripts/a3w*.js`):
  - The door has `wt.plan`, `add`, `custom`, `planopen`, `later`, `skip`, `bell`, `auto`, `undo`, `ptick`, `dnav`, the bar slider, and "Open <day>".
  - The Plan sheet has `wt.settings` and no Insights.
  - The Settings sheet has no Insights and no "When you drink".
  - **No `wt.days`, `wt.insights` or `wt.pattern` exists anywhere on the page.**
  - At 390, both screens are 2 taps away, through the 7-day bars and then the Last 30 days sheet.
  - The cause: `features/water/views-wide.js` `bodyW` uses `chart30(v, true)`, which has no Insights or "When you drink" button. `views-core.js:56` shows the pattern button only when the chart is off.
  - **Smallest fix:** add the Insights and "When you drink" buttons to the compact chart (or to the Plan sheet).
- Note for A4, not counted here: Water is missing from the laptop sidebar's "Your apps" list. Calendar and Clock are listed.

## A6: accessible: FAIL
- **Labels:** the accessibility tree (CDP `getFullAXTree`) has 0 controls without a name:
  - the door: 19 controls at 390, 40 at 1440;
  - Custom amount: 11; Today's plan: 28; Last 30 days: 7; Water settings: 47; Water insights: 2;
  - the past day sheet: all named.
- **Reading order:** sensible. It runs Water, Drank the 12:30 drink, Glass, Bottle, Mug, Custom amount, Plan, later, skip, bell, 7-day bars, Auto-plan, Undo, Back, then the tab bar (`water/tab-390.json`, `tab-1440.json`). At 1440 the 21 sidebar stops come first, and there is no skip link (note).
- **Keyboard:**
  - Enter on Glass logs 250 ml (1.25 → 1.5 L), and the toast is read out through `aria-live`. Enter on Undo puts it back. Space toggles a setting switch.
  - The bar slider moves with the arrow keys ("aria-valuetext" changes), and Tab then Enter on "Open <day>" opens that day.
  - Sheets: Enter opens, focus moves inside (`aria-modal=true`), and 30 Tabs never leave the sheet. Escape closes the sheet and focus goes back to its opener (`a6s.js`).
- **FAIL: focus is lost after every change.**
  - After Enter on Glass, a tick on a planned drink, or Log in Custom amount, `document.activeElement` is `<body>` at both widths, because the widget is redrawn (`a6wf.js`).
  - The next Tab lands on "Drank the 12:30 drink", which comes before Glass, so a keyboard or screen-reader user loses their place on the daily job.
  - **Fix:** after a redraw, focus the control with the same `data-act` again.
- Note: Escape from a sheet opened from another sheet (Settings from Plan, Insights from 30 days) closes both sheets, not just the top one.
- **Reduced motion: PASS.** With `reducedMotion: reduce`, no animation longer than 1 ms runs while logging, opening Custom or Plan, or auto-planning. Without it, the same steps run `wdrop` (≈700 ms), `toast-in` and `look-grow`, which shows the probe can catch motion (`rm.js`).

## A9: sharing: FAIL
- **The view-only partner screen** (`app/index.html?partneredit=0#water`, viewing Sam):
  - The bar says "Showing Sam's day. You can only view it."
  - Even so, Glass, Bottle, Mug, Custom, Auto-plan and the bell are offered (`a9.js`). The control list is identical to the edit level.
  - Clicking Glass logged 250 ml into Sam's day (0 → 0.25 L, toast "Glass logged · 250 ml"). Auto-plan added 8 drinks.
  - Sam's Plan sheet then offered tick, remove, skip, reminder, add a planned drink, Settings (`a9w.js`, `water/partner-view-glass-*.png`). Same at 390 and 1440.
- **Rules emulator (GitHub `lv-rules-wsd-mxy8ftlf`, 218/218 pass, including my probe `rules/zz-launch-wsd.test.js`):** the rules themselves are right.
  - `water` and `waterPlan`:
    - with no share doc, the partner can't read (doc or list) and can't create;
    - at view, the partner can read but can't update, create or delete;
    - at edit, the partner can write;
    - at `none`, the partner gets nothing;
    - a stranger, a friend without a grant and a signed-out user get nothing.
  - A friend with a water grant reads water only, and not skin or diet (ok 155).
  - So in production the write would be refused after the screen offered it, which still fails "never offered".
- **Health data without a grant:** `functions/sharing/household.js:21` writes a share doc at `PARTNER_DEFAULT = 'view'` for every `SHAREABLE` kind when a household is made, and `water` and `waterPlan` are on that list (`functions/config/sharing.js:4,10`). The partner can read someone's water log without that person ever choosing to share it.
  - This follows the CEO's 2026-12-18 "view by default" decision, so the conflict with "health never without a grant" **needs a CEO decision**. The smallest fix is to default the health kinds to `none`. `OPT_IN` already names `water` and `waterPlan`, but only for circles.
- **Smallest fix for the screen:** gate the `wt.*` change actions on `levelOf(owner) === 'edit'` in the Water views and sheets, the same way To-Do and Notes do (`tools/test/view-only.js`).

## A11: offline: FAIL (opening works; sync not proven)
- **Opening and working offline: PASS.**
  - I served the release build `dist/` (`node tools/release/build.js`) over real HTTP on 127.0.0.1, so the service worker registers. The build stops only on Training's widget budget, and `dist/` is complete.
  - Online, the worker became active and cached the shell. Then `context.setOffline(true)` and a reload (`a11.js`, `a11f.js`):
    - the page is controlled by the worker, and the door draws "1.25 L of 2.5 L";
    - Glass logs offline (1.25 → 1.5 L, toast with Undo);
    - Today's plan, Water settings, Last 30 days, Water insights and Custom amount all open offline at 390 and 1440, with 0 import errors;
    - the only request that reached the server was the browser's `sw.js` update check.
- **Sync when back online: not proven, so FAIL.**
  - Every door in the release build runs on the dev demo store (`app/config.js` `RELEASED = []`). Data lives in memory, and an offline change is gone after a reload.
  - The Firebase store uses the SDK's `persistentLocalCache` (`data/store/firestore-backend.js:11`), but no test writes offline and checks the server after reconnecting (`firestore-backend.emulator.test.js` has one online test).
  - **Smallest fix:** a GitHub emulator test that runs the browser SDK with `disableNetwork`, writes, then `enableNetwork`, and reads the server copy.

## A15: best in class: FAIL
- **No 10-plan.** There is no `docs/product/water-ten.md` (`features/water/README.md:61` says so), and no `docs/ratings/market/water.md`. "Every Must and Should" can't be ticked.
- **Where a competitor still wins** (App Store listings, fetched 2026-12):

| Gap | Competitor that has it |
|---|---|
| Drink types with hydration factor and caffeine. Water has none (`features/water`, `engines/water`: no coffee, drink type, caffeine or factor) | [Waterllama](https://apps.apple.com/us/app/id1454778585) (150+ beverages, own drinks, caffeine to Health), [WaterMinder](https://apps.apple.com/ca/app/id653031147) (coffee, tea, juice, custom cups), [Hydro Coach drink tracker](https://apps.apple.com/us/app/drink-tracker-by-hydro-coach/id1497879249) (per-drink hydration factor) |
| Calories from drinks | Waterllama |
| Apple Watch app and complications | WaterMinder, Waterllama, Hydro Coach, [Plant Nanny](https://apps.apple.com/us/app/-/id1424178757) |
| Home Screen, Lock Screen and Control Center widgets, Live Activity | WaterMinder, Waterllama, Plant Nanny (Home Screen), Hydro Coach (medium) |
| Siri and Shortcuts logging | WaterMinder, Waterllama |
| Friends: pokes and cheers (up to 3 pokes a day) | WaterMinder. Water has a household total, but no poke |
| Challenges, collectible characters or plants, yearly recap, 500+ tips | Waterllama, Plant Nanny |
| Two-way Apple Health sync. Water only imports (`engines/water/health-import.js`) | WaterMinder, Waterllama, Hydro Coach, Plant Nanny |
| Backup, restore and export. Water has none | WaterMinder (Settings → Export → Backup & Restore) |
| Low-hydration alert days | WaterMinder |

- **Where Water wins:**
  - a goal that follows the weather and workouts (AUT-042);
  - a planned day with reminders, Auto-plan, Skip and Move later;
  - a household total;
  - the pantry link;
  - Undo on every change.
- **Not compared:** Aqualert, SupaHydrate, Drink Water Reminder and similar small apps. I found no feature in them that the table doesn't already cover.

## Not tested
- Real phones, Safari, VoiceOver or TalkBack (I used Chromium's accessibility tree, not a real screen reader).
- Real Firebase, and real offline-to-online sync (see A11).
- The partner level `none` in the UI: the dev backend only has view or edit, so `none` was proved with the emulator only.

SIGNOFF: `| 2026-12-22 | Launch check A3/A6/A9/A11/A15: Water (d5f0fcd, clean worktree) | Verifier (P-5) | Opus 5.5 | FAIL (5 of 5) | docs/reviews/water-launch-2026-12-22.md |`
