# To-Do and Up next: fresh verifier review, 2026-12-18

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = todo. Code under review: `features/todo/`, `engines/todo/` as of `042ee32` (no To-Do commits since). Approved mockups: `design/widgets/todo.html`, `design/widgets/upnext.html`.
Evidence is in `/home/claude/work/review/todo/` on the review machine: remote run folders `todo-v*-*/` (logs and `shots/`), probe scripts in `scripts/`, `rules-check.txt`, and crops (`crop-banner-*.png`, `sheet390.png`, `week.png`). All layout checks ran on GitHub with the real Inter font. No app code changed. Nothing committed. The temporary probe files (`tools/test/tmp-todo-*.js`) were only in the remote snapshots, and I deleted them from the tree afterwards.

## Verdict: FAIL

The engine is solid. Tests pass, my two breaks were caught, Undo works for every write, and there is no injection. Every ui-check run passes in 3 looks × 390/820/1440 × Larger text, light and dark, with 0 low contrast. 9 of 10 random features are proven by clicks, and the 10th (TODO-093) is proven by the Notes job file. It fails on look and words. The morning card is not in the approved mockup: its buttons overlap, and it pushes the phone L widget down to one task. Settings has a hint line under every option (U-10). Toasts show raw dates like `2026-12-18`.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **The morning card ("4 today. 1 is overdue. Move it to today?") is not in the approved mockup, and on the phone it pushes the L widget down to 1 task.** The mockup's L (`TD.L`, `design/widgets/todo.html:1125`) is add field, tabs, 2 rows, footer. Built at 390: the card, then **1 of 4 tasks**, then about 60 px of empty space above "2 done today". The same happens in every tab (Upcoming and Week show 1 row too). The one blocked task ("Pack for the trip") cannot be reached from L on a phone, only through Search (3 taps to unlink, where the mockup says 2). `todo-ten.md:68` asks for a digest-card mockup first. None exists in `design/`. | `todo-v-parity-*/shots/L-start-390.png` vs `todo-v2-p4-*/shots/v2-mock-dev-390.png` (mockup L: 2 rows, no card); `week.png`; `todo-v2-p3` log: "on Upcoming visible? false … taps 3" | Draw the card in the mockup and get an OK (CLAUDE.md: mockup before any layout change). Until then: on L at phone size, make the card one line ("1 overdue · To today ›") and let `fit.js` count the card's real height, so 2 rows show as in the mockup. |
| 2 | **The morning card's buttons overlap each other.** Each button has a computed `margin-left: -12px` inside `.dcard .chips` (gap 6 px), so "To today" (x 65–152) covers "Spread" (x 146–222), which covers "Pick day" (x 216–303). The pills visibly overlap at 390, 820 and 1440, in all looks, light and dark. ui-check's overlap rule does not catch overlapping sibling buttons. The card's title is also clipped by 2 px on Wide (ui-check warn "clipped 4 today. 1 is overdue… 440>438", every look). | `crop-banner-1440.png`, `crop-banner-390.png`; rects in `todo-v2-p4-*/1.log` ("banner buttons"); `todo-v-wt-*/1.log` warnings | `features/todo/todo.css` after line 196: `.dcard .chips .btn{margin:0}`, and let the title wrap on W (`min-width:0` on `.notice-text`). |
| 3 | **U-10: hint lines under options, and paragraphs.** To-Do settings has a line under **every** automation ("Makes a "Pay" task with a reminder; it ticks itself when the bill is paid." 15 words, and so on, 8+ rows). It also has a line under every outside service (6 rows, up to 20 words: "Task titles are sent to the server to answer. Names are not sent. You always confirm…"). Share a list has a 54-word paragraph ("They will see "this list" and everything in it. They can add, change, tick and delete…") and a 22-word one with jargon ("The server keeps who can do what."). Paste a list has a 16-word note. Pledge failed on the same rule in round 1 and fixed it with no hint lines. | `todo-v-words-*/3.log` (settings with keys: 8 long lines, 6 hint lines), `1.log` (share, capture); `shots/sheet-settings-1440.png` | Drop the `<small>` lines in `sheets2.js:74` (services) and in the automation rows. Put the why behind one info tap per section. Make the share preview one line ("Sam can add, tick and change tasks in this list.") with the rest behind "What can they see?". |
| 4 | **Toasts show raw ISO dates.** Adding "Call Sam friday 6pm" gives the toast `Added "Call Sam" · 2026-12-18 18:00`. Moving to a picked day gives `Moved to 2026-12-20: Call the dentist`. Only today and tomorrow get words. | `todo-v2-p4-*/1.log` ("WORDS add toast"); `todo-v2-xss-*/1.log` ("UNDO move … msg=Moved to 2026-12-20"); code `engines/todo/engine.js:136` (`msgDate`), `:155` (`move`), `engine-auto.js:61` | Format with the date helper the rows already use ("Fri 18 Dec, 18:00"), in `msgDate`, `move` and `engine-auto.js:61`. |

