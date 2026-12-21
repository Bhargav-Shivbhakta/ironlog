# Chores: third fresh verifier review, 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build Chores. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = chores. Code at HEAD `2cecab2` (Chores fix round 2). No Chores or Chores-engine file is changed in the working tree. Other people's uncommitted work was in the GitHub snapshots (`tools/test/ui-check.js`, `tools/test/lib/jobs.js`, `features/integration/lazy.js` and others). Evidence: `/home/claude/work/review/chores3/` (scripts, `check.txt`, `rules-check.txt`) and the GitHub runs in `/tmp/ci/chv3-*`. I did not change app code or commit anything. My two breaks were restored and checked with `cmp`. Running `css-split.py` again gives the same file (git shows no change).

## Verdict: PASS

The one fail from verify 2 is fixed. On GitHub, `css-check.js` gives **BAD 0** at every look, width and size. CHR-114 was dropped by the CEO (DECISIONS.md line 11), so it is not a fail.

## Fails

None.

## Verify-2 fail: re-checked

| # | Now | Evidence |
|---|---|---|
| 1 `chores-widget.css` differs from `chores.css` (BAD 12) | **Fixed** | `css-split.py` now also reads `core/widgets/frame.js`, so the `widget--S/M/L` rules are kept (`grep -c "widget--[SML]"`: 9 in both files). `.fitrow[hidden]` and the svg/chev hide rule are kept too. GitHub `chv3-css`: `css-check.js` BAD 0 (18/18 diff 0), control `SAME=1` BAD 0. `chv3-ms` #1 BAD 0 again. My wider copy (`scripts/css-check-wide.js`: 3 looks × S/M/L × **390/820/1440** × normal and **Larger** text) is in `chv3-css2`: 54/54 diff 0 in light, 54/54 in **dark**, and 54/54 in the control. 0 JS errors. The peek is now `6.3 + 1.3 = 7.6 KB` (≤ 8, `chv3-perf`). |

## Full check

**1. Parity.** I drew 10 ids at random (seed 3221, leaving out 072 and 114): 091, 013, 053, 037, 010, 133, 030, 014, 112, 090. `check.txt` has 0 JS errors.
- Proved with real clicks:
  - **091, log.** 30 rows. The search "Sam" leaves 7, one person's pill leaves 1, and From 2099 shows "Nothing matches".
  - **090, performance.** The 4-week and 12-week views are different.
  - **013, tools page.** Lists History, People and you, Backup and the rest.
  - **053, plan.** 15, 30, 60 and 120 min each give a plan. 120 gives the same plan as 60 because nothing more is due.
  - **037, status.** The pills show "2 days late", "by 6:00 PM", done today and moved.
  - **030, S widget.** Done gives "Clean the fridge done, Undo".
  - **112, backup.** Save a backup file, choose it, see "12 chores and 31 ticks… replaces everything", Replace, then Undo gives "Undone".
  - **014, theme.** With the Hub on dark, the widget turns dark (`rgb(23,24,26)`). The dark ui-check passes too.
  - **010, links.** The Grocery handoff works through missing supplies ("Sponge, Dish soap, Cloth added to Grocery"). See the note below about Diet.
- **133** (Schedule ticks chores) is engine-only, so I proved it with tests, not clicks: the Schedule and chores-sources tests are in the node run.
- `rules-check` P-1: 0 lost or homeless ids. Only HUB ids are waiting on the CEO.

