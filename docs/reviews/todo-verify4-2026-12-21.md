# To-Do and Up next: fourth fresh verifier review, 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this or do its fixes. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = todo. Code under review: HEAD `bd0b270` (To-Do fix round 3). Mockups: `design/widgets/todo.html` (now draws the drag handle) and `design/widgets/upnext.html`.

Evidence (review machine):
- `/home/claude/work/review/todo/v5/` holds the screenshots.
- Local logs: `v5-local.log` (drag, lists, ids, Settings) and `v5-12h.log` (12-hour sweep). `v5-notes.log` covers TODO-090 and TODO-095.
- `rules-check5.txt`.
- GitHub runs `tdv5-*` are listed in `runs.txt`. Their logs are in `/tmp/ci/tdv5-*/`.

All layout numbers come from GitHub. Local runs went through `tools/ci/lock.sh`. I changed no app code and committed nothing. My probes are in `work/review/todo/scripts/tmp-todo-v5*.js`, and I removed them from `tools/test/`.

## Verdict: FAIL (1, small)

Both verify-3 fails are fixed and proven with real input. Everything else passes, apart from one 12-hour gap: done times still show in 24-hour form.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **In 12-hour mode, done rows still show 24-hour times.** The row says "Done at 15:49", or "Sam ticked it at 15:49". The commit says there is one time format everywhere, and I found every other place in 12-hour form. | The page was mounted with `hour24: () => false`, the way the door hands it in. L Done view: "Done at 15:49" (`v5-12h.log`). Source: `features/todo/model.js:20` `hhmm()` builds `h:mm` and ignores `hour24`; it is used at `model.js:29` (`at:`) and shown at `features/todo/views.js:16`. | Make `hhmm` return `timeShort(h + ':' + mm)` from `engines/todo/dates.js`. Add one case to the toast and time sweep test. |

Process point for the lead (not a verifier fail): every open row now has a drag handle, which is a visible layout change. I found no OK from Bhargav for the handle in SIGNOFF, DECISIONS or MEMORY. The mockup was updated in the same commit. The fix restores a feature the original app had (TODO-052), so it may count as "restore intended behaviour". If it does not, Bhargav needs to OK `design/widgets/todo.html`.

Minor craft notes (U-9, not counted):
- **The service info icons in Settings are still red.** At 390, the six "Outside services" rows still use the app's red ⓘ next to greyed, disabled switches, so they can read as warnings. The rows sit tight: 2–3-line labels with little gap (`v5/settings-390-4.png`). The automation rows above them now use a quiet grey ⓘ and look clean.
- **The bulk move to a list costs 4 taps plus 1 per task.** On Tall, 2 tasks took 5 taps: row ⋯, Select…, the second task, Move, Errands. This is the same cost as bulk move by date.
- **A new task can land out of sight on L at 390.** "Water the plants today" was added (toast plus engine), but L at 390 shows only 2 rows, so it was not one of them. Hand-ordered tasks also stay above new ones, which matches the engine rule.

## Verify-3 fails, re-checked with real input

| Verify-3 fail | Now | Evidence |
|---|---|---|
| 1. TODO-052: no drag to reorder, no "Move to list" | **Fixed** | See below |
| 2. TODO-073: bulk Move had no list picker | **Fixed** | See below |