Minor craft notes (U-9, not counted as fails): on Up next S the clock icon touches "Schedule" with no gap (`sheet390.png`, last tile; the mockup has a space). On Up next L, "12:30 · Diet ·" ends its line on a dot before the wrap to "Chicken rice bowl, 640 kcal".

## Passed (with evidence)

**1. Parity: 10 seeded-random ids** (Python `random.seed(20261218)`, sampled from the 60 rows of `docs/features/home-map-todo.md`), with real pointer clicks at 390 and 1440 (`todo-v-parity-*/1.log`, `2.log`, plus `todo-v2-p4`):
- PASS: **TODO-001**. P-1 line ("first-open picker is gone; people come from the household"). The dev page opens straight on the list with no picker, and the row menu names the partner from `people()` ("Give to Sam").
- PASS: **TODO-003**. Theme follows the Hub. `data-theme=dark` turns the widget from rgb(255,255,255)/ink rgb(23,25,29) to rgb(23,24,26)/rgb(242,242,242) (`p003-*.png`).
- PASS: **TODO-026**. A blocked tick is dashed ("Waiting, explain: Pack for the trip"). Tapping it leaves the task open with the toast "Waiting on "Book flights for March". Finish it first, or unlink it in the task." (Tall 1440 and Search 390). Order: overdue, then today by time/priority, then later days (Tall row order in `todo-v2-p4` log).
- PASS: **TODO-027**. A task starting on 2026-12-20 is not in `view('today')` or on the widget, and a task starting today is.
- PASS: **TODO-045**. Task sheet › Steps: add "Verifier step one", tick it, delete it.
- PASS: **TODO-049**. Task sheet › Focus 25 min gives the bar "25:00 Focus · Pay the water bill". Pause shows "24:59 Paused". End gives the toast "Focus ended after 1 min … Undo" and the bar goes away.
- PASS: **TODO-063**. Right-click and the "…" menu › Give to Sam gives "Given to Sam: Pay the water bill · Undo", and the row shows "S Given to Sam" (`p063-given-390.png`). Undo takes it back. Tall "take back" passes in ui-check.
- PASS: **TODO-093** (home: Notes widget). Notes job file at 390 and 1440: "delete a list, with Undo" and "restore a deleted list (search, Deleted, Restore)" pass (`todo-v2-notes-*`). The same run shows 13 of 26 Notes L item jobs timing out. That is the Notes app, not To-Do: see "Could not test".
- PASS: **TODO-101**. `reminders.plan` for an 18:00 task gives `due` at 17:50 and `overdue` at 18:30 in the person's zone, plus the 07:30 digest.
- PASS: **TODO-102**. Two ticks in a row show one toast at a time.
- 0 JS errors in every probe and every ui-check run.

**2. Correctness**
- Golden and unit tests: `node --test engines/todo/test/*.test.js`: **67 pass, 0 fail** (10 s).
- Own breaks, both caught and restored (`cmp` identical, `git diff engines/todo` empty):
  - `repeat.js` weekdays `while (isWeekend(d))` → `if`: 3 fail (comparators, the repeat golden in 4 zones, tick-spawns-next).
  - `logic.js` score priority weight `* 14` → `* 13`: 3 fail (comparators, showDue/score vs live, sortItems vs live).
- Core jobs with real clicks: all job files pass in every ui-check run (L 27, M 3, S 2, Wide 4, Tall 8, Up next L 9 / M 2 / S 2). The job files declare at most 2 taps for daily jobs and at most 3 for the rest. I counted the clicks in each job and they match, except "Tall: take back", which has 2 setup clicks plus 2 counted. The jobs without a job file I did by hand (`todo-v-jobs-*`): pending/all/done views (2 taps each), edit title (1 tap + typing), tag filter (2), attach to a Schedule block (2), reschedule overdue (2), bulk move and bulk delete on Tall (4 each, with Undo toasts), dependency unlink (2 on Tall; 3 on phone, see fail 1).
- Undo: tick, move, give, delete, add and bulk complete each change the data, and Undo restores it exactly (`todo-v2-xss-*/1.log`). Snooze's Undo runs too, but snooze keeps its state outside the fields I compared, so I only checked that nothing else changed.

**3. Look**
- ui-check, remote, real fonts, 3 looks × 390/820/1440 × normal and Larger. **Light:** To-Do L (27 jobs), M, S, Up next L, M, S: PASS. Wide and Tall at 820/1440: PASS. **Dark:** L, M, S, Up next L and M, Wide, Tall: PASS. **Long content** (`long=1&many=1`: L, M, S, Up next L, Wide; `empty=1` L): PASS. The only warnings are the 2-line title ellipsis (as the mockup draws it), 1 px "widget clipped 388>388" lines, and the morning-card clip in fail 2.
- `tools/test/contrast.js`: 0 low on L 390 (16 checked), L 1440 (21), Up next L 390 (25), dark L 390 (16), dark Wide 1440 (43).
- Text ≥ 13 px and targets ≥ 44 px: text13 and targets PASS in every run. My sheet probe found 0 lines under 13 px in 12 sheets × 5 states.
- Against the mockup: S, M, Up next S/M/L, Wide, Tall and the task sheet match the mockup's layout and controls (`sheet390.png`, `built-todo-W-1440.png` vs `v2-mock-dev-1440.png`). L does not (fail 1).

