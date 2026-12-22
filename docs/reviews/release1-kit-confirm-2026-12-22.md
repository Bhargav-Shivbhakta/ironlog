# Release 1 kit: confirm (HEAD d1b5e61)

Verifier (P-5), Opus 5.5, 2026-12-22. I did not build this work. I changed no code and committed nothing. This is a confirm-only check
(cost rule) of the fixes since `copiers-confirm-2026-12-22.md` (M1, M2 and its notes), for Release 1: Clock, Pledge, Chores, Budget,
Schedule, To-Do, Water, Skin, Diet. I tested a clean worktree of HEAD d1b5e61 (`/tmp/rk1`). The main checkout has many uncommitted
changes, and none of them were tested. Data: only the made-up fixtures (`test/migration/release-sample.js` and the skin samples). My
probes are outside the repo, in `/tmp/rk1probe/`.

## Verdict: PASS

All 12 items pass. The kit is ready to copy real data for Release 1. There is no H or M finding. Two Low notes and one note outside this
release are listed below.

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | M1: the field check compares every copied field without the converter | **PASS** | `tools/release/field-check.js` loads only old-code readers (`oldSkinPlan`, `grocery-code` literal, `old-code.js`) and `util.payload`. It does not load any converter. **My own breaks, made in the converter output the way the builder's BREAKS are (the store holds the broken conversion exactly): 37 made, 37 caught, 0 missed** (`/tmp/rk1probe/breaks.js`). Clock: alarm label, alarm turned on, timer name, focus minutes. Pledge: why, prize claim lost, a missed day logged as kept, a deleted pledge brought back. Chores: rotation index, frequency, rating, wrong doer. Budget: amount off by 1 cent, shared owed amount, debt APR, bill due day, settled flag. Schedule: block activity, event date, reminder dropped, grocery weekday. To-Do: list dropped, assignee, wrong completedOn, sub-step tick. Water: sip size, goal setting, day total, Training water amount. Skin: check-in value, stock left, month review score, Sam's routine name. Diet: food calories, protein target, servings, meal slot. The builder's BREAKS for the review-4 Skin and Grocery misses also pass (`release-migrate.test.js`) |
| 2 | M2: old-Hub voice writes go to the new apps | **PASS** | `app/old-writes.js:136-145` wraps `log_water`, `voiceTickBlock`, `voiceTickPledge` and `voiceTickAnything` when their door is released. Browser check: `routing-check.js --patch /home/claude/work/live-hub-routing.patch` with the 9 released, **136 PASS, 0 FAIL**. Voice "log water" → `W users/u1/water/…`, "tick a block" → `W users/u1/blockDone/…`, "tick a pledge" → `W users/u1/pledges/pl-rc`, at 390 and 1440, with no old-path writes. Emulator, real rules: `test/rules/old-writes.test.js` ("voice log water…", "voice tick a block and tick a pledge…") passes in the rules run (208/208) |
| 3 | To-Do: completedOn is copied | **PASS** | Done tasks t2 (both people) copy with `completedOn: 2027-01-02` from `doneAt`. The field check works it out from the old fields itself (field-check.js `tasks`). My "completedOn wrong day" break is caught, and the builder's "finished task with no day" break is caught too |
| 4 | Budget: the read check works | **PASS** | The emulator run shows "budget: --verify again (incl. what the app shows, through its own read code: 4 checks)" (it had 0 before). The checks use Budget's own `createBudget().book()` (app-view.js:114-136). They bite: my 1-cent amount break fails "App view: transaction totals as each person sees them" as well as the field check |
| 5 | Water and Clock doors release only themselves | **PASS** | `app/config.js` run in a VM with RELEASED set to the 9: `water`, `clock` and `budget` are `firebase`. `today`, `training` and `grocery` stay `dev`, and `HUB_RELEASE.has('today')` is false. `old-routing.test.js` ok 8 ("Water and Clock are released on their own: neither releases Calendar, the Today page or its agenda"). Browser: `apps/calendar.html` opens the old page by every route (direct, Hub opener, phone home, Hub link). `apps/clock.html` opens `app/clock/` by every route |
| 6 | Calendar converter: copied events show in the real engine | **PASS** | I copied `calendar` and `schedule` in memory and loaded the real `engines/calendar` (`createCalendar(...).load()`, `/tmp/rk1probe/cal.mjs`). It has 3 occasions, and `occItems` gives all 3 in 2027 (birthday, anniversary, the Feb 29 day on Feb 28). It has 15 events. `range('2027-01-12')` gives the 11 that fall on that day, with one-off, daily, weekly, fortnightly, monthly, yearly, until, all-day and late events. The weekday (Friday), "old" (Monday) and past events are correctly left out. Emulator: "calendar: --verify again (1 check)" PASS. In the door probe, Schedule shows copied household and repeating events on screen |
| 7 | Shares: copied shares are view-only, and a re-run keeps people's choices | **PASS** | The household functions create share docs `createOnce` at `PARTNER_DEFAULT = 'view'` (functions/sharing/household.js:20-21, functions/config/sharing.js:10). The `partnerEdit` step is gone from owner-setup-core.js. The release copier writes no share docs: `release-migrate.test.js` asserts that no path under `shares/` is written, and it passes. `owner-setup.test.js` ok 6: after a person sets edit or none, running the setup again leaves both as they were. Emulator: "owner-setup again: nothing new" PASS |
| 8 | Store: a new device sees copied data, and the first query asks the server | **PASS** | `data/store/store.js`: a query without `source` asks the server once per key per page visit, then uses the cache. `app.visible` clears this, and offline it falls back to the cache. `store.test.js` 26/26. **Bite:** with that branch turned off in a copy (`/tmp/rk1mut`), "a new device sees copied records" FAILs. Emulator door probe: each of the 9 doors opens in a fresh browser context (nothing cached, no service worker), signs in on the Auth emulator and shows the copied data on screen, with no JS errors, at 390 and 1440. Result: **36/36 PASS**. Screens are in `/tmp/ci/rel1-kit-confirm-mxyen5fh/shots/` |
| 9 | Copy safety: create-only, a second run adds nothing, old data unchanged | **PASS** | My probe for each of the 9 apps (`/tmp/rk1probe/safety.js`) found the following. A record already at a target path is kept. A record that appears between the plan and the write is kept. A second run writes 0. The old tree is byte-for-byte the same, with 0 writes to old paths. Emulator e2e: every app's "second dry run has nothing left to copy", plus "the old tree is exactly as before" and "ALL PASS" |
| 10 | Rollback undoes routing only | **PASS** | Browser: "nothing released: the old Budget page opens" PASS at 390 and 1440. `tools/release/rollback/` is the one old rule plus a `firestore`-only firebase.json. `migrate-app.js` and `migrate-core.js` have no undo or delete path. HEAD ships `RELEASED = []` |
| 11 | RELEASE.md B4 names the held routing patch correctly | **PASS** | B4 names `/home/claude/work/live-hub-routing.patch`. `git apply --check` on the clean HEAD worktree printed nothing, so it fits (it was not applied). The patch matches B4. It adds `app/config.js` and `app/old-routing.js` to `index.html` and to all 11 old pages (`apps/*.html` except checklist, and `gym/index.html`). It adds `app/old-writes.js` to `index.html`, bumps `CACHE_NAME` (v125 → v126) and deletes `budget.html`. See Low 1 about the `/sw.js` list |
| 12 | Classic look goes to the new Training | **PASS** | Browser with the patch: "Classic look saved + Training released → new Training (app/training/)" PASS at 390 and 1440. `old-routing.test.js` "Training released: someone who chose the Classic look lands in the new Training too…" passes, and Classic stays as it was when Training is not released |

