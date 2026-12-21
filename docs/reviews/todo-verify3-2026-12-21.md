# To-Do and Up next: third fresh verifier review, 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this or do its fixes. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = todo. Code under review: HEAD `7573930` (To-Do fix round 2). Approved mockups: `design/widgets/todo.html` (now draws the ring and the streak pill) and `design/widgets/upnext.html`.

Where the evidence is (review machine):
- `/home/claude/work/review/todo/v4/`: screenshots, `local.log`, `parity.log`.
- `/home/claude/work/review/todo/rules-check4.txt`.
- GitHub runs `tdv4-*`, listed in `runs.txt`, with logs and shots in `/tmp/ci/tdv4-*/`.

All layout numbers below come from GitHub with the real Inter font. The local runs went through `tools/ci/lock.sh` and checked behaviour only. No app code changed and nothing was committed. My probes are kept in `work/review/todo/scripts/tmp-todo-v4*.js` and were deleted from `tools/test/`.

Note: the GitHub snapshots include other builders' uncommitted changes in the shared tree (`core/ui/size.js`, `features/app.js`, budget, pledge). None of them is a To-Do file.

## Verdict: FAIL (2, both parity)

Both fails from verify 2 are fixed. The ring and the streak are built, match the mockup, and pass in light, dark, Larger text and every width. The Settings info buttons work by tap.

My seeded sample (`random.seed(20261224)`) found two older parity gaps that earlier reviews did not sample: drag to reorder (TODO-052) and bulk move to a list (TODO-073). Each has a home row and no P-1 line, and neither is built. Everything else passes.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **TODO-052: drag to reorder is gone, and so is "Move to list" in the row menu.** No P-1 line. Its home is "row menu: Move to list; drag within the list on laptop" (`home-map-todo.md:40`). The live app saves a hand-made order with drag (`apps/todo.html:2469-2490`, `t.order = i`). In the new app the row menu has Today, Tomorrow, Pick a date…, Snooze 1 hour, Give to Sam, Select…, Can't do it…, Details… and Delete, with no list item. A real mouse drag of row 1 onto row 3 at 1440 changes nothing. There are 0 `[draggable]` rows, and the engine has no order field. One task can still change list in 2 taps (row › List chip "Work"; the engine then shows list = Work). | `v4/parity.log` (052 lines; GitHub `tdv4-probe/5.log`) | Ask Bhargav. Either add "Move to list…" to the row menu (`menus.js:12`, which `engine.bulk('list')` or `put` can already do) and a P-1 line "drag to reorder dropped: rows sort by day, priority and time", **or** build the reorder (mockup first, no up/down arrows). |
| 2 | **TODO-073: bulk "Move to…" can no longer pick a list.** No P-1 line. The live bulk Move opens a list picker (`apps/todo.html:3352-3370`). On Tall, by real clicks (More, Select, 2 tasks, Move), the menu is "Move 2 tasks to: Today / Tomorrow / Pick a date… / Someday". `engine.bulk('list', …)` exists and is tested, but no control calls it. | `v4/parity.log` ("bulk Move menu"); `features/todo/menus.js:22` | Add one menu group "To a list" with the lists (`td.bulk.list\|T\|<id>` → `engine.bulk('list', sel, id)`), or add a P-1 line once Bhargav OKs it. |

Minor craft notes (U-9, not counted as fails):
- **Time formats are mixed.** The parse preview chip says "6:00 PM" and the toast says "6 pm". Rows say "By 12:00" and "Thursday 14:00". The date sheet chips are "9:00 / 12:00 / 18:00 / 20:00". Settings says "Quiet hours 22:00 to 07:00", "Morning summary at 07:30" and "At 20:00…". The toasts were fixed to 12-hour times, so the rest now reads differently.
- **Some info lines run long.** They are short-ish, but the service lines all add "Off until the server has its key.", which brings them to 13–19 words (storage: 19). "Server has its key" is jargon for Bhargav and Anusha. "Not set up yet." would do.
- **The Settings service rows are crowded at 390.** The 44 px info button pushes labels to 3 lines ("“Leave at” times for tasks with a place"). The info icon is the app's red, so it can read as a warning (`/tmp/ci/tdv4-probe-*/shots/settings-390-light.png`).
- **The service row is no longer a `<label>`.** Tapping its words no longer flips the switch. All six are disabled in dev, so this is not visible today. The "How it works" and "Reminders" rows still toggle on a tap of their words (checked).
- **Search puts focus on the sheet title.** After the Search icon, focus is on the title (H3), not the field. Search › type › result is 3 taps, not 2.
- **Bulk move costs 4 taps plus one per task** (More or long-press, Select, then the tasks, then Move, then Tomorrow). This is the core job #17 path. It is listed here and not counted, because the count grows with each task picked.
- **W, T and M have no ring and no pill.** That matches the mockup and the home ("S ring; L pill").

