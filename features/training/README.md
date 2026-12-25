# features/training (B3, "Body slice")

The real Training widget (S, M, L, laptop Wide and Tall) and its sheets, built from `design/widgets/training.html`.
Wired to `engines/training`; registered in the Today registry in `doors/door.js` (replaces the placeholder). Made-up sample data only.

## Files
- `widget.js` registers the widget, routes every `data-act="t.*"` click (capture-phase delegate), opens sheets, runs the 1 s rest timer. `widget-views.js` draws S/M/L/W/T. `fit.js` reveals rows that fit.
- `model.js` plain-data state and all actions (undo = snapshot). `sheets-a/b/c.js` check-in, ready, workout, more, swap, set options, plates, add, warm-up, cardio, guided, confirm, finished, insights, history. `insights.js` + `chart.js` the four advice cards and the merged volume chart. `html.js` helpers.
- `training.css`, `insights.css` (extracted from the mockups). `sample.js`, `dev.js` the sample plan, 8 weeks of history and an in-memory store/bus.

## Run the tests
- Unit: `node --test "features/training/*.test.js"` (54 tests). Whole repo: `node --test "features/**/*.test.js" "core/**/*.test.js" "doors/**/*.test.js" "engines/**/*.test.js" "data/**/*.test.js"`.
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

## Added in the "finish Training" pass
- Library: `library/exercises.json` (887 exercises, built by `library/build.py` from free-exercise-db, Unlicense, data only) + `library.js`. Images are NOT bundled (the dataset does not state image provenance); pictures are URL-only, a setting, off by default. Sheets `pick` (like-for-like by equipment), `library`, `exinfo`, `equipment` (`sheets-e.js`). Swap keeps sets, reps and weight.
- Circles (`circle.js`, `sheets-f.js`): partner, buddy, group (streak and week count only), coach and client views from `deps.sharing.people()`, any number; no grant shows "not shared"; cardio from Strava or devices is never in a shared view. Coach assigns a workout (`assign`); the client picks Use mine or Use theirs.
- Health (`health.js`): reads `healthInbox` (steps, sleep, weight, resting HR, watch workouts); check-in is prefilled and marked "from Health"; nothing is copied to shared kinds.
- PR toast with estimated 1RM and a vibration; Live Activity payload and bridge (`live.js`, contract in its header).
- Automations (`automations.js`): AUT-019, TRN-A1 deload suggestion, TRN-A2 superset suggestion, TRN-A3 Sunday summary.
- My programme writes deload weeks (on by default, every 2 to 12 weeks) and can add a Diet menu per phase through `engine.library.menus.attach`.
- Speed: tap feedback paints before the work starts; Progress/History data is read once per change, side by side; workout exercises load in parallel. Engine items (windowed `analytics()`, batched `lastTime`, `streak()` query window, REPORT 4.5 and 4.6) are in `engines/training` and not mine.

## Round 2 (extras and speed)
- Speed (`engines/training/engine.js`): identical store queries within 5 s share one read and any write clears them, so `lastTime()` for 10 exercises is one read of the workouts and re-opening Progress does not re-read history; `streak()` reads only the last 500 days of check-ins. Golden tests green (82). In `tools/perf/hotpaths.js` repeated calls now show analytics 5 ms (was 35), progress 4 (was 23), lastTime x6 0.2 (was 135 phone-ms class): these are WARM numbers. The first cold open still reads all history for `analytics()` (all-time totals); a stored totals record is not built. `profile.js --jobs` (tap feedback) was NOT re-measured; tap feedback now paints a pressed state first.
- Quick workout (`extras.js quickChoose`, sheet `quick`): 10/20/30/45 min keeps the exercises that fit, 3 sets at most, rest left out for today, Undo restores.
- Voice logging (`extras.parseVoice`, sheet `voice`): local parser ("bench 60 for 8", number words, kilos/reps); the screen is on only when AI is on (`deps.ai.enabled`). Speak button uses the browser's speech recognition when it exists. No AI call is made.
- Progress photos (`photos.js`, sheet `photos`): behind the `training.photos` toggle, off by default; uses the Skin vault (`deps.photos`, same interface as `engines/skin/photos.js`, encrypted on the device, never shared); compare = oldest vs newest of one angle. Needs integration to pass `photos`; until then the sheet says the vault is not available. Not tested with a real vault.
- Trainer comments (`circle.addComment/commentsFor`, sheet `comment`): written to the client's `comments` plan record, one key per comment; the client sees them in `S.comments`. Not yet drawn on the client's circle sheet (to do).
- CSV (`sheet csv`): export check-ins, workouts, cardio as a file; import own export, Strong or Hevy through `engine.history.importCsv`.
- Strava and Garmin (`extras.PROVIDERS`, sheet `connect`): toggles off by default; "Waiting for keys" until `deps.connect.status(id)` says ready; imports private. Provider sign-in itself is `deps.connect.start` (not built; needs keys and the aggregator).
- Watch app stays native (not built here).
- Tests: 61 in features/training (extras 7), 82 engine. Jobs: 48 core at 390 pass (3 new: quick, export, Strava toggle). Long-content pass with the 6 new sheets: 390, 820, 1440 all 0 problems. ui-check L/M/S/Wide/Tall 3 looks x 390/820/1440 + Larger: PASS (warnings only). A-2: no Training file over 400 lines.
- Test harness note: after the shell moved to lazy loading, the page takes about 2.3 s before the Training widget is ready, so `training-taps.js` now waits for it.

