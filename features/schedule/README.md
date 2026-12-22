# features/schedule

Schedule widget (S, M, L, laptop Wide and Tall) and its sheets, lifted from the approved mockup `design/widgets/schedule.html` and wired to `engines/schedule`.
Register only through `register.js` (`registerSchedule({registry, bus, today, hhmm, kv, engine?, deps?})`). Dev page: `dev.html?widgets=schedule:L` (`?look=`, `?long=1`, `?big=1`, `?empty=1`, `?travel=1`, `?partner=0`, `?text=large`). Made-up sample data only.
Controls use `data-act="s.<name>|<arg>"`. Run: `node features/schedule/drag-check.js` (drag, resize, overlap warning, 50-swipe thumb test).

## Done (docs/DONE.md + Schedule must-pass). [x] = evidence, [ ] = not met

### 1 Nothing lost
- [~] Every SCH id has a home: ported or listed under "Not ported (P-1)" below; not yet verified by a fresh verifier.
- [x] Golden tests vs live code, 3 zones (~102,000 comparisons; engines/schedule/test/golden-*.test.js); 3 deliberate breaks failed, restored.
- [~] Control parity with the mockup: every mockup action (b.tick/open/link, v, v.day, wk.day, week.open/mode, ft.open/fit, srch.open, cat.open/tog/only/all, past.tog, add.*, ev.*, day.open, menu more) exists in widget.js. Focus pill and task Focus buttons (f.pause, f.end, t.focus, b.focus) are now wired through the Clock port `deps.clock`; also new: gt.* (any day), ce.* (category editor), bn.* (banner). Not diffed by a second person.
### 2 Does the whole job
- [x] Core jobs with real clicks: `tools/test/jobs/schedule-{s,m,l,wide,tall}.json`: S, M and L run at 390/820/1440 (L has 36 jobs, 2 added for block pairs and Automations names); Wide and Tall are laptop-only (a phone draws them as L), so their jobs run at 820/1440 only and the same jobs are proved on L at 390; daily max 2 taps, weekly max 3 (routine edits marked once).
- [~] Must/Should of schedule-ten: built: timeline drag/resize, overlap warning, links ticking via bus, replan (tap + Undo), plain-language add with travel, reviews, find a time for both, busy-only sharing, routines (templates, copy, suggestions, alternate weeks, timetable paste), backup/ics. Not built: see "Not done".
- [x] Automations AUT-001..007, 041, 050, 051, shows 018..023: each Do it / Ask me / Off + one Undo (engines/schedule/test/auto.test.js).
- [x] Insight cards K1, S1 from engines/insights (Insights sheet); data-light cases show "needs more weeks".
- [~] Cross-app links: contract `deps.apps.<app>.forBlock/tick`; tested with fakes only.
- [~] Sharing: levels none/busy/view/edit + pause + preview built; server-side enforcement not tested here.
### 3 Quality
- [x] ui-check L and Wide: 3 looks × 390/820/1440 × Larger: PASS (18 warnings each: sub-pixel 1px on Wide column tiles; fixed one L card clip).
- [x] Long-text pass: ui-check (3 looks × 390/820/1440 × Larger) PASS on L, Wide, Tall with default, `?long=1`, `?big=1`, `?empty=1`, and S, M with default, long, empty (run on GitHub, 2026-12-18).
- [x] `buttons.js` on the L and Wide dev pages, light and dark, all 3 looks, 390/1440: PASS (run on GitHub).
- [~] Accessibility: contrast, 44px, 13px pass in ui-check. `node features/schedule/a11y-check.js <page>` (axe wcag2a/aa/21/best-practice, Tab pass: every stop named with a focus ring, Enter opens the sheet, Tab stays inside, Escape closes and focus returns) PASS on L at 390 and 1440 × 3 looks after fixing 2 real findings (row and "Your day" accessible names did not contain their visible text). Screen reader not tested.
- [x] rules-check ran: nothing from Schedule fails (R-1 lists `apps/schedule-v2.css` in sw.js: integration). Budget: peek wired, Schedule 4.4 KB gz of 8 (`node tools/release/build.js`). [ ] Speed, offline, design critic, security/compliance/privacy reviewers, owner test, re-rating: not done.
### 4 Everyone, not two owners
- [x] Fixed routine generalised (see P-1). No names, profiles or Kalnirnay data in code or sample.
### Schedule must-pass (schedule-ten §5)
- [x] 1 Replan golden: 65 scenarios, never moves without a tap asserted.
- [x] 2 Link guess 198/200 (99%). [x] 3 Parser 200/200.
- [x] 4 DST/zone tests (3 zones, spring/autumn, overnight).
- [x] 5 Sync torture: 3 devices, 1,000 edits, 10 runs, zero lost blocks.
- [~] 6 Control parity: see above. [x] 7 Tap test.
- [ ] 8 Performance, [ ] 9 axe/VoiceOver, [ ] 10 push on real phones, [ ] 12 owner test.
- [x] 11 Thumb test: 50 swipes over the timeline, 0 blocks moved (emulated touch, not a real thumb); press-and-hold then drag moves.

