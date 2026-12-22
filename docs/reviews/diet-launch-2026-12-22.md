# Diet: launch check, lines A3, A6, A9, A11, A15 (2026-12-22)

I'm a fresh verifier (P-5; I did not build this), working from `docs/briefs/app-verifier-brief.txt` and `docs/LAUNCH.md`. Diet already passed its own checks (`diet-verify-2026-12-21.md`, `diet-confirm-2026-12-22.md`, `diet-confirm2-2026-12-22.md`), so this pass covers only A3, A6, A9, A11 and A15.

- **Code tested:** HEAD `d5f0fcd`, in a clean worktree at `/tmp/lv-wt`.
- **Changes:** none to app code, nothing committed.
- **Clicks:** real clicks and keys at 390 and 1440, on the real door `app/diet/index.html`.
- **Evidence:** `/home/claude/work/review/launch/` (scripts in `scripts/`, screenshots in `diet/`, rules in `rules/`).

## Verdict: FAIL (A3, A6, A9, A11, A15)

| Line | Result | Short reason |
|---|---|---|
| A3 | **FAIL** | The door is a full-width page, but the 10 app pages open as a full-screen layer: the Hub nav is gone and the content is one 46 rem column |
| A6 | **FAIL** | Sheets are well done. On a laptop page, focus goes to `<body>` and Tab walks into the hidden sidebar; Escape doesn't close a page; the menu has no menu items |
| A9 | **FAIL** | A view-only partner is offered Set up Diet and Log food. The diary, goals, meals and recipes kinds are shared at view without a grant |
| A11 | **FAIL** | The door opens offline, but no sheet or page opens offline unless one was opened online first. Sync is not proven |
| A15 | **FAIL** | 4 Should items not built. Competitors still win on food database, photo logging, fasting, recipe import, PDF, wearables and community |

## A3: phone and laptop: FAIL
- **The door: PASS.**
  - At 1440 the door is a full desktop page: `#main` is 1168 px wide, with the page links in a row, Today on the left and This week and Habits on the right. No sideways scroll and no JS errors (`diet/door-1440.png`).
  - `doors-open.js`: diet phone, diet laptop and `#diet-progress` all PASS.
  - Every one of the 10 page links opens its page (`a3b.js`: `#diet-library`, `-foods`, `-slots`, `-history`, `-progress`, `-goals`, `-cook`, `-programme`, `-backup`).
- **The pages: FAIL.** At 1440 every app page is a full-screen layer that covers the Hub sidebar:
  - one column about 46 rem (≈704 px) wide in the middle, with about 370 px of empty white on each side;
  - a phone-style Back bar at the bottom;
  - screenshots: `diet/page-1440-History.png`, `-Cook_together.png`, `-Save_or_restore.png`.
  - The README says this is on purpose (`features/diet/README.md:96`: "one column, 46 rem wide on a laptop (no two-column layout)"), but that is the phone layout widened, not a desktop page. The nav and the app's colour disappear on every page.
  - **Smallest fix:** draw the pages inside `#main`, with the sidebar kept, and use two columns where the content allows (History list with day detail, Recipes list with recipe).
- A small note: the left column's "Something else" button sits at y 881 of 900 inside the `.content` scroller, so it is partly below the fold on a 900 px tall screen.

## A6: accessible: FAIL
- **Labels:** the accessibility tree has 0 unnamed controls:
  - the door: 25 controls at 390, 61 at 1440;
  - 6 sheets (log, day, week, habits, meal, the ··· menu);
  - all 10 pages.
- **Reading order:** sensible. It runs Diet, previous day, date, next day, More, kcal ring, Habits, then each meal with its Details, Ate and Skip, then Log something else and the tab bar. At 1440 the page links and then the week strip follow.
- **Sheets: very good.** Enter opens the sheet, focus moves in, 25 Tabs never leave it, and Escape closes it with focus back on the opener. All six were checked at both widths (`a6dl.js`).
- **FAIL (1): hidden controls behind a page.**
  - At 1440, opening a page with Enter on its link (History) leaves focus on `<body>`. The next 20 Tabs walk through the Hub sidebar, which the page covers: Home Hub, Add, Today, … Clock, Full screen (`dl-pg.js`).
  - Neither the shell nor `#main` is `inert` or `aria-hidden`. That is also why the tree counts 64 to 88 controls per page at 1440, against 28 to 52 at 390.
- **FAIL (2):** Escape does not close a page. `#diet-history` stays open; only browser Back or the Back button leave.
- **FAIL (3):** the ··· menu is `role="menu"` with plain buttons inside and no `role="menuitem"` (`features/diet/sheets-day.js:56`), which breaks the required parent and child roles in ARIA. Keyboard Tab and Escape do work.
- **Smallest fix:** make the shell `inert` while a page is open, focus the page title when it opens, let Escape act as Back, and either give the menu rows `role="menuitem"` or drop `role="menu"`.
- **Reduced motion: PASS.** With `reduce`, no animation longer than 1 ms ran through Ate it and the sheets (`rm.js`). `features/diet/extra.css:68` has a reduced-motion block.

## A9: sharing: FAIL
- **The view-only partner screen** (`app/diet/index.html?partneredit=0`, viewing Sam). The bar says "You can only view it", yet "Set up Diet" and "Log food" are offered (`a9.js`, `a9sd.js`, `diet/partner-view-setup-*.png`, 390 and 1440):
  - Set up Diet opens Sam's setup, asking for year of birth and health questions.
  - Log food offers every way to add food: Scan a barcode, label, dish, photo and voice.
