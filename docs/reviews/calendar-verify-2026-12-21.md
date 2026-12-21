# Calendar: fresh verification, 2026-12-21 (HEAD d92a649)

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = calendar, using the CEO cost rule: a first check with a full control-by-control comparison against `apps/calendar.html` and every fail listed at once. I also checked the 36 rows of `docs/product/calendar-ten-cramming.md`.
I changed no app code and committed nothing. My two deliberate breaks were restored, and `git diff engines/calendar` is empty afterwards.
No Calendar code has changed since the 2026-12-18 verify. The last commit on `features/calendar` and `engines/calendar` is dfb59f6 (2026-12-18). So every fail from that verify was re-checked here and is still open.

Evidence is in `/home/claude/work/review/calendar/v3/`: the scripts `ctl.js`, `ctl2.js`, `ctl3.js` and `drag.js`, plus `ci-shots/*.png`. GitHub runs: `cal3-ui-mxxruwuw` (ui-check), `cal3-misc-mxxruyp2` (build budget, buttons, contrast, screenshots), `cal3-ctl-mxxsat2i`, `cal3-ctl2-mxxsi7u2` and `cal3-ctl3-mxxslr5m` (real-click control checks and drag), `cal3-perf-mxxscikc` (perf and tests), and the tap counter (`tapcount-calendarp0-mxxrv3k4`, `p1-mxxrv5ka`, and `calv-tapl0/1/2-*` for the L file split in three). The logs are under `/tmp/ci/<run>/`.

## Verdict: FAIL

The parts that work are strong. There are 47/47 tests, and 2 of my 3 breaks bite. There are 0 JS errors. Undo works. ui-check passes in 3 looks × 390/820/1440 × Larger, light and dark. Contrast has 0 low items. Every button is at least 44 px. Every tap-counted job is within its limit (61 jobs, daily ≤ 2, weekly ≤ 3; the L file was split so it finishes). Drag and resize work with Undo.
It fails on 7 original controls that have no home, on 3 layout defects the automated checks do not see, on words, and on size.