## Not ported (P-1, one line each)
- Schedule-side chore list, streak, whose turn (SCH-087/088): Chores owns it.
- Skin plan data in schedule.html and Task storage as events: belong to Skin and To-Do.
- Fixed workout pattern and "Costco/TJ's" title; the two profiles' fixed day hours; profile picker and partner copy (one shared event now).
- Panel collapse memory (SCH-024); focus session engine (Clock owns); notification loop (replaced by reminder plan, no alarm).
- Owners' Saturday swap -> alternate weeks on any day; seeded routines -> starter templates.

## Added in this round (all with tests)
- Focus pill and Focus buttons on blocks and tasks, through the Clock port: `deps.clock = {focus(), leftSec()?, startFocus(o), pauseFocus(), resumeFocus(), endFocus()}`. Without a Clock the buttons say so plainly. New bus event `focus.requested`.
- Go to a day: More menu, any date, step by day, ticking works on that day; more than 2 years away gives a plain message.
- Category editor: add, rename, recolour, own words, reset or remove; limits 12 own, 30 characters, 30 words; every change has one Undo.
- Link on a routine block: https only (`javascript:` and bare words refused); "Open link" on the block sheet.
- Notification banner (stays until dismissed or the block ends) through `deps.notify` (a `createNotify` instance): Schedule submits its reminder plan; banner has Done / 10 min / dismiss. Dev: `?banner=1`.
- No `toISOString` left in engines/schedule (uses `engines/time`). Day reads are windowed (REPORT §4): `day(today)` 86 to 61 phone ms, 926 to 13 rows read. `eventsAll()` stays for search, export and suggest (913 rows by design).
- Peek (peek-brief): `peek.js` (imports nothing, about 0.5 KB gz) draws the first screen from a copy that `widget.js` keeps in kv (`sch.peek.v1`, today only); no copy yet shows a short placeholder until the full app loads on idle. NOT yet in the budget number: `features/integration/lazy.js` (the `peeks` map and the loader the budget tool counts) is outside this task; the shell owner must wire `peek` from `features/schedule/peek.js`. Test: `features/schedule/peek.test.js`.
- Tests: engines/schedule 81/81 (5 new in `extras.test.js`). Jobs: `schedule-l.json` jobs 29-34 and `schedule-banner.json`.

## Not done
- Insights "stats" are basic. Any other checks not run are ticked [ ] above.
- Needs outside service (built client-side, toggle off): Mapbox travel (`mapsRoute`), AI replan/week plan, photo timetable. Needs native/server: push reminders and OS-level banners, OS widgets/Live Activity, Google/Outlook calendars, .ics feed URL, nightly backup, a real Clock app for focus (here a pretend one in dev).

## Questions
Data: allow `moveTo,moveStart,moveEnd,moves,skipped` on `blockDone`; `busySlots` shape. Core: add `day.shapeChanged`, `block.missed` to the bus catalogue. Server: `mapsGeocode` callable, `schedule.readTimetable` AI task. Other apps: implement `forBlock/tick`, `tasks.unplaced/fit`; Clock app to provide the `deps.clock` port. Core: add `focus.requested` to the bus catalogue. Banner decided: it stays until dismissed or the block (event) ends; no 90-minute limit (`extras.test.js`).