## The verify-2 fails, re-checked

| Verify-2 fail | Now | Evidence |
|---|---|---|
| 1. Raw dates in toasts for moves of several tasks | **Fixed.** Morning card › … › Pick a day… › Thu gives "Moved 1 task to Thu 17 Dec · Undo" (L 390 and T 1440). Tall › Select all › Move › Pick a date… › Thu gives "Moved 13 tasks to Thu 17 Dec · Undo". Tall Move › Tomorrow gives "Moved 2 tasks to tomorrow". The new sweep test (`friendly.test.js`, "no toast anywhere shows a raw ISO date or a 24-hour time") bites: my break below fails it. | `v4/local.log` (TOAST lines), `v4/tall-bulk-toast.png` |
| 2. TODO-004 ring and streak pill had no home | **Fixed.** See below. | |

**TODO-004, by real clicks.** GitHub, 3 widths, light and dark, normal and Larger (`tdv4-probe` 1.log and 2.log):

- **S ring:**
  - A 36×36 ring sits next to "4 left today", labelled "2 of 6 done today".
  - A real tick moves it to "3 of 6", "3 left" (dash 33.5 → 50.3 of 100.5). Undo brings back "2 of 6".
  - Ticking everything gives a full ring (100.5/100.5) with "0 left today · All done", which is the completion message.
  - Fill against the card: 5.68:1 light and 5.54:1 dark. Track: 3.06:1 light and 4.53:1 dark. Both are at least 3:1 for a graphic.
- **L pill:**
  - "4 day streak" with a flame icon shows at every width, in both themes and in Larger text (fit `xr-on`; 117×30 px, Larger 122×30).
  - Text is 13 px, 13.8 px in Larger. Contrast is 4.93:1 light and 4.80:1 dark.
  - It is not clipped (scrollWidth = clientWidth). L still shows 2 rows and the footer at 390 and 820, and 3 rows at 1440.
  - The number is `engine.stats().streak` (4 from the made-up sample, tasks done on −1/−2/−3 and today). It is hidden under 2 days.
- **Mockup:** it draws the same ring ("2 of 6 done today") and pill ("4 day streak") in the same places. Built L and S look like the mockup (`v4/L-light-390.png`, `S-dark-390.png`, `shots/L-dark-390-lg.png`).
- **Wide and Tall, dark:** they draw well, with no pill and no ring, as in the mockup (`shots/W-dark-1440.png`, `T-dark-1440.png`).
- **Checks:** `contrast.js` S 390 light and dark: 0 low. 0 JS errors.

**The Settings info buttons, by tap.** 390 and 1440, light and dark, local and GitHub:

- There are 21 info buttons: 15 automations and 6 services. Each is 44×44 and named "About …".
- Each tap shows one line (`role="note"`, 13 px, `aria-expanded=true`). A second tap hides it (0 notes left). None sits outside the sheet.
- The first line is 3 taps away: More, To-Do settings…, then ⓘ.
- 0 JS errors.

## Full check

**1. Parity.** I took 10 ids from the 60 in `home-map-todo.md` with `random.seed(20261224)` and checked them with real clicks (`v4/parity.log`, GitHub `tdv4-probe/5.log`):

- FAIL: **TODO-052**. See fail 1. **TODO-073** was found while checking it. See fail 2.
- PASS: **TODO-011**. Typing "Call Sam friday 6pm" shows the chips "Friday" and "6:00 PM" under the field (`v4/p011.png`).
- PASS: **TODO-026**. In Week, the blocked task is marked (1 lock tick, "Waiting on …"). The row order is the engine's `view('week')` order.
- PASS: **TODO-041**. Row › title field › "Pay the water bill now" › Done. The row shows the new title.
- PASS: **TODO-046**. In task 2, "Do this after…" › task 1 gives "Order: Pay the water bill now · Do this first · Unlink". In task 1, "Do this after…" › task 2 is refused with "That would make a loop: "Call the dentist" already waits on this task." Unlink removes the link.
- PASS: **TODO-060**. Settings › Lists and filters › "New list" Garden › Enter. The lists become Home, Errands, Work, Travel, Garden.
- PASS: **TODO-070**. Search icon › type "dentist" shows "Open 1 · Call the dentist". Tapping it opens the task ("Back to search"). See the focus note.
- PASS (engine): **TODO-101**. The `units.test.js` reminders test passes (due-soon and overdue kinds, quiet hours, lead by priority). Real push was not tested.
- Partly checked: **TODO-091** (Notes app). The Formatting toolbar code has Bold, Italic, Underline, Bulleted, Numbered and Font (`features/notes/sheets.js:36-37`). My clicks did not make a text note in the Notes dev page, so I did not see it working. This belongs to the Notes review.
- Not testable here: **TODO-002** (back to the Hub; UI shell). The dev page has no shell. "Open To-Do" is in the More menu.

