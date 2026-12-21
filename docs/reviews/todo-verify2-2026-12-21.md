# To-Do and Up next: second fresh verifier review, 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this and did not do the first review's fixes. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = todo. Code under review: HEAD `c49113b` (To-Do fix round). Approved mockups: `design/widgets/todo.html` (now has the morning card), `design/widgets/upnext.html`.
Evidence is in `/home/claude/work/review/todo/` on the review machine: `v3/` (screenshots, `local.log`), `rules-check3.txt`, and the GitHub runs `tdv3-*` listed in `runs.txt` (logs are in `/tmp/ci/tdv3-*/`). All layout checks ran on GitHub with the real Inter font. Functional probes ran locally through `tools/ci/lock.sh`. No app code changed and nothing was committed. My temporary probes (`tools/test/tmp-todo-v3*.js`) were deleted after the runs.

## Verdict: FAIL (2)

Fails 1, 2 and 3 from 12-18 are fixed. Fail 4 (raw dates in toasts) is fixed for add, single moves and later, but not for moves of several tasks, and the morning card's "Pick a day…" goes through that path. There is also one new parity gap my seeded sample found: TODO-004 (streak pill and progress ring) has no home and no P-1 line. Everything else passes: ui-check in every look, size, text size and theme, contrast 0 low, the overlap check, the tests and my breaks, and the core jobs by real clicks.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Toasts for moves of several tasks still show a raw date.** I clicked the morning card's More (…), then Pick a day…, then a day, on L 390/820/1440, W 820/1440 and T 820/1440. The toast was `Moved 1 task to 2026-12-17`. The Tall bulk Move › date goes through the same code. | `v3/local.log` and `/tmp/ci/tdv3-ct-*/9.log` ("PICK result … toast Moved 1 task to 2026-12-17"). Code: `engines/todo/engine.js:171` (`bulk`, `action === 'move'`) still builds `arg` raw; only `move` and `later` were changed to `whenWords`. | In `engine.js:171`, use `whenWords(arg, today(), null, true)` in place of the `today/tomorrow/arg` chain. Add the case to `friendly.test.js`. |
| 2 | **TODO-004 (progress ring, completion message, streak pill) is lost, with no P-1 line.** Its home is "To-Do S ring; L header streak pill" (`docs/features/home-map-todo.md:12`). S shows "4 left today" and the first task, with no ring. L has no streak anywhere. The engine computes the streak (`engines/todo/stats.js`, `engine.stats()`), but nothing in `features/todo/` reads it. The approved mockup has no streak either. `features/todo/README.md` P-1 list has no line for it. The only part kept is the "All done" empty state. | `v3/local.log` ("S: To-Do 4 left today Pay the water bill Yesterday 1 overdue \| ring false"; "L header … streak? false"); `grep -rn streak features/todo` finds nothing | Ask Bhargav (mockup first): show the streak as one line (for example "5-day streak" in the L footer, from `engine.stats().streak`), **or** add a P-1 line ("streak pill and ring dropped; the streak feeds Pledge") once he OKs it. |

Minor craft notes (U-9, not counted as fails):
- Settings: the line that explained each automation and outside service is now only a `title` tooltip (`sheets2.js`, `title="${esc(a.does)}"`). Touch users can never see it. The first review's fix said "one info tap per section". The words are now short and fine, but the "why" is gone on a phone.
- Wide: ui-check warns "clipped 1 overdue To today… 439>437" (and 367>365 at 820). The card is not the cause. The tab row `.wtabs` is 2 px wider than the left column (GitHub run `tdv3-wcol`). Nothing visible is cut.
- The digest menu uses the same calendar icon for "Spread over the week" and "Pick a day…".
- On L at 390 there are about 45 px of empty space between the second row and the footer (65 px at 820). The mockup has the same.
- `overlap-check.js --break` bites (FAIL 2 of 10), but on the footer buttons. The card has only one `.btn` next to an icon button, so the injected −12 px margin cannot make the card's buttons overlap. The check is fine for real overlaps. The comment saying it catches the old card bug is slightly off.

## The 12-18 fails, re-checked

