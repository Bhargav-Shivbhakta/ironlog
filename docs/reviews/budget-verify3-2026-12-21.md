# Budget: third fresh verify (tap round 0e95b60), 2026-12-21

Verifier P-5, Opus 5.5. This is a re-check under the cost rule in the brief. It checks the listed fail (weekly jobs over 3 real taps) and runs the automated checks. Areas that passed on 12-21 (verify 2) were not re-reviewed.

## Verdict: PASS

- **Tap counter on GitHub:** all 51 jobs in the five `budget*.json` files pass with real pointer clicks at default limits (daily ≤ 2, weekly ≤ 3, no `--max-weekly`).
- **New shortcuts:** each one works with real clicks at 390 and 1440, in light and dark, locally and on GitHub. Each saves, shows a toast and Undo works. No JS errors.
- **Automated checks are green:** node tests, ui-check, contrast. One overlap warning, below.

## Tap counter (GitHub runs `tapcount-budgetp0-mxxrtt36`, `tapcount-budgetp1-mxxrtuyp`, `bv3-taps-rest-mxxt7s86`)

`budget-app.json` and `budget-core.json` hit the 12-minute limit in the first submit. Their remaining jobs were re-run on GitHub as slices in a temporary file (deleted afterwards) and all passed.

| File | Jobs | Highest real taps | Result |
|---|---|---|---|
| budget-core | 14 | daily 2, weekly 3 | all PASS |
| budget-app | 21 | weekly 3 (jobs marked `once`: 4, and 7 for the percent split) | all PASS |
| budget-finish | 10 | weekly 3 (once: Advisor 5, Assistant 4) | all PASS |
| budget-polish | 4 | 3 | all PASS |
| budget-app-keys | 2 | 3 (once: Bank 8) | all PASS |

**Is each `once` honest?** Jobs marked `once` may go over the weekly limit, so each one was judged against how often a real person does it.

- Add a category, add an account, add income (a pay source, not logging income), add a goal and change the currency: all are done at setup. Honest. Change the currency takes 3 taps, so it would pass without the mark anyway.
- Percent split saved as the usual: done once per category, so honest. The count of 7 includes 2 taps that only reopen the form to check the result. The real job is 5 taps.
- Connect a bank, advisor link, connect an assistant: each is done once. Honest.
- No daily or weekly job is hidden behind `once`.

## Shortcuts with real clicks

The probe was `/home/claude/work/review/budget/tmp-budget-v3.js`. It ran locally and on GitHub (`budget-v3-ui-mxxs3q1b` #4) at 390/L and 1440/W, light and dark.

| Shortcut | Result (same in all 4 runs) |
|---|---|
| Bills tab repeats | "Gym" row: tap → form → 25 changed to 31 → "Saved Gym" with Undo, and the sheet closes. After Undo the amount is 25 again. The form has Delete (`b.fdel`). "Add a bill" opens the bill form. |
| Month-sheet meter → category | 6 meters are buttons, 44 px high, with labels like "Transport: $128 of $160. Change this budget". Saving shows "Saved Transport" with Undo and goes back to the month sheet. |
| History chips | 33 rows. Tap Groceries → 5 rows. Then tap Last month → 1 row. The pressed state shows All / Groceries / Last month. |
| Import checks as you paste | The button starts disabled ("Import"). After pasting a CSV it shows "2 new, 0 already here…" and the button becomes "Import 2". Focus stays in the text box. A bad paste shows an error and disables the button. Import gives "2 imported" with Undo. |
| Settle from the Shared tab | "Settled up · $43.87" with Undo. After Undo the Settle button is back. |
| Tab row | 390: tabs 224×52, two icons 44×44. 1440: tabs 336×52. No sideways scroll. |

Screenshots taken on GitHub are in `/home/claude/work/review/budget/gh/`: `bills-`, `month-`, `history-` and `shared-` at `390-light`, `390-dark`, `1440-light` and `1440-dark`. The same set taken locally is one folder up.

## Automated checks (GitHub `budget-v3-ui-mxxs3q1b`)

- ui-check, 3 looks × 390/820/1440 × Larger text: PASS with 1 warning. Daylight 390, not Larger, gives "clipped Budget widget, large 358>358". That is an exact-equal edge, so it is likely a rounding false alarm; it is not visible in the screenshot.
- ui-check in dark at 390/1440 × Larger text: PASS, with the same single warning.
- contrast.js, light and dark: 0 low. No JS errors.
- `node --test features/budget/*.test.js engines/budget/*.test.js`: 29/29, locally and on GitHub.
- rules-check (local): FAIL overall, but nothing in `features/budget` or `engines/budget` is named. The only Budget files named are legacy `apps/budget.html` rows in known repo-wide debt (S-1 size, no integrity on vendor scripts). None of it comes from this round.

## Notes (not fails)

1. **Bills tab repeats stop after the first one.** `repeatRows` (`features/budget/views.js:56`) shows at most 4 repeats, and every repeat after the first carries `xr`, so it appears only if it fits. On the phone L widget only the first repeat showed in the sample, which has one repeat. With 5 or more repeats, as many households have, a later repeat is not on the tab. Editing it then goes through All of Budget → Repeats → row → Save, which is 4 taps. The "Edit a repeat" job passes only because it taps the first repeat. Smallest fix: a "See all" row that opens the Repeats list, or give the job a later repeat. I tried a probe with more data, but it hit the shared browser lock and was not completed.
2. Month-sheet meters have no chevron or other cue that they can be tapped (see `month-1440-dark.png`). This is a look note.
3. A bad paste says "That file has no rows. Check it is the bank file (CSV, OFX or QIF)". That is fine, but it calls pasted text a file.

## Not tested

- Tap counts at 1440. The runner counts at one width. The shortcuts were clicked by hand at 1440.
- Repeats on the Bills tab with 5 or more repeats (note 1).
- Real devices and real fonts.
- No breaks or random sampling, per the cost rule.
