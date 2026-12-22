# features/water (B6, "Body slice")

The real Water widget (S, M, L, laptop Wide and Tall) and its four sheets, built from `design/widgets/water.html` (approved) on `engines/water`.
Made-up sample data only. Registered through `register.js` (`registerWater({registry, bus, today, nowMin, kv, engine?, call?})`).
`doors/door.js` got 3 lines so the widget can be tested (skip `water` in the placeholder registry, `registerWater`): the lead should move them to the real wiring.

## Files
`widget.js` registers the widget, routes every `data-act="wt.<name>|<arg>"` (the mockup's `w.` renamed: the frame owns `w.move`/`w.size`), sheets, Undo, the 30 s clock, notifications.
`views.js` S/M/L/W/T + the 30-day chart. `sheets.js` Custom amount, Today's plan, Last 30 days, a past day, When you drink, Water settings. `banner.js` (due-drink banner), `controls.js` (controls the first paint does not need), `effects.js` (drinking animation, notification permission), `test/` (browser checks). `model.js` the plain object the views draw. `html.js`, `fit.js`, `time-parse.js`, `water.css` (only the rules the kit lacks, lifted from the mockup), `dev.js` + `sample.js` (in-memory store, 90 days of made-up data), `register.js`.
Engine: `engines/water/README.md` is not separate; see "Engine" below.

## Engine (`engines/water/`)
Pure modules, one store/bus layer. Kinds: `water` (one record per day: drinks, plan, goal, bonus, total) and `waterPlan` (`settings`, `template`). Event: `water.logged`. Listens to `workout.finished`, `day.shapeChanged` (not in the bus catalogue yet: lead to add `{wake, sleep}`).
| File | What | Ported from |
|---|---|---|
| `totals.js` `units.js` `pace.js` `plan.js` `sips.js` `reminders.js` | totals, goal per day, streak, 30-day series, pace by time of day, plan and status, nearest-drink matching, Auto-plan, add/remove/restore/set total, due reminder | `assets/app.js` water block and the pace pill and Auto-plan handlers |
| `health-import.js` `weather-goal.js` `automations.js` `adapters.js` | NEW: import merge, hot-day bonus, three automations, the two adapter clients | not in the live app |
| `older.js` | reads older days while the streak reaches the loaded window (no cap) | new |
| `engine.js` | load a 120-day window, change = copy, run pure function, write the difference, emit; `snapshot`/`revert` = the one Undo; partner day; modes | |
Golden tests (`engines/water/test/golden.test.js`): **46,943 comparisons** against the live functions in `assets/app.js` (totals, goal, units, streak, plan, status, nearest, due, add/remove/restore/set total, 2,000 pace cases, 1,200 auto-plan cases). Breaking `paceBehind`, `dueWindowMin`, `planRoundMl`, `streakCap` each failed the tests, then restored.
Hand-computed tests: engine on the memory store, adapters (every error path), import, automations. **Water tests: 57 passed** (2026-12-21, includes `features/water/parity.test.js`) (`node --test engines/water/test/*.test.js features/water/*.test.js`).

## Run
```
node features/water/test/parity.js                 # real clicks, every restored control
node features/water/test/long.js                   # long content: past day, When you drink, settings
node --test "engines/water/test/*.test.js" "features/water/*.test.js"
export NODE_PATH=$(npm root -g)
python3 tools/test/jobs/make-water-jobs.py      # writes tools/test/jobs/water-{s,m,l,wide,tall}.json
node tools/test/training-taps.js tools/test/jobs/water-l.json --page "app/index.html?widgets=water:L" --widths 390,820,1440     # the tool is generic; also m:M, s:S, wide:W, tall:T (tall at 820,1440: at 390 Tall is drawn as Large)
node tools/test/ui-check.js "app/index.html?widgets=water:L" --widths 390,820,1440 --larger --no-toast
WIDTHS=390,1440 node tools/test/buttons.js "app/index.html?widgets=water:L"
node tools/test/water-long.js                    # long-content pass: 13-letter button names, 6000 ml goal, 24 planned drinks, 120 drinks, all sheets
```

## Server contract (outside services; the client is complete, the server adapters are another builder's)
Both services are **off until the person turns them on in Water settings and the server has its key**. The client never changes the goal or the drinks on an error: it shows one plain sentence (`MESSAGES` in `engines/water/adapters.js`).
The only network call is `call(name, payload) -> Promise<response>` injected into `createWater({call})` (a Firebase callable or `core/net.js`). It must resolve with the object below or reject / resolve `{ok:false, error:{code}}`. Timeout 8 s, one retry on `timeout` or `upstream`, none on a refusal. Offline short-circuits to `offline`.

**1. `adapters.weather.forecast`** (Open-Meteo behind it; callable, signed-in only, rate limit per person ~20 a day)
- Request: `{lat, lon, date: 'YYYY-MM-DD', tz}`. lat/lon are rounded to 2 decimals (a city, not a street) by the client. The server must not log or keep them.
- Response: `{ok: true, date, tempMaxC, humidityPct | null, source: 'open-meteo'}`. The client rejects (`bad-response`) a `date` that is not the one asked, `tempMaxC` outside -60..60 or `humidityPct` outside 0..100.
- Errors (`error.code`, with or without `functions/` prefix): `no-key` (not configured), `unauthenticated`, `rate-limit` (also `resource-exhausted`), `upstream` (also `internal`, `unavailable`), `bad-request`.
- Client use: asked once a day (and when the person taps "Check the weather"); the goal bonus is `weather-goal.js` (+250 ml per full 5 C above 25 C, +250 when 28 C and 70 % humid, +250 after a workout of 20 min or more, at most +1000 ml; a dietitian confirms), applied by the automation mode (Ask by default).
- Needs: the person's place `{lat, lon, tz}` from the Weather/place setting (`createWater({place})`); without it: "Set your place first".

**2. `adapters.health.water`** (health aggregator; callable, signed-in, the person has linked a provider)
- Request: `{days}` (1..60, default 14).
- Response: `{ok: true, provider: 'name', days: [{date: 'YYYY-MM-DD', ml: number}]}` (ml 0..20000 per day; rows outside are dropped; all rows bad = `bad-response`).
- Errors: `not-linked`, `no-key`, `unauthenticated`, `rate-limit`, `upstream`, `permission`.
- On an iPhone the client reads Apple Health first: `window.Capacitor.Plugins.HHHealth.waterByDay({days}) -> {days: [{date, ml}]}` (added in `native/ios/swift/App/HealthPlugin.swift` + `HealthReader.swift`, read only, `dietaryWater` added to the read types). Not compiled here (no Xcode): needs a build and the Health permission text updated ("water" is not in the alert message yet).
- Merge rule (`health-import.js`): the import is one drink (`src:'import'`) that tops the day up to the health total; replaced on every import (idempotent); never lowers what was logged here; ignores days older than 14 days and values over 20 L.

## Done (docs/DONE.md, copied; ticked only with evidence)
1. Nothing lost
- [~] Every feature id has a home: WID-147..171, HUB-079..081, INT-002/003/018/023, TRN-035/049/225, PLG-059/060 in "Parity with live ids" below; dropped ones are in P-1 and need the CEO's word.
- [x] Golden tests: 46,943 comparisons, 4 deliberate breaks failed (the 3 time zones do not apply: the engine takes date keys and minutes from the Time engine, never reads a clock or zone).
- [x] Control-by-control parity with the mockup: "Parity with the mockup" below.
2. Does the whole job
- [x] Core jobs with real clicks: see Results.
- [~] Must and Should features: there is no `docs/product/water-ten.md`; built from the core jobs, WID-147..171 and AUT-041/042/017. Weather and health adapters complete on the client.
- [x] Automations: AUT-041 follow my day (Do), AUT-042a re-plan when behind (Do), AUT-042b higher goal (Ask); each Do / Ask me / Off, one Undo (`engine.undoAuto`). [x] AUT-017 evening nudge: from 20:00 the widget shows "N planned drinks missed" (`engine.nudge()`, tested; shown beside an automation notice too).
- [x] Insight cards: `features/water/insights.js` builds D5 and X5 from `engines/insights` (`createStandard`); 30-day sheet, Insights button (L: 2 taps; job in water-l.json).
- [x] Household total: `engine.household(d)` over `members()` (any number of people); each is read through the store permit, so only what each person shares shows. Widget W and T show "Together 4.25 L · Sam 1.8 L, Kim 1.2 L" (made-up members in dev). [~] Cross-app links: bus entry and door wiring are with the integration builder.
3. Quality
- [x] ui-check light and dark (L, T dark 390/1440), long-content pass, size (36 KB gzip of 80), reads on open, offline logging: see Results. [~] buttons.js: Results (rest scene only). [ ] design critic.
- [x] Rules check `node tools/check/all.js --static`: no water hit (one duplicate helper fixed).
4. Safe and legal: [ ] not reviewed (no security/compliance/privacy reviewer yet). The hot-day numbers and "more water" need the health compliance read. No Firestore rules tests (kinds `water`, `waterPlan` already exist in `data/kinds.js`).
5. Built for everyone
- [x] Nothing fixed to the two owners: no names, profiles or personal goal (default 2,000 ml, a private value from `personalGoal()` wins); button names and sizes are settings; the pantry deduction works for any product the person links in Water settings.
- [x] Generalised: see "Generalised".
6. Proven with people: [ ] not done.

## Parity with the mockup (`design/widgets/water.html`)
| Mockup | Here | Test |
|---|---|---|
| S: tile, 10 segments, "Next at", Add 250 ml / Add a glass (Almanac), meter (Daylight) | Done (button size from the first button) | jobs, ui-check |
| M: litres of goal, "12:30 · Drank it", three named buttons + custom plus | Done | jobs |
| L: + pace and streak line, plan line (chevron opens plan), snooze, skip, bell, 7-day bars (open 30 days), Auto-plan, Undo | Done | jobs |
| Wide: left column (L parts + "Later today" rows that fit) + 30-day chart with Back/Next, scrub and arrow keys, stats line | Done | jobs |
| Tall: list with ticks, snooze, skip, bell, Plan a drink, This week bars, Auto-plan, Undo, three stats that fit | Done | jobs |
| Custom amount sheet (stepper 50 ml, sizes, "After this", Log) remembers the last size | Done (kv key `water.lastCustom`) | jobs |
| Today's plan sheet (ticks, snooze, skip, remove, Plan a drink time + size, Auto-plan, Reminders switch) | Done | jobs |
| Last 30 days sheet (chart, stats) | Done | jobs |
| Toast after every change with Undo that restores everything; "Undone" | Done (`engine.snapshot/revert`) | jobs |
| Cross-app: header opens the app | Done by the frame | |
Changed from the mockup: auto-plan spaces drinks by the "every N hours" setting (live rule), not 30-minute steps; Snooze hides the due banner (live), and the clock button moves the next drink by the Snooze setting (the mockup's); pace words use the live 3 % / 5 % thresholds with the mockup's wording rounded to 50 ml; a button drink counts for the nearest open planned drink (live "match", on by default) and a part-filled drink shows "250 of 500 ml".

## Added beyond the mockup (the CEO should see these)
- **Water settings sheet** (typed goal with a stepper, units, three button names and sizes, start and finish, match, reminders, browser notifications, repeat the plan, pace line, hot-day goal, Health import, the three automation modes, typed snooze and auto-plan hours, the Show switches, Reset). The mockup says these are set "in the Water settings" but draws no sheet. Opened from the plan sheet and the 30-day sheet.
- One line at the top of the widget when an automation (Ask mode) has a proposal: "Hot day: +250 ml?" with accept and "Not today".
- Mode picker per automation; "Check the weather" and "Import now" buttons.

## Control by control against the original Hub (`assets/app.js` water block, `assets/waterpantry.js`)
| # | Original control | Here |
|---|---|---|
| 1 | + first / second / third button (third hidden at size 0) | Named buttons on M, L, Wide, Tall and on a past day; S has the first |
| 2 | + Custom: typed amount 1-4999, Enter | Custom sheet: typed amount (ml or oz) up to 4999, stepper, sizes, Enter |
| 3 | "When did you drink it?" | Time field in the Custom sheet; left alone on today it means now, a past day starts at 12:00 |
| 4 | Toast "counted for your … drink", Undo | Toast "for 12:30", Undo |
| 5 | Undo last drink | Undo (widget), Undo last drink (past day) |
| 6 | Banner: Drank it | "12:30 · Drank it" top row |
| 7 | Banner: Snooze (hides it for the snooze time) | Same: when a drink is due, a banner (Drank it, Snooze, Skip) stands in the top row of M, L, Wide, Tall; Snooze quiets it and its notification, the time stays; Undo. S has no banner. Second choice: the clock button moves the next drink later |
| 8 | Skip on a missed or due drink | x on every missed and due row, and on the next one |
| 9 | Missed: "I drank it" (planned time) | Tick (or "Drank it"): logged at the planned time |
| 10 | Missed: "Now" | "Now" on the row |
| 11 | Skipped: "undo" | "Un-skip" |
| 12 | Part-filled: "Untick" | "Untick" |
| 13 | Done: tap the dot to untick | Tick again |
| 14 | Bell on one upcoming drink | Bell on each upcoming row |
| 15 | Remove from plan, Undo | Trash, toast Undo |
| 16 | Words missed / due now / drank at / reminder on / skipped | Same words on every plan row |
| 17 | + Add: time, any amount, Plan it, Enter | Plan a drink: time, typed amount (default the second button) or 250/300/500, Add to plan, Enter |
| 18 | Auto-plan, Undo, "No time left" | Same |
| 19 | 30-day bars: tap a day | Chart: tap or arrow keys, earlier / later |
| 20 | Past day: drinks, plan, log, Undo, ‹ › Today | "Open <day>" under the chart: the same, any of the last 120 days |
| 21 | Streak | Streak line, no 120-day limit (tested with 5 years) |
| 22 | When you drink (7 days, busiest hour) | "When you drink" screen (from Last 30 days) |
| 23 | Pace pill, goal hit, next line | Pace line, "Goal reached", "Next / Due now / Missed 12:30" |
| 24 | Ring %, ring marker, start-to-end track | Ring or bar tile (mockup); no marker or track (mockup) |
| 25 | Drinking animation | Drops over the widget, more when the goal is reached; off with reduced motion (the figure and its words are not rebuilt) |
| 26 | 30 s tick, in-app notification | 30 s timer, `notify` through the Notifications engine |
| 27 | Gym reconcile | Gone by design (one record, P-1 #1) |
| 28 | Evening "N planned drinks missed" | Widget line from 20:00 |
| 29 | Pantry deduction (one fixed product) | Any product the person picks |
| S1 | Daily goal typed 1-20,000 | Typed field, plus stepper |
| S2-S8 | Units, three button names and sizes | Same |
| S9-S10 | Start / Aim to finish by | Typed times |
| S11-S12 | Match drinks, Reminders | Switches |
| S13 | Browser notifications: permission asked, on only if granted | Same, asked through `h.notifier('water').requestPermission` (plugin, then browser); "Notifications were blocked" otherwise |
| S14 | Snooze 1-120 min | Typed |
| S15 | Auto-plan every 1-12 h | Typed |
| S16 | Repeat the plan | Same (turning on remembers today's plan) |
| S17-S22 | Show: Pace line, Plan for the day, 30-day chart, When you drink, Streak, Drinking animation | Six switches under Show. With the plan or chart off, a settings button stays on the widget |
| S23 | Reset | Reset at the foot of Water settings, with Undo |

## Parity with live ids
| Id | What | Here |
|---|---|---|
| WID-147 148 | named buttons, custom | Done |
| WID-149 150 151 152 | plan, mark drunk, auto-plan, snooze/skip/untick, undo | Done (snooze as live, plus move later) |
| WID-153 | 30-day chart with navigation | Done in Wide and the sheet; a past day opens its drinks, plan, logging and Undo |
| WID-154 | reminders bell + times | Done (bell, switch, planned times); browser notification while open |
| WID-155..169 | goal, units, button names, window, match, reminders, notifications, snooze, auto-plan hours, repeat, pace line | Done in Water settings. "Plan for the day", "30-day chart", "When you drink", "Streak", "Drinking animation": switches in Water settings (saved in `waterPlan/settings`) |
| WID-170 | streak | Done (line) |
| WID-171 | drinking animation | Drops (see table row 25) |
| HUB-079 | log, plan, streak, reminders, notifications | Done |
| HUB-080, INT-002, INT-003, INT-018, INT-023, TRN-225 | reconcile with Training, push to it, shared with Pledge | Gone by design: one `water` record a day (architecture 14.2). Training and Pledge read `water.totalMl`; `engine.setDayTotal` is the entry for any writer |
| HUB-081 | pantry water forecast | Not ported (P-1 #4) |
| TRN-035 | Hub widget +250 and pace line | Done (S and M) |
| TRN-049 | Training check-in water quick-add | In the Training widget (another builder); it should call `engine.add` |
| PLG-059 060 | Pledge water goal and litres | `engine.total()/goal()`; the Goals engine reads them |

## P-1: live features that make no sense (CEO to confirm; none dropped silently)
1. **Reconcile with Training** (`reconcileWater`, `pushWaterToGym`, `w.sync`): two copies needed a go-between; there is one record now.
2. **Old plain-list `log` per day** and the pass that turns it into untimed drinks: a one-time migration job, not engine logic. `log` and `sync` stay only inside the pure functions so the golden tests match; they are not stored.
3. **Fixed personal goals** (`wDefGoal` reading a private value per named person): replaced by a neutral 2,000 ml default and a private value passed in.
4. **Water out of one named pantry product** (`waterpantry.js`, product id `costco-water`, hard-coded for the first owners' shop): does not make sense for others. General version: Inventory listens to `water.logged` and takes it from any product the person marks as "drinking water". Built (see Generalised). (was: belongs to Inventory). 
5. (Restored 2026-12-21: logging on a past day.)
6. **Missed-drink line in the evening nudge** (app.js 1431): built as AUT-017 in the widget; no longer dropped.
7. (Restored 2026-12-21: drinking animation, as falling drops. The body figure and its cheer words are not rebuilt: the mockup has no figure.)
8. (Restored 2026-12-21: Snooze hides the due banner. Moving the next drink later is kept as a second button.)

## Generalised
- Goal: no per-person default; neutral 2,000 ml, personal value from private data.
- Button names and sizes: the defaults Glass / Bottle / Mug are settings, third one can be turned off with 0.
- Day window, snooze minutes, auto-plan hours: settings.
- The wake and sleep rule (AUT-041) works for any person's Schedule.
- Pantry link: any product the person picks (`set.pantryProduct`); a ledger of ml already taken out keeps it idempotent when a drink is edited or undone.
- Household: any number of members, no names or two-person limit; sharing levels come from the store permit.
- Weather place: from the person's settings (typed city, or device location only if allowed, never required), a prefs record via data/; the client never asks for it.

## Results (a machine shared with other builders; timeouts under load were re-run)
- Unit and golden: 45 passed (46,943 golden comparisons).
- Taps (real clicks, 3 looks, page `features/water/dev.html?widgets=water:X`, X = S M L W T): S 3/3, M 9/9, L 45/45 (390, 820, 1440), Wide 14/14, Tall 20/20 (820, 1440). Daily max 2 taps, weekly max 3. New: L Insights 2 taps, Tall household 0 taps.
- ui-check on dev.html, 3 looks x 390/820/1440 x Larger: PASS for S, M, L, W, T. Dark (`&theme=dark`, verified data-theme=dark): L and T PASS, 0 warnings.
- Long-content pass `tools/test/water-long.js` (13-letter names, 6000 ml, 24 planned drinks, 120 drinks, 4 sheets, 5 sizes x 3 looks x 3 widths x Larger): 90/90 PASS. It found and I fixed: vertical letters in the settings rows, names cut with "...", sheet sub-title on the title line.
- `buttons.js`: NOT completed; its scenes are Today-wide and it kept crashing ("browser closed") while other builders ran tests. Not re-run.
- Long-content pass re-run on dev.html: 90/90 PASS (0 FAIL).
- `buttons.js` run alone (`WIDTHS=390,1440 LOOK=precision`, light): 80 measurements (54 labels, 48 icons), 0 below target, no JS errors. Only the rest scene (no open sheets) and the precision look; dark and the other looks not run.
- Speed (REPORT.md §4 has no Water item; `hotpaths.js` has no Water section, so I timed the engine at 5 years / 1,824 day records on the in-memory store): load 1 ms, add a drink 1 ms, streak/series/stats/pattern <1 ms on a 4x phone estimate; reads are bounded to the 120-day window. Insights compute only when the sheet opens, not at first paint. Whole-door profile (`profile.js`) not run: Water has no door of its own.
- `tools/test/water-extra.js`: PASS (size 36.1 KB gzip, nudge, household, pantry select, offline logging, no JS errors). Not run: the Swift build.

## Results, 2026-12-21 (verifier fails fixed)
- Node: engine, golden and Water tests pass; `features/integration/round3.test.js` passes (no direct browser Notification).
- Real clicks on GitHub: `test/parity.js` PASS, `test/long.js` PASS, `water-long.js` PASS, `water-extra.js` PASS.
- Taps: L 22/22 at 390 and at 1440, S 1/1, M 3/3, Wide 7/7, Tall 10/10. Daily max 2, weekly max 3.
- ui-check S, M, L, T, W and dark L: PASS. buttons.js: PASS.
- Peek 8.5 KB (recorded debt 8.5: no room left). The repo build and `tools/release/build.test.js` fail on the Training peek, not on Water.
- `tools/test/jobs/make-water-jobs.py` writes the job files exactly.

## Not done
Firestore rules tests; the Swift change is not compiled (Health permission text does not yet mention water); no `water-ten.md` to check Must/Should against; notifications are in-page only; design critic and people testing.

## Questions
- Lead: `day.shapeChanged {wake, sleep}` is not in `core/bus/catalogue.js`; AUT-041 listens for it. Add it?
- Integration builder (via lead): door wiring of `registerWater` (real store, `call`, `members`, place) and the `day.shapeChanged` bus entry. door.js no longer carries my lines.
- Training builder: `[long]` JS error "Cannot access 'long' before initialization" showed once in my tap run (daylight 390, `app/index.html`) from `doors/door.js`/Training dev; not mine.
- Diet/Training builders: call `water.add` / read `water.total()` instead of keeping their own water numbers (TRN-049, DIET-160).
- Weather place: answered, it comes from a prefs record via data/ (settings); the settings row for it is Settings' to add.
- Test page: `features/water/dev.html?widgets=water:L` (`?look`, `?text=large`, `?theme=dark`, `?time=HH:MM`).

## Launch round, 22 Dec 2026 (docs/product/water-ten.md)

New: drink types with caffeine and energy (25 built in, own drinks in settings), what a drink counts as water, a daily caffeine limit, "This year", JSON backup, CSV export and import (adds only), friends (household pokes; circle groups with invite, weekly days-at-goal challenge; a group sees percent of goal and pokes, never amounts or drinks). On the laptop, Insights and "When you drink" are buttons on the compact chart. Focus stays put after a log or a tick.

Code: `engines/water/{drinks,backup,recap,friends}.js`, `sheets-more.js`, `../keep-focus.js`. Checks: `engines/water/test/{extras,friends}.test.js`, `test/rules/offline-water-skin.test.js`, `node tools/test/water-skin-new.js water`.

Needs the server: water circles need the functions deploy (`functions/config/sharing.js`) before invites work. Watch, Lock Screen and Apple Health: `native/ios/README.md`.

### Laptop pages (≥701px, design/laptop-pages-b.html)

`laptop.js` draws Day, Plan, Insights, Settings and a past day beside the sidebar, from the same model and `wt.*` actions as the widget; `../lap.css` is the shared page style, and
`widget.mountApp(el, tab)` puts it on screen (routes `#water-day|plan|insights|settings`). A phone keeps the widget. Differences from the drawing: a plan row has a delete button
where the drawing has a "more" menu; only Day has the arrow to yesterday; advice cards are the Insights engine's. Check: `node tools/test/water-skin-lap.js water`.

First paint: the poke, caffeine and low-days lines (`notes-lines.js`) arrive with the full widget, so the Today peek stays within its recorded size.
