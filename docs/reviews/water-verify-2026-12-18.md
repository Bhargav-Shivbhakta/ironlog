# Water: fresh verification, 2026-12-18

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5, brief `docs/briefs/app-verifier-brief.txt`. Checked `features/water` and `engines/water` at HEAD (`c9e4faa` and later; no Water file changed during the review).
I did not change app code and did not commit. Evidence is in `/home/claude/work/review/water/`:
- GitHub run logs: `/tmp/ci/wv-*`.
- Screenshots in `shots/`, taken on GitHub with real fonts.
- My scripts in `scripts/`. Two temporary runners, `tools/test/_wv-*.js`, were deleted after use.
- `rules-check.txt` and `rules-check-verbose.txt`.

## Verdict: FAIL

Most of the app is solid:
- Goldens pass, and both of my own breaks were caught.
- All 10 random feature ids work by real clicks, apart from the 3 display toggles that don't exist (fail 1).
- ui-check passes for every size, look and width, with Larger text, in light and dark.
- Every sheet passes text size, targets, overlap and contrast, in light and dark.
- The long-content pass is 90/90, `buttons.js` finds 0 below target, the rules emulator passes 166/166, and there are 0 JS errors.

It fails on four things: feature parity (P-1), a streak that stops at 121 days, the 7-day bars bunching up under GitHub's Chromium, and wordy settings (U-10).

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **P-1: live ids with no working home, and drops without the CEO's word.** WID-167 "Plan for the day", WID-168 "30-day chart", WID-169 "When you drink" and WID-170 "Streak" are the live widget's display toggles (`assets/app.js:3707` `WIDGET_TYPES.water.blocks`). The home map says they live in "Settings sheet (Water)" (`docs/features/home-map-widgets.md:175-178`), but that sheet has none of them. They aren't in the README's P-1 list either; the README says only "not wired" (`features/water/README.md:98`). WID-171 (drinking animation, home map line 179 also says the Settings sheet), HUB-081 (pantry water forecast) and P-1 items #1 to #8 are listed as "CEO to confirm", but DECISIONS.md has no Water entry. rules-check P-1 can't catch this, because a home row exists. | `scripts/random10.js` (real clicks): the WID-167, WID-170 toggle and WID-171 checks FAIL; the Water settings text is in `words.txt` lines 28-83. `grep -i water docs/DECISIONS.md`: no P-1 decision. | Either add the 4 toggles to Water settings (Show: plan, 30-day chart, when you drink, streak) or put them in the README P-1 list. Fix the 5 home-map rows to say where they really are. Ask the CEO about P-1 #1 to #8 and log the answer in DECISIONS.md. |
| 2 | **The streak stops at 121 days.** The engine loads a 120-day window (`engines/water/config.js:14` `windowDays: 120`), and `streak()` only counts inside it. The live app counts up to 400 days (`assets/app.js:832`, `RULES.streakCap: 400`). With 5 years at goal, the widget shows a 121-day streak; live shows 400. The goldens test the pure function on full data, so they miss it. | `scripts/streak5y.mjs`: `streak 121`. With mixed data (`speed5y.mjs`) the streak is 1, which is correct. | When the streak reaches the window edge, read older days (one query before the window, only in that case), or keep a running `streak` on the day record. Add a golden case with a streak longer than 120 days through the engine. |
| 3 | **The 7-day bars bunch up under GitHub's Chromium (Playwright 1.49.1, Chromium 131).** On L (390, all 3 looks, light and dark) and Tall (1440), all 7 bars sit in the first 84 px, and the day letters sit 20 px apart beside them, filling about a third of the row. The rest of the row is empty. The cause: `.bars7btn` is a `<button>`, and this Chromium's built-in button style gives it `align-items: flex-start`, so `.bars7` shrinks to its content. Local Chromium 158 stretches it and looks right, so the builder's checks passed. The approved mockup shows the same bunching on GitHub (`mock-precision-1440.png`, L and Tall). Not every browser stretches a flex button's children the same way, so a phone browser may show the bunching too. No checker flags it: nothing overlaps or clips. | `/tmp/ci/wv-bars-mxsim2ol/1.log`: `"btn":[328,"flex","flex-start"],"bars7":[84,…]`, bars at 0-72 px and labels at 0-120 px. `shots/w-L-precision-390.png`, `w-L-almanac-390.png`, `w-T-daylight-1440.png`, `dark-L-390.png`. Local, for comparison: `local-L-390-a.png`. | `features/water/water.css:35`: add `align-items:stretch` to `.bars7btn`. Fix the mockup's copy too. Re-check on GitHub. |
| 4 | **U-10 words.** Water settings has a hint line under 9 options: "24-hour time" ×2, "A button press ticks the open planned drink closest to that time", "A nudge at each planned time", "Only while the app is open. Not a phone push.", "Ahead or behind, on the widget", and the three automation sub-lines. The Hot-day goal and Import from Health rows say **"Turned off in Water settings."**, inside Water settings. That is the `off` status message (`engines/water/adapters.js:7`) showing in place of the hint (`sheets.js:34,45`). The plan sheet repeats "A nudge at each planned time" and "Goal, units, drink sizes". The Insights sub-title "Plain advice first, the numbers behind Why?" is a note for builders, not for the person (`features/water/insights.js:27`). The Insights "Why?" table shows ISO dates ("2026-12-07"). | `words.txt` (on-screen text of every sheet), `shots/sheet-settings-*`, `sheets.js:42-48` | Names only, with any explanation behind one info tap (as Clock did). Don't show `MESSAGES.off` as a row's sub-line (`svc()` should return '' for `off`). Drop the Insights sub-title. Show dates as "Mon 7 Dec". |

