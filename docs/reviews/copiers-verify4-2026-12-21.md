# Data copiers and old-Hub writes: fourth fresh verify (commit b86f9e7)

Verifier (P-5), Opus 5.5, 2026-12-21. I did not build this work. I changed no code and committed nothing. I tested HEAD (bd0b270, which
changes none of these files since b86f9e7) from a clean `git archive` in `/tmp/v4`. Data: only the made-up fixtures (`release-sample.js`,
`skin-plan.sample.js`, the Training test plan). For the private-plan copiers I also ran the old plan code and the two seed files that are
already in the repo (see Privacy). Those runs print counts only. Probes are outside the repo, in `/tmp/probe4/`:
- `muts.js`: my own breaks, made in the **converter's output** (I wrap `APPS[app].convert`, as the builder's BREAKS do), then plan, write and verify.
- `gen-out.js` + `gen.mjs`: the copies with door-style uids (`alex`, `sam`, `pJo`, household `home`) load through the door's own
  `hub-core` engines and `lazy.js` LOADERS into each app's widgets.
- `trplan.js`, `dietplan.js`, `skinreal.js`: old plan code against the new engine, every day, counts only. `ow.mjs`: old-writes-core on a fake db.

## Verdict: FAIL (all M; no H)

All review-3 findings are fixed, except the two Low new-app items. Clock, Calendar and the three private plans copy correctly and show
correctly. Verify still lets a wrong field through in Grocery, Pledge and Skin. The old-Hub writes work under the real rules, but they
tick the wrong chore, they lost voice Undo, and voice "complete task" still writes the old To-Do.

| App | Result | Why |
|---|---|---|
| Training | **PASS** | Plan copied as stored, for its owner (`diet.profileId`). Old `plan-engine` and new `buildPlan` agree on every day: fixture 175/175, repo seed 172/172 (resolve, workouts, phaseFor). Widget for the owner: "Lower · Back Squat, 5 sets". My 3 breaks are caught (heightCm, cardio distance, a phase end date in the plan json) |
| Today (water) | **PASS** | Both breaks are caught (bonusMl +100; settings goal +1) |
| Diet | **PASS** | Phases become the programme. Repo seed: 172/172 days have the same kcal, protein, carbs and fat as the old phaseFor. The waiting profile takes its private goals (widget: target minus eaten, as the old app). 4/4 breaks are caught (servings ×2, meal slot, menus `using`, phase end date) |
| Chores | **PASS** | Both caught (log rating; rotationIndex) |
| To-Do | **PASS** | Review-3 list name and colour are now caught (builder BREAKS). Mine are caught too (task listId; shared givenBy) |
| Schedule | **PASS** | 3/3 caught (tick date, event date, block activity) |
| Budget | **PASS** | Both caught (debt apr; bill dueDay) |
| Grocery | **FAIL (M)** | pantry onHand and shop-line purchasedQty are caught. **Product `macros` changed → VERIFY PASS**: field-check drops `macros` (`without(o, ['id','macros'])`) and nothing else checks it |
| Pledge | **FAIL (M)** | prize and start are caught. **`length` +7 → VERIFY PASS**. The spec has no `length`, but `plen` decides when a pledge ends (and so whether it is claimed) |
| Skin | **FAIL (M)** | Check-in value and a step name are caught. **VERIFY PASS for**: product `name`, because the skinProducts spec checks only the numbers; a routine step's `amount`; a routine's `time`; and one due date dropped from a `dates` step. The skinPlan field spec checks only start, templateStart, the owner and "not empty". The app view samples every 3rd day, so a day it skips is never compared. The copy itself is right: the real `assets/skin-plan.js` matches 400/400 days, steps and amounts, for both owners. Widget: "Morning · 0 of 2 · Rinse water, Cream pea size", no longer "No routine yet" |
| Clock | **PASS** | Breaks caught: alarm label, alarm time, focus minutes, paused timer `left`, stopwatch laps. Widgets: alarms "6:30 Wake · Weekdays", "18:45 Call · Once", London, timers Tea (paused) and Oven (running). Copied history is read by the engine (`history.js`) |
| Calendar | **PASS (Low)** | Month and kind icon are caught. Widgets: "Jo's birthday" on Sun 14 Mar, "Us anniversary" on 1 Jun for both people, and Feb 29 shown on Sun 28 Feb 2027 (the old rule). Low: occasion `note`/`remind` changed → VERIFY PASS. The old data has neither field, so only a wrong default could slip |
| **Old-Hub writes** | **FAIL (M)** | Rules 189/189 on GitHub, including old-writes.test.js. Browser (routing-check with the held patch, 390 and 1440): voice add task, Quick add and voice complete chore write only the new paths. The faults are below |

## Old-Hub writes: findings (M)
1. **Wrong chore ticked.** The old `voiceCompleteChore` (assets/voice.js:172) searched only `choresDueToday()`. `completeChoreByName` searches
   **every** chore. A weekly chore not due today gets ticked (`{ok:true}`). For "dish" with a monthly "Dishwasher filter" and a due daily
   "Dishes", it ticks **Dishwasher filter**, the first match in collection order (`ow.mjs`). Fix: limit the search to the chores the new
   Chores shows as due today, as the old code did.
