# Data copiers: confirm for the first release of 9 apps (HEAD d5f0fcd)

Verifier (P-5), Opus 5.5, 2026-12-22. I did not build this work. I changed no code and committed nothing. I tested HEAD d5f0fcd from a
clean worktree (`/tmp/cv5`). Data: only the made-up fixtures (`release-sample.js`, `skin-app.sample.html`, `skin-plan.sample.js`) plus
made-up milestone and month-review records I added in memory. My probes are outside the repo, in `/tmp/cvprobe/`. This is a confirm-only
check (cost rule): the review-4 fails, the converters added since then, and the release path for
Clock, Pledge, Chores, Budget, Schedule, To-Do, Water, Skin, Diet (door ids `today, pledge, chores, budget, schedule, todo, skin, diet`).

## Verdict: FAIL (2 M; no H)

The copy is correct, create-only and safe for the old data. Routing and rollback work. The old-Hub writes named in the brief go to the
new apps. Two things block a clean PASS:
- **M1.** Verify still misses some wrong Skin programme fields.
- **M2.** Three old-Hub voice commands still write the old data of apps in this release.

The Firestore-emulator run was **not done** (see "Not tested").

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | Every review-4 fix is in and works | **PASS** | Builder BREAKS: Grocery macros, Pledge length, Skin product name, step amount, routine time, dropped due day, Calendar note and remind all FAIL verify as they should (release-migrate.test.js, ok 27-34). Old-Hub writes, in a browser with the held patch at 390 and 1440: complete chore ticks only a chore that is due today and leaves a chore not due alone; voice Undo after add task undoes it in the new To-Do; voice complete task and sticky note → task write the new To-Do. Unit test old-writes-core.test.js passes ("dish" ticks Dishes, not Dishwasher filter). Ctrl-click opens the door in a new tab at 1440. The RELEASE.md privacy sentence is corrected. Still open (Low, new-app side): done tasks t2 have no `completedOn`. I did not re-check the Pledge "No pledges yet" Low |
| 2 | Converters added since copy correctly, create-only | **PASS** | **Skin month reviews:** `skinReviews/monthly` matches the old record exactly (results, score 0-10, note trimmed). **Phases and programme:** 3 months moved to the person's start, back to back. `milestoneDone` has review-m1 and review-m2 on the old dates, and the person's own milestone is kept as `ms-old-1`. The real `apps/skin.html` parses (5 months, 5 field lists, no gaps; counts only). **Grocery cycles:** `settings/grocery` gets `cycles` (week-1…week-8 + every-week), and the old `cycle`/`everyWeek` are kept. **Create-only:** a record already at `skinReviews/monthly`, `skinPlan/plan` or `settings/grocery`, before or after the plan, is kept and never replaced. **Diet originals:** there is no copier for them in HEAD. The copier never writes `goals/original`, and the app keeps the original itself on the first change (engines/diet/original.js). So there is nothing to copy |
| 3 | `deleted:false`, `v:1`, visible in the new apps | **PASS in memory; door on the emulator NOT TESTED** | Every record written for the 10 copies (9 apps + Calendar) has `v:1` and a boolean `deleted` (0 bad). The one `deleted:true` copy is the old deleted pledge (pl3), as intended. Through each app's own read code (app view): Clock 6/6, Calendar 1/1, Pledge 1/1, Chores 4/4, Schedule 2/2, To-Do 5/5, Water 5/5, Skin 2/2, Diet 4/4. **Budget has no app-view check (0 rows).** Its copy is checked only by field and money checks. I wrote an emulator door probe (sign-in on the Auth emulator, the SDK pointed at the emulator, each door opened) but could not run it (see Not tested) |
| 4 | Verify independent; re-run copies nothing; old data never changed | **FAIL (M1)** | A second run writes 0 for every app. The old tree is byte-for-byte unchanged, and there are no writes to old paths. **But my breaks in the new converters' output: 7 caught, 5 missed for Skin and all 4 missed for Grocery cycles** (list below) |
| 5 | Old-Hub writes for released apps write the new app | **PASS (as asked); M2 next to it** | With the 9 released (routing-check-9, held patch): voice add task, Quick add, voice complete chore, complete task, sticky note and Undo all PASS at 390 and 1440. **M2:** voice `log_water`, `tick_block` and `tick_pledge` (assets/voice.js:328, 473, 486) are not wrapped by app/old-writes.js. After this release they still write the old Hub water, `schedule-profiles/…/templateLog` and `apps/pledge-v3/state`, which the new Water, Schedule and Pledge never read. RELEASE.md does not list them under "Not rerouted" |
| 6 | Routing with RELEASED = the 9 | **PASS (harness Low)** | routing-check with RELEASED set to the 9 (a copy in the worktree), held `live-hub-routing.ci.patch`, 128 PASS, 3 FAIL. Each of the 9 old pages, opened directly, by the Hub opener, by phone home and by Hub links, lands in its door. Grocery and `gym/index.html` stay on the old pages. **Both FAILs are the harness:** (a) "Hub opens gym/" FAILs at 390 and 1440 because the test server has no folder index. Step 1 already skips folder addresses, step 2 does not. The old routing table gives `gym/ -> old`, and `gym/index.html` opens the old page in the viewer (PASS). (b) "Nothing else moved" at 1440 FAILed 1 time in 3 (the same 4 inputs as review 4). The 2 reruns passed |
| 7 | Rollback undoes routing, data untouched | **PASS** | With RELEASED set to `[]`, every one of the 12 old pages routes to "old". Taking one app out (skin) sends only that app back. app/old-writes.js does nothing when neither todo nor chores is released. `tools/release/rollback/` is only the old one-line rule and a `firestore`-only firebase.json: it deletes and rewrites no data. routing-check "nothing released: the old Budget page opens" PASS at 390 and 1440 |