## Verifier round (2026-12-18, docs/reviews/schedule-verify-2026-12-18.md)
- At rest: one compact card at most (reminder, else missed blocks, else review); the review text no longer repeats "Your day". Root cause of the huge banner: Today's global `.banner{min-height:240px}` leaked into the widget; now overridden. L shows the progress bar, whole rows (the "now" row last to go), the full summary line; Wide shows each day's items that fit plus its +; Tall keeps the Tasks list. `node features/schedule/clip-check.js` FAILS on any cut row, banner, line or button, a missing progress bar, summary, now row, Wide + or Tall Tasks (ui-check itself is shared and only warns).
- Automations: names come from `title` (no "undefined"), hint lines removed; U-10 trims in Free time, empty block, timeline help, Insights subtitle. `a11y-check.js` now also opens Automations and fails on "undefined".
- Dev data links by block title. Jobs 5, 35 and 36 check the right pairs.
- Insights: `S.blocksRange` reads the 28 days once: 415 ms to 30 ms on the phone profile (hotpaths, 5 years).
- 404 in the built door: `lazy.js` PEEKS use `import(file)` with a variable path, which esbuild leaves alone, so the built door asks for `/schedule/peek.js` (404) and never shows the peek. Not in Schedule's folders: lazy.js needs literal `import('../schedule/peek.js')` calls (same for every app with a peek). The 70 ms long task is in the shared shell (Pledge shows the same).
- Press-and-hold check: runs on a fresh page and waits for `.tl-it.lifted`.
- New tests `engines/schedule/test/round6.test.js`: repeat end date inclusive (bites when `until` is made exclusive), range read equals per-day reads.

## Second verifier round (2026-12-21, docs/reviews/schedule-verify2-2026-12-21.md)
- Review card: `.scard-t` can shrink, text ellipsises and never runs under its button. `clip-check.js` now also runs at `&time=06:50` (review card, also long text) and after See, Move, and fails on text under a button, text past the card edge, or a cut time.
- Reminder card shows the time first ("12:30 Lunch with Sam"); the title is trimmed, never the time.
- SCH-066: saving a routine block whose end equals its start is refused with "needs a start and a different end time" (`validateWeek`; overnight blocks stay allowed). Job 37 and a unit test.
- Add a task or chore in 2 taps: +, type "task Renew passport" or "chore Clean the windows", Add (jobs 38, 39). An event is still +, type, Add.
- Morning review job: `tools/test/jobs/schedule-review.json` runs the page at `&time=06:50` (before any block is missed): `node tools/test/training-taps.js tools/test/jobs/schedule-review.json --page "features/schedule/dev.html?widgets=schedule:L&time=06:50" --widths 390,820,1440`. The job tool has one page per file, so it cannot live in `schedule-l.json`. When blocks are missed, the missed-blocks card comes first: See, Move, Yes is 3 taps (job 40).
- Settings: no hint lines, no sheet subtitle; Travel is hidden until the map service exists; the four always-off switches are one line "Coming later: ..." (job 41).
- Empty gap above the summary line at 390: the summary now follows the last row instead of being pushed to the bottom.
- `blocksRange` test now also ticks the last day, so a range that drops it fails (verified by breaking `r.date <= to`).

## Third verifier round (2026-12-21, docs/reviews/schedule-verify3-2026-12-21.md)
- G: a stray `+` in `sheets2.js` turned Settings' Places section into "NaN" and lost add/remove place. Fixed; job 41 now expects "Your places", `#pl-n` and the Add button. `node features/schedule/sheet-sweep.js` opens every sheet (menu items, Add, Search, missed blocks, both reviews, summary, a block, the routine editor and starters) in default, `?travel=1`, `?empty=1`, `?long=1`, `?time=06:50` and fails on "NaN", "undefined", "[object" or "null".
- H: the review card puts the question first ("Looks right? Deep work ...") and allows two lines; the missed-blocks card also allows two lines (no more 10 px cut with long names).
- SCH-069: "Edit categories" is now also in the routine block editor and "Categories" in This week (jobs 42, 43).
- Setup jobs marked `once` are real one-time setup (build a routine, pick a template, link a block, add a category, categories from the block editor) or a refusal check (job 37); every other job is at most 3 taps.

## Fourth verifier round (2026-12-21, docs/reviews/schedule-verify4-2026-12-21.md)
- SCH-067: the block editor asks "Discard changes? Keep editing / Discard" on Escape, ×, scrim, grabber and Cancel when the form has edits (no prompt when nothing changed). "Edit categories" keeps the draft; the categories sheet then shows "Back to the block". Jobs 44, 45.
- SCH-063: a Category chip row (Automatic + each category) on every block, saved as `category` and used by the engine instead of guessing from the name. Job 46, engine test 7.
- New tests in `round6.test.js`: touching blocks (one ends when the next starts) are not an overlap (bites on `<` → `<=`); a missed meal is never moved by replan through the real categories (bites on `CAN_MOVE.meal=true`); category saved and used.
- The overlap warning names the block it clashes with. Routine list rows are sorted and show duration, "· into next day", "Overlaps previous", "Ends when it starts", category and link; the day header shows blocks · planned · unplanned.
- `?travel=1` in the dev page now stubs the map call, so the sweep's travel pass really shows the Travel switch in Settings and fails if it is missing.
- Correction: the long missed-blocks card is NOT free of the 10 px warning. The title is clamped to 2 lines on purpose (ellipsis), so `ui-check` still reports a "clipped … 336>326" ellipsis warning on `&long=1`; `clip-check.js` (no text under a button, none past the edge, time never cut) passes. Earlier "fixed" wording was wrong.

