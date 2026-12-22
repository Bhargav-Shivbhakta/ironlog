# Skin: confirm re-check, 2026-12-22

Verifier (P-5), Opus 5.5, brief `docs/briefs/app-verifier-brief.txt`, COST RULE: **confirm only**. I checked the 15 fails in `skin-verify-2026-12-21.md` and the extra items I was given. I did not look again at areas that passed last time.
Checked at HEAD `9de7ada` (it includes `2c68681`) in a clean worktree (`/home/claude/work/skin-wt`), so other builders' uncommitted changes in `main` (for example `firestore.rules`) were not part of the test. No app code was changed and nothing was committed. Mutations were made in the worktree only, then restored, and md5 confirmed the files were back as they were.
Evidence is in `/home/claude/work/review/skin-confirm/`: `fixes.js` / `fixes.txt` (84 real-click checks at 390 and 1440), `today-btn.js`, `pattern.js`, `dark.js`, `mig-probe.js`, and `shots/*.png`. GitHub logs are in `/tmp/ci/skc-*`.
The app pages were tested on the Skin dev page (`features/skin/dev.html?app=…`), because the shell does not open them yet. That is known, and a doors builder is fixing it.

## Verdict: PASS, with one test-file fix

All 15 fails are fixed and work with real clicks at 390 and 1440. The extra items pass too: migration, vault record and rules, the recovery key flow, dark mode and the laptop layout.
The automated checks are green except for one tap-counter run. In `skin-progress.json`, the "Today 5 Pattern row" job fails at 1440 because its selector does not match the laptop layout. The row itself opens Insights by a real click at both widths (`pattern.js`). The fix is in the test file, not the app: add `.sk-lcol [data-act="k.tab|insights"].row` (or `button.row[data-act="k.tab|insights"]`) to the job's click selector. The README's "12/12 at 390" for this file was run at 390 only.

## The 15 fails

| # | Fail | Result | Evidence |
|---|---|---|---|
| 1 | Milestones tab gone | PASS | Insights > Progress > Milestones. Add, tick (toast "Milestone done · Undo") and remove all work at 390 and 1440 (`milestones-*.png`) |
| 2 | Month-end review gone | PASS | Month review sheet: 12 Better/Same/Worse choices, score slider shows 8, note, "Save month review" (toast with Undo). The row then says "saved", and reopening keeps 8 and the note (`month-*.png`) |
| 3 | Programme start date gone | PASS | Milestones sheet > Change: a date field, Save moves it to Nov 20 2026 (toast "Start date moved · Undo"), Cancel keeps it, and the Insights row updates |
| 4 | Symptom trend chart gone | PASS | 3 metric chips (Spots, How it felt, Reactions). The chart changes with the chip, and "Last spot counts" sits under it (`insights-*.png`, `dark-app-insights-1440.png`) |
| 5 | Edit size / amount left gone | PASS | Product sheet: Uses left 7, Uses in a full one 50 and Size "30 ml" are saved and still there after reopening. Toast "Amounts saved · Undo" (`product-*.png`) |
| 6 | Day picker and Today gone | PASS | Routine sheet "Go to date" goes to Thursday 1 October. The Today button (44 px) shows only on another day and brings the sheet back to the dev day (Sun 13 Dec) (`today-btn.js`, `routine-oct-*.png`) |
| 7 | 28-day map, no 90-day count | PASS | "Last 56 days" has 56 cells, and "Days complete, last 90" is shown (`routine-*.png`) |
| 8 | New recovery key showed an empty key | PASS | See the recovery key flow below |
| 9 | Vault doc in `skinPlan` | PASS | In the browser, after setup, `skinVault/vault` exists and `skinPlan/vault` does not. Mutation `VK` → `skinPlan` gives 5 test fails. Rules emulator: see below |
| 10 | Today does not match the mockup | PASS | One "We changed today for you." card with 2 rows, one Accept style, Why? in the title line, "2 more under Why?" and Not today, and no other notices. The steps start right after it, and the Photos and Patterns rows are there. Accept gives the toast "… added to today · Undo" (`today-*.png`) |
| 11 | No laptop layout | PASS (built) | At 1440, `.scr--lap` has 2 panes, header tabs Today/Shelf/Photos/Insights all switch, and there is no sideways scroll (`today-1440.png`, `lap-*.png`). Still open, as the README says: the layout uses header tabs where `design/skin-10.html` has a side rail, and the Progress rows are placed where no mockup shows them. Both **need the CEO's OK** (mockup `design/skin-laptop.html`) |
| 12 | A broken `refill` passed all tests | PASS | Mutation `remaining = capacity - 1` → 1 fail (`counts.test.js` "Refilled: full again…"). Mutation without the refill count → 1 fail. Restored, md5 OK |
| 13 | "Locked" badge while open | PASS | Open: the header says "Private". After Lock: "Locked", with no "Private". Wording note, not a fail: the vault row is still titled "Locked with your key" while open (`newkey-shown-390.png`). It describes the encryption, but it reads close to the old problem |
| 14 | Copy button had no icon | PASS | Copy uses `i-copy-plus`, and that icon is in `design/kit/icons.svg` (`newkey-shown-*.png`) |
| 15 | Wide/Tall spots and chips not tappable at 390 | PASS | On a phone the grid draws Wide and Tall as Large and offers only S/M/L (`core/widgets/grid.js:13`, `layout.test.js`), so those jobs go through Details. skin-wide and skin-tall: 32/32 each at 390+1440. The inline stepper and chips: 4/4 each at 820+1440 |

