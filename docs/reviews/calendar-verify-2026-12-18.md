# Calendar: fresh verification, 2026-12-18

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = calendar, plus the 36 rows of `docs/product/calendar-ten-cramming.md`.
I did not change any app code and I did not commit anything. Every layout check ran on GitHub (real fonts), using these runs: `calv-ui-mxsg6gwa`, `calv-dark-mxsg6in5`, `calv-long-mxsg6k8s`, `calv-misc-mxsg6t36`, `calv-shots-mxsgijfn`, `calv-jobs-mxsg6rmj`. Each summary's `request:` line matches its run name, so the shared-request-file bug did not hit these runs.
Dark mode: the dev page has no `?theme=` switch. On the runner a copy of `dev.html` with `data-theme="dark"` was made (sed, never committed), and the screenshot script set `data-theme` live.
Evidence is in `/home/claude/work/review/calendar/`: `ci-shots/*.png` (GitHub screenshots), `p-*.png` (local click proofs), `parity.txt`, `parity2.txt`, `drag.txt`, `perf.txt`, `rules-check.txt`, `scripts/`.

## Verdict: FAIL

The engine is strong. The goldens catch real breaks (3 of my own 3), there are 0 JS errors, Undo works everywhere I tried, axe reports 0 violations, contrast has 0 low items in light and dark, and ui-check passes at its first paint in both themes. The verdict is FAIL for four reasons. The More menu draws with no styling. The L Month and Week views push the footer out of the widget on the phone. Normal text gets cut on Wide. Two live features (CAL-070, CAL-073) have no home and no CEO drop.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **The More menu (the "…" button) has no styling**, in light and dark, at every width. It shows raw buttons spread over the widget with no panel and no background. The cause: `.menu` styles live only in `features/todo/todo.css:93`, not in the kit (`design/kit/overlays.css` names "menu" in a comment but has no rule), and `calendar.css:167` only sets the position. In the Hub the menu looks right only if a To-Do widget has loaded its CSS. 17 of Calendar's sheets are opened from this menu. ui-check never opens it. | `ci-shots/L-390-more-light.png`, `L-390-more-dark.png`; `grep -n "^\.menu{" features/todo/todo.css design/kit/*.css` | Move the `.menu` rules (todo.css:93 and :164) into the kit's `overlays.css`. That is a kit change, so ask its owner. Until then, add them to `calendar.css`. |
| 2 | **L Month and Week views on the phone (390)**: the content pushes the footer (Both / Me / Sam, Add) out of the widget and it shows clipped at the bottom edge. In Week the last row is cut mid-word ("Schedule"). Light and dark both. ui-check only sees the List view on load, so it can't catch this. | `ci-shots/L-390-month-light.png`, `L-390-month-dark.png`, `L-390-week-light.png` | Let `fit.js` fit the Month and Week bodies too (hide rows and show "n more"), or make the body scroll above a fixed footer. Then add a ui-check job that opens each view. |
| 3 | **Normal content is cut** (CR-05 "Text never cut", DONE §3): on Wide, "Study group · Jo" is cut with an ellipsis (107>83 px) at 820 in all 3 looks, and at 1440 with Larger text. Light and dark. | `calv-ui` log #4 and `calv-dark` log #2: `warn overlap: ellipsis Study group · Jo`; `ci-shots/W-820-larger-light.png` | Let the `.wc` time/sub line wrap the way the title does. |
| 4 | **P-1: two live features have no home.** CAL-073 (add or delete a reminder kind): `engine.addCategory` / `removeCategory` exist (`engines/calendar/engine-more.js:114-115`) but nothing in `features/calendar` calls them. The Add sheet shows only the fixed Birthday / Anniversary chips. CAL-070 / CAL-074 (the reminders panel, all yearly days grouped by month): only the next 30 days show (List sheet "Birthdays and yearly days"). Anything later needs Search. The home map sends both to a "Calendar app: Setup" and a "Reminders list sheet" in the L menu, and neither exists (there is no `app/calendar` door). DECISIONS.md has no CEO drop for them. | `parity.txt` (CAL-073 FAIL: no add-kind control, CAL-070 FAIL), `p-add-reminder.png`; `docs/features/home-map-schedule-calendar.md:102,105` | Add a "Birthdays and yearly days" sheet to the More menu (all days, by month, with Kinds: add and delete with a confirm), or get the CEO's drop and fix the home-map rows. |
| 5 | **U-10 words.** (a) Raw ISO dates in toasts and insights: "Moved Team call to 2026-12-14, 16:05", "Added … · 2026-12-15, 18:00", "You are both free for 1 h on 2026-12-14." (b) These are built in code, not through `t()`: `engines/calendar/engine.js:73`, `features/calendar/insights.js:28`, `engine-more.js:100` ("· 19/12"), so they are not "every word in one place" (CR-98). (c) Every automation in Settings has a hint line under it (the same pattern that failed Clock). (d) Internal talk: "Closed-app alerts need notifications on and a key on the server.", "A plain calendar of public holidays from free holiday data. No festival or religious calendar." The Share sheet opens with a 3-sentence paragraph. | `drag.txt`, `parity2.txt` (XSS line shows the Added toast), `ci-shots/L-390-insights-light.png`, `L-390-settings-light.png`, `L-390-calendars-light.png`, `L-390-share-light.png`; 16 strings over 14 words in `strings-ui.js` | Format dates with the same day words the views use ("Mon 14 Dec, 16:05"). Route the messages through `t()`. Put the automation "about" text behind an info tap. Cut the two internal sentences. |
| 6 | **Size** (DONE §3 "app ≤ 80 KB"; calendar-ten M6 "Calendar code at most 80 KB raw"): the shipped Calendar code (features + engine, without dev/sample/tests) is 401 KB raw, 118 KB gzip. First paint passes: the build budget line is `calendar (peek) 0.3 + 4.0 CSS = 4.3 KB gz` of 8. | `wc -c` / `gzip -9` over `features/calendar/*.js engines/calendar/*.js calendar.css` minus dev, sample and tests; `calv-misc` log #1 | Record the full-app number in the README next to the first-paint number, and split the sheets further, or get the budget changed by decision. |
| 7 | The dev sample's chores never show. `features/calendar/sample.js:24` uses `{frequency:'weekly', day:1}`, but the engine reads `freqType` (`engines/calendar/sources.js:10`). So no ui-check, job or screenshot has ever drawn a chore row, while the mockup has one ("Take out the recycling · Chores · Sam"). The real wiring works: my probe through the integration harness shows a Chores chore on its day (`scripts/chore-probe.test.mjs`, pass). | `p-*` screenshots have no chore rows; the probe output | Give the sample chores the real Chores shape (`freqType`, `days`, `lastCompleted`). |
| 8 | Tall month grid: the grid is 12 px wider than its box at 390/820/1440 in every look and theme, so the Sunday column touches the widget's edge. | `calv-ui` #5: `warn overlap: clipped December 2026MTWTFSS… 366>354`; `ci-shots/T-1440-light.png` | Size the 7 columns as `minmax(0,1fr)` inside the padding. |

