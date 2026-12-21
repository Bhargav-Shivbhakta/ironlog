# Schedule: fifth fresh verification, 2026-12-21

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5, fresh agent. Brief: `docs/briefs/app-verifier-brief.txt`, with the cost rule for a re-check. I checked fix round 4, `fd4acd9`, at HEAD `d92a649`. Nothing under `features/schedule`, `engines/schedule` or `apps/schedule*` changed after `fd4acd9`. I did not change app code and did not commit. The GitHub snapshots also carried other builders' uncommitted edits (`app/`, `features/today/`, `tools/`).

Evidence:
- Click scripts: `/home/claude/work/review/schedule/v5/scripts/a.js` to `d.js`. Output: `v5/a.log`, `b.log`, `c.log`, `d.log`.
- Screenshots: `v5/shots/`.
- Rules output: `v5/rules-check.txt`.
- GitHub runs: `/tmp/ci/sv5-*/`.

## Verdict: FAIL

Both lost features from verify 4 are back and work, and every automated run is green. Three things still fail:
- **L**, new in this round: the new discard prompt can't be read.
- **K**, older: the control-by-control comparison found a task gap the earlier rounds missed.
- **M**, the builder's own open item: SCH-104.

## The verify-4 fails, re-checked (real clicks at 390 with touch and at 1440 with a mouse, 0 JS errors)

| # | Was | Now |
|---|---|---|
| I, SCH-067 | Unsaved block edits were lost without asking | **Back.** After typing in a block:<br>• ×, Escape, a scrim click and Cancel each show "Discard changes?" with Keep editing and Discard.<br>• Keep editing keeps "Morning run X".<br>• Discard on ×, Escape or scrim closes the sheet and the edit is not saved. Discard on Cancel goes back to the list, which still shows "Morning run".<br>• With nothing changed, × and Escape close at once.<br>• Dragging the grabber down shows the plain dialog "Discard changes? What you typed here will be lost."<br>• Edit categories, then Back to the block, keeps "Morning run X". (`a.log`) |
| J, SCH-063 | You couldn't choose a block's category | **Back.** Category chips: Automatic (the default), then Sleep, Events, Training, Meals, Chores, Self-care, Study, Work, Other.<br>• Picking Meals and saving gives "Morning run saved Undo".<br>• The row reads "30 min · Meals".<br>• When you reopen the block, Meals is checked.<br>• Undo works. (`b.log`, `shots/a063-chips-390.png`)<br>• My break 3 (the engine ignores `b.category`) is caught by a test. |

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| L | **The discard prompt's buttons are squashed and their words overlap**, at 390 and 1440, with normal and Larger text. "Discard changes?" takes the whole row (`flex:1 1 100%`). The footer does not wrap (`design/kit/overlays.css:11`), so Keep editing and Discard shrink to 44 px wide. Their text overflows: "Keep editi" runs into "Discard". The tests did not catch it: jobs 44 and 45 click the buttons by selector, and clip-check never opens this state. | `d.log`: `["Keep editing",266,310,44,"CUT"],["Discard",318,362,44,"CUT"]`; `shots/prompt-390.png`, `prompt-1440.png` | `features/schedule/schedule.css:265`: add `.sheet[data-app="schedule"] .sheet-foot:has(.foot-msg){flex-wrap:wrap}`, so the message sits on its own line and the two buttons share the next one. Add a clip assert on this state to job 44. |
| K | **SCH-085: you can't edit, delete or move a task to another day from Schedule.** The original task row has Edit, Delete, Move and Focus (`data-edittask`, `data-deltask`, `data-movetask`, `data-focustask`, `apps/schedule.html:2472-2499`). The new task rows, in "Your day" and in the Tall Tasks section, have only Tick and Focus. The P-1 list does not include it, and the builder's comparison table leaves out the task panel. | `c.log`: `s.lk.tick … ; s.t.focus …` only; `shots/sch085-day-390.png` | Add "Open in To-Do" (`deps.open('todo', task)`) on each task row. That gives edit, delete and move a home in one control. If it should stay out of Schedule, list it in P-1 and get the CEO's OK. |
| M | **SCH-104: clicking or dragging on empty grid space no longer adds an event.** In the original, a mousedown on an empty day column opens the event form for that day, with the start time rounded to 15 minutes (`apps/schedule.html:3064-3095`). The end of a drag is not used. The new grid column is one button that opens the day. The builder marks this as an open item, not P-1. Adding on a day still works (Wide has + per day, and the day sheet has "Add on this day"), but the time is not filled in. One more small loss: in the original grid, clicking an event opened its edit form. Now it opens the day. | `a.log` "SCH-104 … add sheet open 0"; `features/schedule/sheets.js:67-68` | Tap on empty space in a `.wg-col` opens `add.open` with that day and the start time rounded to 15 minutes, filled in. Tapping an event `<i>` opens `b.open`. Or list both in P-1 with the CEO's OK. |

