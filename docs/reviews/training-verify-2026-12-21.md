# Training: fresh verifier review, first full pass, 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = training, COST RULE first check: every control of `gym/index.html` + `gym/gym-v2.js` (all 127 `TRN-` ids in `docs/features/training.md`, which cover the 94 page controls in `docs/system-map/training.md` and the v2 More menu), not a sample.
Code under review: `features/training/`, `engines/training/`, door `app/training/index.html`, at `7a8d73d` (no Training commits since).
Evidence: `/home/claude/work/review/training/` on the review machine: `remote/trn-v-*/` (GitHub run logs and `shots/`), `scripts/` (probes), `rules-check.txt`, `shots/s1-*.png`. All layout checks ran on GitHub (`tools/ci/submit.js`). My temporary probe files (`tools/test/tmp-trn-*.js`, `app/tmp-trn-dark.html`, a copy of `app/index.html` with `data-theme="dark"`) were only in the snapshots, and I deleted them from the tree afterwards. No app code changed. Nothing committed.

## Verdict: FAIL

The logger is solid. Today's workout, sets, rest, plates, swap, check-in, guided session, cardio, programme, library, insights and the merged volume chart all work with real clicks. Golden tests pass, and both of my breaks were caught. The tap counter shows 47 of 48 core jobs (and all M, S, Wide and Tall jobs) within 2 or 3 taps. There are no JS errors.

It fails on parity. The "Training app" that the home map gives about 45 features to (Progress, History, Setup) does not exist. `app/training/index.html` only shows the L widget again. The More sheet's "Open the Training app" link reloads that same page. As a result, **31 original features are lost and 17 are narrowed, with no CEO decision**. There are also look fails (Set labels below 44 px and below 4.5:1), U-10 word fails, and the speed budget.

## Control-by-control parity (all 127 ids)

Key: **OK** works in the new app (proved by a click probe or job) · **PART** works but narrower than the original · **LOST** no home and no CEO decision · **DROP** dropped by the CEO (DECISIONS 2026-12-17) · **SHELL** done by the Hub shell or another app (not part of this check) · **n/t** not tested.

