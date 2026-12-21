# Data copiers: third fresh verify (commit 5d82e1e)

Verifier (P-5), Opus 5.5, 2026-12-21. I did not build the copiers. I changed no code and committed nothing. I tested HEAD from a clean
`git archive` in `/tmp/v3`, because other builders have uncommitted changes in the working tree. The only data I used was the made-up
fixture `test/migration/release-sample.js`, plus a few made-up fields in throwaway probes. My probe scripts are outside the repo, in `/tmp/probe3/`:
- `run.js`: plan, write and `verify` in memory (the same `core.verify` that `--verify` runs). `run-idem.js` also plans a second time.
- `*.mjs`: the copied records go into a memory store, and each app draws them through its own code. `gen.mjs` uses the door's own
  `hub-core` engines and `lazy.js` `LOADERS` (Schedule, Grocery, Pledge, Skin). The older probes use peek plus engine/model (the other 6).
  People are door-style uids: `alex`, `sam`, and `pJo` for a person without a login.
- `muts.js` + `mutate3.py`: break one field of the **converter's output** (a hook in `sink.put`, so `write` and verify's own re-plan both
  carry the break, as a real converter bug would), then run verify.

## Verdict: FAIL (all M; no H)

All 7 findings of review 2 are fixed. Every copy reads correctly in its new app, except the programmes that the old Training and Skin
kept in code. The new verify still lets a wrong field through in 6 apps, and the builder's 15 "bite" tests do not show otherwise (see M1).

| App | Result | Why |
|---|---|---|
| Training | **FAIL (M)** | The meta fix holds. `units`, `removals`, `order`, `warmups`, `startOverride`, `custom` and `overrides` all land where the app reads them (trmeta probe), and the app view gives 3/3. History is 3 days, 3 lifts and 6 cardio. Analytics: 3 workouts, 9 sets. `heightCm` is read. Both of my breaks are caught. **M3:** the widget shows "0 of 0 · 0 exercises", but the old app shows its programme, which lives in code (`assets/bhargav-plan.js`, PROFILES). Nothing copies it, and no gap line says so |
| Today (water) | **PASS** | A day with only `log`, or with a different sum, is rebuilt from `log`, as `ensureWater` does: 2026-12-01 = 500, 2026-12-02 = 500. Verify now runs the old Hub's own `ensureWater` (old-code.js) to compare. Widget on 2027-01-05: "0.5 of 2.5 L", which is the old `log` total. Both breaks are caught (unit → oz; one sip doubled) |
| Diet | **PASS** | Widget: "1,644 kcal left, Protein 0 / 120 g, Eggs Eaten · 156 kcal". Main view: left 1644. Both breaks are caught (diary date +1; food calories +10) |
| Chores | **PASS** | People are uids now. Bins → `["alex","pJo"]` and Dishes → `["sam"]`. Alex's widget: "Next for you · 1 left Bins". Board: `mine:[Bins]`, week `{alex:1, sam:1, pJo:1}`, 3 completions. Both breaks are caught (log date; chore `days`) |
| To-Do | **FAIL (M)** | The display matches. Sub-steps show "Buy stamps". The old shared `a:"Alex"` becomes `assignees:["uidAlex"]` and shows to Alex as **mine**. `givenBy`/`doneBy` hold uids. Lists: Errands(1). **Bite:** changing a list's `name` or `color` still gives **VERIFY PASS**. `field-check` only covers `tasks`, and the app view only checks that the list id exists |
| Schedule | **FAIL (M)** | The display matches the old templates. Alex on Mon 2027-01-04: "2 of 2 done", Gym 07:00 and Work 09:00 (ticks :0 and :1). Sam: "0 of 1 done", Class 08:00 (MonWed). **Bite:** an event `title` → "x" and settings `auto` flipped both give **VERIFY PASS**. No field check covers events or settings |
| Budget | **FAIL (M)** | The display matches (unchanged since review 2: left, owes 45, 6 rows). A category's `budget` +1 is caught. **Bite:** settings `acct` changed gives **VERIFY PASS** (`settings` is not in field-check's kinds) |
| Grocery | **FAIL (M)** | The display matches the old active week 2. Widget: "Milk 1 of 2 bought · Same id again 0/1 · $3.49 of $120 spent", and Running out: Rice. **Bite:** pantryMoves `date` +1 and settings `startDate` → 2000-01-01 both give **VERIFY PASS** (field-check covers only `products` and `shopLines`) |
| Pledge | **FAIL (M)** | The display matches the old `calc()`. Alex "Walk daily · 2 missed, 1 miss was allowed": status failed (01-02 logged 0, 01-03 not logged). Sam "Read": claimed. **Bite:** `days` → [1] and `misses` +3 both give **VERIFY PASS**. The app view checks only title, why, start, log and claimed. A change to `misses` turns a failed pledge back into an active one |
| Skin | **FAIL (M)** | Products, check-ins, tracking and reviews are copied (counts and hidden stock match). **Bite:** product `capacity` +50 and tracking `fields` emptied both give **VERIFY PASS**. **M3:** the widget says "No routine yet / Start a routine", but the old app always shows its fixed AM/PM routine (`SKIN_AM_ROUTINE`, apps/skin.html:671). This is not declared. Gap 1 only says that the ticks are not carried over |