### Control-by-control: original `apps/schedule.html` vs the widget
Routine editor
| Original control | Now |
|---|---|
| Day tabs | Day chips in Routine (switching day with unsaved edits is not guarded: edits are per block, saved on Save block) |
| Day bar: blocks, planned, unplanned | Day header line |
| Copy to… days | Routine → Copy day to other days (Copy to chips) |
| + Add block | Add a block |
| Start / End time | Time fields in block editor |
| Meta flags (duration, into next day, Overlaps previous, Ends when it starts) | Row meta + warning naming the block |
| Activity | Name field |
| Auto category badge | Category chips (Automatic default) |
| Link button, app, custom URL | Links to chips + URL field |
| ✕ delete | Delete (with undo) |
| Save routine / Cancel / Unsaved changes | Save block / Cancel / Discard changes? prompt |
| Escape / overlay asks | Same prompt |
Week view
| Original control | Now |
|---|---|
| Per-day events, blocks, ticks | This week list, tick on blocks |
| Category filter chips | Categories → Show all / per category |
| + Add to {day} | Add (day picker) |
| List / Grid toggle | List / Grid in This week |
| Click event to edit; click block to tick | Event opens its edit form; a block opens the block sheet with Mark block done |
| Auto blocks toggles (workout, grocery) | In Automations (P-1 / AUT-019, 020) |
| Untimed tasks and chores per day | Owned by To-Do and Chores (P-1) |
| Grid: click or drag on empty space adds an event (SCH-104) | Tap or drag on empty grid space: Add opens with that day and the start time (15-minute steps; the drag end is not used, as before) |
| Grid: click an event to edit | Tap the event in the grid: its edit form (a block opens the block sheet) |
- Found by the sweep: once the person turned Travel off, the Travel switch vanished (it was hidden when the person's own switch was off), so it could never be turned back on. `travel.serviceOn()` now tells whether the map service itself is on; the switch shows whenever it is. Engine test added.
- The discard prompt is caught on ×, scrim and Escape (capture listeners) and shows inside the sheet; drag-down falls back to the plain "Discard changes?" dialog.

## Fifth verifier round (2026-12-21, docs/reviews/schedule-verify5-2026-12-21.md)
- L: schedule sheet footers wrap, and a button is never narrower than its words. Checked by `clip-check.js` (block editor, discard prompt, categories with a draft, task editor; normal and Larger text) and by the `{noclip: selector}` job step (jobs 44, 45, 47).
- K, SCH-085: tap a task's name (Your day, a block, the Tall Tasks list) to edit, move or delete it, each with Undo, through the To-Do port (`todo.get`, `todo.edit`, `todo.remove`; `features/integration`). A task due on a later day is no longer listed under today's block.
- M, SCH-104: empty grid space opens Add with day and time; events in the grid open their edit form.
- Edit categories then × (or Escape, scrim) asks "Discard changes?" before the parked block draft is lost (job 47).

### Task panel: original against the widget
| Original control | Now |
|---|---|
| Tick | Tick on the task row |
| Focus | Focus on the task row (block sheet, Your day) |
| Edit (title, due date, time, priority, estimate, notes) | Tap the task name: same fields |
| Share with partner (in the edit form) | "Lists and sharing in To-Do" (owned by To-Do) |
| Move to the next day | "Move to tomorrow", or pick any of the 7 days |
| Delete | Delete (Undo) |

## Launch round 2026-12-22
- **Laptop pages** (design/laptop-pages-a.html): `laptop.js` + `features/pages-a.{js,css}`; routes `#schedule-today|week|routine|insights`; the phone keeps the widget. Not built: the Mine / partner switch in the header (switching person is the sidebar's). Check: `node features/budget/laptop-check.js`.
- **More** menu: Calendars (Google and Outlook sync through the Calendar engine; needs the server keys), Plan my tasks (`engines/schedule/autoplan.js`, one Undo), Reminders (queued for today and tomorrow when Schedule is opened; quiet hours 22:30 to 07:00).
- Synced all-day events are not shown in Schedule. Live Activities and widgets: see `native/ios/README.md`.
