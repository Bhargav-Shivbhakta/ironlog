# To-Do: confirm re-check of the verify-4 fail, 2026-12-21

Verifier: P-5, a fresh agent (Opus 5.5). Brief: `docs/briefs/app-verifier-brief.txt`, using the cost rule for a re-check. I checked only the one fail from `todo-verify4-2026-12-21.md` and then the automated checks.

The code under check is commit `eabdb3b` (`features/todo/model.js:20`). I ran everything from a clean clone of HEAD on GitHub (`tools/ci/submit.js`). I changed no app code and committed nothing.

- Script: `/home/claude/work/review/confirm/scripts/todo12.js`
- Screenshots: `/home/claude/work/review/confirm/shots/todo-done-*.png`
- Run: `/tmp/ci/cf-gt-clicks-mxxw7g9j/2.log`

## Verdict: PASS

## The listed fail

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | The done time follows the 12/24-hour setting | **PASS** | I mounted the dev page with `hour24: () => false` and then `true`, the way the door passes it in. I ticked a task with a real tap at 390 and a real click at 1440, then opened Views → Done. The 12-hour runs show "Done at 11:16 pm" at 390 and 1440. The 24-hour runs show "Done at 23:16" at 390 and "Done at 23:17" at 1440. There were 0 JS errors. `hhmm` now goes through `timeShort`. |

## Automated checks
- **Unit tests:** `engines/todo` and `features/todo` pass 74/74 on the clean tree. "One time format follows the 12/24-hour setting" passes. On GitHub, Q-1 is 1582/1582.
- **ui-check:** L with `todo-l.json`, in all 3 looks, at 390 and 1440, with Larger text. Result: **PASS**, jobs 29/29, contrast PASS, no JS errors. There are 4 warnings, all daylight overlap. These are the same as before.
- **Tap counter on GitHub:**

  | Job file | Passed | Most taps |
  |---|---|---|
  | M | 3/3 | |
  | S | 2/2 | |
  | Up next L | 9/9 | |
  | Up next M | 2/2 | |
  | Up next S | 2/2 | |
  | Tall | 11/11 | weekly at most 3 |
  | Wide | 4/4 | |
  | L | 28 before my 30-minute limit, 0 fails | daily at most 2, weekly at most 3 |

  L has 29 jobs, so the last one did not run in the tap counter. It did pass in the ui-check run above.

## Not tested
- The 12-hour setting in the real door, flipped from Settings. I used the dev page with the setting passed in.
- "Sam ticked it at …" rows: the dev data has no partner tick today.
- Areas that passed in verify 4. The drag-handle OK point for the lead is still open from verify 4. It is not a verifier fail.