**2. Correctness**
- `node --test engines/todo/test/*.test.js`: **70 pass, 0 fail**.
- My breaks (new ones, not from earlier reviews). Both were caught and then restored, and `git diff engines/todo` is empty:
  - `stats.js` streak starting a day early (`on[today] ? addDays(today,-1)`): 1 fail ("the streak reaches back").
  - `engine.js:171` bulk move back to the raw `arg`: 2 fails (bulk test, toast sweep).
- No test covers the UI side of the ring and the pill, or the `streak >= 2` rule. My probe is the only check of those.
- Core jobs, **taps counted by me with real clicks**, 0 JS errors:

  | Job | Taps |
  |---|---|
  | Tick (S) | 1 |
  | Undo | 1 |
  | Morning card to today | 1 |
  | Morning card, Pick a day | 3 |
  | Change a task's list | 2 |
  | Link or unlink in the task sheet | 2 |
  | Settings info line | 3 |
  | Bulk move (4, plus 1 per task) | see note |

  The job files on GitHub pass every look × width × text size, light and dark: L (29 jobs), M, S, Wide, Tall and Up next L.

**3. Look** (GitHub, Inter)
- ui-check, 3 looks × 390/820/1440 × normal and Larger. **Light and dark: all PASS**:
  - To-Do L (`tdv4-l`, `tdv4-ld`; about 21 min each).
  - M and S (`tdv4-ms`).
  - Wide and Tall at 820/1440 (`tdv4-wt`).
  - Up next L (`tdv4-long` #6, #7).
- **Long content** (`long=1&many=1`) passes on L, S, dark L and W. `empty=1` on L passes.
- The only warnings are the known ones: the 2-line title ellipsis, and the 1 px "widget clipped" or `.wtabs` note on W and T.
- `overlap-check.js`: full run **PASS**.
- `contrast.js`: **0 low** on all of these:
  - L 390: 19 checked
  - L 1440: 20
  - dark L 390: 19
  - S 390: 6
  - dark S 390: 6
  - dark W 1440: 41
  - dark T 1440: 51
- text13 and targets PASS in every run.

**4. Words (U-10):** "4 day streak", "2 of 6 done today", "About …" and the toasts are plain. Exceptions are in the minor notes: mixed time formats, and "server has its key".

**5. Privacy and security:**
- The new sample tasks and the mockup's streak (4) are made up.
- There are no emails, keys, or money or health data in the changed files.
- `info()` and `infoLine()` escape their text.
- There is no new `fetch`, and the paid calls still go through `adapters.js`.

**6. Speed:** `node tools/release/build.js` on GitHub gives `todo (peek) | todo, upnext | 1.2 | 0.0 | 3.8 | 5.0 KB` (budget 8; it was 4.8 before). The new `stats()` call in `viewOf` runs on each redraw. I did not time it with 5 years of data (`settleStreak` reads older months on demand).

**7. rules-check** (`rules-check4.txt`, whole repo): 7 PASS, 5 WARN, 2 SKIP, 9 FAIL.
- **No FAIL line names a file in `features/todo/` or `engines/todo/`.** The first hits for P-9, A-2 and K-5 are the old `apps/todo.html` or other apps.
- P-1 reads "1226 feature ids, 1226 home rows; 0 lost, 5 UNHOMED". As noted on verify 2, P-1 counts home rows, not built controls. That is why TODO-052 and TODO-073 pass it.

## Could not test

- Two real accounts, partner ticks, real Firestore rules and sync.
- Real push, AI, voice, maps, storage and email-in. Native items.
- TODO-002 back to the Hub inside the real Hub shell.
- TODO-091 by clicks (see above).
- `stats()` cost over 5 years of done tasks. The door profile, `taps.js` and `buttons.js` were not run.
- The Must list in `todo-ten.md` item by item (core jobs and 10 ids only).
