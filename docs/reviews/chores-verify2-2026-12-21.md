# Chores: second fresh verifier review, 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build Chores. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = chores. Code at HEAD `4baa51e` (the Chores fix round). No Chores or Chores-engine file is changed in the working tree. `features/integration/lazy.js` has uncommitted changes from the lead (a peek-loader refactor), but its Chores entries (`CSS.chores`, `PEEK_CSS.chores`, the chores peek import) mean the same as at HEAD. The GitHub snapshots included that working tree. Evidence is in `/home/claude/work/review/chores2/` (scripts, `check.txt`, `words.json`, screenshots). GitHub runs are in `/tmp/ci/chv2-*` (branch `ci-results`). I did not change app code or commit anything. My temporary breaks were restored and checked with `cmp`.

## Verdict: FAIL (one fail)

All seven fails from 12-18 are fixed except CHR-114, which is waiting on the CEO (not counted). Every GitHub layout and job run passes. The one new fail is the builder's own CSS equivalence check, which I ran: it fails on GitHub. `chores-widget.css` does not draw S and L the way `chores.css` does, so the Today peek's first paint is wrong until the full sheet loads.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **`chores-widget.css` is not the same as `chores.css` for S and L (css-check BAD 12 of 18).** S: the chore name is 20 px instead of 17 px (almanac: 24 instead of 20), `.widget-body` gets 4 px of extra top padding, and `.nowk`/`.nown` lose their margins. L: an icon `svg` that is hidden is shown (`display:none` becomes `block`), so the title is 25 px narrower. Daylight L 390: a hidden `.fitrow` is shown (`display:none` becomes `flex`). M is identical. The control run (`SAME=1`) gives BAD 0, so this is not layout noise. **Cause:** `css-split.py` keeps a rule only if all its classes appear in the view source. `widget--S/M/L` is set by the frame, not by the views, so all 9 `.widget--S/M/L[data-app="chores"]` rules are dropped (`grep -c "widget--[SML]"`: chores.css 9, chores-widget.css 0). The `.fitrow[hidden]` rule and an svg hide rule are dropped as well. | GitHub `chv2-css-mxx9ik89`: #1 `BAD 12` (precision/daylight/almanac S 390+1440 diff 5 each; L diff 2, daylight L 390 diff 14), #2 `SAME=1` `BAD 0`. Locally the same (`BAD 12`). | In `css-split.py`, add `widget--S`, `widget--M`, `widget--L` (and `fitrow`) to `used`, and make sure attribute-only rules like `[hidden]` are kept. Regenerate the file and run `css-check.js` until it shows BAD 0. After that, re-read the peek budget: it is 7.2 KB now, and the missing rules will add a little. |

## 12-18 fails: re-checked

| 12-18 # | Now | Evidence |
|---|---|---|
| 1 Add/Edit lost five fields | **Fixed** | Real clicks, 390: the form labels are Name, Room, Every how many days, Start date (optional), Time of day (optional), Minutes, Steps, Supplies, Notes. A new chore is saved with `startDate 2026-12-28, dueTime 18:00, steps [Clear it, Wipe it], suppliesList [Cloth, spray], notes Blue cloth`. Edit fills in the steps and supplies, saves time 07:30 and a note, and Undo puts back null/null. The GitHub `chores-extra` job "Add a chore with time, steps, supplies and a note" passes 18/18. |
| 2 CHR-114 not decided | Waiting on the CEO (not a fail) | No change in DECISIONS.md. |
| 3 U-10 hint lines | **Fixed** | `words.json`: the tools page shows names only (44 words for 15 entries), Automations shows names and states only, Connections shows names and On/Off, and Can't do it shows names only. Points is down to 2 short sentences, Helper links to 1. |
| 4 `chores-link` crash | **Fixed** | `page=link` with no chore shows "Pick a chore first" and a list of chores, with 0 JS errors (local `f4-link-nochore.png`). GitHub `chv2-pages` #4 PASS 390/820/1440 × Larger × 3 looks, and dark #8 PASS. |
| 5 Peek over budget | **Fixed on paper** | `build.js`: `chores (peek) 6.1 + 1.1 = 7.2 KB` (≤ 8). The 1.1 KB is the incomplete CSS from fail 1 above. |
| 6 Peek 404 in dist | **Fixed** | `chv2-perf`: `profile.js --root dist` flags `BYTES LONGTASK` only, with no `404` and 0 errors. |
| 7 History search jobs | **Fixed** | `chv2-app`: `jobs:PASS(22)` in all 18 combos. |

## Full check