Not fails, but worth fixing:
- The README is out of date. It says "No Firestore rules tests", but `test/rules` covers `water` (personal, grants, kinds): 166/166 on GitHub. It also says 42 Water tests in one place and 45 in another; the real count is 45.
- `hhmm` in `engines/water/units.js:8` duplicates `engines/clock/time.js` (C-1 duplicates, existing debt).
- `buttons.js` measures only the rest scene; the open sheets aren't measured. I covered the sheets with my own contrast and target pass (below).

## Checks run

**1. Parity.** These 10 ids were picked at random (`shuf`, `random10.txt`) and clicked for real on `dev.html` L at 390 (`scripts/random10.js`):
- WID-147: Glass button, total 1250 → 1500.
- WID-170: the streak line shows "6-day streak". The display toggle is missing (fail 1).
- WID-148: Custom amount, 330 chip then +50, "Log 380 ml", total +380.
- WID-157: renamed the first button to "Cup", 200 ml. The widget button logs 200.
- WID-158/159: start 08:00 and finish 19:30 are saved, and Auto-plan stays inside that window.
- WID-163: Snooze by 30 min. The next drink moves from 12:00 to 12:30 ("Next drink moved to 12:30").
- WID-161: the Reminders switch goes on → off.
- WID-171: not built (fail 1).
- WID-167: the toggle is missing (fail 1).
- Undo from the toast restores the total. 0 JS errors.

Mockup controls: every `w.*` action in `design/widgets/water.html` (add, addplan, auto, bell, bellset, clog, cset, cstep, custom, days, dnav, dsel/scrub, plan, planopen, pml, ptick, rm, skip, snooze, undo) exists as `wt.*`. The screenshots at 390/820/1440 match the mockup's layout in every size, including the bunched bars of fail 3.

**2. Correctness.**
- `node --test engines/water/test/*.test.js features/water/*.test.js`: 45/45, with 46,943 golden comparisons.
- My own breaks:
  - `toUnit` oz `round → floor`: caught (1 fail).
  - `goalFor` bonus `=== today → !==`: caught (2 fails).
  - Both files restored; `git status engines/water` is clean and the tests pass 43/43 again.
- Core jobs (core-jobs-2 §15): the jobs files run by `training-taps.js` on GitHub. Result: **see "Taps" below**.
- The undo paths are covered by my clicks and the jobs.
- Extras on GitHub (`water-extra.js`):
  - evening nudge from 20:00, none at 10:40;
  - household line;
  - pantry select;
  - offline logging (1250 + 250 = 1500);
  - 0 JS errors.

