# Memory

**Read this first in every new session.** It is the project's working memory: where we are, what's decided, what's
open, and how Bhargav likes to work. Agents don't remember anything between sessions, so this file does.
Update it at the end of every session (rule P-8): change "Where we are" and "Next", add to the session log, and
move anything decided into DECISIONS.md.

## Where we are (2026-12-17, 11:30 PT): 36-hour push

- **CEO plan (PLAN.md "36-hour push"):** all 13 apps rebuilt on the new core by 2026-12-18 night, 8 builders at once, each passing docs/DONE.md (Definition of Done). Quality wins over the deadline. Never wait on the CEO; collect his questions.
- **CEO direction:** everything built; outside services (bank, health, food, receipts, AI, maps, weather, payments) as full adapters behind toggles (DECISIONS). Every app equally important, target 10. Generalise or remove anything made only for the first two owners.
- **Done and reviewed:** core engines, UI kit, B1 Today (matches the mockup), B2 Training engine (re-verify PASS), B5 Diet engine, B11 Insights engine (38 cards, all apps), data audit + reference/ store, rules map + rules-check, security and compliance docs, Diet setup mockup (approved; allergen check frames), insights mockup (approved).
- **Building now (agent briefs in docs/briefs/):** B3 Training widget (finishing meta-tool UI + Wide fix), B6 Water, Diet UI, Grocery + Cook, Budget, Chores, To-Do + Up next, server functions/ (AI door, entitlements, push, adapters). Each app builder works only in engines/<app> and features/<app>; the lead wires features/<app>/register.js into Today.
- **Next in the queue:** Schedule, Calendar, Notes, Clock, Skin build, Pledge build; design critic on design/skin-10.html and design/pledge-10.html (water should use Today's colour, not Diet's); batched fresh verifiers; wiring; Body B8 check; CEO review on 2026-12-18 evening.
- **Live app:** `fit-hub-v125`; personal plan and personal values now load from private Firestore (seeded once). Release 2/2b (delete seed files) waits for the CEO's Firebase check; then the approved history rewrite.
- **Blocked:** CI workflows fail on every push (old-app debt vs a stale baseline). Two fixes were blocked by the safety check (pausing CI; ratchet mode); the CEO must approve one by name. Firestore rules tests never ran (emulator download blocked here; GitHub CI or the CEO's Mac can run them).

### 2026-12-21 04:00 PT: resumed after the weekly usage limit (hit 17 Dec ~22:00 PT, reset 20 Dec 19:00 PT)
- WIP backed up to branch wip/2026-12-21. Read models/peeks committed (6ef887a).
- Resumed: release-kit verify, Pledge fix 3, Chores fix, Budget fix, To-Do fix, Schedule fix, Clock verify 3.
- Paused, resume next: Calendar verify (ad5fa174ab11230a0), Notes verify (a0e26be519d30cd0b), Water verify (ada3d6d9dbbc5ef18), Grocery fix (add6368007c226a97), tap-count tool (adc6c96f198c4d52b).
- Live Hub "Try the new" link held for CEO OK: /home/claude/work/live-hub-link.patch.

### Remote checks live (2026-12-17 19:00 PT, CEO approved by name)
- `node tools/ci/submit.js --name X --cmd "..." | --preset rules|node|build|journeys` sends a working-tree snapshot to `ci/*`; `.github/workflows/app-checks.yml` runs it on GitHub, results on branch `ci-results`, copied to /tmp/ci/. Always green (no emails). Local browser runs: `bash tools/ci/lock.sh <cmd>`.
- First rules emulator run ever (T-115): 151/155 pass; 4 fails being fixed. Journeys remote: 8/10 (J3 Schedule tick id, J7 To-Do view id) sent to builders.

### Queue (lead, 2026-12-18 00:30 UTC)
- UNCOMMITTED: server round 3 (notifyMember, sealed photos, sharePaused) is in functions/ mixed with the security fixer's work: commit together when the fixer reports. tools/test/srv.js bypassCSP: add a separate CSP test so the harness still checks the policy.
- Shell: a Settings control for theme (Light / Dark / Auto) writing data-theme (kit dark mode is in, 34d04e3); per-app sharing switches (view default, edit per app, CEO 2026-12-18).
- Verify: Training, Water, Diet, Skin, Chores after the peek round; Budget, To-Do, Grocery, Notes, Schedule, Calendar after their rounds.
- Pledge fix round: docs/briefs/pledge-fix-brief.txt (resume builder aa46d2e179aa097ea; new agent if it will not resume).
- Schedule + Calendar checks round (ui-check all looks/widths/Larger/dark, buttons, axe, keyboard, rules-check, L jobs 1-28, budget lines; style Calendar ccard). Banner decision: stays until dismissed or block ends.
- Verifiers (docs/briefs/app-verifier-brief.txt) for every app after its round: Clock and Pledge running.
- Chores: write settings/chores.helperAutoConfirm toggle (server sweep reads it).
- Deploy notes: Firestore TTL on helperTicks/choreHelpers/skinShares expireAt; flags.publicBaseUrl; secrets VOICE_API_KEY, HELPER_SIGNING_KEY; confirm functions region / gen-2 URL.

### Integration round 3 inbox (relayed by lead)
- Training: pass `sharing`, `health`, `dietMenus` to `createModel`; call `registerTrainingRules` at hub start; add `healthInbox` kind; native `HHLiveActivity` plugin to the `features/training/live.js` contract.
- Water: `day.shapeChanged` bus entry; door wiring (real store, `call`, `members`, place).
- Notes: circle port, `listItems` kind, `notes.changed` / `lists.reset` events.
- CTO decision: exercise pictures URL-only, off by default, until the free-exercise-db image licence is confirmed.

### Lead answers to Notes (2026-12-17)
- Weekly reset runs on open (or day change while open); closed app gets only the reminder. A server-side reset can come with functions deploy.
- `listItems` kind approved; `circles/{cid}/lists/{id}` path approved; circle port built in integration round 3, with bus events `notes.changed` and `lists.reset`.
- Insights K5 reads via `engine.insightsInput()` bridge: approved.
- Six `notes.*` AI tasks plus storage/voice callables go to the server builder (shared names with To-Do).
- `engines/notify/channels.js` toISOString failure goes to the notify owner.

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
