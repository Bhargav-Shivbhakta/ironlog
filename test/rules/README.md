# Firestore rules tests and migration dry run (PLAN 4.7, T-115)

Nothing here is deployed. Rules file: `/firestore.rules` (root, as `docs/architecture/06-structure.md` says). The older
draft `tools/data/firestore.rules` is left untouched for history; this file replaces it (revision 7 plus grants, circles,
roles, `account`, `personalPlan`, `busySlots`, proposals).

## Rules tests (`test/rules/`)

| File | Covers | Tests |
|---|---|--:|
| `personal.test.js` | the 19 household-partner, history, inbox and day-record tests from `tools/data/rules.test.js` (T-108) | 19 |
| `household.test.js` | the other 8 old tests: user doc, invites, household records, old-model paths | 8 |
| `grants.test.js` | Shape A: viewer, editor, coach, mismatched role, forged grant, no client create/delete/raise, revocation, busy-only, personal plan, household + grant, coach proposals, grantee history | 15 |
| `circles.test.js` | Shape B: roles, stamps, hard delete, comments, closing, members/circle written by functions only, history, leave/role change, `circleRefs` | 12 |
| `kinds.test.js` | **every** kind in `data/kinds.js` (reads the registry, so a new kind is tested at once): owner or member writes, stranger and signed-out denied, partner follows none / view / edit, never-kinds closed; 57 subtests | 1 |
| `functions-only.test.js` | `account/*`, `blocks`, `reports`, `limits`, `jobs`, `billingEvents`, `billingLinks`, `entitlements`, `invites`, no catch-all | 3 |

Run (needs the Firestore emulator JAR, ~60 MB from `storage.googleapis.com`, and Java):
```
cd test/rules && npm i && npm test        # = firebase emulators:exec --only firestore ... node --test rules tests
```
Each file uses its own emulator project id, so run files one at a time if you call `node --test` by hand
(`--test-concurrency=1`).

**STATUS: written, NOT RUN.** The emulator could not be downloaded in the build workspace (HTTP 403 for
`storage.googleapis.com`; npm packages install fine). T-115 stays open. GitHub's runners can download it (WORKFLOW 6).
Points the first emulator run must confirm, because they are written from the documentation, not observed:
1. The language features used: `exists(...) ? get(...)... : 'none'`, `$(me() + '__' + kind)` inside a path, `getAfter`.
2. Rule-call budget: a grantee write is about 5 calls per record plus entry (limit 10 per document, 20 per batch);
   the household path is unchanged. The "largest batch" tests in `personal.test.js` check the household side only.
3. That `grantRead || partnerCan` order never lets an error in one branch hide a true in the other (every lookup is
   `exists`-guarded so none should).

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