2. **Voice Undo is lost.** The old add task offered `voiceUndoPush` (voice.js:134). The new path only speaks. A wrong voice add or a wrong
   chore tick (finding 1) cannot be undone from the Hub. This breaks the standing rule "never lose a feature".
3. **Voice "complete task" still writes the old To-Do.** The `complete_task` intent (voice.js:314–323) is not wrapped. After the To-Do
   release it ticks the old `todo-profiles` list, which the new To-Do never reads. The sticky-note → task path (`app.js` ~2538,
   `nwTasksRef`/`sharedTodoRef`) writes the old lists too, if that widget is still shown. No gap line mentions either.
4. Not in my brief, but seen: routing-check's "Ctrl-click opens a new tab" **failed 2/2** at 1440 on this Linux box ("no tab"). "Nothing else
   moved" failed in 1 of 2 runs (4 inputs moved), so that check is flaky. I could not run routing-check on GitHub, because the patch is
   outside the repo. Treat Ctrl-click as unconfirmed.

Both safe: an unknown profile name is refused ("unknown person"), and a second completion of a chore on the same day is refused. A
partner's task goes in as a batch together with its `changes` entry. Two adds in the same millisecond got different ids.

## Review-3 findings
| # | Finding | Now |
|---|---|---|
| M1 | The bite tests broke the store, not the converter | **Fixed.** BREAKS wraps `convert` and also asserts that "identical to the conversion" passes (release-migrate.test.js:214-271). All my review-3 breaks are in it and fail as they should |
| M2 | No field check for many kinds | **Fixed for kinds.** Every kind has a spec, and a "kinds written without an independent check" row fails on a new kind. Some fields inside kinds are still unchecked (Grocery, Pledge, Skin above) |
| M3 | Training/Skin programme not copied | **Fixed.** `trainingPlan/plan` and `skinPlan/plan` (results above) |
| Low | Pledge "One pledge" says "No pledges yet" when a person has only failed or claimed pledges | **Open** (new-app side): still so for both people |
| Low | Done tasks without `completedOn` | **Open** (new-app side): t2 for both people is still `done` with no `completedOn` |

## Privacy
- Commit b86f9e7 adds **no** personal plan content. Every value in it is made up (Alex, Sam, Jo; the Training test plan; made-up kcal and
  weights). routing-check uses only the owner's first name.
- The Training programme and the Diet plan are read only at copy time, from the private `apps/hub/data/plan` and `personal` docs.
- **The Skin routine is not read from private data.** `convertSkinPlan` runs `assets/skin-plan.js`, which is in the public repo. This was
  left in the code on purpose (DECISIONS 2026-12-17, SEC-019).
- **Wrong sentence, M (docs):** RELEASE.md says the private plans are "read … at copy time only … nothing of them is in the repo". That is
  false today. `assets/bhargav-plan.js` and `assets/owner-personal.js` (the Release-1 seed files) still hold the full plan, the weight and
  nutrition goals, and the skin routine is in `assets/skin-plan.js`. This is known and not new (Release 2/2b deletes the seeds; git history
  keeps them until the approved rewrite), but the sentence should say so. This review copies none of their values.

## Evidence
| Check | Result |
|---|---|
| e2e on GitHub (README command), `ci/rel-e2e4-mxxg4nr1` | **71 PASS, ALL PASS**, including clock (6 app-view checks) and calendar (1) dry run, run, verify and idempotent rerun |
| Rules on GitHub (`--preset rules`), `ci/rules-copiers4-mxxg3htp` | **189 pass, 0 fail** (includes test/rules/old-writes.test.js) |
| Local `node --test tools/release/*.test.js test/migration/*.test.js app/old-routing.test.js` (HEAD archive) | 123 pass, 3 skipped, 0 fail |
| Clean in-memory verify, all 12 apps | VERIFY PASS ×12 |
| My breaks (`muts.js`) | 38 breaks: 31 caught, 7 missed (Grocery macros, Pledge length, Skin product name / step amount / routine time / one due date, Calendar note/remind (Low)) |
| routing-check --patch live-hub-routing.ci.patch (local, 2 runs) | old-Hub writes 6/6 PASS both runs. Ctrl-click FAIL 2/2; "nothing moved" FAIL 1/2 |

The CI snapshots are HEAD plus the other builders' uncommitted changes (submit.js). None of those touch the migration, release or rules files.

## What I could not test
- No real old data (none here, by design). I opened no app page in a browser. Widgets are the apps' own code in Node with DOM stubs. Only
  the old-Hub writes ran in a browser (routing-check, Firestore stubbed).
- That copied alarms actually ring. The new Clock arms server reminders only once the person turns reminders on in the app on that device.
- The partner's old-Hub write against a real Firebase project. It needs the owner-setup shares; the emulator rules test covers it.