Notes, not fails:
- Look against the mockup (U-9): List, the week strip with dots, the rows, Both / Me / Sam + Add, the item sheet, the Add sheet, Small and Medium all match `design/widgets/calendar.html` (`mock-1440.png` against `L-1440.png`). Three changes are new: the strip's day cells are tinted beige (the mockup has plain cells), the View tabs replace "Agenda · Month", and the header Show (sliders) button moved into "…" on L (it is still in the header on Wide). In dark mode the tinted strip cells and the shaded busy week become an olive brown that is not in the kit's dark palette (`L-390-dark.png`, `L-390-month-dark.png`). The design critic should look at that.
- The L List view at 1440 shows a "Tomorrow, 15 December" heading with no rows under it, then "30 more" (`L-1440.png`).
- Moving the time of the grid with the mouse only works once the block is scrolled into view inside the grid. That is normal behaviour, noted because a test that drags without scrolling will see nothing happen.
- Editing a yearly day that is more than 30 days away takes Search (More, Search, type, the row, Edit, Save). The mockup counts 3 taps.
- The golden test uses the live app's owner profile key (`engines/calendar/test/golden.test.js:37`) to drive the live function. That is test-only and needed. The emails in the tests are made-up (`a@example.com`, `pat@example.org`).

## Checks run

