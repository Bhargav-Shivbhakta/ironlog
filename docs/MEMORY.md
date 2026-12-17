# Memory

**Read this first in every new session.** It is the project's working memory: where we are, what's decided, what's
open, and how Bhargav likes to work. Agents don't remember anything between sessions, so this file does.
Update it at the end of every session (rule P-8): change "Where we are" and "Next", add to the session log, and
move anything decided into DECISIONS.md.

## Where we are (2026-12-13)

- **Live app:** the current Home Hub (`fit-hub-v120`) works. Training, To-Do, Clock and Diet were redesigned with
  v2 layers. Diet still waits for Bhargav's final OK.
- **Big decision:** rebuild as **one app with many doors**, with small feature files (≤ 400 lines) loaded on demand,
  a shared core, one data model (each data type stored once) and one design system. Nothing is built yet.
  We're in **Phase 0: Foundation** (see BOARD.md).
- **Phone apps decided (10 icons):** Today, Training, Diet, To-Do, Schedule, Grocery, Budget, Skin, Chores, Pledge.
  No phone icon: Calendar (inside Schedule/Today), Clock (laptop), Checklists (retire).
- **Two-icon test passed** (Diet and Training): each icon needs its own sign-in on the iPhone.
- **Layout proposal shown and liked in principle:** Compact < 600 (bottom bar), Medium 600–1023 (side rail),
  Expanded 1024–1439 (sidebar + right panel), Large ≥ 1440 (capped). Today is a widget grid of 4/8/12 columns with
  S/M/L widgets, and each app's landing page is its widget.
- **Team structure written** (TEAM.md), including the security and legal teams, plus the rules (RULES.md),
  the board (BOARD.md) and the sign-off log (SIGNOFF.md).

## Answers given (2026-12-13, see DECISIONS.md)

- Convert existing data once. Real push reminders (Blaze plan + Cloud Function). No side-by-side: replace the old app directly. Sharing must be comfortable and live; household-space proposal coming in T-007.

- Layout: tablet side rail; laptop right panel is the user's choice; phone text 17 px (18 px option); only Training dark.

## Next

1. Bhargav: push `apps/diet-habits.js` and `assets/ink.js` (T-001). Answer the open questions (T-002).
2. **Phase 0 started 2026-12-13**, in parallel: FEATURES.md (T-004), automatic checks (T-005), data audit (T-006), performance baseline (T-010),
   security review (T-011), legal review (T-012).
3. Then, for Bhargav's approval: the new data model + migration plan (T-007), the structure plan (T-008) and the
   design-system preview (T-009).

## Open questions for Bhargav

- Widget sizes shared across screens or set per screen? (W-OPEN-1; undecided, revisit after the Today mockup)
- Logins: own login each + shared household space, or one login? (proposal coming in DATA-MODEL.md)
- Work list in BOARD.md or GitHub Issues? (P-OPEN-1)
- Automatic checks on GitHub after every push? (Q-OPEN-1)
- Banners with film/TV characters and brand cars: keep, replace, or move off the public repo? (G-OPEN-1)
- Is Diet signed off?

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
- Bhargav's local clone: `C:\Users\Bharg\ironlog` (Windows; watch for phantom line-ending changes).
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