## Review-2 findings: all fixed
| # | Finding | Now |
|---|---|---|
| 1 | Training meta ids | Fixed in `backup.toRecords` (`META_IDS`), so the app's own restore is fixed too. Fixture and app-view row added |
| 2 | Chores names vs uids | Fixed: `assignedTo`, `rotationMembers`, `passedBy`, `doers`/`by` and `to` go through `uidOf`/`personOf`. Unknown names are reported, and the app view counts "mine" and credit by id |
| 3 | To-Do steps and shared people | Fixed: `text` → `title`, `a` → `assignees`, `by` → `givenBy`, `doneBy` → uid |
| 4 | Water `log` | Fixed as the old Hub does it, and the gap text is corrected |
| 5 | Schedule field check | An app view was added (block start/end/activity; ticks on a real block) |
| 6 | Health sums printed | Fixed: every kcal, ml or money row says `hidden → match`, and there is a name-based safety net in migrate-core |
| 7 | Chores `people` doc | Now listed as a gap |

## Mutation pass (mine: 2 or more per app, none named by the builder's 15)
| Break (in converter output) | Verify |
|---|---|
| training: check-in `sleep` +1 / workout `sessionDurationSec` dropped | FAIL / FAIL (field check) |
| today: settings unit → oz / first sip ml ×2 | FAIL / FAIL (app view) |
| diet: diary date +1 / food calories +10 | FAIL / FAIL |
| chores: log date +1 / chore `days` changed | FAIL / FAIL |
| todo: open task marked done / `misplaced` dropped | FAIL / FAIL |
| todo: list `name` / list `color` | **PASS / PASS** |
| budget: category `budget` +1 / settings `acct` | FAIL / **PASS** |
| grocery: pantryMoves `date` / settings `startDate` | **PASS / PASS** |
| pledge: `days` / `misses` | **PASS / PASS** |
| skin: product `capacity` / tracking `fields` | **PASS / PASS** |
| schedule: event `title` / settings `auto` | **PASS / PASS** |

**M1, the builder's 15 tests do not prove that the checks bite.** They break the stored record after `write`
(release-migrate.test.js:233-237). The "Copied records identical to the conversion" row fails for any such change, whatever the field.
Proof: the same post-write break of a pledge's `days` fails only on that row (`run-post.js`). The same break made in the converter passes.
So the 15 tests show that verify notices damage done to the store. They do not show that it notices a converter bug.

## Fixes, most important first
1. **M1/M2:** add a field-check spec for every kind that every app writes: taskLists, budget `settings`, grocery
   pantry/pantryMoves/shopWeeks/settings, pledges, skinProducts/skinCheckins/skinTracking/skinReviews, schedule events/routines/settings,
   and water/waterPlan and diet goals/meals, if they are not already covered. Make the bite tests break the **converter output** (for example a
   `sink.put` hook, as in `/tmp/probe3/mutate3.py`), not the store.
2. **M3:** Training and Skin: state in `apps.js` gaps and in RELEASE.md that the old programme and routine live in code and are not copied
   (the new app opens with "0 exercises" / "No routine yet"). Or convert them into `trainingPlan/plan` and the Skin routine. This is an owner decision.
3. **Low (new-app wording, not the copier):** the Pledge "One pledge" widget says "No pledges yet" when the person has only failed or claimed
   pledges. Carried from review 2: done tasks without `completedOn` are copied, but the engine does not load them.

## Safety: unchanged, PASS
- `writes` regexes, `NEVER`, migrate-app.js (COPY prompt, re-plan, write, verify) and firestore.rules have not changed since 4702569.
- `write` is still one read-then-set-missing transaction per chunk. A second plan finds only `already` for all 10 apps (29/9/11/5/8/21/16/14/3/5).
- old-code.js runs extracted read-only functions of assets/app.js in a `vm` context with no `require` and no `process`, and a 2 s timeout. Only verify uses it.
- Nothing private is printed. Every row is a count or `hidden → match`. This review contains only made-up fixture values.

## Evidence
| Check | Result |
|---|---|
| e2e on GitHub (README command), `ci/rel-e2e3-mxxdcemt` | **61 PASS, 0 FAIL, ALL PASS**. App-view checks: training 5, today 5, diet 4, chores 4, todo 5, schedule 2, pledge 1, skin 1 |
| Rules on GitHub, `ci/rules-copiers3-mxxdfqot` | **185 pass, 0 fail** |
| Local `node --test tools/release/*.test.js test/migration/*.test.js engines/training/test/backup-ids.test.js` (HEAD archive) | 87 pass, 2 skipped, 0 fail |
| In-memory verify, all 10 (`run.js`) | VERIFY PASS ×10 |

The CI snapshots are HEAD plus the other builders' uncommitted changes (submit.js), including features/integration/hub-core.js and lazy.js.
My local app probes use the HEAD archive.

## What I could not test
- I opened no page in a browser. Widgets and main screens are the apps' own peek, register, engine and model code in Node, with DOM stubs.
- I ran the old apps' code only for water (through verify's old-code.js). For the other apps, "what the old app shows" comes from reading the old code (for example pledge.html `calc()`) against the fixture.
- No real data (none here, by design).