| ID | Status | Where / evidence |
|---|---|---|
| 001 who's training | SHELL | person menu (`person.menu`); picker gone |
| 002 back to Hub | SHELL | bottom bar / sidebar |
| 003 five tabs | **LOST** | Today/Train = widget; **no Progress or History screen** (door = widget only, `s1-390-door.png`, `s1-1440-door.png`) |
| 004 sign in/out | SHELL n/t | Settings > Account |
| 005 open Diet / Skin | SHELL | sidebar / Apps |
| 006 More menu | OK | 21 rows (`probe 1.log ## more`). Gone: Backup, Trash, Detailed view, Classic look, Switch profile (homed elsewhere or LOST below) |
| 007 How this works help | **LOST** | no help sheet anywhere (`grep "How this works" features/training` = 0) |
| 008 Classic look | **LOST (needs P-1 line)** | not in the new app, and no decision names it |
| 009 offline notice | SHELL n/t | |
| 010 flush on leave | OK | per-record writes |
| 011 theme | OK | 3 looks pass; dark only via my test copy (the shell has no dark mode) |
| 020 today's workout, logged state | OK | job 1; after Save: "Push day saved 21:44 · 1 sets" |
| 021 adaptive main button | OK | M/S Start (jobs), Resume via guided |
| 022 check in → Checked in | OK | jobs 5, M, S |
| 023 preview | OK | Workout sheet lists all 5 exercises |
| 024 swap today / rest | OK | Swap sheet, jobs 4 |
| 025 readiness + reasons | OK | Ready sheet, job 2 |
| 026 energy ring (burned, net vs eaten) | **LOST** | the Energy card is only in Diet (`features/diet/energy-view.js`). DECISIONS 2026-12-17 says it is shown "in Training and Diet" |
| 027 streak line | OK | L footer "You 0 days" |
| 028 goal rings | OK | Ready sheet, Tall rings |
| 029 key tiles (weight, to goal, programme day) | PART n/t | Tall tiles only; not reached in this pass |
| 030 start date | OK | Start sheet, job 30 (raw dates, see fail 6) |
| 031 targets with bars | OK | Ready sheet meters |
| 032 edit a target | OK | job 31 |
| 033 "Log in Diet app" | **LOST** | no Diet link in any Training sheet (`grep "open\|diet" sheets-*.js` = only `open\|training`). Home map: "Log food row opens the Diet Log sheet" |
| 034 week rows, tap to preview, ⇄ | PART | Swap sheet lists the week; no preview of another day's workout |
| 035 water card | SHELL | Water widget |
| 040 check-in date | **PART** | ‹ › stop at 2 days back (`prev day disabled after 2 taps: true`); the original took any date |
| 041 weight · 042 sleep · 044 energy · 045 hunger · 047 steps · 050 notes | OK | probe: Morning and Night segments |
| 043 knee | OK | now Soreness (generalised) |
| 046 waist | OK | "Add waist (weekly)" |
| 048 period | OK | Night toggle, job 61 |
| 049 water in check-in | PART (needs P-1 line) | not in the check-in; Water widget has it. The decision drops the Water *tab*, not this |
| 051 habits | DROP | CEO |
| 052 save the day | OK | toast "Checked in · Ready 100", **no Undo** (fail 9) |
| 053 water target text | SHELL | Water widget |
| 060 workout date (log a past day) | **LOST** | no date control in the logger or the sheets; home map's "Another day (date sheet)" is not built |
| 061 regular / period plan | OK | via the check-in period toggle |
| 062 simple / detailed | OK | widget = simple, Workout sheet = detailed |
| 063 one exercise open, next opens | OK | ‹ ›, `training-one-open.js` PASS |
| 064 card header (sets, reps, equipment, rest, muscle tag) | PART | no muscle group or movement tag anywhere |
| 065 weight / reps / effort | OK | set rows, `t.eff`, Set options |
| 066 last time + dots | OK | job 10 |
| 067 add / delete a set | PART | the sets stepper adds or removes the **last** set only; you cannot delete set 2 of 4 |
| 068 log an exercise | OK | tick, job 8 |
| 069 save with warnings | OK | "Save now? 15 sets not logged … Save anyway" |
| 070 kg / lb | OK | job 14 |
| 071 PR badge + vibration | OK | job 15, PR toast |
| 072 rest timer, suggested rest | OK | jobs 16 |
| 073 rest pill +15 / Skip | OK | jobs 16 |
| 074 rest-over beep, notification | PART | vibration only; no sound, no background notification (`grep -i "beep\|notification" features/training` = 0) |
| 075 plate calculator | OK | 62.5 kg → 20 + 1.25 per side, kg/lb |
| 076 drag to reorder | OK | `training-drag.js` passed before. In this run it **timed out** waiting for More (could not re-confirm) |
| 077 science order | n/t | engine |
| 078 Enter moves to the next field | n/t | |
| 079 add a custom exercise | PART | name, sets, rep range, weight, rest. **Missing: reps vs seconds, movement type, muscle group, target text** |
| 080 remove a custom exercise | PART | only "Remove for today" |
| 081 remove for today / for good / restore | PART | today + Restore OK; "for good" only by editing My programme |
| 082 warm-up checklist | OK | job 20 |
| 083 cool-down note | **LOST** | plan data has `cool` (`sample.js:30`); nothing draws it |
| 084 period cardio note | OK | Cardio sheet (`periodNote`) |
| 085 "trained yesterday" recovery notice | **LOST** | no `groupsTrainedOn` or notice in features/training |
| 086 training rules panel | **LOST** | no rules section in the Workout sheet (home map says it has one) |
| 087 finished sheet with next-time tips | OK | "Push day done … Next time Bench press. Stay at 62.5 kg …" |
| 100 cardio session · 101 splits · 102 estimate · 104 save · 105 list with remove | OK | Cardio sheet probe, jobs 21 |
| 103 watch details | **PART** | only distance, avg HR and active kcal. **Missing: elevation, total kcal, pace, effort, notes.** The CEO *kept* these fields (DECISIONS 2026-12-17) |
| 106 steps breakdown (cardio vs rest of day) | **LOST** | no breakdown anywhere |
| 120 guided session · 125 previous / next / finish | OK | Guided sheet |
| 121 bar controls, confirm before ending unsaved | PART n/t | sheet close; no end-confirm seen |
| 122 resume after leaving | n/t | |
| 123 floor-mode set logging | DROP → PART | Guided replaces it, and the CEO says Guided "has all its features". **Missing in Guided: kg/lb, Clear, "+ Add another set"** |
| 124 rest in session | OK | Guided rest (−15 s, +15 s, Skip) |
| 126 wake lock | **LOST** | no wake lock (`grep -i wake features/training` = 0) |
| 127 session length stored | OK | History rows "50 min" |
| 140 nutrition panel · 142 meal reorder · 143–146 diet charts, plan, meal items | DROP | CEO: the Diet tab lives in Diet |
| 141 "Log in Diet app" | **LOST** | "links stay" (CEO), but there is no link (same as 033) |
| 160 Body / Training / Food segments | **LOST** | no Progress screen |
| 161 body stats (height, birthdate, sex, activity) | **LOST** | no form. The engine has `saveBodyStats` (`engine-tools.js`) |
| 162 weight trend | OK | History sheet |
| 163 medal case | **LOST** | only the Weight-down medal was dropped. The engine computes medals (`hotpaths: progress() medals + heatmap`) but nothing draws them |
| 164 consistency heatmap | **LOST** | engine only |
| 165 muscle recovery bars + radar | PART | merged chart "Muscles" view (CEO merge); no recovery bars with flags |
| 166 guided session length chart | **LOST** | |
| 167 weekly tonnage · 172 split | OK | merged chart, Week / Split views |
| 168 totals | OK | "40 workouts · 548 sets · 5 check-ins" (adherence dropped) |
| 169 cardio totals + weekly cardio charts | **LOST** | `analytics()` returns them; no UI |
| 170 7-day calories / protein | **LOST** | left to Diet by the engine README, but no Diet or Training screen shows it in Training |
| 171 adherence chart | DROP | CEO (habits) |
| 173 strength progression (day + exercise) | **LOST** | engine `strength()` exists; no UI |
| 190 date range · 191 sort · 192 jump to date · 193 search | **LOST** | History sheet is a fixed list, 6 weeks, 40 rows |
| 194 three tables, week fold | **LOST** | lifts only; no check-in or cardio history, weeks not foldable |
| 195 day / workout filter · 196 expand a workout | **LOST** | |
| 197 edit a past record | **LOST** | engine `history-edit.js` exists; no UI |
| 198 delete a row | PART | lift rows only, with Undo (probe: "Workout deleted · Undo"); past check-ins and cardio cannot be deleted |
| 199 select + bulk delete · 200 delete a week · 202 trash (restore, delete forever) | **LOST** | |
| 201 Undo toast | OK | |
| 203 CSV export | OK | Import and export sheet, 3 tables |
| 210 backup · 211 restore | PART | CSV out and CSV in (adds sets, never overwrites). There is no full new-format backup or restore, though the decision says "only the new format is written" |
| 220 phased plan, deloads, diet menu | OK | My programme |
| 221 start date + to-goal | OK | Start sheet |
| 222 partner streak | OK n/t real | Ready sheet streak list (fakes) |
| 223 Hub widget | OK | this widget |
| 224 Skin reads gym logs · 225 one water total | n/t | engine / other apps |