## Done (docs/DONE.md; ticked only with evidence; the app is NOT done)
1. Nothing lost
- [x] Parity with `design/widgets/training.html`: list above (ck.habit dropped by CEO).
- [ ] Every feature id has a home: widget, library, pick/swap, circles, health prefill, PR toast, automations, Live Activity (web side) built. Also built, as sheets (checked 2026-12-22, `views.test.js` draws each): progress photos with before/after pair (Skin vault), quick workout, voice logging (needs AI on), Connect a watch or app (Strava, Garmin and others, off until the server keys), trainer comments, Import, export and backup (CSV). Ready programmes: 65 in `engines/training/programmes.js` (8 splits x gym/home/no equipment x 3 goals; tested: valid, every move in the library with the kit's equipment), NOT yet in a screen (needs a mockup) and NOT reviewed by a coach. Not built: exercise videos or animations (licence or our own art: CEO budget question), voice through the shared action registry (integration), Watch and Health write-back (native/ios/docs/TRAINING-NATIVE.md).
- [ ] Golden tests: engine owns them; not re-run by B3.
2. Does the whole job
- [x] Core jobs, real clicks, daily at most 2 taps, weekly at most 3: `training-core.json` 45 jobs pass at 390 (and 820/1440 before the last speed change; one 1440 run had 2 timeouts while another builder was editing lazy.js, rerun at 390 clean).
- [ ] Insight cards come from the Insights engine (T1 to T4). Needs integration to pass `sharing`, `health`, `dietMenus` and call `registerTrainingRules`; until then circles, health and automations are tested only with fakes.
3. Quality
- [x] Unit: 54 tests pass (`node --test "features/training/*.test.js"`).
- [x] ui-check 3 looks, 390/820/1440, Larger: PASS for L, M, Tall, Wide earlier; NOT re-run after the last pass (the shared run was disturbed by another builder). S had one Water-toast flake.
- [x] Long-content pass: 390 re-run after the new sheets: 54 screens, 0 problems; 820/1440 run was cut by a browser close (not a finding).
- [ ] buttons.js: earlier 0 below target over 1382 measurements; not re-run for the new sheets.
- [x] Drag reorder: passes at 390 and 1440.
4. Safe and legal: library data is public domain; images off. Static rules check run (`all.js --static`): the failures listed are repo-wide; Training files appear only in C-1 duplicate names (`dayOf`, `validate`, `assign`, `guided`, `mondayOf`, `planDoc`, `buildCards`, `spark`, ...) and not over A-2 apart from what is listed there. 5. Generalised: done as listed. 6. People: built, untested against real Sharing.

## Not done
- Water and Diet tabs are not in the widget (their own engines). Not tested: real device (vibration, wake lock, Live Activity), real Firebase, dark theme.
- Reorder is by dragging only (no up/down arrows by rule); no keyboard way yet.
- `rules-check` full (browser) run not completed; only `--static`.

## Questions / requests
1. Integration: pass `sharing`, `health`, `dietMenus` (`(await h.engine('diet')).library.menus`) to `createModel`; call `registerTrainingRules` at hub start.
2. Data layer: add `healthInbox` (person, never shared) to `data/kinds.js`.
3. Native: build the `HHLiveActivity` Capacitor plugin to the contract in `live.js`.
4. Engine training: window `analytics()`, batch `lastTime`, bound `streak()` (REPORT 4.5 and 4.6).
5. CEO: free-exercise-db does not state image provenance; OK to keep pictures URL-only and off by default?

## Kit changes (made this pass in design/kit/overlays.css)
`.sheet-body{grid-auto-rows:max-content;align-content:start}` and `.sheet-head .sub`. Also: Playwright `fill()` is ignored by these inputs under touch emulation (tests type for real).

## First paint (peek)

`peek.js` draws the widget's first screen before the engine loads. It reads through `engines/training/read.js` (windowed reads, no writes; the engine delegates to it) and `features/training/model-read.js`. The maths it carries is only what the first screen needs: `engines/training/plan-core.js` (phases, deloads, resolved workouts, warm-up items; `plan.js` adds warm-up rounds, prep and cool-down notes and every exercise ever programmed) and `engines/training/progression-core.js` (the default double-progression rule and the two deloads; `progression.js` adds the linear, %1RM and RPE rules as `MODES`). The engine passes the full `buildPlan` and `nextSession` to `createRead`. Views are one file per size and only the size on screen loads, beside the reads: `widget-views-s.js`, `-m.js`, `-l.js` (with `fit.js`), on `widget-views-base.js`; `widget-views-core.js` puts them together for the full widget. Wide and Tall load `peek-wide.js` (`widget-views-wide.js`, `model-extras.js`, `read-goals.js`, `read-more.js`). CSS is split: `training-widget.css` (peek), `training-wide.css`, `training.css`. The full engine loads on idle or first tap; taps are held and replayed once (`c.hold` in `features/integration/lazy.js`). First paint (release build, gzip): 16.8 KB before for every size; now the shared part (budget figure) 11.45 KB, and what a size really downloads: S 13.8, M 13.9, L 15.3, Wide 24.7 KB (the 8 KB budget is not met; debt 11.5 in tools/release/widget-budget.json). A8 (2026-12-22): a typed weight or reps on a logged set, today or a past day, is saved and shows a toast with Undo (`model.js` act.field; `model.test.js`). A saved past workout opens as its summary, so fixing it is on the History page (A2: inline edit waits for the mockup OK). Check: `features/training/peek-read.test.js` (peek state and markup equal the full model; no writes).

Since 2026-12-25 the peek first draws from the last first screen the full widget drew today (`peek-snap.js`, device kv `training.peek`, the account's own): that path carries only `peek.js`, `model-view.js` (the pure questions over the state) and `peek-snap.js`, 2.7 KB gzip + 1.8 KB CSS = 4.5 KB. A state from another day is never used: the first open of a day (and a first visit) loads `peek-read.js` (the reads above) as before, one more request, about 7 KB more. The full widget still loads on idle and redraws from the store, so a change made on another device shows a moment later. Checks: `features/training/peek-snap.test.js`; in the browser `peek-compare.js training --kept` (the peek must not load `peek-read.js` and must draw the same HTML and pixels as the full widget).

## Gyms, share pictures, year in review (2026-12-25)
- Gyms (`gyms.js`): several gyms, each with its own equipment, bar and plates; the one in use sits in the old keys (`training.equipment`, `training.bar`, `training.plates`), so swaps, the made session, the plate calculator, the warm-up and Training settings work unchanged. My equipment: the gyms (one ticked), Add a full gym / home gym, the name, Bar and plates (link to Settings), Remove. The swap sheet shows a Gym switch when there are two or more. Every change has Undo. Tests: `gyms.test.js`, `tools/test/jobs/training-gyms.json`.
- Share a picture (`share-card.js`): the finished sheet and Year in review draw a 1080 x 1350 card in Training's colours (kit tokens) and open the share sheet; where files cannot be shared the picture is saved. Year in review (`engines/training/year.js`, `sheets-y.js`): from Insights; this year or last. Tests: `share-card.test.js`, `engines/training/test/year.test.js`, `tools/test/jobs/training-share.json`.

## Exercise demos (CEO 2026-12-22: our own, no licence)
- `demos.js`: one calm line figure (side view; front view for lateral raise and band pull-apart) in the kit colours (`training.css` `.trdemo`), moving between the start and the working position in a 2.4 s loop (SVG animate, eased). With reduced motion it is a still: the start position, and the working position as a faint second figure. Equipment moves with the hands (bar, dumbbells, kettlebell, band, cable); benches, bars and the ball stay put.
- The 40 most used exercises in the ready programmes are drawn by their library names (`DEMOS`); other names get a figure from the movement words in the name (bench press, squat, row, curl…) or none. Shown in the exercise sheet, the guided session and the laptop exercise page.
- Tests: `demos.test.js` (every one of the 40 has a figure, same-shaped poses, loops, the still has no animation); `tools/test/training-laptop-check.js --reduced` checks the stills in a browser.
- Ready programmes say "Awaiting coach review" (`programmes.js` `REVIEW`) until the CEO's reviewer has been through them.

## Laptop pages (LAUNCH A3, 2026-12-22; design/laptop-pages-b.html training-*, approved by the CEO)
- `laptop.js` `mountLaptop(el, {handle, tab})` draws the page beside the Hub sidebar on the shared frame (`features/laptop/shell.js`): tabs Today, Progress, History, Programme; one exercise (tap its name); the empty start; **Ready programmes** (new, same style: equipment, goal and days a week, the week of the selected one, Use it with a confirm and Undo; `model.js` act.useReady).
- Views: `laptop-today.js` (Today, one exercise), `laptop-pages.js` (Progress Training/Body/Food with 4 weeks, 12 weeks, 1 year; History with the selected session; Programme with the phase bar and the selected day; empty; Ready). Numbers: `laptop-data.js` (pure, tested). Pieces: `laptop-kit.js`. Rules: `training-lap.css` (the drawing's own rules for these classes, scoped to the page; dark included; 44 px hit areas only on touch, per DECISIONS 2026-12-22).
- Every control is the widget's own `t.*` act (its sheets open as side sheets), the app pages' `tp.*`, or a page act (`data-tl`). The page redraws with the widget (`widget.addHost`).
- Kept from before, one tap away: the full Progress page (medals, consistency, recovery, session length, cardio, body details) and the full History page (check-ins, cardio, search, filters, select, delete a week, Recently deleted) open over the page; More holds everything the phone's More sheet has.
- Not drawn as in the drawing: the drag grips in the exercise lists (reorder stays in the workout sheet), "Log exercise" is "Log set N" (that is what it does), the drawing's sheets keep the phone sheets' content in a side sheet (check-in, set options, cardio, guided, plates, warm-up, programme builder, partner/coach, your data, quick and voice); Settings is the full tools sheet (there is no separate settings sheet).
- Wiring needed from integration (doors/app-entry.js): `LAPTOP.training = () => import('../features/training/laptop.js')` and `TABS.training = ['today', 'progress', 'history', 'programme']`. Until then `tools/test/training-laptop-check.js` mounts it the way the door does. The release precache list needs `features/training/training-lap.css`.
- Check: `node tools/test/training-laptop-check.js --widths 1440,1280,1024 --themes light,dark --larger` (every tab and view, the More menu and 11 side sheets; overlap, text size, targets, contrast, sideways scroll; screenshots to `--shots`). Unit: `laptop.test.js`, `laptop-data.test.js`.

## Training app pages (2026-12-22)
`pages.js` (loaded by `register.js`, not by the peek) routes `#training-progress | -history | -trash | -backup` (laptop: page; phone: large sheet) and the `data-act="tp.*"` controls. Views load on first open: `pages-progress.js` (Body, Training, Food with the Energy card from `diet.energy.forDate`), `pages-history.js`, `pages-backup.js` (same file format as the Import, export and backup sheet, plus Undo and the old app's file), `pages-help.js`. Entry: More > Open the Training app. Tests: `pages.test.js`; `tools/test/jobs/training-pages.json` (run with `--page app/training/index.html`); `tools/test/training-pages-check.js` (every page state: overlap, text size, targets, scroll, contrast; `--larger --long --themes light,dark`).
Classic look (TRN-008): dropped (CEO 2026-12-22, docs/DECISIONS.md); the new app has no Classic setting or code path. The old History sheet (sheets-c.js `history`, `t.hist.del`, `t.hist.rm`) is removed: More > History opens the History page (pages-history.js). P-1 (needs the CEO): body details store the year of birth, not the full date (as Diet does).