**3. Look (GitHub, real fonts).**
- ui-check, 3 looks × 390/820/1440 × Larger: S, M, L, W and T PASS. Warnings are sub-pixel only: S Daylight 390 at 173>173, W Daylight 820 at 788>788.
- Dark (`&theme=dark`, checked `data-theme=dark`): S, M, L (390/820/1440), W and T (820/1440), all × Larger: PASS.
- Contrast 0 low (5-30 pairs per run).
- Every sheet (Custom, Plan, 30 days, Settings, Insights), scrolled through: text13, targets, overlap and real-pixel contrast in 3 looks × 390/1440 × light/dark, plus Larger at 390. **90/90 PASS**, 45-90 contrast pairs per sheet (`/tmp/ci/wv-sheets-*/1.log`).
- `buttons.js` L at 390/1440, 3 looks, light and dark: 240 measurements, 0 below target, auto-dark opt-out ok.
- Long-content pass (`water-long.js`): 90/90 PASS.
- My clipping scan of every widget and sheet in every look and width: nothing clipped and no ellipsis (`/tmp/ci/wv-shots2-*/1.log`).
- Mockup comparison: same structure, same controls, same type ramp. Fail 3 is shared with the mockup.

**4. Words (U-10).** Fail 4. The widget itself is short and plain ("650 ml ahead of pace · 6-day streak", "12:30 · Drank it"). The evening nudge and the Ask line are short. The Insights headline "Water is going well." is fine.

**5. Privacy and security.**
- No names, emails or health values in `features/water`, `engines/water`, the Water jobs or the test scripts. The only hit is the README's note on `costco-water`, describing the old live code.
- Kinds `water` and `waterPlan` are personal (U), follow the share level, and are in `shareableKind` and `dayKind`. The rules emulator passes 166/166 (`wv-rules2`).
- No fetch or XHR in the client. The weather and health services go through the injected server `call()` and are off by default; lat/lon are rounded on the client.
- Escaping: button names set to `<img onerror>`, `"><b id=bx>` and `<svg onload>` ran nothing in L, Wide and every sheet (`scripts/xss-speed.js`). The K-5 heuristic flags 2 writes in `widget.js`, but they take escaped templates. The 2 `new Function` hits are in the test-only `engines/water/test/live.js`.

**6. Speed.**
- `tools/release/build.js`: "water (peek) 8.0 KB" first paint, within budget. `water-extra`: 40.2 KB gzip of 80 KB.
- 5 years (1,826 records, 8 drinks a day, memory store), ×4 phone estimate: load 8.4 ms, add 4.3 ms, auto-plan 4.8 ms, streak/series/stats/pattern/pace ≤ 0.2 ms (`scripts/speed5y.mjs`). Reads are bounded to 120 days, which is the cause of fail 2.
- `profile.js` and `taps.js` were not run, because Water has no door.

**7. rules-check** (`rules-check.txt`, verbose with `--only=P-9,LEGACY,P-1`). Overall FAIL from other apps. For Water:
- P-9: no Water hit.
- A-2: no Water file over 400 lines (largest `engine.js` 179).
- C-1 new code: PASS. Existing duplicate-name debt lists Water helpers (`hhmm`, `modeOf`, `amt`…).
- K-5: `features/water/widget.js` 6 writes, 2 flagged by the heuristic (escaped, see 5).
- R-1 cache bump, O-1 and DATA: PASS.
- Q-1's only failing test is Skin's peek ("Skin (private) has no peek"), not Water.
- The `node` preset on GitHub: 1576/1577 pass, 1 skipped.

## Taps

TAPS_PLACEHOLDER

## What I could not test
- A real phone (iPhone Safari), whether fail 3 happens there, and push or real notifications.
- The Swift Health reader (no Xcode).
- The real weather and health servers. I checked only the client-side errors and the off state.
- `profile.js` and `taps.js`, because there is no door.
- Sync after offline across two devices.
- The pantry deduction with a real Inventory.
- `buttons.js` inside open sheets. My own pass covers contrast and targets there.
- A local tap run as a backup was blocked by the safety check, because I started it without `lock.sh`. I did not retry it.
- CEO and owner sign-off. The design critic's "would a person pay" judgement beyond the look checks.