| 12-18 fail | Now | Evidence |
|---|---|---|
| 1. Morning card not in the mockup; L on a phone shows 1 task | **Fixed.** The mockup now draws the card as one line ("1 overdue · To today · …", 48 px). Built L at 390 and 820 in Today, Upcoming and Week: card 48 px, then **2 rows**, then the footer, the same as the mockup's L (probe: mockup card "1 overdue To today", 2 rows). A waiting task is reached in **2 taps**: footer "13 open · 1 waiting", then the row. Unlinking it takes 3 taps (with Unlink). | `/tmp/ci/tdv3-ct-*/8.log` (F1 lines, MOCK L, JOB waiting 390/1440 PASS); `v3/cmp-L-390.png`, `v3/f1-L-390.png` |
| 2. Card buttons overlap; title clipped on Wide | **Fixed.** Rects on GitHub at L 390/820/1440, W 820/1440 and T 820/1440, light and dark: "To today" 86×44, then the … button 44×44 at +6 px, **0 overlaps**, title not clipped. `overlap-check.js` full run: **PASS (240 runs**: 3 looks × light/dark × normal/Larger × normal/long × 10 sizes). | `tdv3-ct-*/9.log`, `tdv3-ov-*/1.log`; `v3/wt-check.png` |
| 3. U-10 hint lines and paragraphs | **Fixed.** No line of 6 words or more under any option in Settings (390 and 1440, `keys=1`). Share now says "They can add, tick and change tasks in "this list"." Paste a list says "One task per line. You check them first." (See the minor note on tooltips.) | `v3/local.log` (F3), `v3/f3-settings-390.png` |
| 4. Raw ISO dates in toasts | **Partly fixed.** Add "Call Sam friday 6pm" gives `Added "Call Sam" · Fri 18 Dec 6 pm`. Row › Pick a date › day gives `Moved to Fri 18 Dec: …`. Tomorrow gives `Moved to tomorrow: …`. Moves of several tasks do not (fail 1 above). | `v3/local.log` (f4 jobs) |

**The digest menu on W and T, by click** (GitHub and local, all PASS): on W 820/1440 and T 820/1440 the … button opens "Move the overdue tasks: Spread over the week / Pick a day… / Not now". The menu opens on screen, 4 px from its button (`v3/f2-menu-W-1440.png`, `f2-menu-T-*.png`).
- **Spread** gives the toast "Moved 1 task across the week · Undo" and the card changes to "3 today". **Undo** brings back "1 overdue".
- **Pick a day…** opens the date sheet "Move "Pay the water bill"". A day moves the task (toast in fail 1).
- **Not now** removes the card.
- **To today** gives "Moved 1 task to today · Undo".
- 0 JS errors. The same holds on L at 390/820/1440. Dark W and T: `v3/f2-todoW-1440-dark.png`, `f2-todoT-1440-dark.png`.

## Full check