## Fails (all of them, one pass)

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **The More menu has no styling.** It shows raw buttons spread over the widget, with no panel. `.menu` rules exist only in `features/todo/todo.css`. There is no `.menu` rule in `design/kit/*.css` or `calendar.css`. 17 sheets open from this menu. | `ci-shots/L-390-more-light.png`, `L-390-more-dark.png`; `grep -n "^\.menu" design/kit/*.css features/calendar/calendar.css` returns nothing | Move the `.menu` rules into the kit's `overlays.css` (ask the kit owner), or copy them into `calendar.css` |
| 2 | **L Month and Week on the phone cut off the footer** (Both / Me / Sam, Add). In Month, the selected day's list sits below the grid and cannot be seen, so tapping a day shows no change. In Week, the last row is cut mid-word ("Schedule"). | `ci-shots/L-390-month-light.png`, `L-390-week-light.png`, `c2-week-grid.png`; `ctl2` "month cell click" (the text after tapping 18 shows only the grid) | Let `fit.js` fit the Month and Week bodies (with "n more"), or make the body scroll above a fixed footer. Add a ui-check job that opens each view |
| 3 | **L Week drops items without saying so.** `views.js:53` `V.day(s.date).slice(0, 4)` has no "+n more", against CR-04 ("+2 more instead of squeezing"). | `features/calendar/views.js:53` | Add the `ev-more` "n more" button, as List does |
| 4 | **"Week as an hour grid" does nothing on L.** The menu item flips the setting (it then reads "Week as columns"), but the L Week body never reads `settings.view.grid`. Only Wide does (`views.js:61`). The original Grid mode with a Week/Day toggle (`gdt-week`) works only on Wide. | `ctl2`: menu clicked, Week still shows the list (`c2-week-grid.png`, classes `wkl wkd`) | Use `hourGrid` in the L Week branch when `grid` is on, or hide the item on L |
| 5 | **Text is cut on Wide** (CR-05): "Study group · Jo" ellipsis 107>83 at 820 Larger. The Tall month grid is 12 px wider than its box: `366>354` at every width. The new view tabs (List/Day/Week/Month) are cut by 4 px: `328>324` on L, W and T. | `cal3-ui` logs 3–11 (`warn overlap: clipped …`); `misc` shots `W-820-larger-*` | `.wc` sub-line wraps; month columns `minmax(0,1fr)`; the tab segment gets `min-width:0` and smaller padding |
| 6 | **P-1: original controls with no home and no CEO drop** (control-by-control table below): (a) 🔔 **Manage reminders**: there is no list of all yearly days. The Browse list shows only the next 30 days: Kim on 14 March was saved but is not listed (`ctl3`). (b) **Add or delete a reminder kind** (`newcat-input`, ✕ `delcat`): `engine.addCategory`/`removeCategory` are never called from the UI. (c) **Meeting colour swatches** (`evt-color-swatch`): there is no colour choice, although the model keeps `color`. (d) **Owner toggle** (Bhargav / Anusha, `data-owner`): you can no longer make a meeting that sits on the partner's calendar alone. Only "Share with {name}" remains. (e) **Repeat until** (`evt-until`): there is no field. It can be set only by typing an ISO date in plain words ("until 2027-02-01"). "until 1 February" stays in the title: `repeatWords('Yoga every Monday until 1 February')` → rest "Yoga until 1 February". An existing event's end cannot be changed. (f) **Reminder 5 and 15 minutes before**: `ALERT_CHOICES` (`engines/calendar/model.js:12`) dropped them. Old events that have them show "15 min" but cannot be set again. (g) **Filters "Clear all / Show all"** (`filter-selectall-btn`): there is no all/none control in Show. (h) **Today button** (`nav-today-btn`, `gtn-today`, `grid-nav-today-btn`): L and Wide have no Today button in any view. The T key and the arrows work (job "back to today after moving", 2 taps). Only Tall and the Month sheet have one. (i) **Task link to To-Do** (`todo.html?task=…`): a task's sheet has Mark done and progress, but no "Open in To-Do" (`sheets.js:47` shows it only when there is no other button). Even then, `cal.app|todo` does not pass the task id. The README's parity line says "033-036 ✓ · 050-053 ✓ · 070-077 ✓", which is wrong for these. | `ctl.js`, `ctl2.js`, `ctl3.js` output (GONE/FAIL lines); `c3-browse.png`; `c-add.png` | (a)+(b) a "Birthdays and yearly days" sheet in More (all days by month, kinds add/delete with confirm). (c) colour chips in the Add form. (d) a "Whose" choice in Add, or a CEO drop. (e) an "Ends" field under Repeat, and natural dates in `repeatWords`. (f) add 5 and 15 to `ALERT_CHOICES`. (g) "Show all" in Show. (h) a Today button in the L/W header when another day or week is shown. (i) a secondary "Open in To-Do" with the task id. Or get the CEO's drop for each item and fix the README parity line |
| 7 | **The dev sample's chores never show**, so no check has ever drawn a chore row or its sheet. `sample.js:24` uses `frequency/day`, but the engine reads `freqType` (`sources.js:10`). | `ctl2`: `cal.item|chore*` rows = 0 | Give the sample chores the real shape (`freqType`, `days`, `lastCompleted`) |
| 8 | **U-10 words / CR-98.** The toasts and insights show raw ISO dates, built outside `t()`: "Added Dentist check · 2026-12-14, 11:15" (`engine.js:73`, seen in `ctl`), "Moved Team call to 2026-12-14, 16:05" (`drag.js` run), "You are both free for 1 h on …" (`insights.js:28`), "Added Kim's birthday · 14/3" (`engine-more.js:100`). The plain-words preview shows "2026-12-21 · 19:00 for 60 min". Internal talk: "A plain calendar of public holidays from free holiday data. No festival or religious calendar." There is a hint line under every automation in Settings. | `cal3-ctl` and `ctl2` logs; `strings-ui.js` | Format dates with `longDay` / `whenTxt` through `t()`. Shorten the holiday line ("Public holidays for your country"). Drop the hint lines |
| 9 | **Size**: DONE §3 / calendar-ten M6 says "app ≤ 80 KB". The shipped Calendar code is 401 KB raw, 118 KB gzip (features + engine without dev, sample and tests). First paint passes: `calendar (peek) 0.4 + 4.0 CSS = 4.5 KB` of 8. | `wc -c` / `gzip -9`; `cal3-misc` #1 | Record the number and split the code further, or get the budget changed by a decision |
| 10 | **Speed: adding one event takes 3.3 s phone-equivalent with 5 years of data** (OVER the 100 ms budget). This is the in-memory store's O(n) create. Open takes 64 ms, month 23 ms, search 47 ms: all within budget. | `cal3-perf` #1 | Measure on the real Firestore store, or make the store insert O(1) |
| 11 | **A golden gap**: breaking `freeFrom` (the clash "free from" suggestion, `conflicts.js:16`, rounding 15 → 30) failed 0 tests. The other two breaks bit: block-clash `<` → `<=` failed "findScheduleConflicts", and the leap-day `!isLeap` → `isLeap` failed "reminders: hitsDate". | the test output in this session | Add a golden for `freeFrom` against the live widget's rule |