**Drag, 390, real touch** (CDP `touchStart`/`touchMove`/`touchEnd` on the handle; my own probe, not the builder's):
- L shows 2 handles, each 44×44. Dragging row 1 down below row 2 gives ["Call the dentist", "Pay the water bill"] and the toast "Order saved · Undo".
- The engine saves `hand` 1..4.
- Dragging row 2 up swaps them. Undo puts the order back.
- A tap on the handle without moving opens the row menu. The menu now includes Move up, Move down and Move to list…. Escape closes it.
- 0 JS errors.
- After a reload the order is back to the default. This is expected: the dev page uses `memoryKv`. The engine test `order.test.js` covers the saved order.

**Drag, 1440, real mouse:**
- L: dragging row 1 onto row 3 gives "Call the dentist, Reply to Sam…, Pay the water bill" and "Order saved".
- Tall: dragging row 2 (Today group) down two places moves "Call the dentist" below "Pick up the dry cleaning". The overdue row, alone in its group, stays put.
- The builder's `drag-check.js` also passes on GitHub (`tdv5-ov` #2: 17 PASS, handle 44×44).

**Move to list, 390:** row ⋯, Move to list…, Work. That is **3 taps**, counted by me. The list is No list, Home, Errands, Work, Travel. The toast says "Moved to Work: Pay the water bill · Undo", and the engine confirms the list is Work. Undo brings the old list back.

**Bulk "To a list", Tall 1440:** row ⋯, Select…, a second task, Move. The menu is Today / Tomorrow / Pick a date… / Someday, then **To a list**: Home / Errands / Work / Travel. Picking Errands gives "Moved 2 tasks to Errands · Undo". The selection bar now reads "Complete · Tomorrow · Move · Delete" (`v5/B-T-1440-bulklist.png`).

## Full check

**1. Parity.** I picked 10 new ids that no earlier review sampled (`random.seed(20261225)` over the 60 rows of `home-map-todo.md`, with the 28 ids already sampled left out). Each was checked with real clicks:

| Id | Result |
|---|---|
| TODO-013 add into the filtered list | PASS: filter Work, type "Send the report", Enter. The toast says "Added…" and the engine shows the list as Work. |
| TODO-021 week grouped by day | PASS: the Week tab draws its rows (`v5/021-week-390.png`). Tall has the full week (ui-check jobs). |
| TODO-040 tick / untick, blocked refusal | PASS for tick: "Done: Pay the water bill · Undo", and Undo sets it not done. Not checked in this pass: the blocked refusal, because no blocked row was in view. Verify-3 saw it ("Waiting on …"), and the code is at `acts.js:13-14`. |
| TODO-042 row chips | PASS: "Do this first · Yesterday" (overdue style) and "By 12:00 · Home" (the "by" deadline and the list). |
| TODO-077 Tools in the header menu | PASS: the menu has Select tasks…, Templates…, Search, Paste or say a list…, Board…, Insights, Share…, Recently deleted, Import and export…, Settings and Open To-Do. The Templates sheet opens with "Weekly reset · Add". |
| TODO-078 view bar becomes the tab row | PASS: Today / Upcoming / Week / More all switch the view with 1 tap. |
| TODO-090 quick jot (Notes widget) | PASS for jot: "[ ] Trip" plus Enter made a new list, which shows in All notes as "Trip · No items yet". Not seen: the choice of colour, and a plain jot line in view (it was added to Packing, past the fold). This belongs to the Notes review. |
| TODO-095 View all / Recently deleted (Notes) | PASS: Notes ⋯, All notes and lists. The sheet has Lists, Archive 1 and Deleted 1. |
| TODO-100 notifications explained | PASS: Settings › Reminders has "Remind me when a task is due", plus the notice "To get reminders when the app is closed, allow notifications…" (`sheets2.js:73`) when push is off. Not tested: real browser permission. |
| TODO-113 the widget uses the core logic | PASS: an add from the widget appears in `engine.todayOpen()`, and the toast says "Added "Water the plants" · Today". |

**2. Correctness**
- `node --test engines/todo/test/*.test.js`: **73 pass, 0 fail**.
- I broke 2 new functions myself, saw the tests catch each, then restored them (`git diff engines/todo` is empty):
  - Reversing the `byHand` sort fails "reorder saves a hand order…".
  - Making `toList` always write `listId: null` fails "Move to list, one task and several".
- The drag code in `drag.js` has no node test. Only the Playwright checks cover it (mine, and `drag-check.js` on GitHub).
- Taps, counted by me, with 0 JS errors:

| Job | Taps |
|---|---|
| Tick | 1 |
| Undo | 1 |
| Reorder by drag | 1 gesture |
| Move up or down from the row menu | 2 |
| Move to list | 3 |
| Change list from the task sheet | 2 (verify 3) |
| Bulk to a list | 4 + 1 per task |
| Settings info line | 3 |

**3. Look** (GitHub, Inter):
- ui-check, 3 looks × 390/820/1440 × normal and Larger, **light and dark: all PASS**. This covers:
  - L, 29 jobs each (`tdv5-l`, `tdv5-ld`)
  - M and S (`tdv5-ms`)
  - W and Tall (`tdv5-wt`; Tall with the new jobs)
  - long content L, S and T; empty L; Up next L in light and dark (`tdv5-long`)
- The only warnings are the known sub-pixel "clipped To-Do widget N>N".
- `overlap-check.js` PASS.
- `contrast.js` **0 low** on L 390 (19), L 1440 (20), dark L 390 (19), T 1440 (51), dark T 1440 (51) and dark S 390 (6).
- text13 and targets PASS in every run.
- The handle is 44×44 and drawn in the mockup.
- **Settings at 390, by eye** (`v5/settings-390-0..5.png`): no clipping. No text is under 13 px (my scan: 0). The switches line up, and the automation cards use grey ⓘ with Do it / Ask me / Off. The only weak spot is the service rows (see the notes).

**4. Words (U-10):** "Order saved", "Move up", "Move to list…", "To a list", "Moved 2 tasks to Errands" and "It is already first." are all plain. I saw no "server has its key" wording in Settings at 390.

**5. 12-hour mode** (mounted with `hour24: () => false`):
- 12-hour everywhere I looked:
  - rows: "By 12 pm"
  - parse chips: "Friday · 6 pm"
  - toasts: "Fri 18 Dec 6 pm"
  - date sheet: 9 am, 12 pm, 6 pm, 8 pm
  - Settings: "Quiet hours 10 pm to 7 am", "Morning summary at 7:30 am"
  - Tall, Wide, Up next L and M, and the Up next Later menu
- Only exception: **"Done at 15:49"** (fail 1).
- In 24-hour mode (the dev default), everything is 24-hour.

**6. Privacy and security:**
- The new code holds no personal data. Toasts and menus escape list names (`esc(l.name)`).
- There is no new `fetch`.

**7. Speed:** `build.js` on GitHub gives `todo (peek) | todo, upnext | 1.2 | 0.0 | 4.0 | 5.2 KB` (budget 8; it was 5.0). `drag.js` loads only on the first press of a handle. `byHand` adds one filter and sort per view. I did not time it with 5 years of data.

**8. rules-check** (`rules-check5.txt`): 7 PASS, 5 WARN, 2 SKIP, 9 FAIL. **None of the lines names a file in `features/todo/` or `engines/todo/`.** P-1: 1226 ids, 1226 home rows, 0 lost.

## Could not test

- Two real accounts, partner ticks and sync.
- Real Firestore rules.
- A saved order surviving a reload: the dev page uses memory storage. The engine test covers the write.
- Real push permission. AI, voice, maps, storage and email-in.
- The drag inside the real Hub shell (page scroll while dragging on a real phone).
- The blocked-tick refusal in this pass.
- The TODO-090 colour choice.
- 5-year timing.
- `taps.js`, `buttons.js` and the door profile.