**1. Parity: 10 seeded-random ids** (`random.seed(20261221)` over the 60 ids in `home-map-todo.md`), with real clicks:
- FAIL: **TODO-004**. See fail 2.
- PASS: **TODO-005**. Settings › "A small cheer when I finish (no sound)" switch on, then a tick gives "Nice. That one is done." It is off by default (P-1 line).
- PASS: **TODO-012**. The add field's details button opens "New task" (When, Steps, Do it during, Priority, Time it takes, Repeat, List). I typed a title and tapped Add: "Added "Verifier full task" · Today · Undo". 2 taps plus typing.
- PASS: **TODO-023**. Filter › @quick gives "Showing @quick" with only those rows. 2 taps.
- PASS: **TODO-024**. W (Today plus "Next 7 days" lane) and T (Overdue / Today / Tomorrow / Later this week lanes) at 1440. One tap on a row opens its task.
- PASS: **TODO-049**. Task › Focus 25 min gives "25:00 Focus · Pay the water bill". Pause shows "24:59 Paused". End gives "Focus ended after 1 min … Undo" and the bar goes away.
- PASS: **TODO-062**. Household tasks (2) show with the list filter (Home 6, Errands 3, …). Picking Home gives "Showing Home". Two real accounts were not tested.
- PASS: **TODO-075** (P-1: the Order map became the task sheet's Order). "Do this after…" › a task adds the link ("Do this first · Unlink"), and the waiting-task job unlinks it.
- PASS: **TODO-111**. In the integration household (`features/integration/harness.js`), `todo.addFull({due: 2026-12-22})` shows up in `calendar.range('2026-12-22')`.
- PASS: **TODO-112**. A ticked task due today gives Pledge's `loadFacts(tasks)` → `tasksDue[today] = {t:1, d:1}`.

**2. Correctness**
- `node --test engines/todo/test/*.test.js`: **69 pass, 0 fail**.
- My breaks (not the ones from 12-18), both caught and then restored (`cmp` identical, `git diff engines/todo` empty):
  - `digest.js` `overdueOf` `<` → `<=`: 1 fail (morning card).
  - `dates.js` `whenWords` "Tomorrow" at `diff === 2`: 3 fail (add fields, whenWords/timeShort, toasts never show a raw date key).
- Core jobs, **taps counted by me with real clicks**, 390 and 1440, 0 JS errors:

  | Job | Taps |
  |---|---|
  | Tick | 1 |
  | Undo | 1 |
  | Add (focus the field and type) | 1 |
  | Move to tomorrow | 2 |
  | Give to Sam | 2 |
  | Morning to today | 1 |
  | Spread, or Not now | 2 |
  | Pick a day for the overdue tasks | 3 |
  | Move by date | 3 |
  | Reach a waiting task | 2 |
  | Unlink it | 3 |
  | Add with details | 2 |
  | Tag filter | 2 |
  | Focus | 2 |

  Daily jobs are at most 2 taps, others at most 3. (My "morning" job printed FAIL only because my own overdue counter was wrong; the toast and the card prove it worked.)
- Job files on GitHub: L 29 jobs, M, S, Wide, Tall, Up next L/M/S all PASS in every look × width × text size, light and dark.

**3. Look** (GitHub, Inter)
- ui-check, 3 looks × 390/820/1440 × normal and Larger. **Light and dark: all PASS**:
  - To-Do L (`tdv3-l`, `tdv3-ld`).
  - M and S (`tdv3-ms`).
  - Up next L, M and S (`tdv3-up`).
  - Wide and Tall at 820/1440 (`tdv3-wt`).
- **Long content** passes: `long=1&many=1` on L, M, S, W, T, Up next L and dark L; `empty=1` on L (`tdv3-long`).
- The warnings are only the 2-line title ellipsis, 0 px "widget clipped N>N" lines, and the Wide `.wtabs` 2 px note above.
- `contrast.js`: **0 low** on all of these:
  - L 390: 18 checked
  - L 1440: 21
  - dark L 390: 18
  - dark W 1440: 41
  - dark T 1440: 51
  - Up next L 390: 25
  - dark Up next L 390: 25
- text13 and targets PASS in every run.
- Against the mockup: L now matches: card, add field, tabs, 2 rows, footer (`v3/cmp-L-390.png`). The W menu and the dark T match the mockup's style.

**4. Words:** the card ("1 overdue", "To today"), the menu ("Move the overdue tasks"), the waiting chip ("Showing Waiting on a task") and the toasts are plain and short. Exceptions: fail 1 and the tooltip note.

**5. Privacy and security:** no emails, keys or money or health data in `features/todo`, `engines/todo` or the mockup. The golden tests still use the two owners' first names, as noted on 12-18 for the lead. No `fetch` in the client, and every paid call still goes through `adapters.js` `call()`. This round did not change the kinds or the rules.

**6. Speed:** `node tools/release/build.js` on GitHub: `todo (peek) | todo, upnext | 1.2 | 0.0 | 3.7 | 4.8 KB` (budget 8). I did not re-run the door profile and hot paths, because this round did not touch `load()` or the engine's read paths (12-18 numbers stand).

**7. rules-check** (`rules-check3.txt`, base HEAD~1, whole repo): 6 PASS, 5 WARN, 2 SKIP, 10 FAIL. **No FAIL line names a file in `features/todo/` or `engines/todo/`.**
- The repo-wide FAILs are P-9, R-1 precache, A-2, C-1, U-2, D-2, K-2, K-5, K-6 and Q-1. Their first hits are other apps or the old `apps/todo.html`.
- Q-1 is 1544/1545. The one fail is "peeks: one entry for every features/*/peek.js…", not a To-Do test.
- P-1: 0 lost, 5 UNHOMED (CEO decisions). Note that P-1's check counts "has a home row", which is why TODO-004 (fail 2) passes it even though the home is not built.

## Could not test

- "Who ticked it" with a real partner tick, two real accounts, real Firestore rules and sync (same as 12-18).
- Push, AI, voice, maps, storage and email-in on the real `functions/`. Native items (location reminders, OS widgets, watch).
- I did not re-run the door profile, `taps.js` or the hot paths (see 6). `buttons.js` was not run.
- I did not check the Must/Should list in `todo-ten.md` item by item (core jobs and 10 ids only).
- The Tall bulk Move › date toast was not clicked. It is the same `bulk` code as fail 1 (read in the code, not seen).
