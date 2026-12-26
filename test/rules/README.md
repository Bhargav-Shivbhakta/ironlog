# Firestore rules tests and migration dry run (PLAN 4.7, T-115)

Nothing here is deployed. Rules file: `/firestore.rules` (root, as `docs/architecture/06-structure.md` says). The older
draft `tools/data/firestore.rules` is left untouched for history; this file replaces it (revision 7 plus grants, circles,
roles, `account`, `personalPlan`, `busySlots`, proposals).

## Rules tests (`test/rules/`)

| File | Covers | Tests |
|---|---|--:|
| `personal.test.js` | the 19 household-partner, history, inbox and day-record tests from `tools/data/rules.test.js` (T-108) | 19 |
| `household.test.js` | the other 8 old tests: user doc, invites, household records, old-model paths (owner reads AND writes them, CEO 2026-12-18) | 8 |
| `legacy.test.js` | **the OLD Home Hub keeps working**: every old path and shape (tools/release/legacy-paths.js, checked against the old code by `tools/release/legacy-paths.test.js`): owner reads, writes, merges, deletes, batches, transactions, documentId range queries, listeners, big and many-field docs; partner, stranger, signed-out denied; the old block opens no new kind | 5 |
| `migrate.test.js` | the per-app release migration (`tools/release/migrate-core.js`) under the real rules: each ready app copied by the owners, verified, repeated, old tree unchanged; the partner's records cannot be written from the old account; a record already in the new app is kept; create-only: a day record made after the plan is kept | 10 |
| `grants.test.js` | Shape A: viewer, editor, coach, mismatched role, forged grant, no client create/delete/raise, revocation, busy-only, personal plan, household + grant, coach proposals, grantee history | 15 |
| `circles.test.js` | Shape B: roles, stamps, hard delete, comments, closing, members/circle written by functions only, history, leave/role change, `circleRefs`, circle task lists, circle shared lists | 15 |
| `kinds.test.js` | **every** kind in `data/kinds.js` (reads the registry, so a new kind is tested at once): owner or member writes, stranger and signed-out denied, partner follows none / view / edit, never-kinds closed; 57 subtests | 1 |
| `diet.test.js` | Diet health documents (allergies, prefs, habits, pin, menus, setup, pace, proposal): owner only; allergy list readable by a partner while shared | 6 |
| `security.test.js` | review 2026-12-18 fixes: paid bundles in the rules (own claim, data owner's entitlement, household `ent`, basic `tasks` fields), pledge grants read `pledgeShares` never `pledges`, partner answer fields on `pledgeShares`, R-9 view default / per-app edit / revoke | 8 |
| `storage.test.js` | `storage.rules`: sealed skin photos (owner, create once, 3 MB, opaque, Body bundle), everything else denied | 3 |
| `functions-only.test.js` | `account/*`, `blocks`, `reports`, `limits`, `jobs`, `billingEvents`, `billingLinks`, `entitlements`, `invites`, no catch-all | 3 |
| `signup-gate.test.js` | coming soon (2026-12-25, `joinedOrOpen`): a new account (no household) writes none of its own records, share settings, edit history, inbox or community items while `config/flags.signupsOpen` is not true; the owners and a former member (`wasMember`) keep writing; nobody stamps `wasMember`, makes a household, membership or profile, or writes the flag; open lets a new account write | 9 |
| `wren-shares.test.js` | Wren shares (2026-12-25): `households/{hid}/wren/{shares,usage}` read by members (owner and member); written by no client, the owner included (only the `setWrenShares` callable, which checks the owner); outsiders and signed-out read nothing; `limits/{hid}` (the pool counters) closed | 3 |
| `landing.test.js` | the landing page (2026-12-22): `site/landing` read by anyone (signed out too); no client writes it, `admin:true` included (the admin functions write it); `siteStats` read by admins only, written by no client; `waitlist` closed to every client (get, list, query, create, update, delete: the admin site uses `waitlistList` / `waitlistDelete`); `siteVersions` and `adminLog` closed to admins too | 5 |

Run (needs the Firestore emulator JAR, ~60 MB from `storage.googleapis.com`, and Java):
```
cd test/rules && npm i && npm test        # = firebase emulators:exec --only firestore,storage ... node --test rules tests
```
Each file uses its own emulator project id, so run files one at a time if you call `node --test` by hand
(`--test-concurrency=1`).

**RELEASE (2026-12-21, after the release review fixes): 181 of 181 pass** (`node tools/ci/submit.js --name rel-rules --preset rules`). Rules change: the old Hub's ten
top-level collections (`legacyTop`) are read AND write for their owner, as today's live rule, so the old app stays the fallback while
the new apps are released one by one (docs/RELEASE.md). Before, the file made them read-only, which would have stopped every old save.

**STATUS (T-115, 2026-12-18): RUN on the emulator, 155 of 155 pass** (`node tools/ci/submit.js --name rules --preset rules`,
GitHub runner; the emulator still cannot be downloaded in the build workspace). The first run had 151 of 155; the 4 fixes:
- circles #13 (closing circle): test bug, `ts` was imported from `helpers.js` but never exported. Exported it. No rule change.
- circles #14 (task lists), #15 (shared lists): test bug, the records were stamped with a client `new Date()`; `stampedNew()`
  requires `createdAt == updatedAt == request.time`, so the rule was right to deny. The tests now use server timestamps.
  (Their "viewer cannot write" checks had been passing for the wrong reason; now the stamps are valid, they test the role.)
- storage #89 (sealed skin photo): RULE bug. Overwriting an existing photo succeeded. Only `create` could allow it
  (`update` is `false`), so the emulator evaluates an overwrite as `create`. `create` now also needs `resource == null`.
  Tighter, not looser.

Points the first emulator run had to confirm:
1. Language features: confirmed. `exists(...) ? get(...)... : 'none'`, `$(me() + '__' + kind)` inside a path and `getAfter`
   all compile and behave as the passing grant, partner-history and share-level tests expect.
2. Rule-call budget: no limit errors in the log. What is covered: one grantee record + its history entry per batch
   (grants tests), one partner record + entry (personal "largest batch") and 10 household pairs (household "largest batch").
   NOT covered: a grantee batch larger than one record; the app must keep to one partner/grantee record per batch.
3. `grantRead || partnerCan` order: confirmed for the tested combinations (household edit + view grant writes; view grant +
   household none is denied; edit grant with no household writes). Correction to the old note: not every lookup is
   `exists`-guarded. `isPartnerOf` does a plain `get(users/{uid})`, and `changeOk`/`entryMatchesRecord` read `getAfter(...).data`
   (an error there is the intended deny). The log shows evaluation errors only on requests that the tests expect to be denied;
   the rules language treats `error || true` as true, so an error in one branch cannot hide a true in the other.

Decisions I had to make (security lead to confirm):
- A Coach on Diet proposes `goals`; the coach therefore holds a `view` grant on `goals` and can read the targets.
- "Plan kinds" a coach may write: `trainingPlan`, `routines`, `events`. Everything else a coach holds is read-only.
- Grantee writes use the same `changes`-entry-in-the-same-batch rule as household partners.
- The owner may lower a grant `edit` → `view` only; raising, deleting and creating are functions only.
- `personalPlan` (the private phased plan, shape in `docs/PLAN-DATA.md`) is a never-shareable owner-only kind, id `main`.
- Not testable in rules, belongs in the functions tests: 5-member cap under two simultaneous accepts, blocked users
  cannot accept, 72 h invite expiry and rate limits.

## Migration dry run (`src/migration/`, tests in `test/migration/`)

```
node --test test/migration/dryrun.test.js        # 11 tests, all pass
node src/migration/dryrun.js --sample            # prints the count table (counts and PASS/FAIL only)
node src/migration/dryrun.js export.json --people alex=uidA,sam=uidB --no-login jo=pJo [--out new.json]
```
Converts an export `{docs:{path:data}}` of the old shape into the new paths in memory, runs 23 checks (4.3 subset:
counts, set totals, calories sum, water rule, stamps, owners, share docs), a second run (identical output), and the
undo list. Sample data is made up (`test/migration/sample.js`). Old numbers are computed from the export, new numbers from the output.

Converted: Training (workouts, cardio, check-ins, body), Hub water + water plan, Diet (foods, recipes, meals, diary,
goals + override), Chores (chores, log, people), Schedule events (dedupe), To-Do tasks (personal + shared), household
setup and share docs. **Not converted yet:** Grocery, Skin, Budget, Pledge, Clock, Notes/lists, routines, templateLog,
Hub settings/layouts/photos, Schedule chores merge, `alarms`→`reminders`, Storage images. **Not done:** writing to the
emulator (the dry run is in memory; timestamps are ISO strings, the real run uses Timestamps), `--undo` against a database
(only the list of paths exists).
