# Schedule: confirm re-check of fix round 5, 2026-12-21

Verifier (P-5, fresh agent, Opus 5.5). Brief: `docs/briefs/app-verifier-brief.txt`, the cost rule for a re-check. I checked only the verify-5 fails (L, K, M), the small "Edit categories then ×" item, the tapcount page hints, a touch drag on the grid at 390, and the automated checks. Areas that passed earlier were not checked again.

The code was commit `41ac12e`, run from a **clean clone of HEAD** (`/tmp/cvc`), so no other builder's uncommitted work was included. Every click and check ran on GitHub through `tools/ci/submit.js`. I changed no app code and committed nothing.

Evidence:
- Scripts: `/home/claude/work/review/confirm/scripts/sch.js` (dev page) and `schdoor.js` (the real door).
- Screenshots: `/home/claude/work/review/confirm/shots/`.
- GitHub runs: `/tmp/ci/cf-sch-*`.

## Verdict: FAIL (1 fail, small, in the test tool only)

All four fixes work with real clicks at 390 (touch) and 1440 (mouse), with 0 JS errors. One automated check fails: `ui-check.js` does not know the new `noclip` step, which this commit added to the job files.

## The listed items

| # | Item | Result | Evidence |
|---|---|---|---|
| L | The discard footer can be read at 390 and 1440, with normal and Larger text | **PASS** | "Discard changes?" has its own line, and Keep editing and Discard share the next line. Each button is 44 px tall, with no text cut off.<br>• 390, Larger text: 182 and 145 px wide.<br>• 1440, Larger text: 205 and 168 px wide.<br>• Keep editing keeps "Morning run X".<br>(`cf-sch-clicks/1.log`, `L-footer-390-large.png`, `L-footer-1440-large.png`) |
| K | SCH-085: edit, move and delete a task from Schedule, each with Undo, and the change shows in To-Do | **PASS** | Tested in the **real door** `app/schedule/`. I added 4 tasks through the hub's To-Do adapter and linked them to today's Deep work block. Then I used Your day → task row → Edit task, and read To-Do's engine (`__hub.engine('todo')`) after every step. At both widths:<br>• Rename → "Renamed by verifier saved in To-Do". The engine has the new title, and Undo puts the old one back.<br>• Move to tomorrow → due 2026-12-22. Undo sets it back to 12-21.<br>• Day chip Wed 23 + Save → due 2026-12-23. Undo sets it back.<br>• Delete → `deleted:true`. Undo sets `deleted:false`.<br>(`cf-sch-door2/1.log`, `K-edit-390.png`) |
| M | SCH-104: a tap or drag on empty grid space opens Add with the day and time, and a tap on an event opens its edit form | **PASS** | • Tap on empty space, 390 touch and 1440 mouse: Add opens with the day `2026-12-16` and start `22:15`, which is the tapped position rounded to 15 minutes (I expected about 22:14).<br>• Mouse drag at 1440: Add opens with the day `2026-12-17` and start `13:30`, from the top of the drag (I expected about 13:24).<br>• Tap on "Team call": its event form opens with title, day, start, end and repeat. |
| — | Touch drag on the grid at 390 (asked for) | **Note, not a fail** | A finger drag on empty grid space opens nothing: the sheet stays on This week with the grid (`M-drag-390.png`). On a phone, a drag inside a scrolling sheet scrolls, and a tap still adds. The original only listened for `mousedown`, so it had no touch drag either. |
| — | Edit categories, then ×, asks first | **PASS** | × on the categories sheet shows "Discard changes?". Keep editing brings back "Read a book", and Discard closes everything (0 sheets). Checked at 390 and 1440 (`cats-x-*.png`). |
| — | `tapcount-all.js` page hints | **PASS** | `plan` now adds `&banner=1` to `schedule-banner.json` and `&time=06:50` to `schedule-review.json`. Both pass on GitHub: banner 2/2, review 1/1. |

## Automated checks

- **Unit tests** (clean tree): Schedule, integration and router, 143/143. All 287 tests across the 3 apps also pass on GitHub. Q-1 in rules-check: 1582/1582.
- **Tap counter** (`training-taps.js` on GitHub):
  - `schedule-l.json`: 50/50 pass, daily at most 2 taps. Jobs 48–50 (rename, move, delete a task) take 3 taps each.
  - Jobs 44–47 and 51 are marked `once` (5, 6, 5, 6 and 4 taps).
  - S 4/4, M 5/5, Tall 5/5, Wide 7/7, banner 2/2, review 1/1.
- **clip-check, sheet-sweep, drag-check**: PASS. **ui-check** S/M at 390 and 1440 and W/T at 1440, with Larger text: PASS.
- **ui-check L** (precision × 390/820/1440 × Larger text, with `schedule-l.json`): **FAIL**. The fail is jobs 3/50 in every run:
  - Jobs 44, 45 and 47 stop with `unknown step {"noclip":".sheet .sheet-foot"}`.
  - The rest passes: contrast, text13, targets and js.
  - One warning: "Study session missed / See" is clipped by 10 px in the L widget header (`338>328`).

## Fail

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | `ui-check.js` can't run the new `noclip` job step. `41ac12e` added the step to `schedule-l.json` and to `training-taps.js` (via `tools/test/lib/noclip.js`), but not to `ui-check.js`. So the main check builders and reviewers run fails on jobs 44, 45 and 47. The app itself is fine: the same jobs pass in the tap counter, and I measured the footer myself. | `/tmp/ci/cf-sch-ui-mxxw7i2x/1.log`: `unknown step {"noclip":…}` ×3 in each of the 6 runs | In `ui-check.js`'s job runner, add `else if (s.noclip) { const c = await require('./lib/noclip')(p, s.noclip); if (c.length) throw new Error(c.join('; ')); }`. Then run `ui-check` L again. |

## Not tested
- A real phone and real touch (I used emulated touch through CDP) and VoiceOver.
- Dark mode and the almanac and daylight looks for L. The cost rule asks for the automated run, and I ran precision only.
- Areas that passed in verify 5 were not sampled again.
- `tools/perf/profile.js` gives "ready -" for every door, so I did not use it here (see the Grocery confirm).