**The routine day-tab guard: not a fail.** In the original, all days are edited as one draft, and switching tabs keeps that draft. In the new editor you save each block by itself. While the block form is open, the day chips are hidden: there are 7 in the list and 0 in the editor (`a.log` DAYTAB). Your typing can't be lost by switching days.

**Small, not a fail:** with an edit typed, Edit categories, then × on the categories sheet, closes everything without asking, and the draft is gone (`a.log` "draft then close from categories"). Fix: the same `dirty()` check while `draftReturn` is set.

## Control-by-control (the original `apps/schedule.html` against the new app)

I listed every listener in the original: 46 click, 17 change, 6 input, 2 mousedown and 2 keydown, plus the class-delegated `re-*` routine editor. I mapped each one to the builder's table in `features/schedule/README.md`. What the table gets wrong or leaves out:
- **Task panel** (`taskcheck`, `focustask`, `fit-task`, `edittask`, `deltask`, `movetask`):
  - Tick, Focus and Fit have a home.
  - Edit, Delete and Move do not (fail K).
- **Week grid:** the click on empty space and the click on an event are lost (fail M).
- Everything else in the table I agree with:
  - the Who badge (P-1: profiles);
  - Today and Stats (Insights);
  - day prev and next (Go to a day);
  - quick add of a Task, Event or Chore (Add kinds);
  - Focus start, pause and end;
  - the notification banner;
  - the grocery and workout toggles (Automations, P-1);
  - search;
  - showing done blocks (`past.tog`);
  - the chore tick and delete (Chores owns these, P-1);
  - the event form's repeat and delete;
  - the routine editor rows;
  - Escape and the overlay.

## Full check (only what the cost rule asks for)

**Tests and breaks.**
- `node --test engines/schedule/test/*.test.js features/schedule/peek.test.js`: 91/91.
- I made three breaks in a scratch copy (`/tmp/sv5b`, restored, re-run 91/91). All three are now caught:
  - `overlapping` with `<=`: 2 tests fail.
  - `CAN_MOVE.meal = true`: 1 fails (AUT-050).
  - ignoring `b.category`: 1 fails (SCH-063).

**Taps, with the real counter** (`training-taps.js` on GitHub):
- Daily jobs take at most 2 taps.
- Weekly jobs take at most 3 taps, except jobs 26, 27, 33, 34, 37, 42 and 44-46, which are marked `once`. Jobs 44-46 take 5 taps.
- Banner Done takes 1 tap and Snooze takes 1 (`&banner=1`). The 06:50 review Yes takes 1 tap.
- The full L run timed out at 20 minutes on job 37 (`sv5-taps/2.log`), so I re-ran jobs 38-46 alone: 9/9 PASS (`sv5-taps2`).
- Note for the tool: `tapcount-all.js plan` leaves `&banner=1` and `&time=06:50` off the page for the banner and review job files, so those always fail there.

**Look (GitHub):**
- ui-check L in precision, daylight and almanac × 390/820/1440 × Larger: jobs PASS(45), contrast PASS, js PASS, 0 FAIL.
- Dark L at 390 and 1440: PASS.
- S, M, Wide and Tall in light (`sv5-rest-light`) and in dark (`sv5-rest-dark2`): PASS.
- The 06:50 review job in light (390/820/1440) and dark (390/1440): PASS. The only warning is the ellipsis 253>253.
- `&long=1` and `&time=06:50&long=1`: PASS. The same 10 px "Study session" clamp warning, as the README says.
- clip-check in light and dark, a11y (axe and Tab), drag-check, and sheet-sweep 10/10: PASS.
- buttons.js: 0 below target.
- None of these runs open the discard prompt, which is why they missed fail L.

**Speed:** the schedule peek is 4.7 KB gz (`build.js`).

**rules-check** (`v5/rules-check.txt`):
- Overall FAIL, from other areas. The one Q-1 failure is a Grocery and To-Do routing test (1580/1581), not Schedule.
- P-1: 0 lost or homeless.
- Schedule's lines are the same as before: R-1 (`apps/schedule-v2.css` is not precached), A-2 (`apps/schedule.html` is 3238 lines), and S-1 (the landing is ×3.4 over budget).

## What I could not test
- A real phone, real touch (I used emulated touch) and VoiceOver.
- Push with the app closed, and the native widgets.
- Ticks arriving in the other apps (I saw the toasts only).
- Offline, the service worker, and the rules emulator.
- Door perf.
- I re-ran no areas that passed in verify 4 (the 10 random ids, privacy, words) beyond what is listed above.