**4. Words:** row menu, task sheet, date sheet, blocked message, empty states and toasts with words are plain and short. Exceptions: fails 3 and 4.

**5. Privacy and security**
- No emails, keys or money/health data in To-Do files. The golden tests (`engines/todo/test/live.js:15`, `golden-parse.test.js`) contain the two owners' first names, because the live parser being compared uses them. The names are already in CLAUDE.md, and `rc-privacy` (P-9) does not flag them. I note it so the lead can decide.
- No `fetch` or third-party API in the client. AI, voice, maps, storage, email-in and push all go through the one `call()` port to the server (`engines/todo/adapters.js`). Settings switches stay off without `adapters.status`.
- Kinds: `tasks` UH/S, `reminders` never-shareable, and the nightly copy goes to `settings/todoBackup` (never-shareable, `firestore.rules:82`).
- XSS probe: a title, notes, tag and `javascript:` link full of markup were rendered in the row, the task sheet and search: no script ran, no element was injected (`todo-v2-xss-*/1.log`). The link is a plain input, never a clickable `href`.

**6. Speed**
- `node tools/release/build.js` (remote): `todo (peek) | todo, upnext | view 1.1 | engine 0.0 | CSS 3.7 | total 4.8 KB` (budget 8 KB).
- `tools/perf/hotpaths.js --only todo` (5 years, 14,608 tasks): every call ≤ 3 ms phone-scaled. `load()` is 44 ms, but it returns **728 rows on open** (flagged READS: the open tasks plus 90 days of done). Whether that meets "3–5 reads on open" depends on Firestore index Question 2 and the device cache. I leave it to the lead and do not count it as a fail.
- Door profile, remote, shipped door (`--root dist --query seed=0`, slow 4G, CPU 4x, median of 3; `todo-v2-perf2-*/2.log`):
  - **todo: ready cold 1.00 s, warm 0.14 s**, first widget 1.60 s, 0 errors.
  - Bytes: 186 KB gz (over the 80 KB budget). Pledge (185) and Chores (196) are about the same on the same run, so the extra is the shared shell, as in the Pledge review.
  - 1 long task, 53 ms (just over 50).
  - With the dev tree and its sample data (`3.log`), both To-Do and Pledge never report ready ("-"). That looks like the profiler's sample-data path, not To-Do.
  - The build's FAIL lines in that run are Water and Chores, not To-Do.
  - The `--jobs` tap-latency profile did not finish within the review (`todo-v2-perf-*`, still running after 50 min).

**7. rules-check** (`node tools/check/rules-check.js`, whole repo: 6 PASS, 4 WARN, 2 SKIP, 11 FAIL; `rules-check.txt`). No FAIL line names a file in `features/todo/` or `engines/todo/`. In the full lists (`--verbose` per check):
- K-5: 14 `innerHTML` writes in `features/todo/{ui,widget,acts,pages}.js`. They are template strings built with `esc()`, and the probe above found no injection.
- U-2: 20 hand-written values (`todo.css` 8, `sheets.js` 7, `sheets2.js` 5).
- C-1: 22 duplicate helper names (for example `addMonths`, `dayLabel` in `engines/todo/dates.js` against the old `assets/todo-core.js`).
- A-2, D-2, K-2, K-6: 0 To-Do files.
- P-1: 0 To-Do ids lost (the 2 lost are CLK-001/002).
- Q-1: 1500/1501. The one failure is "Skin (private) has no peek" in `features/integration/round5.test.js`, not To-Do.
- Lines naming To-Do are only about the old `apps/todo.html` (size, Firestore calls).

## Could not test

- **Who ticked it** (core job 13, second half): the row text exists (`features/todo/views.js:13`, "Sam ticked it at …"), but I could not make a partner tick show up on the dev page. A direct store write did not reach the widget. Not proven either way.
- Real Firestore: rules for the To-Do kinds against the emulator (not run this round), and sync between two real accounts. Circles, buddy and group lists exist only against the pretend server.
- Push, AI, voice, maps, storage and email-in on the real `functions/` (only `?keys=1` on the pretend server). The import readers were not checked against real Todoist/TickTick/Things/Reminders exports. Offline on a real phone. Location reminders, OS widgets and watch (native, listed).
- `buttons.js` was not run for To-Do (it has fixed pages). `taps.js` covers only the Today and Diet doors.
- The Must/Should list of `todo-ten.md` was not checked item by item. I covered the core jobs and the 10 random ids.
- The Notes L job file times out on 13 of 26 item jobs at HEAD (tick, add item, delete item…, `todo-v2-notes-*/1.log`). That is outside To-Do, and the Notes verifier should look at it.
- Tooling: the ui-check overlap rule missed fail 2 (overlapping sibling buttons), and `tools/test/lib/jobs.js` does not enforce the `taps` count (it is only declared). During this review, parallel `submit.js` calls shared `.ci/request.json`, which mixed up requests. The lead fixed it mid-review, and I re-ran the affected runs one at a time and checked each request name.
- Both owners using it, and re-rating.