**1. Parity.** I drew 10 ids at random (seed 20261221, leaving out 072 and 114): 012, 013, 032, 036, 050, 051, 110, 077, 132, 133.
- Proved with real clicks (`check.txt`, 0 JS errors):
  - 012/051: tick, then Undo shows "Undone".
  - 050: tick; done with a note; done yesterday ("marked done yesterday").
  - 032/036: Done and moved shows "Done today 2 … Water the plants Sam · 9:40 AM", plus Moved to later and Bring back.
  - 013: the tools page lists People and you, Backup and restore, and the rest.
  - 110: the People page has Invite someone and Hand over (changed per README P-1: members come from Identity).
- Engine-only, proved by golden tests rather than clicks:
  - 077: `weekParity` in `golden-rules.test.js`.
  - 132: Pledge `golden-sources.test.js`, chores sources.
  - 133: Schedule tests.
- Extra checks with real clicks: 052 (Later, then Bring back), 053 (30-minute plan), 054/055 (pass to Sam; missing supplies go to Grocery), 056 (steps "1 of 3"), 071 (search "bath", then do it now), 073 (edit).

**2. Correctness.**
- `node --test` Chores model, pages and engine: 96/96.
- My breaks:
  - `plan.js` fit `<=` → `<`: 1 test fails.
  - `host.js` `dueTime` dropped: 1 test fails ("add form: a new chore keeps the details").
  - `host.js` start date kept for chores that are not every N days: **0 fail**. This gap is not covered (note).
  - All restored; `cmp` identical.
- GitHub node preset: 1662 pass, 2 fail. Both are in `tools/release/build.test.js` (`budget/index.html` has 2 module entries), from Budget's uncommitted work, not Chores. Rules emulator: PASS. Functions: PASS.
- Tap counts, my own real clicks at L 390, each from a fresh page:

| Job | Taps |
|---|---|
| Mark done | 1 |
| Undo | 2 (tick + Undo) |
| Done with a note | 2 + typing |
| Done yesterday | 3 |
| Later, tomorrow | 2 |
| Bring back | 2 |
| Plan 30 min | 1 |
| Pass to someone | 2 |
| Missing supplies | 2 |
| How-to, tick a step | 2 |
| Done and moved list | 1 |
| Find and do early | 3 + typing |
| Add a chore with all fields | 3 + typing |
| Edit + Undo | 4 (setup) |

  Every daily job takes 2 taps or fewer, and every weekly job 3 or fewer.

**3. Look (GitHub, real Inter).** All of these pass:
- Light, with jobs, across 3 looks × 390/820/1440 × Larger:
  - S 5/5, M 15/15 (`chv2-ms`)
  - L 20/20 (`chv2-l`)
  - W and T at 820/1440 (`chv2-wt`)
  - setup 3/3 and extra 14/14 (`chv2-ext`)
  - app 22/22 (`chv2-app`)
- Pages: 10 pages + Link with a chore, with long and big content (`chv2-pages`, 11/11).
- Long content on S/M/L/W/T (`chv2-long`, 5/5).
- Dark: S/M/L/W/T, plus the hub, history and link pages (`chv2-dark2`, 8/8).
- contrast.js: 0 low on the widget (27 pairs), history (46 and 48) and hub (17) at 390 and 1440.
- ui-check loads the full `chores.css`, so it does not see fail 1.

**4. Words.** Plain and short (`words.json`). Notes below.

**5. Privacy.** No owner names, emails or health or money data in `features/chores`, `engines/chores`, the job files or the mockup (grep). The rules emulator passes.

**6. Speed** (`chv2-perf`, dist, slow 4G, 4× CPU):

| | Ready cold | Ready warm | Long tasks | Size |
|---|---|---|---|---|
| Phone | 1.00 s | 0.14 s | 1 × 53 ms | 194 KB gz (shell, as before) |
| Laptop | 0.99 s | 0.14 s | 1 × 52 ms cold, 1 × 50 ms warm | |

Both have 0 errors and 0 reads.

**7. rules-check.** No finding names a `features/chores` or `engines/chores` file. The only Chores lines are about the old app (`apps/chores-v2.css` in R-1, `apps/chores.html` in the C-1 duplicates). P-1 has no CHR id. A-2 new or grown files over the cap: 0.

## Notes (not fails)
- Reminders still shows 24-hour times (09:00, 17:30, 20:00) next to "6:00 PM".
- The chore sheet still shows a "Y" avatar for "Your chore".
- No test catches a start date being saved on a daily or weekly chore (my third break).
- I first ran `css-check.js` once locally without `lock.sh` by mistake. Its result matches the GitHub run.

## Could not test
- Tap-to-feedback per core job (`profile.js --jobs`). The 12-18 run never returned, so I did not try it again.
- The Today peek in the real Hub painted with `chores-widget.css` alone (fail 1 shows it differs).
- Cross-app links through the door with real Schedule, Grocery, Calendar and Pledge. Two real accounts. Offline. Real phones and push. Screen reader and keyboard. Both owners using it.