### M1: wrong values verify does not catch (my breaks, made in the converter output; the clean copy passes)
| App | Break | Verify |
|---|---|---|
| Skin | month review score / note / one result / under the wrong key | caught (4/4) |
| Skin | phase start; programme name; programme dropped | caught (3/3) |
| Skin | programme month `objective` changed | **missed** |
| Skin | a month's review `fields` emptied | **missed** |
| Skin | a ticked milestone's date changed | **missed** |
| Skin | the wrong review ticked (review-m2 → review-m3) | **missed** |
| Skin | the person's own milestone text changed | **missed** |
| Grocery (not in this release) | a cycle dropped; a cycle's items emptied; a cycle start moved; old `cycle`/`everyWeek` dropped | **missed (4/4)** |

The cause is `skinProgrammeOk` (tools/release/field-check.js). It compares key, name and days for each month, and that the phases join up.
For milestones it only checks that the count of `milestoneDone` is at most the number of ticks, and that the count of own milestones is right.
The grocery `settings` spec checks only startDate, activeWeek and weeklyBudget. Since the engine prefers `cycles` when present, a wrong
`cycles` would change every week's list. Smallest fix: compare `objective` and `fields` with `SKIN_MONTHS_TEMPLATE`/`SKIN_TRACKING_FIELDS`,
check that each `milestoneDone` key/date and each own milestone matches the old `milestoneLog`, and compare `cycles` with
`cyclesFromSettings` of the old setting. Add these to BREAKS.

### M2: smallest fix
Wrap `voiceLogWater` (Water / `today`), `voiceTickBlock` (Schedule) and `voiceTickPledge` (Pledge) in app/old-writes.js when their door is
released, the way add task is wrapped. The other option is to list them in RELEASE.md as "not rerouted, and do not use after release".

## Notes (outside the 7 items)
- **Releasing `today` also releases Calendar and the Today page itself.** Calendar is a route of that door, and the Hub's agenda widget is
  hidden too. The calendar copy must run before listing `today` (RELEASE.md says so). The 9-app list should name Calendar.
- **Routing needs the held patch.** In HEAD the old Hub and the old pages do not load `app/config.js`, `old-routing.js` or `old-writes.js`.
  Only `/home/claude/work/live-hub-routing.patch` adds them (it still applies to HEAD). RELEASE.md B4 says only "add the id to RELEASED".
  It should say that the approved patch goes in with the first release (LAUNCH.md item 7).
- `node --test tools/release/build.test.js` FAILs at HEAD. The Training widget is over its first-paint budget (16.8 KB). This is not part
  of this release.
- `main` moved to 731036f while I worked. The new commits change only `tools/release/build.js` among the copier, routing and rules
  files, so these results hold for it.
- Unit tests: `tools/release/*.test.js test/migration/*.test.js src/migration/*.test.js app/old-routing.test.js
  app/old-writes-core.test.js app/config.test.js`: 145 pass, 3 skipped, 1 fail (the build test above).

## Not tested
- **Nothing ran on the Firestore emulator.** Locally, the emulator jar cannot be downloaded (storage.googleapis.com is not allowed here).
  Sending the snapshot to GitHub CI (`tools/ci/submit.js`, a push to a `ci/` branch) was refused by this session's safety check, and I did
  not try another route. So these did not run: `e2e-emulator.js`, the rules preset (incl. test/rules/old-writes.test.js and the copy under
  the real rules), and my door probe. To run them: `node tools/ci/submit.js` with the README e2e command, followed by
  `node ../../tools/release/cv-doorprobe.js` (the probe is in `/tmp/cv5/tools/release/`, not in the repo).
- The new doors were not opened with copied data in a browser. What the apps show was checked through their own read code in Node only.
- No real old data, by design. Alarms ringing and the partner's write against a real project were not tested (as in review 4).
