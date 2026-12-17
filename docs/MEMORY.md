# Memory

**Read this first in every new session.** It is the project's working memory: where we are, what's decided, what's
open, and how Bhargav likes to work. Agents don't remember anything between sessions, so this file does.
Update it at the end of every session (rule P-8): change "Where we are" and "Next", add to the session log, and
move anything decided into DECISIONS.md.

## Where we are (2026-12-17)

- **Live app:** the current Home Hub (`fit-hub-v125`) still runs the two owners. Nothing public is deployed. We build free now and pay only after the seed money (CEO).
- **Product work done:** ratings and market ratings for all 14 apps. 13 "next" plans and 13 "ten" plans (one-page summary in `docs/product/ten-plan.html`). Cost model and a 10M-user sheet. Compliance doc for health apps (`docs/legal/health-compliance.md`). Analytics spec, and the insights mockup is approved. Diet setup mockup is approved (6 screens, pace by body weight, BMI 25+, age 18+).
- **Security:** security plan and server-side entitlements written (`docs/security/`). The CEO chose the most secure option on every question. Nothing in them has run yet.
- **Build (Body slice, PLAN.md):** core engines and the UI kit are done. B1 Today shell is built; the verifier passed function and failed visual parity, fixes are in, and the parity re-check is running. B2 Training engine is done (about 43k golden comparisons equal to the live app). B3 Training widget and B5 Diet engine are in progress. B4 Diet setup is approved. B6, B7 and B8 have not started.
- **Quality gate:** rules map (87 rules, each with a checker), `tools/check/rules-check.js`, a pre-push hook and CI. The CEO approved it and the bar is not lowered. It still FAILs on old-app debt: A-2, C-1, D-2, K-5, K-6, U-2 above the baseline; R-1 (the service worker lacks the `apps/*-v2.css` files); and K-1 (rules tests never run).
- **Firestore rules** (circles, entitlements) are written with 57 tests. **The tests have never run**, because the emulator download is blocked in this workspace (T-115).
- **Native iOS personal app** (Capacitor, HealthKit, Today widget, reminders): code written, 17 JS tests pass, Swift not built. It needs the CEO's Mac.
- **Privacy move:** the plan is now private Firestore data. Release 1 is live. The "personal values" release is waiting for a push. Release 2 and 2b (delete the seed files) wait for the CEO's Firebase check. The CEO approved one history rewrite and force push after that.
- **Retired:** Panchang in Calendar (CEO). Training clean-up (P-1 list in DECISIONS.md).
- **Big decision (2026-12-13):** one app with many doors, small feature files, a shared core. Phone apps: Today, Training, Diet, To-Do, Schedule, Grocery, Budget, Skin, Chores, Pledge.

## Answers given (2026-12-13, see DECISIONS.md)

- Convert existing data once. Real push reminders (Blaze plan + Cloud Function). No side-by-side: replace the old app directly. Sharing must be comfortable and live; household-space proposal coming in T-007.

- Layout: tablet side rail; laptop right panel is the user's choice; phone text 17 px (18 px option); only Training dark.

## Next

1. Finish the B1 parity re-check (fresh verifier), then B3 Training widget and B5 Diet engine, each with its own verifier.
2. Then B6 Water, B7 Health import with entitlements and App Check, B8 Body slice check (CEO tries it and gives the OK).
3. Run `rules-check` before every push. Fix the R-1 FAIL (add the `apps/*-v2.css` files to `sw.js`) first, it is small.
4. CEO: check Firebase (plan doc loads). Then push the personal values release, then Release 2 and 2b, then the history rewrite.
5. Run the 57 rules tests on a machine with internet (T-115), then fix any failure.
6. Build the native iPhone app on the CEO's Mac (Swift compile, HealthKit, widget). The Apple developer account waits for seed money.
7. Regenerate the system map after code changes.

## Open questions for Bhargav

Answered on 2026-12-17: the security choices (most secure), the privacy clean-up, AI pricing, rules gate, insights, Diet setup, Training clean-up.

- Firebase check: does the plan document load for you, so Release 2 can go? (blocks the history rewrite)
- Skin routine and product names are still in the public code (SEC-019). Move them to private data too?
- Prices per app and for the bundles, trials, household pricing.
- Sharing circles: must an invited person own the app? Trainer in Training only, or across apps? Is 5 people and 10 circles right? (`product/sharing-model.md` section 10)
- App Store: what happens to shared records when one person deletes their account? Which company owns the Apple and Google developer accounts? (`product/app-store-readiness.md` section 17)
- Today: the morning pick, fast-open first, and calendar import versus the Apple Health shortcut. (`product/today-next.md` section 7)
- Faster pace: may the phone widget show the neutral line "Check your pace"? Lawyer and dietitian review of the limits before launch.
- Glass colour and blur setting, and the Schedule wide day-header behaviour.
- Diet Habits tab contents. Your calendar app's feature list (promised, to rate Calendar against it).
- A Mac for the native build.

## How Bhargav works (preferences)

- Wants a finished, professional product, at the level of an Apple app. Hates inconsistency; was frustrated that "everything is whatever it wants".
- Wants nothing lost, ever. Wants everything documented, neatly formatted and easy to find.
- Wants to see mockups and decide before anything is built; likes to "see and talk and decide".
- Wants maximum efficiency and speed, small files, no duplicate code or data.
- Short messages. Push directly to the repo when asked (Claude has push access via the Claude GitHub app).
- Writes quickly with typos; read for intent. Works on two Claude accounts, so everything must live in the repo.
- The repo is public: no personal data in docs.

## Key facts