**1. Parity.** rules-check P-1 finds 0 lost, and every CAL id has a home row, but see fail #4: two rows point at screens that don't exist. I picked 10 ids at random (seed 20261218) and proved each with real clicks (`scripts/parity.js`, `parity2.js`, `drag.js`):
- CAL-001 PASS: Both, Me and Sam change the rows. Sam shows Pottery class and Study group.
- CAL-012 PASS: List, Day, Week and Month tabs (`p-view-*.png`).
- CAL-051 PASS: Edit renamed the event to "Team call renamed" ("Saved … Undo"). Delete on a one-off event removed it, the toast was still there after 6.7 s, and Undo brought it back. A repeating event asks "Cancel this one / Delete all".
- CAL-054 PASS: dragged the block from 15:00 to 16:05, with the toast and Undo back to 15:00. Dragging the bottom edge resized it from 60 to 115 min. Alt+Down moved it 5 min.
- CAL-055 PASS: no sheet opens right after a drag, and a plain click opens the sheet with Edit.
- CAL-070 FAIL (partial): yearly days only for the next 30 days. Search found Robin (fail #4).
- CAL-073 FAIL: no way to add or delete a kind (fail #4).
- CAL-100 PASS: 31 cells, "+1" marks, today highlighted, busy week shaded.
- CAL-101 PASS: seven day headings, "Mon 14 · Today" … "Sun 20".
- CAL-105 PASS: the widget's background goes from rgb(255,255,255) to rgb(23,24,26) in dark.

Also checked: an HTML title (`<img onerror>`) is shown as text (0 img elements, no script ran). A `javascript:` link becomes `https://…` (`widget.js:111`). Keys W, M, D, L and N open the right sheets.

**2. Correctness.**
- `node --test "engines/calendar/test/*.test.js"`: 46/46 pass. `peek.test.js` passes.
- My own breaks, each restored with `git diff` clean afterwards and 46/46 again: `fmtScheduleTime` `h >= 12 → h > 12` failed 2 goldens (time words, routine blocks). `choreDue` everyNDays +1 day failed the chores golden. `freeGaps` ignoring the buffer failed "find a time … buffers". All 3 bite.
- Integration probe: a chore made in the Chores engine shows on its day in Calendar through the real ports (pass).
- 0 JS errors in every local and CI run.
- Jobs with real clicks on GitHub (`calv-jobs`, 3 looks × 390/820/1440): see "Jobs" at the end. The job files stay within the limits: daily ≤ 2 taps, weekly ≤ 3, maximum 3 (L and Wide).

**3. Look (GitHub, real fonts).**
- ui-check 3 looks × 390/820/1440 × Larger, light: S, M, L, W, T PASS. Dark: S, M, L, W, T and L `long=1` PASS. Long content (`long=1`): S, M, L, W, T PASS. `many=1` L and W PASS, `empty=1` L PASS. text13 and targets PASS everywhere. The warnings are fails #3 and #8, plus ellipses on the deliberately long test words.
- `contrast.js`: 0 low in 14 runs (L, W, T light and dark, M dark, at 390 and 1440).
- `buttons.js` L and W, light and dark (`THEME=light,dark`): 1,062 measurements, 0 below target. On the dark copy of the page (L and T): 579 measurements, 0 below target. That run's "FAIL" is only the auto-dark opt-out check reading my copied page's `color-scheme: dark` meta, which comes from my test setup.
- axe + keyboard (`features/schedule/a11y-check.js`): L at 390/1440 and W at 1440, 3 looks: 0 violations, 21 to 34 tab stops, all named, all with a focus ring. Its sheet focus pass reported "n/a" (it did not open a sheet).
- Not covered by ui-check: views after a tap and every sheet. I looked at them in the GitHub screenshots (`ci-shots/`), which is where fails #1 and #2 came from. The item sheet's Join in dark is a dark label on light purple, 6.4:1 (measured).

**4. Words.** See fail #5.

**5. Privacy and security.**
- No names, emails or keys in `features/calendar` or `engines/calendar` apart from the made-up test emails and the golden's live-app key. K-2 finds nothing for Calendar.
- AI, maps, weather, sync, invites, booking and feeds all go through the injected `call()` (`engines/calendar/adapters.js`). The client has no secrets, and every switch stays off until `adapters.status` says so.
- Private notes and personal yearly days are kept in the person's own `settings` ("Only you see this").
- I did not run the Firestore rules tests for Calendar's kinds (`events`, `occasions`, `occasionCategories`).

**6. Speed.**
- `node engines/calendar/test/perf.js` (12,030 events, 5 years; phone = node × 4): open 50 ms (1,444 rows), today 1 ms, week 3, month 9, search 44, clash 1 → all within 100 ms. `add(one event)` 3,098 ms: this is the in-memory store's O(n) create, as the README says. It was not measured on Firestore.
- `tools/perf/hotpaths.js` has no Calendar entry. Budget: see fail #6.
- No throttled-phone profile, because Calendar has no door (`tools/perf/profile.js` / `taps.js` need one).

**7. rules-check** (`rules-check.txt`, whole tree, RESULT FAIL from other apps):
- P-9: `engines/calendar/test/corpus.js:20`, `engine.test.js:11` and `units.test.js:81` email, "mockup/doc sample: reviewer confirms". I confirm they are made-up.
- R-1 sw.js: `apps/calendar-v2.css` missing from the precache (integration). U-6 and K-5 only count the old `apps/calendar.html` and the mockup. A-2: no new Calendar file is over the line cap.
- Nothing from `features/calendar` or `engines/calendar` fails.

## The 36 cramming rows

| Row | Result | Evidence |
|---|---|---|
| CR-01 views + Today + strip | ✓ | jobs L 1–7; `p-view-*` |
| CR-02 calendar chips | ✓ | Show sheet `L-390-show-*`; job "choose what shows" |
| CR-03 Deadlines | ✓ | job "see the deadlines" |
| CR-04 strong/faint, "+n" | ✓ | `L-390-month-light.png` (bold count + faint "+1") |
| CR-05 text never cut | ✗ | fail #3 (and #2 for Week) |
| CR-06 heavy weeks shaded | ✓ | month shots |
| CR-07 time zones | ◐ | event zone field and a Time zones setting exist; I did not see a side-by-side display |
| CR-08 keys | ◐ | W, M, D, L, N work (`parity2.txt`); Ctrl K did not open Search in my run; T and arrows not tried |
| CR-13/14 holidays, pause routines | ✓ | Calendars sheet, Settings toggle, job "public holiday" |
| CR-15 rotating schedules | ✓ (code) | `cal.f.rot`; I did not click it |
| CR-20 one-button card | ✓ | item sheet Join / Edit / Invite / Delete |
| CR-21 countdown + get ready | ✓ (code) | "Days to go … get ready button" option; not clicked |
| CR-22 Join 10 min before | ✓ | Join on the card; Settings "A Join alert 10 minutes before a video call" |
| CR-23 private note | ✓ (code) | "Private note · Only you see this" strings; not clicked |
| CR-24 map link | ✓ (code) | `cal.map` → `mapLink` |
| CR-30/31 plan tray + drag | ✓ | job "plan a task from the tray"; `drag.js` code |
| CR-32 suggested times | ✓ | job "accept a suggested time" |
| CR-33 own blocks | ✓ | Add sheet |
| CR-34 plain words | ✓ | job + my XSS add ("party tomorrow 6pm" → 15 Dec 18:00) |
| CR-35 steps | ✓ (code) | `cal.steps.go` |
| CR-36 progress | ✓ (code) | `cal.progress` |
| CR-37 clash | ◐ | the overlap clash works (job); "deadline on a busy day" is engine only (README says so) |
| CR-38 focus timer | ✓ (code) | `cal.focus` → `onOpen('clock', {focus})`; Clock side not checked |
| CR-40/41 invite + RSVP | ✓ | job "invite someone by email" |
| CR-42 find a time | ✓ | jobs + `L-390-find-light.png` |
| CR-43 circle milestones | ✓ | job "share a milestone with a circle" |
| CR-61 bookable slots | ✓ (code) | Bookable times sheet |
| CR-71 drag moves, told, recorded | ✓ | `drag.txt` (moved, Undo) |
| CR-74 cancel one | ✓ | job + "Cancel this one / Delete all" |
| CR-75 picture to event | ✓ (off path) | Capture sheet shows "Reading pictures is off"; the AI path needs the server |
| CR-80/81 subscribe link + revoke | ✓ | job "make a private subscribe link"; Share sheet |
| CR-82 busy from other calendars | ✓ (code) | `cal.acc.busy`; no real accounts |
| CR-83 add to my calendar file | ✓ | job "save a calendar file"; Share sheet |
| CR-95 offline week | ✓ | `?offline=1` draws the week, 0 errors; peek copy in kv |
| CR-96 List is the accessible view | ✓ | axe 0 violations, keyboard pass |
| CR-97 light/dark/high contrast/reduced motion | ◐ | dark ✓ (all checks), reduced motion ✓ (`calendar.css:185,227`); no high-contrast rule in calendar.css (the kit has one only for auto-dark) |
| CR-98 every word in one place | ✗ | fail #5(b) |

## What I could not test

- Real accounts (Google, Microsoft, iCloud), push on real phones, the AI picture path, emails to invitees, weather and maps: these need the server and keys.
- VoiceOver and TalkBack. A throttled real phone: Calendar has no door for `profile.js`.
- Firestore rules for Calendar's kinds on the emulator: not run.
- The other apps' side of the cross-app links (To-Do opening an event, Clock taking a focus block).
- The keyboard and focus pass inside a sheet: the a11y script reported n/a.
- Ctrl K: did not open Search in my headless run. I did not prove it either way.
- Remembering choices across a reload: the dev page keeps everything in memory.
- Owner test, 40-screenshot picture test, comparison with the CEO's app in use.

## Jobs (GitHub, `calv-jobs-mxsg6rmj`)

JOBS_RESULT_PLACEHOLDER
