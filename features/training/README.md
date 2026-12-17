# features/training (B3, "Body slice")

The real Training widget (S, M, L, laptop Wide and Tall) and its sheets, built from `design/widgets/training.html`.
Wired to `engines/training`; registered in the Today registry in `doors/door.js` (replaces the placeholder). Made-up sample data only.

## Files
- `widget.js` registers the widget, routes every `data-act="t.*"` click (capture-phase delegate), opens sheets, runs the 1 s rest timer. `widget-views.js` draws S/M/L/W/T. `fit.js` reveals rows that fit.
- `model.js` plain-data state and all actions (undo = snapshot). `sheets-a/b/c.js` check-in, ready, workout, more, swap, set options, plates, add, warm-up, cardio, guided, confirm, finished, insights, history. `insights.js` + `chart.js` the four advice cards and the merged volume chart. `html.js` helpers.
- `training.css`, `insights.css` (extracted from the mockups). `sample.js`, `dev.js` the sample plan, 8 weeks of history and an in-memory store/bus.

## Run the tests
- Unit: `node --test "features/training/*.test.js"` (34 tests: model 21, views 10, programme 3). Whole repo: `node --test "features/**/*.test.js" "core/**/*.test.js" "doors/**/*.test.js" "engines/**/*.test.js" "data/**/*.test.js"`.
- Taps (real clicks, fails if a daily job needs more than 2 taps, weekly more than 3): `export NODE_PATH=$(npm root -g)`, then
  `node tools/test/training-taps.js tools/test/jobs/training-core.json --page "app/index.html?widgets=training:L" --widths 390,820,1440`.
  Other job files: `training-m.json` (`:M`), `training-s.json` (`:S`), `training-tall.json` (`:T`), `training-wide.json` (`:W`). Regenerate with `python3 tools/test/jobs/make-training-jobs.py`. The same files work with `ui-check.js --jobs`.
- Look and contrast: `node tools/test/ui-check.js "app/index.html?widgets=training:L" --widths 390,820,1440 --larger --no-toast`; buttons: `WIDTHS=390,1440 node tools/test/buttons.js "app/index.html?widgets=training:L"`.

## Entry point
`register.js` (`registerTraining`) is the only thing the Today door calls. `training-long.js` is the long-content pass (`?long=1`, set up in `register.js`); `training-drag.js` proves reorder by dragging.

## Engine use
Plan, saves, check-in, progression, records, PR, history (rows, delete, undo), analytics (totals and weight trend in History) and every meta tool: `units`, `removals`, `warmups`, `startOverride` (More > Programme start date, TRN-030/221), `targets` (pencil on each goal in Ready, TRN-031/032), `order` (drag the grip in the workout list, TRN-076), `period` (On period in the night check-in swaps in the lighter plan and cardio note, TRN-061/084). Check-in no longer stores habits (dropped by the CEO).

## Stubbed
- Diet goals (kcal/protein) and the partner streak are injected fakes in `dev.js`. Dev kv and store are in memory: state resets on reload.
- `?widgets=training:L` (in `doors/door.js`) is test scaffolding.

## Generalised (CEO 2026-12-17: nothing only for the first two owners)
- Hard-coded five-phase plan: now **My programme** (More): name, start date, any number of phases (name + weeks) and, per weekday, a workout name with its exercises (`programme.js`, tested; the engine reads the result). A new user with no plan starts from an empty programme.
- "Knee" in the check-in and readiness text: now "Soreness" (0 fine, 10 very sore), any body part.
- Fixed names: no name is in the code. The person's name comes from the session; the sample names (Alex, Sam) are in `sample.js`/`dev.js` only.
- Check-in habits list (per-person routine): dropped with the engine change (CEO).
- Routine targets: every goal target (steps, lifts, cardio; calories and protein come from Diet) is editable; the defaults (9000 steps, 2 cardio a week) are only defaults.
- Two-person limit: the streak list is built for one partner today (`partnerStreak`); a group list is a Questions item below.

## P-1 list (dropped on purpose)
Check-in habits and adherence % (CEO, engine). Floor mode as a separate full-screen mode: replaced by Guided session. Water and Diet tabs inside Training: they are their own apps. Nothing else dropped.

## For the CEO: new beyond the mockup (one line each)
- **Guided session**: the old Floor mode renamed; big buttons, one set at a time.
- **Set options** (tap the set number): set type (warm-up, working, drop, failure) and RPE.
- **Superset toggle** in the workout sheet: pair an exercise with the next one; rest only after the pair.
- **Insights**: four plain-advice cards (strength, today, balance, plan); numbers behind "Why?".
- **History and volume**: past sessions by week, delete with undo, totals, weight trend and the merged volume chart.
- **Remove a cardio session**: trash button on today's cardio list (was a mockup control, restored).
- **My programme**, **Programme start date**, **Target edit**, **drag to reorder**, **Period plan**: the live features TRN-030/221, 031/032, 076, 061/084 now in the new design (P-1), plus the programme builder.

## Done (docs/DONE.md; ticked only with evidence; the app is NOT done)
1. Nothing lost
- [ ] Every feature id has a home: widget side done as listed above; library, photos, bridges, buddy/trainer sharing, quick workout, voice are app-level or native and not built here.
- [ ] Golden tests: engine owns them (engines/training/test); not re-run by B3.
- [x] Parity with `design/widgets/training.html`: list above (ck.habit dropped by CEO).
2. Does the whole job
- [x] Core jobs, real clicks, daily at most 2 taps, weekly at most 3: `training-core.json` 42 jobs pass at 390, 820, 1440 (set-up jobs marked `once`).
- [ ] Every Must/Should of training-ten: built in the widget: 1, 2, 3, 6, 7, 15, 20; the engine has 17 and 18 (CSV export/import) but there is no screen for them yet; 4, 5, 8-14, 16, 19, 21, 22 are not built here.
- [ ] Automations, insight cards from the Insights engine (local stub with the same shape; engines/insights not wired), cross-app links, sharing: not done.
3. Quality
- [x] ui-check 3 looks, 390/820/1440, Larger: PASS for S, M, L, Wide, Tall (light only; dark is not shipped, see buttons.js note).
- [x] Long-content pass (`training-long.js`: very long names, 6-digit numbers, 17 exercises, no programme): 206 screens, 0 problems. Single-line titles end in an ellipsis, as the shared overlap rule allows; the full name is in the workout sheet.
- [ ] buttons.js: 0 below target over 1382 measurements, with a Training scene for every sheet; 37 controls still not shown (page controls under the open widget/sheet) and 624 page controls behind an open sheet are counted apart (measured in the rest scene). Accessibility screen-reader pass by hand, speed budget, offline, design critic, rules-check: not run.
4. Safe and legal: not reviewed. 5. Generalised: done as listed. 6. People: not done.

## Not done
- Water and Diet tabs are not in the widget (their own engines). Not tested: real device (vibration, wake lock), real Firebase, dark theme.
- Reorder is by dragging only (no up/down arrow controls by rule); there is no keyboard way to reorder yet.

## Questions
1. Streaks: should the group (more than one partner) come from Sharing as a list? Today `partnerStreak` returns one person.
2. Phase-based cardio text and deloads: should My programme also let people add deload weeks? The engine supports `deloads`; the builder writes none.
3. Insights engine: is `engines/insights` ready? The cards here are a local stub with the same shape.

## Kit changes (made this pass in design/kit/overlays.css)
`.sheet-body{grid-auto-rows:max-content;align-content:start}` and `.sheet-head .sub`. Also: Playwright `fill()` is ignored by these inputs under touch emulation (tests type for real).