- Repo `Bhargav-Shivbhakta/ironlog` (public, GitHub Pages: `https://bhargav-shivbhakta.github.io/ironlog/`).
  Firebase project `iron-log-bfc55`, email/password sign-in.
- Bhargav's local clone is on Windows (watch for phantom line-ending changes).
- Test harness: `tools/test/` (offline, Firebase stubbed). System map generator: `tools/docs/`.
- Profiles: Bhargav and Anusha. Both use the app.

## Session log

| Date | What happened |
|---|---|
| ≤ 2026-11-17 | Suite built; Training, To-Do, Clock, Diet redesigned (see HISTORY.md). |
| 2026-12-01 | Status and architecture review. |
| 2026-12-13 | Training laptop stacking bug fixed. Claude given push access. Handbook + generated system map written. MIGRATION.md removed. Decided to rebuild as one app with many doors; two-icon test passed; 10 phone apps chosen; layout sizes and widget grid proposed; team (with security and legal), rules, board, sign-off log and this memory file written. |

- 2026-12-13 (later): Phase 0 pushed (security, legal, features, checks, perf). Dead links diet-habits.js/ink.js removed (never existed), v121. Owner decided household sharing (per-kind Not shared / Can view / Can view and edit, default all shared, Cook together direct, budget by choice). Data model went through 7 revisions; rev 7 verified PASS (rules tests written, not run: T-115). Open: D-OWN-5..7, AI plan (Haiku + laptop fallback + Claude connector; drop Gemini? — owner to confirm; Max plan includes $100/mo API credit), owner Firebase console steps, personal data out of code (T-014).

- Roles (2026-12-14): Bhargav = CEO, Claude = CTO (runs the team). Call him the CEO, not "owner".

## PAUSED 2026-12-14 22:20 (CEO asked to save and pause before the usage limit)

Step 3 (Design). Every agent stopped; everything committed. To resume, re-start these from where the SIGNOFF.md lines leave off:
- **Design lead** (shared files: tokens, looks.css, preview.html, today-mockup.html): was doing (1) buttons: invisible "Start" (white on cream), new `tools/test/buttons.js` (exists, unverified), fix all buttons in every look/state; then (2) paged phone Today (swipe pages, page dots, hidden scrollbars, "Today pages" toggle; `tools/test/today-pages.js` exists). Then: shared-component integration (Wide/Tall classes, job sheet, toast standard 7 s with Undo + pause on hover/touch/focus + never covers sheet buttons, fit rows, popover, widget header tools, Daylight sky token, extra icons), Daylight sheets opaque, Daylight S/M cell height.
- **16 widget pages** `design/widgets/<app>.html` (100% of core jobs each, docs/design-system/core-jobs.md). Review status (SIGNOFF.md):
  - SHIP-READY, polish pending: Training (polish was mid-way: Large set-row spacing, Tall goal numbers, Wide evening duplicate list, toast over full sheet, re-test Medium Floor mode Larger text), Calendar (polish not started: "N more", Daylight M gap, Wide free space, clash sample), Grocery + Cook (polish: Grocery L Daylight one row, Tall chips fade, Cook plate number margin with Larger text, "tap" wording on laptop), Notes (done; Daylight S/M gap is a shared item), Skin + Pledge (done), Clock (done; re-review of round-2 polish not finished).
  - Photos: round-2 fixes done by builder, re-review not finished.
  - Review not finished: Diet (reviewer confirmed laptop side sheet matches; other items: "Ate it" under tab bar, Habits placeholder label), Budget + Water (24-hour time, laptop sheets, Larger text, gap), To-Do + Up next (Daylight focus labels under tab bar, real-size targets), Schedule + Chores (toast standard, Wide hidden items + Larger text height, "…" truncation).
- Then: one page that gathers all widgets for the CEO; integrate widgets into today-mockup.html; Step 3 remaining: onboarding mockup (theme pick), push-reminder design.
- Sources and test scripts saved in tools/design/widget-src/. Coverage page: docs/design-system/widget-coverage.html.
- Open CEO questions: prices per app/bundle, Firebase console steps, Diet Habits tab contents, F-3 simplifications in today.md, Almanac Edit button.

## Resumed 2026-12-16 (efficiency plan)
- All 16 widget mockups ship-ready (lean reviews done); gallery: design/gallery.html (artifact "Home Hub widgets").
- ui-check.js is the one check command; polish goes to docs/design-system/polish-backlog.md.
- Automation map (docs/architecture/17-automations*.md, 46 automations) and feature placements verified; home map leaves 5 unhomed (appearance rows, waiting on CEO glass decision).
- Running: new design lead (buttons + paged phone Today). Waiting on CEO: glass setting, 11 keep/drop calls, own-key-in-unbought-apps, Schedule wide day-header behaviour.

## 2026-12-17 session (CTO, all-day)

- Ratings (old app, new design, market) for 14 apps; 13 next-plans and 13 ten-plans; cost model and 10M sheet.
- Security plan, entitlements, compliance doc, analytics spec. CEO answered the security choices (most secure), AI pricing, privacy clean-up with history rewrite, free-first build.
- Body slice started with "full go": core engines and kit, B1 shell (verifier asked for visual parity, fixed, re-check running), B2 Training engine, B4 Diet setup approved. B3 and B5 in progress.
- Rules map, rules-check, pre-push hook and CI added. Native iOS code and Firestore rules written but not built or run.
- Personal plan and personal values moved to private Firestore (release 1 live). Panchang retired.
- Not done: nothing ran in the emulator, nothing was tested on a real iPhone, Swift not compiled.