**2. Correctness.**
- Locally, `node --test` on the Chores feature and engine: 99/99.
- GitHub node preset (`chv3-node`): 1742 tests, 1738 pass, 0 fail. Functions pass. Rules emulator passes (`chv3-perf` #1).
- My two breaks both made tests fail:
  - `rules.js` `fmtTime12`: changing `h >= 12` to `h > 12` makes 3 golden tests fail (UTC, Auckland, Los Angeles).
  - `model-read.js`: making `use24` always false makes 1 test fail ("times follow the 12 or 24 hour setting…").
  - Both files were restored and `cmp` shows them identical.
- I counted taps myself with real clicks at L 390, starting from a fresh page each time (`check.txt`):

| Job | Taps |
|---|---|
| Mark done | 1 |
| Undo | 2 |
| Done with a note | 2 + typing |
| Done yesterday | 3 |
| Later, tomorrow | 2 |
| Bring back | 2 |
| Plan 30 min | 1 |
| Pass to someone | 2 |
| Missing supplies to Grocery | 2 |
| How-to, tick a step | 2 |
| Done and moved list | 1 |
| Find and do early | 3 + typing |
| S widget Done | 1 |

  Every daily job takes 2 taps or fewer, and every weekly job 3 or fewer. Undo works every time.
- Verify-2 notes are now fixed:
  - Reminders shows `9:00 AM, 6:00 PM, 5:30 PM…` (the 12-hour clock).
  - The chore sheet shows the real person's initial ("A").
  - A test now covers the start date.

**3. Look (GitHub, real Inter, 3 looks × 390/820/1440 × Larger).** Every combination passes overlap, text13, targets, scroll, contrast and js.

| Run | What it covers | Result |
|---|---|---|
| `chv3-ms` | S jobs, M jobs | 5/5, 15/15 |
| `chv3-l` | L jobs | 20/20 |
| `chv3-ext` | extra jobs | 14/14 |
| `chv3-setup` | setup jobs (`empty=1`) | 3/3 |
| `chv3-wt` | W and T jobs at 820/1440 | 20/20, 21/21 |
| `chv3-app2` | app jobs | 22/22 (`svc=1&merge=1`) |
| `chv3-pages` | 10 pages and Link with a chore, with long and big content | 11/11, 0 warnings |
| `chv3-pages` | long content on S/M/L/W/T | PASS |
| `chv3-dark` | dark: L with jobs (20/20), M, S, W, T, the hub, history and link pages | 8/8 PASS |
| `chv3-perf` | `contrast.js` on the widget (27), history (46/48) and hub (17), at 390 and 1440 | 0 low |

- The long-content runs have 18 warnings each: the ellipsis on very long names (`143>143`). That truncation is intended.
- The L runs have 4 warnings: the known Daylight clip.

**4. Words (U-10).** The new text since verify 2 is the times and the avatar. It is plain. I did not re-run the full word scan: verify 2's `words.json` covered all the other screens, and they are unchanged.

**5. Privacy.** A grep for the owners' names and emails in `features/chores`, `engines/chores`, `design/widgets/chores.html` and the Chores job files finds nothing. `rules-check` P-9 has 32 findings, none in a Chores file. The rules emulator passes.

**6. Speed** (`chv3-perf`, dist, slow 4G, 4× CPU, median of 3):

| | Ready cold | Ready warm | Long tasks cold | Long tasks warm | Size |
|---|---|---|---|---|---|
| Phone | 1.06 s | 0.23 s | 1 × 75 ms | 1 × 73 ms | 196 KB gz (shell, as before) |
| Laptop | 1.05 s | 0.22 s | 2, worst 69 ms | 2, worst 74 ms | |

- Both have 0 errors and no `404`.
- The flags `BYTES LONGTASK` are about the shared shell, the same as in verify 2. The long tasks are 20 ms longer than in verify 2's run (53 ms). That is within run-to-run noise on a shared runner, but worth a look by the perf owner.

**7. rules-check** (`rules-check.txt`; RESULT FAIL overall, from other apps and existing debt):
- No finding names a `features/chores` or `engines/chores` file.
- The only Chores lines are about the old app: `apps/chores-v2.css` in R-1 and `apps/chores.html` in the C-1 duplicates.
- A-2: 0 new or grown files over the cap in Chores.
- P-1: no CHR id is unhomed.

## Notes (not fails)
- **`features/chores/ci.sh` runs `chores-app.json` without `svc=1&merge=1`.** On GitHub (`chv3-app`), the job "Weather: Connections off, switch it on" then fails 18/18, because without the fake keys Weather shows "no key" and has no switch. With the right URL (as in verify 2), it passes 22/22 in all 18 combos (`chv3-app2`). Smallest fix: add `&svc=1&merge=1 --no-toast` to that line of `ci.sh`.
- `ci.sh` as one request (8 commands) came back "RUNNER: no results", probably because it ran past the runner's limit. Split into separate requests, everything ran. It would help to split `ci.sh` into 2 or 3 requests.
- CHR-010: the original "Diet ↗" link has no explicit home in Chores. The Diet widget is on the same Today screen, and rules-check counts CHR-010 as homed. One P-1 line would make this explicit.
- Out of scope: `copiers-verify-2026-12-21.md` records a Chores data-copier fail (records the app cannot read). That is not covered by this app check.

## Could not test
- Tap-to-feedback timing per job (`profile.js --jobs`).
- The Today peek in the real Hub with `chores-widget.css` alone. css-check covers it in the dev page.
- Cross-app links through the door with real Schedule, Grocery, Calendar and Pledge.
- Two real accounts.
- Offline use.
- Real phones and push.
- Screen reader and keyboard.
- Both owners using it.