- **Rules emulator (GitHub `lv-rules-wsd-mxy8ftlf`, 218/218 pass):**
  - `diary`, `goals`, `meals` and `recipes`:
    - with no share doc, the partner can't read or create;
    - at view, the partner reads only;
    - at edit, the partner writes;
    - at `none`, the partner gets nothing;
    - a stranger, a friend and a signed-out user get nothing (ok 148-151).
  - The nine private `goals` documents (allergies, prefs, habits, pin, menus, setup, pace, proposal, original) stay closed to the partner at edit and to a `goals` grantee, while the owner can still read them (ok 154).
- **Health data without a grant:**
  - `functions/sharing/household.js:21` gives the household partner VIEW on `diary`, `goals` (targets), `meals` and `recipes` from the start.
  - So the partner can read the food diary and the daily targets without the person granting it. Only the nine private ids are protected.
  - This **needs a CEO decision** (2026-12-18 default). The smallest fix is to default `diary` and `goals` to `none`, as `OPT_IN` already does for circles.
- **Smallest fix for the screen:** gate `d.setup`, `d.sheet|log`, `d.eat`, `d.skip` and every `d.l.*` action on `levelOf(owner) === 'edit'`.

## A11: offline: FAIL
- **The door opens offline: PASS.**
  - Setup: the release build `dist/` on 127.0.0.1 with the service worker (`a11.js`).
  - Offline, the door draws "2,161 kcal left" and its meals, and Skip works ("Breakfast skipped · Undo").
- **FAIL: sheets and pages don't open offline unless one was opened online first** (`a11d.js`, `a11e.js`):
  - Offline, Log food, Day, Ate it (with choices), the ··· menu and the History page all do nothing at 390 and 1440, even after 20 s online and a reload.
  - The console shows "Failed to fetch dynamically imported module …/assets/chunk-J3EWTTZO.js". That chunk is `features/diet/services.js` (`createServices`, `normalizeFood`). It is not in `dist/app/sw.js` PRECACHE (0 matches), and nothing fetches it at idle.
  - After one sheet has been opened online, all of them work offline (`a11f.js`), so the first offline use after every release fails.
  - **Smallest fix:** import `services.js` lazily inside the actions that need the network rather than on sheet open, or warm it at idle the way Water and Skin do.
- **Sync when back online: not proven.** The release doors run on the dev demo store (`app/config.js` `RELEASED = []`), and no test proves that an offline Firestore write syncs. The fix is the same emulator browser test as for Water.

## A15: best in class: FAIL
- **10-plan and next-plan items not built:**
  - **Should items in `docs/product/diet-next.md`:**
    - row 15, fasting timer (no fasting code in `features/diet` or `engines/diet`);
    - row 16, recipe import from a link (nothing found);
    - row 18, partner poke and "cook this too";
    - row 19, PDF report for a dietitian (Save or restore gives JSON only).
  - Insight cards D4 (protein) and D5 (water) are not built (`features/diet/README.md:60`).
  - The Must and Should list has never been ticked (`README.md:57`).
  - The server food store, photo, voice and AI logging and barcode are client adapters that stay off until the server has its keys, and it was never deployed. So the live app has no large food database.
- **Where a competitor still wins** (`docs/ratings/diet.md` and `docs/ratings/market/diet.md`, plus reviews in 2026):

| Gap | Competitor that has it |
|---|---|
| A large verified food database, live today | MyFitnessPal 20M+, Lose It! 56M, MacroFactor 1.36M, Cronometer 1M+ (verified) |
| AI photo logging of a plate | MyFitnessPal Meal Scan, Lose It! Photo Logging 2.0, MacroFactor, Cal AI |
| Voice logging | MyFitnessPal Voice Log, Fitia |
| Micronutrient depth (95 nutrients) | Cronometer |
| Fasting timer | Cronometer Gold, Lose It!, Yazio, Fitia, Lifesum |
| Recipe import from a web page | Cronometer Gold, MyFitnessPal |
| PDF report for a dietitian, professional portal | Cronometer (about 4,050 dietitians enrolled) |
| Health and wearable sync (Health, Oura, Whoop, Strava, 35+ partners) | MyFitnessPal, Cronometer, Fitia, MacroFactor |
| Watch app, Lock Screen widget | MyFitnessPal, Lose It!, Yazio (native; diet-ten row 31 not built) |
| Community | MyFitnessPal, Lose It! |
| GLP-1 / medication and supplement log | Lose It! (GLP-1), Cronometer (supplements) |
| Psychology lessons and coaching | Noom, Fitia AI coach, MyFitnessPal |
| Keto: net carbs, ketone and glucose logs | Carb Manager (no net-carb or glucose code in Diet) |
| Life score and meal-plan programmes | Lifesum, Yazio |

- **Where Diet wins:**
  - a plan from what is at home, use-by first;
  - a money slider;
  - Cook together for the household, with an allergen check for each person;
  - targets for Training days;
  - links to Grocery and Schedule;
  - Undo everywhere;
  - weekly check-ins with a one-tap Accept (MacroFactor-style).
- **Not compared in depth:** PlateLens, Cal AI, Fitia, Nutrola, MyNetDiary and other newer AI trackers, from roundups only.

## Not tested
- VoiceOver and TalkBack (Chromium's accessibility tree only).
- Real phones and Safari.
- Real Firebase sync.
- The partner `none` level in the UI (`none` was proved with the emulator only).
- Phone pages at 390 opened from the ··· menu (a phone uses sheets there; the pages at 390 were opened by hash).

SIGNOFF: `| 2026-12-22 | Launch check A3/A6/A9/A11/A15: Diet (d5f0fcd, clean worktree) | Verifier (P-5) | Opus 5.5 | FAIL (5 of 5) | docs/reviews/diet-launch-2026-12-22.md |`