Totals: **31 LOST** (003, 007, 008, 026, 033, 060, 083, 085, 086, 106, 126, 141, 160, 161, 163, 164, 166, 169, 170, 173, 190–197 = 8, 199, 200, 202), **17 PART** (034, 040, 049, 064, 067, 074, 079, 080, 081, 103, 121, 123, 165, 198, 210, 211, 029), 12 DROP (CEO), 8 SHELL, the rest OK or n/t.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **The Training app screens do not exist.** `app/training/index.html` shows only the L widget, with a lot of empty page at 1440 (2 of 4 sets and 4 of 5 exercises shown). More › "Open the Training app" goes to `#training` on the same page, and the sheet stays open. Everything the home map homes in "Training app: Progress / History / Setup" has no home. | `s1-1440-door.png`, `s1-390-door.png`; probe `3.log`: "OPEN TRAINING APP url: …/app/training/index.html#training sheets open: 1"; `docs/features/home-map-training.md` (45 rows "App") | Build the app page (mockup first, CLAUDE.md): Progress, History, Setup. Until then, hide the dead link. |
| 2 | **Progress lost:** 160, 161, 163, 164, 166, 169, 170, 173 (medals, heatmap, session-length chart, cardio totals and charts, strength chart, body stats form, 7-day food averages). The engine already computes most of them (`progress()`, `strength()`, `analytics()` cardio). | table; `remote/trn-v-misc-*/10.log` (hotpaths list these engine calls) | Progress screen on the existing engine calls. |
| 3 | **History lost:** 190–197, 199, 200, 202 (filters, sort, jump, search, check-in and cardio tables, expand, edit, bulk and week delete, trash). History is 40 lift rows over 6 weeks with delete only. | probe `1.log ## t.sheet\|history`; `sheets-c.js:11-20` | History screen on `engines/training/histview.js` + `history-edit.js`. |
| 4 | **Logger gaps with no decision:** 060 (log a past day's workout), 083 (cool-down note), 085 (trained-yesterday notice), 086 (training rules), 106 (steps breakdown), 126 (wake lock), 007 (help), 008 (Classic look: drop it or say so), 026 (Energy card in Training, which DECISIONS asks for), 033/141 (Diet link; "links stay"). | table | Add them, or get a P-1 line from the CEO for each. |
| 5 | **Narrowed:** watch details lack elevation, total kcal, pace, effort and notes (103, which the CEO kept). Guided lacks kg/lb, Clear and Add set (123: "Guided has all its features"). Add exercise lacks reps/seconds, movement and muscle (079). Check-in only reaches 2 days back (040). Delete only the last set (067). No sound or notification when rest ends (074). Lift-only delete (198). No full backup or restore (210/211). | probe `1.log` (cardio, guided, add, checkin), `3.log` | Add the missing fields to the Cardio, Guided and Add sheets. Add a date field to the check-in. Add a per-set delete in Set options. |
| 6 | **U-10 words.** A hint line under every option: check-in (Weight "Filled in from yesterday. Change it only if it moved.", Sleep "Hours asleep", Energy "0 is empty, 10 is great", Soreness, Steps "From your phone, if it counts them", Period "Lighter plan suggestions when on"), the 21 More rows, Equipment, Connect and CSV rows. Paragraphs: Quick workout (28 words), Connect (2 sentences), Set options note. **Raw ISO dates**: History "Week of 2026-12-14", "Saturday · 2026-12-19", weight chart "12-17"; Start sheet "Now 2026-08-23 to 2027-07-09". | probe `1.log` | Drop the `row-sub`/`.help` lines (keep a number only where it is the point). One line plus "Why?". Format dates as "Sat 19 Dec". |
| 7 | **Set labels ("Set 1", "Set 2") fail 44 px and contrast.** They are 52×23 px controls (`t.sheet\|setopt`), and "Set 1" is 4.39:1 in light (precision), 3.97:1 in dark, with "Set 2" at 2.67:1 in dark. On the Training door this fails at 390, 820 and 1440 in every look. On Today it fails at 1440 (and at 820 in Daylight), on L, Wide and Tall. | `remote/trn-v-msd-*/3.log`, `trn-v-l-*/1.log`, `trn-v-wt-*/1.log`, `trn-v-dark-*/1.log` | Give the set label a 44 px hit area and use the accent-ink / ink-2 token that passes on the row fill. |
| 8 | **Toast covers the Close button of the finished sheet** at 390 (job 13 "Save with sets missing … finished sheet"). This is the one tap-counter fail. | `remote/trn-v-taps-*/1.log` | Place the "Workout saved · Undo" toast above the sheet (`placeToast`), as the other sheets do. |
| 9 | **Check-in save has no Undo.** The toast is "Checked in · Ready 100" with no action (DONE §2: one Undo for every write). | probe `3.log` | Snapshot before `saveCheckin` and offer Undo. |
| 10 | **ui-check with job files does not pass for any Training size.** L: 48/48 jobs time out at 390 with real taps 0, and the run hit the 34-minute limit. M 5/5, S 2/2, W and T 2–3/3 time out. The same jobs pass in `training-taps.js`, so the app works, but the gate the README marks as PASS is not green. The widget is not in view (or not ready) when ui-check starts its jobs on `app/index.html`. | `remote/trn-v-l-*/1.log`, `trn-v-msd-*/1.log`, `2.log`, `trn-v-wt-*/` | Run the Training jobs on `app/training/index.html`, or make ui-check wait for the widget as `training-taps.js` does. Then re-run. |
| 11 | **Buttons below target (`buttons.js`).** Almanac 1440: the More "⋯" icon is 1.16:1 and the "Remove a set" icon is 1.15:1 on their fills. Daylight 1440: the exercise-name button is white on #809889, 3.1:1. | `remote/trn-v-misc-*/3.log` | Icon colour token on the Almanac neutral fill; ink on the Daylight exname. |
| 12 | **Speed budget.** Training peek is 16.1 KB gz, against a budget of 8.0 (over by 8.1). The door loads 205 KB gz (source) against the 80 KB app budget. | `remote/trn-v-misc-*/1.log`; `trn-v-perf-*/1.log` | Split `widget-views-core.js` (10.6 KB raw) and the CSS for first paint. Measure the dist door. |

Minor U-9 notes, not counted as fails: Wide shows "clipped Warm-up … 368>358" at 1440 (all looks). On the door at 1440 the widget fills half the page and hides rows. The history row "Monday · 0 min · 1 exercise" shows a 0-min session.

## Passed (with evidence)

**Correctness**
- `node --test engines/training/test/*.test.js`: **84 pass, 0 fail**. `node --test features/training/*.test.js`: **65 pass, 0 fail**.
- Two breaks of my own, both caught and then restored (`cmp` identical, `git diff engines/training` empty):
  - `plates.js:14` `rem >= p - 1e-9` → `rem > p + 1e-9`: 3 fail (golden plates, owned plates, 100 kg case).
  - `streak-core.js` `else if (isTrainDay) break` → `… && i > 1`: 3 fail (golden streak in UTC, Kolkata, Los Angeles).
- Real tap counter (`training-taps.js`, GitHub): core **47 of 48 pass** at 390 (fail 8). Every daily job is ≤ 2 taps and every weekly job ≤ 3, except the declared set-up job "Create a programme day" (6, marked once). M 5/5, S 2/2, Wide 3/3, Tall 3/3 at 1440 all pass.
- Undo works for set tick, Save workout, delete a past session and remove cardio (probe and jobs). Check-in has no Undo (fail 9).
- 0 JS errors in every run and probe.

**Look**
- ui-check checks other than jobs: text13 PASS and scroll PASS everywhere. Targets and contrast PASS at 390 and 820 on Today L, M, S, W and T in 3 looks, normal and Larger. Dark (test copy) M PASS. The fails are fails 7 and 10.
- `contrast.js`: 0 low on L 390 (21 checked), L 1440, T 1440, door 390 (18), dark L 390 (21), dark W 1440 (102). This tool misses the Set-label contrast that ui-check finds.
- Long-content pass (`training-long.js`, 390/820/1440): **326 screens, 0 problems**.
- `training-one-open.js` PASS.

**Privacy and security**
- No emails, keys or personal health values in Training files. rules-check P-9 flags 4 Training lines (`engines/training/cardio.js:3`, `features/training/dev.js:18`, `programme.js:21`, `sample.js:34`). They are default start weights (70/80 kg) in samples and fallbacks, not a person's data. They should go on the allowlist.
- There is no outside call in the client. Voice says AI is off. Strava and Garmin stay "Off until the service keys are added". Watch imports are never shown to the circle.

**Speed**
- `hotpaths.js --only training` (5 years, 3,497 records): every call ≤ 12 phone-ms, 0 OVER.

**rules-check** (`--no-tests --verbose`): for Training files, only the P-9 lines above and the repo-wide C-1 duplicate-name entries (`download`, `guided`, `buildCards`, `mondayOf`, `planDoc`, `validate`, `assign`, …). Over the A-2 line cap: only the original `gym/index.html` (6025) and `gym/gym-v2.js` (426), not the new files. The repo-wide FAILs (P-9 total, R-1 sw.js missing 8, A-2, C-1, U-2, D-2, K-2, K-5, K-6) are not Training's.

## Could not test

- Door ready time: `tools/perf/profile.js` shows "-" for every door (not only Training), and `tools/perf/taps.js` crashes on the CSP (`unsafe-eval` in `waitForFunction`). Tap-feedback ≤ 100 ms and ready ≤ 1.5 s are not measured.
- Drag reorder: `training-drag.js` timed out waiting for More in this run. I could not re-confirm it.
- Real device (vibration, wake lock, Live Activity), real Firebase, real Sharing (partner streak, circle, coach), Health inbox, photo vault, offline, sign-out, keyboard (078), resume a session after leaving (122), the Tall tiles (029), Skin reading gym logs (224).
- Dark mode is not a product setting (the shell is `only light`). I checked it only through my test copy.
