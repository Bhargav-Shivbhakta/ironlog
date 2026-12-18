# Chores: fresh verifier review, 2026-12-18

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build Chores. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = chores. Approved mockup: `design/widgets/chores.html`. Code at HEAD `06cff12` (Chores files unchanged in the working tree).
Evidence (screenshots, scripts, raw output) is in `/home/claude/work/review/chores/` on the review machine. Remote runs (GitHub, real Inter font, confirmed by `document.fonts.check('16px Inter')` = true) are in `/tmp/ci/chv-*` (branch `ci-results`). After the lead's warning about the CI request file, I checked all 11 snapshots, and each `.ci/request.json` matches its own name. I did not change app code or commit anything. My temporary breaks were restored and checked with `cmp`.

## Verdict: FAIL

The widget, sheets and pages are solid: every widget, sheet and page ui-check run on GitHub passes (apart from fails 4 and 7) in 3 looks × 390/820/1440 × Larger text, light and dark, long content too. The golden tests bite, and 9 of the 10 random parity ids work with real clicks. It fails on parity (the Add/Edit form lost five live fields), on an unlogged drop (CHR-114), on U-10 (a hint line under every option on several screens), on one page route that crashes, on the peek size budget, and on a release-build bug that makes every peek a 404 (fail 6, owned by the build, not by Chores).

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Add / Edit a chore lost five live fields (CHR-072, CHR-073, P-1).** The live form has start date, time of day, completion steps, supplies needed and notes. The new form has Name, Room, How often, Who, Season, Weather, Photo proof and Minutes only. A new chore is saved with `instructions: ''` and `steps: []` (`features/chores/host.js:116`), so a user can no longer set a due time (which the "by 6:00 PM" pill and the before-due reminder use), a start date for an every-N-days chore, their own steps, supplies (which Missing supplies sends to Grocery) or a note. Edit cannot change these fields either (`host.js:115`). This is not in the README's P-1 list. | `parity.txt` CHR-072: form fields `["Name","Room","How often","Every how many days","Who","Season","Weather","Photo proof","Minutes"]`, missing `Start, Time, Steps, Supplies, Notes`; `sheets.js:51-63`; screenshot `p-072-add.png` | Add Time of day, Start date (for Every N days), Steps, Supplies and Notes to `sheets.add` (collapsed under "More details" if a mockup is wanted), and pass them through `eng.add` / `eng.edit`. Prefill them on edit. |
| 2 | **CHR-114 (Reset to the original demo data) was dropped without an owner decision.** The README says "dropped (P-1)", but P-1 says only the owner may drop a feature, and the decision must be logged in DECISIONS.md. DECISIONS.md has no entry for CHR-114 or "demo data". | `grep -n "CHR-114\|demo data" docs/DECISIONS.md`: no match | Ask the CEO in plain words, then log the decision (dropping it is reasonable: it was one household's data). |
| 3 | **U-10: a hint line under every option, and paragraphs of help.** *Chores tools* page: a sub-line under all 15 entries ("Who did what, a heat map and every tick", "Plain advice", …) plus a page subtitle. *Automations* sheet: a sentence under each of 10 rules that repeats the name ("Remind me before a chore is due / A nudge before a chore is due."). *Connections*: a line under each of the 3 switches plus 2 sentences of help. *Can't do it* choices: a line under each. Paragraphs: Points has 3 sentences (27 words), Reminders has two (20 and 27 words), Helper links has 24 words, Seasons has 22 words. | `words.txt` (every page and sheet, 390 px); `light-precision-390-x-hub.png` | Names only on the tools page, Automations and Connections. Keep one ≤12-word line per screen, and move the rest behind an info tap or "Why?". |
| 4 | **The `chores-link` route crashes when no chore is given.** `PAGE_ROUTES` exports `chores-link` with `needs: []` (`pages.js:8`), but the Link page needs a chore. Opened without one (a deep link, or a route restored after reload), it throws `Cannot read properties of null (reading 'links')` and shows nothing. With a chore (`arg=c1`) it passes everywhere. | Remote `chv-pages` #4: FAIL js ×18; `chv-hist` #3: FAIL js; #2 (`arg=c1`): PASS 390/820/1440 × Larger | Guard a missing chore: go back to the chore list, or show "Pick a chore first". Or leave `link` out of `PAGE_ROUTES`, or mark it as needing an id. |
| 5 | **Peek is over the widget first-paint budget.** `node tools/release/build.js`: `chores (peek) 7.8 KB view + 2.8 KB CSS = 10.6 KB gz`, over 8.0 KB by 2.6. It is listed as recorded debt, so the build does not fail, but it is over the S budget. | build.js budget table | Split the 2.8 KB of CSS so only the S/M/L rules load first, or trim the view code. |
| 6 | **In the release build, the Chores peek is a 404 (and so is every other app's peek).** `tools/perf/profile.js --root dist --query seed=0` flags `404:1`: `chores/peek.js` is missing, cold and warm. `features/integration/lazy.js:47-49` loads peeks with `import('../chores/peek.js')`. After bundling, that path resolves from `dist/assets/boot-*.js` to `dist/chores/peek.js`, which does not exist. All 12 `../<app>/peek.js` imports in the bundle have the same problem. From the source tree, nothing is missing. The door still opens (0 errors, so the failure is caught), but the shipped build never shows the peek. This is owned by the build and integration lead, not the Chores builder. | Remote `chv-perf2` (phone and laptop: `BYTES LONGTASK 404:1`); local `profile.json`: `cold.missing ['chores/peek.js']`; `profile-src.json`: `[]`; `grep -o '\.\./[a-z]*/peek\.js' dist/assets/boot-*.js` | Use `new URL('../chores/peek.js', import.meta.url)` in `lazy.js`, or have `tools/release/build.js` copy or emit the peek modules to the paths the bundle asks for. Add a dist check that fails on any 404. |
| 7 | **Test file: two History search jobs fail on every remote run (36/36), but the README claims "app 44/44".** The app works. The job's `expect: "Clean the fridge"` / `"Sam"` first matches the widget row under the page, which is hidden on the runner. With the expect scoped to `.c-page .c-page-body`, both jobs pass at 390/820/1440 × Larger in 3 looks. | `chv-app` #1: `jobs:FAIL(2/22)` in all 18 combos; `chv-hist` #1: PASS | In `make-chores-jobs.py`, scope these two expects to the page. Update the README count. |

Notes (not fails on their own):
- Grammar: "This file has 1 chores and 0 ticks" and "Restored 1 chores and 0 ticks" (`app-acts.js:38,43`).
- Reminders sheet shows "20:00" while the rest of Chores uses 6:00 PM.
- The chore sheet shows a "Y" avatar for "Your chore", where the Wide view and People page show "A" for Alex.
- CHR-071: the live app's search also covered notes and had "Clear filters". The new search is "Search chores or rooms" with All / Mine / per-person chips: rooms are covered, notes are not.
- Daylight 390/820 L: `clipped 1 late · 2 due today · 2 don 326>326` warning (already known in the README, and nothing is cut in the screenshot `light-daylight-390-L.png`).
- The chores rules use the paid bundle check on `chores` / `choreLog` writes (`firestore.rules:116`). That is a pricing decision, recorded here only so nobody is surprised.

## Passed (with evidence)

**1. Parity.**
- All 45 CHR ids have a home row (`docs/features/home-map*.md`), and rules-check P-1 lists no Chores id.
- 10 seeded-random ids (seed 20261218), real pointer clicks (`locator.click`), 390 px, 0 JS errors (`parity.txt`, `parity2.txt`):
  - CHR-001: People page "You are Alex", with See chores / Hand over per person.
  - CHR-013: More → More chores tools → People and you, Backup and restore.
  - CHR-052: Later menu has Tomorrow / In 3 days / In a week / In 2 weeks / Pick a date. In 3 days sets `snoozedUntil 2026-12-17`, Bring back clears it, and a picked date sets 2026-12-30.
  - CHR-055: pass to Sam; the row and sheet read "passed on by you", and the engine has `passedBy {by: alex}`.
  - CHR-056: How to do it + Supplies; ticking a step shows "1 of 3".
  - CHR-071: chips All / Mine / Sam's give 12 / 7 / 5; "kitchen" gives 5; no match says "No chore matches “zzzz”."
  - CHR-074: Delete removes the row and Undo brings it back.
  - CHR-091: log 30 rows; "fridge" 10, Sam 1, 10–12 Dec 1.
  - CHR-112: a bad file says "This file cannot be used: it has no chores and history lists."; a good file asks "Replace everything?", then 12 → 1 chores, and "Put the old data back" → 12.
  - CHR-072: FAIL (fail 1).
  - A duplicate name is refused ("A chore called … already exists").
- Mockup: S, M, L, Wide, Tall, the chore sheet, Later menu, All chores and More match `design/widgets/chores.html` (screenshots `light-precision-390-{S,M,L}.png` against `mockup-light-390.png`). The differences are the ones the README lists (6:00 PM times, "Chores for the home", one column per person).

**2. Correctness.**
- `node --test features/chores/model.test.js features/chores/pages.test.js engines/chores/test/*.test.js`: 92/92.
- My breaks, all caught and restored (`cmp` identical):
  - `rules.js` nextDueFor without the "done the day before" rule: 5 fail.
  - `fair.js` acceptFair `every` → `some` (the rotation starts after one yes): 2 fail.
  - `actions.js` snoozeToDate `<=` → `<` (Later to today allowed): 1 fail.
- Core jobs, remote, real clicks, 3 looks × 390/820/1440 × Larger, all PASS:
  - S 5/5, M 15/15, L 20/20 with the toast check, Wide 20/20 and Tall 21/21 at 820/1440.
  - setup 3/3 (`empty=1`), extra 13/13 (fair share, hide, rotation, reminders, automations, insights, add, edit, delete + Undo, pause, merge).
  - appon 4/4.
  - app 20/22 (fail 7 is the test file).
- Tap counts from the job files: every daily job ≤ 2 taps and every weekly job ≤ 3. Only app-page setup jobs (History edit, Seasons, Helper links) take 4–7 taps, and those are not core jobs.
- 0 JS errors except fail 4.

**3. Look (remote, Inter).**
- ui-check widget S/M/L at 390/820/1440 and W/T at 820/1440, × Larger × 3 looks: PASS, light and dark (`chv-l`, `chv-ms`, `chv-wt`, `chv-dark`). Dark comes from `data-theme="dark"` (body `rgb(14,15,16)`, confirmed).
- Dark pages hub / history / points / season / helpers at 390/1440 × Larger: PASS, 0 warnings.
- Long content (`long=1&big=1`) on S, M, L, W, T and 9 pages (Link with a chore) at 390/820/1440 × Larger: PASS, with only ellipsis warnings on the 90-character names.
- text13, targets and scroll pass in every run, and contrast passes in every run (24–48 pairs per run).
- Screenshots of light and dark × 3 looks × 3 widths, plus the sheets and pages, are in `/tmp/ci/chv-shots-mxshv0cf/shots/` (154 files).

**4. Words.** Fail 3 above. The widget, chore sheet, Later menu and All chores use plain, short words.

**5. Privacy and security.**
- No owner names, emails or keys in `features/chores`, `engines/chores`, the job files or the mockup (grep). Sample people are made up (Alex, Sam, Robin).
- No `fetch` or keys in the client. Weather, photo proof and helper links go through server callables (`call`), switched off until the server has the key.
- `chores` / `choreLog` are household kinds. `choreHelpers` is function-only. `helperTicks` can be read and decided by members only.
- Rules emulator, remote: 166/166, including chores, choreLog and helperTicks.
- The one K-5 hit in `features/chores/pages.js:14` is escaped (`esc(title)`).

**6. Speed.** At about 5 years of made-up data (7,328 records), phone ms = node × 4 (`hot.txt`):
- board 17, plan 11, log list 16, log search over 4,000 days 58, heat map 7, weekly 8, fair view 8, backup export 70, rooms 6, cards 9. All are under 100.
- `tools/perf/hotpaths.js --only chores` times only `plan()` (10 ms).
- Peek budget: fail 5.
- Door, remote clean runner, `--root dist --query seed=0`, slow 4G, 4× CPU, median of 3 (`chv-perf2`):
  - phone: cold ready 1.00 s, warm 0.14 s, FCP 1.08 s, 1 long task of 52 ms;
  - laptop: 1.00 s / 0.14 s, 2 long tasks cold (worst 53 ms) and 1 warm (51 ms);
  - 0 reads, 0 errors.
- Against budget: the time is within, the long tasks are just over 50 ms, and 199 KB gz is over the 80 KB budget. Most of the bytes are the shared shell (the README says the same). Locally (an overloaded machine) the worst long task was 76 ms.
- The 404 is fail 6. I did not run tap-to-feedback (`--jobs`): that run (`chv-perf-mxsh5436`) ran for over an hour and came back with "RUNNER: no results".
- contrast.js (remote): widget L 0 low of 27 at 390 and 1440; History 0 low of 46 at 390 and 0 of 48 at 1440.

**7. rules-check** (`rules-check.txt`, whole repo: 6 PASS, 3 WARN, 2 SKIP, 12 FAIL). No finding names a `features/chores` or `engines/chores` file, apart from repo-wide C-1 duplicate names and one escaped K-5 write. The `apps/chores.html` lines (A-2, U-2, U-6, D-2, K-5, S-1) and `apps/chores-v2.css` in R-1 are about the old app. U-2 counts 1 hand-written value in `features/chores/app.css`. Q-1: 1504/1505; the one fail is Skin's peek test, not Chores. On the remote node run, the 1 fail is a Water golden test.

## Could not test

- Tap-to-feedback per core job (`profile.js --jobs`): the remote run returned no results.
- `buttons.js` (not in the brief's list; ui-check's targets check passed).
- The approved mockup's Laptop 1440 view side by side (I compared the phone frames and the built Wide/Tall against the README's parity table only).
- Cross-app links both ways through the door (Schedule block ticks, Grocery supplies, Calendar, Pledge) beyond the dev page's injected fakes. Sharing between two real accounts. Offline. Real phones and push. Helper link pages (server side). Native items.
- A real screen reader and keyboard pass. Both owners using it.