## Remote checks (GitHub, `node tools/ci/submit.js`, snapshot `ci/rel1-kit-confirm-mxyen5fh` @ 6c69596 = HEAD d1b5e61, no changes)
- `--preset rules` (Firestore + Storage rules on the emulator): **PASS, 208 tests, 0 fail**.
- `tools/release/e2e-emulator.js` (owner setup, then every app: dry run, run, verify, re-run, old tree), followed by
  `tools/release/door-probe.js` in the same `emulators:exec`: **ALL PASS / ALL PASS**.

## Low (do not block)
1. **The held patch's `/sw.js` list lacks `app/old-writes-engines.js`.** That file now carries the voice water, block and pledge writes, and
   it was added after the patch was made. The old worker is network-first and caches what it fetches, so these commands work online and
   after their first online use. Offline before that, the command says it could not save. It never writes the old data. B4's words
   "the new files to /sw.js" are a little too broad. Smallest fix: add `./app/old-writes-engines.js` to the patch's list when it is
   next rebuilt.
2. The patch's `?v=20261221a` is older than the current `app/old-writes.js`. This does not matter for the first release, because no phone
   has the file cached yet. Keep B4's "bump `?v=` if changed since the last release" for later releases.

## Notes (outside the 12 items)
- `node --test tools/release/build.test.js` has 2 FAILs at HEAD. The shell with hub and icons is 87.2 KB against a budget of 86.5 KB. The built
  `app/sw.js` precache lists `assets/diet-desktop.css`, but that file is not in the build output. Neither is part of the copy kit. The
  second one may affect the new Diet door's offline install. Check it before Diet is listed.
- Other unit tests (`test/migration`, `tools/release`, `src/migration`, `app/*.test.js`, `data/store`): 242 pass, 3 skipped. The only
  fails are the 2 above.

- While I worked, `main` moved to ab9b25f. That commit changes only docs (LAUNCH.md and two briefs), so these results hold for it.

## Not tested
- No real old data, by design. A real Firebase project, alarms ringing, and a partner write on two real phones were not tested.
- The uncommitted changes in the main checkout were not tested.
- Offline behaviour of the voice reroute (Low 1) was read from the code, not run.