## Extra items

| Item | Result | Evidence |
|---|---|---|
| Copy-only migration (month reviews, milestones, programme phases), made-up data | PASS | `mig-probe.js` (user "alex"). The old docs are byte-for-byte the same afterwards, nothing is deleted, every write is under `users/uidAlex/`, and there are no `skinVault`/`skinPhotos` writes. Phases are shifted to the start date (Nov 15), `review-m1` and an old own milestone stay ticked, and both month reviews are copied. `test/migration/skin-programme.test.js` 3/3. Skin engine + migration tests: 84/84 in UTC, Los Angeles and Auckland |
| Vault record in `skinVault` + rules emulator | PASS | GitHub `skc-rules-mxy3cmsq`: 201/201. That includes "the Skin vault record: a partner can never read or write it, new place or old, even with skinPlan shared at edit" (ok 125) and "skinVault: owner writes and reads; partner and stranger get nothing" (ok 122) |
| New key with the old key | PASS | With no spare (app hidden 15 min), the sheet asks for "Your current recovery key" (not a password field). A wrong key gives "That key does not open the vault…" and makes no key. The right key shows a new key, I saved it confirms it, and the new key opens the vault |
| New key while unlocked, with sign-in | PASS | The sheet asks for the password (`type=password`), and no empty key or Copy button is shown before. A 24-character new key is shown, different from the old one, and Copy puts exactly that key on the clipboard. After I saved it, the old key no longer opens and the new one does |
| Spare key cleared | PASS | Lock: `vaultCanRekey` false. Hidden 14 min: kept. Hidden 15 min (Playwright clock): cleared. Sign-out (`session.changed` with no uid): unit test, and a mutation that removes it gives 1 fail. Note: removing `drop()` from `vaultLock` makes no test fail. It is harmless in practice, because the spare also needs the open key, and the UI check above confirms it is cleared. One assert that `held` is null after Lock would close the gap |
| Dark mode | PASS | ui-check with `theme=dark`, on L (3 looks × 390/820/1440 × Larger) and Today/Insights/Shelf/Photos (390, 1440): all PASS, 0 warnings. Screenshots show the dark theme applied: body `rgb(14,15,16)`, text `rgb(242,242,242)`, 0 JS errors (`dark-*.png`) |
| Laptop at 1440 | PASS | See #11. ui-check of the app pages at 1440 in light and dark: PASS |

## Automated checks (GitHub, HEAD snapshot, each widget size its own request)

| Check | Result |
|---|---|
| Engine + migration tests, 3 time zones | 84/84 each |
| ui-check light: L 3 looks × 390/820/1440 × Larger; Today, Insights, Shelf, Photos 390/1440 | PASS (L: 2 sub-pixel "358>358 / 388>388" warns, the same as before) |
| ui-check dark: the same pages | PASS, 0 warnings |
| buttons.js: L, Today, Insights at 390/1440 | 0 below target |
| peek-compare skin | 60/60 pass. With `--taps`: pass |
| Tap counter: skin-l | 38/38 |
| skin-wide / skin-tall | 32/32 / 32/32 |
| skin-wide-inline / skin-tall-inline (820, 1440) | 4/4 / 4/4 |
| skin-m / skin-s / skin-streak | 12/12 / 6/6 / 4/4 |
| skin-app (Today) | 16/16 |
| skin-days | 6/6 (weekly max 3 taps) |
| skin-progress | **23/24**: "Today 5 Pattern row" at 1440 fails on its selector (see the verdict). Daily max 1 tap, weekly max 3 |
| Rules emulator | 201/201 |

## Not tested / not Skin's

- The shell does not open Skin's app pages yet, so they were tested on the dev page only (known, doors builder).
- The release build: it fails on Training's widget size (known, not Skin's), so there is no budget line for Skin.
- `src/migration/convert-grocery.test.js` fails 3 tests at HEAD because `engines/grocery/cycles.js` is not committed. That is Grocery's, not Skin's.
- Real Firebase and a real sign-in: reauth was tested with the dev stub (`demo-password`).
- The 15-minute timer was tested with Playwright's fake clock, not real time on a phone.