Notes, not fails: the Add form's placeholder "Lunch with Sam Friday at noon at…" is cut in its box (`c-add.png`; it is a placeholder). rules-check R-1: `apps/calendar-v2.css` is missing from the `sw.js` precache, which is the integration owner's job. The tinted strip cells and the shaded busy week become an olive brown in dark mode, a colour that is not in the kit palette (design critic).

## Control-by-control against `apps/calendar.html` (every control)

PASS = proven with real clicks on GitHub. GONE/FAIL = fail #6 unless stated otherwise. Retired = CEO decision (Panchang).

| Original control | New home | Result |
|---|---|---|
| ← All apps (`a.back`) | More → Open Calendar (`open|calendar`); the Hub is the frame | PASS (clicked; the dev `onOpen` is a no-op) |
| Switch profile (`who-badge`) | Both / Me / Sam segment | PASS (rows change; Sam shows Pottery) |
| 🗓 Grid / Classic (`mode-*`) | one set of views; Day is an hour grid; Week grid via More | PASS on Day and Wide; **FAIL on L Week** (#4) |
| Month / Week / Day / Agenda (`view-*-btn`) | List / Day / Week / Month tabs | PASS (each draws; Week and Month cut, #2) |
| ‹ › (`nav-prev/next`, `gtn-*`, `grid-nav-*`) | header ‹ › (`cal.wk`), month ‹ › (`cal.mo`) | PASS (next week; Jan 2027 → Nov 2026) |
| Today ×3 (`nav-today-btn`, `gtn-today`, `grid-nav-today-btn`) | T key; Today only on Tall and in the Month sheet | **FAIL on L and W** (#6h) |
| mini-month ‹ › (`mini-prev/next`) | month view ‹ › | PASS |
| mini-month day / month cell click | `cal.mday` | selects the day, but on the L phone the day list is out of sight (#2) |
| Grid Week / Day (`gdt-week`, `gdt-day`) | tabs + "Week as an hour grid" | Day PASS; Week grid FAIL on L (#4) |
| + Schedule a meeting ×2 (`new-event-btn`, `sb-new-event-btn`) | Add | PASS (saved "Dentist check", row shown, Undo toast) |
| 🔔 Manage reminders ×2 | none (Browse list shows 30 days; Search finds one day) | **GONE** (#6a) |
| Filter toggles: Meetings, Todo, Chores, Schedule, Reminders | Show sheet switches (+ Bills, Public holidays, Dim past) | PASS (a switch changes the rows) |
| Filter toggles: Panchang, Auspicious | none | Retired (CAL-090..093) |
| Clear all / Show all (`filter-selectall-btn`) | none | **GONE** (#6g) |
| Sidebar filter checkboxes (`data-sbfilter`) | Show sheet switches | PASS |
| Schedule category chips + edit (`SchedCats`) | stay in Schedule | P-1 listed in the README (031–032) |
| Meeting form: title, date, start | Title, Day strip + week arrows, Starts (typed or chips) | PASS |
| end time (`evt-end`) | Length chips | PASS (changed: a length, not an end time) |
| location + link (`evt-location`, `evt-link`) | one "Place or link" | PASS (a URL became Join on the card) |
| notes (`evt-notes`) | Notes (+ Private note) | PASS |
| colour swatches (`evt-color-swatch`) | none | **GONE** (#6c) |
| repeat: Just once/Daily/Weekly/Monthly/Yearly (`evt-repeat`) | Never / Every day / week / month / year chips | PASS (`c-add` sheet; the CR-15 rotation is extra) |
| repeat until (`evt-until`) | ISO date in plain words only | **FAIL** (#6e) |
| reminder: none, 0, 5, 10, 15, 30, 60, 1440 (`evt-reminder`) | None, 0, 10, 30, 60, 1440 | **5 and 15 GONE** (#6f) |
| owner toggle (`data-owner`) | none | **GONE** (#6d) |
| Share with partner (`evt-shared`) | "Share with Sam" switch | PASS (job "share a new event with the partner", 3 taps) |
| Save / Cancel (`evt-save-btn`, `evt-cancel-btn`) | Add / Cancel | PASS (nothing saved on Cancel) |
| Delete (`evt-delete-btn`) | Delete; for a repeat: Cancel this one / Delete all | PASS (gone, then back after Undo) |
| conflict warning | clash notice in the form | PASS (job "see a clash warning while adding", 1 tap) |
| drag move / resize (grid) | hour grid drag, edge drag, Alt/Shift arrows | PASS (15:00 → 16:05, Undo back; 60 → 115 min; Alt+Down +5) |
| click a meeting (not right after a drag) | tap opens the sheet | PASS (no sheet right after the drag) |
| 🔗 open link (agenda, block) | Join on the card | PASS |
| todo.html?task= links (block, pill) | none for tasks | **FAIL** (#6i) |
| chore pills → chores.html | `cal.app|chores` | not provable in UI: the sample has no chores (#7) |
| reminders: name, MM, DD, category, circle (C/O), Add | Add → "Birthday or yearly day": Name, Month chips, Day, Kind, Circle Close/Other, Add | PASS (Kim, Robin saved with Undo) |
| reminders: new category + Add, ✕ delete category | none | **GONE** (#6b) |
| reminders: ✎ edit in place, ✕ delete, Save / Cancel | item sheet Edit / Delete | PASS (reached through Search for far days) |
| reminders panel list grouped by month, Done | Browse list, next 30 days only | **FAIL** (#6a) |
| birthday banner (next 30 days) | "Birthdays and yearly days" in the Browse list; days on their rows (Jo in Week) | PASS |

## The 36 cramming rows

The ✓ rows were proven in this run or by a job in the 61-job tap count. "(code)" means shown in code or strings only.
CR-01 ✓ (tabs, strip; Today button missing on L/W, #6h) · CR-02 ✓ (Show) · CR-03 ✓ (Deadlines job) · CR-04 ◐ (Month "+1" ✓; L Week drops items, #3) · CR-05 ✗ (#5, #2) · CR-06 ✓ (shaded weeks in month shots) · CR-07 ◐ (a zone field and a setting; no side-by-side display seen) · CR-08 ◐ (T key ✓, W/M/D/L/N ✓ on 12-18; Ctrl K and arrows not proven) · CR-13/14 ✓ (holiday job) · CR-15 ✓ (code, `cal.f.rot`) · CR-20 ✓ (one-button card) · CR-21 ✓ (code) · CR-22 ✓ (Join) · CR-23 ✓ (Private note field) · CR-24 ✓ (code, `cal.map`) · CR-30/31 ✓ (Plan tray job; drag code) · CR-32 ✓ (Suggested job) · CR-33 ✓ · CR-34 ✓ (plain-words jobs; until only with ISO, #6e) · CR-35 ✓ ("Break into dated steps" on the task sheet) · CR-36 ✓ (Progress chips on the task sheet) · CR-37 ◐ (overlap ✓; "a busy day" note on tasks with ≥ 4 events, `sheets.js:40`) · CR-38 ✓ (code, `cal.focus`) · CR-40/41 ✓ (invite job) · CR-42 ✓ (find-a-time jobs) · CR-43 ✓ (milestone job) · CR-61 ✓ (code, Bookable times) · CR-71 ✓ (drag, told and recorded in the toast) · CR-74 ✓ (cancel-one job) · CR-75 ✓ (off path: "Reading pictures is off") · CR-80/81 ✓ (subscribe-link job) · CR-82 ✓ (code) · CR-83 ✓ (calendar-file job) · CR-95 ✓ (12-18 `?offline=1`; not re-run) · CR-96 ✓ (axe 0 on 12-18; not re-run, code unchanged) · CR-97 ◐ (dark ✓, reduced motion ✓; no high-contrast rule in `calendar.css`) · CR-98 ✗ (#8).

## Checks run

- **Tests**: `node --test engines/calendar/test/*.test.js features/calendar/peek.test.js`: 47/47, locally and on GitHub. Breaks: 2 of 3 bite (#11).
- **Tap counter** (`training-taps.js`, real pointer): S 2, M 4, L 40, Wide 10, Tall 5 = 61 jobs, 0 over, 0 stopped. The L file timed out at 12 min in `tapcount-all.js`, so it was re-run in 3 parts (all pass). Daily jobs are at most 2 taps and weekly at most 3.
- **ui-check** (GitHub, real fonts): S, M, L, W, T light; L, W, T dark; L, W, T `long=1`; all × 390/820/1440 × Larger: 11/11 PASS (warnings in #5). ui-check opens only the first view, so it cannot see #1–#4.
- **buttons.js** L and W, light and dark, 390/1440: PASS. **contrast.js** L/W/T light and dark at 390/1440: 12 runs, 0 low.
- **JS errors**: 0 in every run.
- **Privacy**: no personal data in `features/calendar` or `engines/calendar`. The test emails are made-up (rules-check P-9: `corpus.js:20`, `engine.test.js:11`, `units.test.js:81`; I confirm they are made-up). AI, maps, sync, invites, booking and feeds go through the injected `call()`. Every switch stays off until `adapters.status` turns it on. Private notes and personal days are kept in the person's own settings.
- **rules-check** (whole tree, RESULT FAIL from other apps): nothing from `features/calendar` or `engines/calendar` fails. Calendar lines: P-9 the emails above. R-1: `apps/calendar-v2.css` is not in the precache. P-1: 0 lost. `apps/calendar.html` shows 7 unpinned Firebase compat scripts (the old app).

## What I could not test

- Real accounts (Google, Microsoft, iCloud), push on phones, the AI picture path, emails to invitees, weather and maps: all need the server and keys.
- VoiceOver and TalkBack. A throttled real phone: Calendar has no `app/calendar` door for `profile.js`.
- Firestore rules for `events`, `occasions`, `occasionCategories` on the emulator. Add-one-event speed on real Firestore.
- The other apps' side of the links (Clock focus, To-Do and Chores opening), and chore rows and sheets in the UI (#7).
- Ctrl K and the arrow keys. Remembering choices across a reload (the dev page keeps everything in memory).
- axe, keyboard and offline were not re-run. They passed on 12-18, and the code is unchanged.
- The owner test, the 40-screenshot picture test, and a comparison with the CEO's app in use.
