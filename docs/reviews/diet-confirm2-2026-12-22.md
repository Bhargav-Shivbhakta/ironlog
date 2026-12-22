# Diet: second confirm re-check (2026-12-22)

I'm a fresh verifier (P-5, I did not build this) working from `docs/briefs/app-verifier-brief.txt` under the COST RULE, so this pass only confirms
the 3 fails in `docs/reviews/diet-confirm-2026-12-22.md`. I checked a clean git worktree of **HEAD aff0bfa**, which is also `origin/main`.
The shared tree's uncommitted work was left out. I changed no app code and committed nothing.
My probes are in `/tmp/dv2probe/`, outside the repo. Screenshots: `/home/claude/work/review/diet/confirm2-*.png`.

## Verdict: PASS

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | Safety wording | **PASS** | See 1 |
| 2 | Two food logs in the same millisecond both stay, ids in `d-<ms>` form | **PASS** | See 2 |
| 3 | Look back at a recent day in 3 taps or fewer, not marked "once"; week and day arrows work | **PASS** | See 3 |
| 4 | Diet node tests | **PASS** | `node --test engines/diet/test/*.test.js features/diet/*.test.js`: 160/160 |

## 1. Safety wording
- `grep -rn "afe for everyone"` over the whole worktree, including `design/`, finds the phrase in no code, mockup or engine file. It remains only as quotes of the old text, in records of past reviews: `features/grocery/README.md:175` (a before/after row), `docs/reviews/diet-verify-2026-12-21.md`, `docs/reviews/diet-confirm-2026-12-22.md` and `docs/SIGNOFF.md`.
- Every no-allergen result reads "No allergen found" and has the packs line:
  - Diet Cook: the group heading `NO_FINDING` and the recipe detail, each with `CHECK_PACKS`, at `features/diet/cook-app.js:8-9,82,91`. Both are pinned by `model.test.js:113-114`.
  - Grocery Swap: `features/grocery/sheets-b.js:90` gives "No allergen found for anyone on your list." plus "Based on the labels we have. Check the packs."
  - Grocery Meal ideas: `features/grocery/g10-a.js:44` gives a per-row "No allergen found" plus the packs note under the list.
  - Mockup: `design/grocery-10.html` (2 chips) reads "No allergen found · Check the packs".
  - Comment: `engines/grocery/substitutes.js:1` is reworded.

## 2. Same-millisecond food logs
- The fix: `engines/diet/engine.js:23-24` keeps one `issued` Set for the life of the engine and passes it in every `ctx`. `entryId` (`engines/diet/log.js:15`) then moves to the next millisecond that is not used yet, checking both `S.diary` and `issued`.
- My probe is `/tmp/dv2probe/same-ms.test.mjs`. It uses the real store, memory backend and `createDiet`, with the clock frozen at 1766000000000. **6/6 pass:**
  - two logs one after the other: 2 entries, `d-1766000000000` and `d-1766000000001`
  - two logs at once (`Promise.all`): 2 entries
  - three at once: `["d-1766000000000","d-1766000000001","d-1766000000002"]`, each matching `/^d-\d{13}$/`
  - both earlier pure-function cases still pass
- A note outside this item: `logFullDay` (`log.js:142`) still uses `d-${now}-${i}`. Each meal is logged only once there, because meals already eaten are skipped, so I don't count it as a fail.

## 3. Recent day, and the arrows
- In `tools/test/jobs/diet-history.json`, no job has a `"once"` flag. H3 is now `taps: 2` (the card's date, then yesterday) and H4 is `taps: 3` (the card's date, the week back arrow, then the day).
- Tap counter on GitHub, `tools/ci/submit.js` run `dc2-taps-history-mxy52k24` (snapshot of aff0bfa), at 390 and 1440: **20/20 runs pass**. H3 passes as weekly at 2 taps and H4 as weekly at 3 taps at both widths.
- Real clicks with `/tmp/dv2probe/arrows.cjs` at 390 and 1440: **14/14 pass**, no JS errors.
  - This week's ← goes from 14–20 Dec to 7–13 Dec, and → comes back. The targets are 44×44.
  - Tapping yesterday in the week shows it.
  - The day sheet's ← goes from Today to Yesterday to Tue 15. Then → goes to Yesterday and on to Today.
  - Screenshots: `confirm2-week-*.png` and `confirm2-day-*.png`.

## Not tested
- ui-check, buttons.js and the other Diet tap files were not re-run. Those areas passed on e4b833c, and aff0bfa changes only `features/diet/widget.js`, `features/diet/extra.css` and `diet-history.json`, which the tap run above covers.
- The full `--preset node` run was not repeated.
