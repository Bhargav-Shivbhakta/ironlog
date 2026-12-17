# Core build, part 1 (PLAN 4.2 and 4.3)

Built beside the live app; nothing in `index.html`, `apps/`, `gym/`, `assets/` or `sw.js` was touched. Layout follows
`docs/architecture/06-structure.md` (`core/`, `data/`, `engines/`). Plain ES modules, no build step, every file ≤ 300 lines.
Each of `core/`, `data/`, `engines/` has a one-line `package.json` (`"type": "module"`) so node runs them as modules.

## Run the tests

```
node --test "core/**/*.test.js" "data/**/*.test.js" "engines/**/*.test.js"
```
Needs only Node 22. The emulator test is skipped unless `FIRESTORE_EMULATOR_HOST` is set (see "Not done").

## What exists

| Piece | Where | Notes |
|---|---|---|
| Event bus + contract | `core/bus/` | Envelope, FIFO, manifest-order handlers, async delivery, lazy listeners, sticky replay of 5 events, 4 loop guards, payload check against `catalogue.js` (the §5.5 list as data). Strict by default: unknown type, extra field or > 1 KB throws. |
| Time engine | `engines/time/` | `civil.js` (pure date-key and zone maths: add days, weekday, week start mon/sun/sat or 0–6, zone parts via Intl, wall time → instant with DST gap and overlap) and `api.js` (`today`, `dateKey`, `weekOf`, `setZone`, `onMinute`, `onDayChange`, `time.dayChanged`, `time.zoneChanged`, follows `locale.changed`). Golden test against `assets/diet-core.js` and `assets/skin-core.js` in 5 device zones. Never uses `toISOString`. |
| Kind registry | `data/kinds.js` | 60 kinds (+ `SERVER_KINDS`, the function-only collections): scope U/H/UH, share S/never/hh, id random/fixed, sync window/all/single (DATA-MODEL §3.3, 07 §7.2). |
| Data store | `data/store/store.js` (+ `paths`, `stamps`, `batch`, `budget`, `ids`, `fieldops`, `query`) | The only file family that touches the database. Five stamps, soft delete, fixed-id records always merge, reserved fields refused, plugs once (session, permit, historyEntry, onDenied; fail closed), partner write = record + history entry in one batch alone, batches split by the 100 / 20-lookup caps, one shared listener per kind and query, 20-listener cap, per-screen read budget, closes partner listeners on `share.changed` none, clears the cache on sign-out, emits `<kind>.changed` (local after accepted, remote from sync). |
| Backends (same interface) | `memory-backend.js`, `firestore-backend.js` | The in-memory fake models the SDK: device cache, local-first writes, an offline queue, live updates between devices, refusal with rollback, temporary errors. The Firestore adapter takes the SDK in (no import). |
| Sync | `data/sync/` | `status` + `sync.status`, `runAction` (persisted steps, resume after restart, back-off 3 times, `sync.failed`, `retry`, `drop`), `onDenied` (read back, inbox fallback, keep for retry), delta listener `updatedAt > mark` with saved marks and `sync.caughtUp`, close 60 s after hidden and reopen with a fresh mark, `coverage`. `kv.js` is the in-memory device store. |
| Sharing levels | `data/sharing-levels.js` | none/view/edit, OR of household and circles, default and missing share docs, the `permit` for the store plug. |
| Identity | `core/identity/identity.js` | `session`, `me`, `partner`, `household`, sign in/up (sign-up can be closed), sign out (+ everywhere), create/invite/join/leave/remove through callable functions, profile (name, colour only). Emits `session.changed`, `household.changed`, `profile.changed`. Sign-in per door is just per-origin storage: each door boots its own Identity. |
| Circles (shape only) | `core/identity/circles.js` | Records, role templates per app (A/B shapes), grants, preview text, invite (72 h, single use), 2–5 members, 5 per app / 10 total, 16+, household-first effective level. No database, no UI. |
| Test doubles | `core/identity/fakes.js` | Fake Auth service and the household functions (limits, hashed codes, expiry, full household, lock after 5 tries, last one out deletes). Node-only. |
| Firebase adapters | `core/identity/firebase-adapters.js` | Thin Auth and callable-function wrappers; SDK passed in. |
| Structure checks | `core/structure.test.js` | ≤ 300 lines, SDK never imported, Firestore calls only in the adapter, store/bus/time/sync import rules, no `toISOString`. |

## Stubbed

- **Firestore and Auth emulators did not run.** `firebase-tools` now needs Java 25 (this machine has 21) and its emulator jar comes from
  `storage.googleapis.com`, which the network blocks (HTTP 403). Everything is tested against the in-memory fake with the same backend interface.
- Server functions are fakes (`fakes.js`); the real ones are PLAN 4.4/4.7.
- `kv.js` is in memory; the browser (IndexedDB) one comes with the UI shell.

## Not done / not proven

- The Firestore adapter and Auth adapter are written but have never run against Firestore or the emulator. The stub tests prove translation only.
  `data/store/firestore-backend.emulator.test.js` is ready to run once an emulator is available. The fake's behaviour (offline queue, rollback on refusal,
  ack/snapshot ordering, cache eviction) is our model of the SDK, not a proof of it.
- Firestore rules and their tests (4.7), claims-based household id (DR-6) are not here; `identity.js` reads the household from the profile and treats the token claim as a hint.
- Records must carry `deleted: false` (the store writes it; migration must too), because list queries filter on it.
- Read counts in `budget` come from the fake's counters; the real read budget (`s4-reads.js`) needs the emulator.
- Not wired: `doors/door.js` (calls `store.plug`), Locale (emits `locale.changed`, Time already listens), Sharing engine (listeners, inbox, `setLevel`), History engine (`historyEntry`), UI shell, router.
- `docs/architecture/05-event-bus.md` 5.8 asks the first build to prove ordering rule 3 and lazy listeners: both have unit tests here.

## Decisions made

- Code sits in the documented `core/`, `data/`, `engines/` folders (not `src/`), tests next to the file (06 §6.2).
- Backends are injected objects with one interface, so the fake and Firestore are interchangeable and the SDK is never imported (A-11, A-6).
- Date keys are `YYYY-MM-DD` strings; week start accepts `mon`/`sun`/`sat`/0–6 (the `locale.changed` payload does not fix the type of `weekStart`).
- Events from `<kind>.changed` carry at most 10 refs each (1 KB cap), so a big batch emits several events.
