# 7. The data access layer

How the app reads and writes. The data model itself is [DATA-MODEL.md §3](../DATA-MODEL.md) (revision 7, verified);
this page does not change it. Requests to the data lead are listed in 7.9.

## 7.1 Shape

```
feature / widget  →  engine api.js  →  data/<kind>.js  →  data/store/  →  Firestore SDK
                                                              ▲ plugs, filled at start-up (never imports)
                              session (Identity) · permit (Sharing) · historyEntry (History) · onDenied (Sync)
```

| Piece | Job | Rule |
|---|---|---|
| `data/store/` | The **one place Firestore is called**: paths, queries, listeners, batches, stamps, cache access, read and write counters. | A-11, D-2. `d2-firestore.js` fails any SDK import or `collection(`/`doc(` outside it |
| `data/<kind>.js` | One per kind: knows the kind's path (personal or household), id rule (random or fixed), field checks, queries by meaning (`diary.forDate(date, who)`). | Only the owning engine imports it (R3) |
| `data/sharing.js` | Permission answers; partner listeners open only if the level allows. Uses the store; reaches it the other way only as the `permit` plug. | DATA-MODEL §3.4 |
| `data/sync/` | Delta sync, pending-action list, resend-or-refusal, listener budget. Uses the store; receives denied writes through the `onDenied` plug. | DATA-MODEL §3.5–3.6 |
| Plugs | `store.plug()` is called once by `doors/door.js`. With no `permit` plug the store refuses everything outside your own space (page 2, 2.4a). | A-9, R6 |

What `data/store/` does on every call, so no engine has to:

| On | It does |
|---|---|
| Any write | Adds `owner`, `createdBy`/`createdAt` (create) and `updatedBy`/`updatedAt` with server time (D-4). Rejects whole-document overwrites of fixed-id records: those are always `set(…, {merge: true})` with field-level values. |
| A write to the partner's space | Calls the `permit` plug first; builds the history entry with the `historyEntry` plug; sends **record + entry as their own batch**. |
| A batch | Splits by the caps in 7.5 before sending. |
| Delete | Soft delete (`deleted: true`); hard delete only by the owner's explicit "delete for good" and by the purge function. |
| Any read | Cache first; counts the read against the screen's budget in development and in the test harness. |
| A denied write | Hands it to the `onDenied` plug (Sync) for the resend-or-refusal decision; never shows a raw permission error (C-3 still tells the person). |

## 7.2 Reading: cache first, then only what changed

| Step | What happens | Billed reads |
|---|---|---|
| 1 Paint | The screen asks the engine; the store answers from the device's persistent cache. | 0 |
| 2 Delta | For each kind the screen uses, the store opens **one** listener: `where('updatedAt', '>', mark)` on that collection, where `mark` is the last server time this device saw for that kind. | 1 per kind (the minimum charge for a query), plus 1 per record changed elsewhere since last time |
| 3 Live | While the screen is open, changes from other devices or the partner arrive through the same listener. | 1 per changed record |
| 4 Close | Leaving the screen, or 60 s after the app is hidden, the listener closes and the new mark is saved. | 0 |

Why this shape:

- A listener that was disconnected for more than 30 minutes is billed like a brand-new query. Re-opening with a
  **fresh mark** keeps that new query tiny (source: Firestore billing page, [16-sources.md](16-sources.md)).
- Your own writes are already in the cache, so they are never read back.
- Soft deletes carry a new `updatedAt`, so removals reach other devices through the same query.

First use of a kind on a device (cold), by sync pattern:

| Pattern | Kinds | First load | Later |
|---|---|---|---|
| **Window** | dated records: `workouts`, `cardio`, `checkins`, `water`, `diary`, `blockDone`, `choreLog`, `skinDone`, `skinTracking`, `transactions`, `focusSessions`, `pantryMoves`, `shopLines`, `dailyScores`, `changes` | the last 14 days (transactions: this month and last) | delta; older pages are fetched on demand, 50 at a time, when a history view scrolls there |
| **All** | small sets: `foods`, `recipes`, `meals`, `products`, `pantry`, `chores`, `tasks` (open ones; done ones as a window), `taskLists`, `notes`, `lists`, `events`, `occasions`, `pledges`, `alarms`, `bills`, `recurring`, `accounts`, `debts`, `budgetCategories`, `skinProducts`, `shopWeeks` (last 8) | everything not deleted | delta |
| **Single** | fixed-id docs: `trainingPlan`, `body`, `waterPlan`, `goals`, `skinPlan`, `scheduleCategories`, `routines` (7), `settings/*`, `layouts/*`, `automations/rules`, `shares/*` | the doc(s) | delta on the collection, or a doc listener while its screen is open |

`data/sync` records per kind and per owner how far back the device's copy reaches (`coverage`), so a history view
knows when it must ask the server. The Firestore cache may evict old records; coverage is then moved forward.

## 7.3 Budgets per screen (targets, checked by `s4-reads.js`)

| Situation | Reads | Listeners open | Note |
|---|--:|--:|---|
| Warm open of an app landing, own data | **≤ 20** (S-4); typical 3–8 | ≤ 6 | one per kind on screen + changed records |
| Warm open of Today, first screen | **≤ 20** | ≤ 12 | only widgets on the first screen attach; others when scrolled to |
| Screen with the partner's column | ≤ 40 | ≤ 10 | each partner query also pays rule lookups (7.6) |
| Cold open (first time on a device or icon) | ≤ 300, once | — | the windows above |
| History page (older than the window) | ≤ 50 per page | 0 (one-off query) | no offsets: cursor paging only (offsets bill skipped docs) |
| Any page, hard cap | — | 20 | the store refuses the 21st and reports it |

Write targets per action:

| Action | Writes |
|---|--:|
| Tick a block, step or task; add a drink; save a set | 1 |
| Log a meal | 1 + 2 per product taken from stock |
| Chore done | 2 (log + chore's cache) in one batch |
| Edit something of the partner's | 2 (record + history entry) |
| Complete a shopping trip of n lines | n + 2 per stocked product, in batches of ≤ 10 pairs |

## 7.4 Caching layers

| Layer | Holds | Lives | Cleared |
|---|---|---|---|
| Firestore persistent cache (IndexedDB) | every record this device has read or written; queued writes | until evicted (size cap set in `data/store/`, 100 MB) | on sign-out (SEC-011) |
| Sync marks and coverage (IndexedDB) | per kind and owner: mark, coverage | same | on sign-out |
| Pending actions (IndexedDB) | multi-batch actions not finished | until done or dropped by the person | never silently |
| Engine memory | computed views (totals, agenda of today) | while the page lives; dropped on `<kind>.changed` | page close |
| Landing snapshot (`localStorage`) | the last rendered landing as data (no health values in plain text beyond what the screen shows) | per door | on sign-out |
| HTTP / service worker | code, catalogues, flags | page 6 | by version |

On the iPhone each icon has its own storage, so each door caches only its own kinds.

## 7.5 Batch rules (from DATA-MODEL §3.5, enforced in `data/store/batch.js`)

| Batch contents | Rule lookups per unit | Most per batch | Bigger actions |
|---|--:|--:|---|
| Your own records | 0 | 100 (our cap) | split by 100 |
| Household records | 1 per write | 20 writes | split by 20 |
| Pantry pair (stock increment + move) | 2 per pair | **10 pairs** | several batches |
| Partner record + its history entry | 11 | **1 pair, alone** | one batch per partner record |
| Mixed | — | own + household may share a batch; a partner pair never shares | — |

- Firestore allows 10 rule lookups for a single-document or query request and 20 for a batch or transaction; the
  caps above keep every batch inside that.
- Batches of one action are **not atomic** together. `sync.runAction({id, steps})` runs them in order with ids made
  once on the device, so any step can be sent again safely.
- With D-OWN-6 (no household person without a login) the "2 lookups per write" household case is gone.

## 7.6 Offline queue and failures

| Case | Behaviour |
|---|---|
| Offline | Writes go to the cache and the SDK's queue; the screen shows them at once. `sync.status` shows "Saved on this device". |
| Multi-batch action offline | Kept in the pending list with its deterministic ids; steps are sent in order when back online. |
| Temporary error | Retry with back-off, 3 times. |
| Permission denied | The decision table of DATA-MODEL §3.5 ("Resend or refusal?"): read back first; "already written by me" = done; a real refusal on a partner write falls back to the inbox. |
| Still failing | Stays in the pending list; the screen shows "Not saved yet · Retry" (C-3). |
| Two devices create the same day record offline | Merge write + late create (DATA-MODEL §3.6). |
| Sign-out with unsent writes | The person is warned and can wait or discard. |

Rule lookups are billed as reads (one per document looked up, per request). A partner query costs up to 4 extra
reads today. **Proposal to the security lead:** put the household id in a custom claim set by the join and leave
functions, so membership needs no lookup; the share-level lookup stays. Tokens are refreshed at once on join and
leave, and refresh tokens are revoked on removal.

## 7.7 Listener rules

| # | Rule |
|---|---|
| 1 | Listeners belong to screens and visible widgets, never to engines at load time. |
| 2 | One listener per kind and owner per page, shared by everything that needs it (the store counts users). |
| 3 | No collection-group listeners on the client. |
| 4 | Closed 60 s after the page is hidden; re-opened with a fresh mark when it returns. |
| 5 | Partner listeners open only when the share level is `view` or `edit`, and close quietly when it drops. |
| 6 | Always-on per door: session, the person's share docs, the partner's share docs. Plan and limits come from the sign-in token, not a listener. |

## 7.8 Who owns which kind

| Engine | Kinds (data modules) |
|---|---|
| Identity | `users/{uid}` doc; reads `households`, `members` |
| Sharing | `shares`, `inbox` |
| History | `changes` |
| Settings | `settings/*` (personal), `settings/device` |
| Locale | `settings/locale` |
| Entitlements | `account/*` (read only) |
| Routines | `routines`, `blockDone`, `scheduleCategories` |
| Agenda | `events` (U, H), `occasions`, `occasionCategories` |
| Reminders | `reminders`, `pushSubscriptions`, `settings/notifications` |
| Timers | `alarms`, `focusSessions`, `settings/clock` |
| Inventory | `products`, `pantry`, `pantryMoves` |
| Shopping | `shopWeeks`, `shopLines`, H `settings/grocery` |
| Nutrition | `foods`, `recipes` (U, H), `meals`, `diary`, `goals` |
| Body | `checkins`, `body`, `water`, `waterPlan` |
| Training | `workouts`, `cardio`, `trainingPlan` |
| Skin | `skinDone`, `skinProducts`, `skinCheckins`, `skinTracking`, `skinReviews`, `skinPlan` |
| Tasks | `tasks` (U, H), `taskLists`, `taskTemplates`, `notes`, `lists` |
| Chores | `chores`, `choreLog` |
| Money | `transactions`, `budgetCategories`, `bills`, `recurring`, `debts`, `accounts`, `investments`, `incomeSources`, `taxReturns`, `settings/budget` |
| Goals | `pledges` |
| Insights | `dailyScores` |
| Automations | `automations` |
| Widgets | `layouts` |
| Media | `photos` |
| UI / appearance | `settings/appearance`, `settings/hub`, H `settings/theme` |

Every kind in DATA-MODEL §3.3 appears once. `private/aiKey` has no owner because it is retired.

## 7.9 Requests to the data lead (for revision 8; none changes the sharing model)

| # | Request | Why |
|---|---|---|
| DR-1 | New kind `account` under `users/{uid}`: `entitlement`, `usage`, `consent`. The person reads; only functions write. Never shareable. | Plans and AI caps (pages 10, 11) |
| DR-2 | Admin-only collections: `billing/…` (customer map, processed webhook ids), `limits/{uid}` (rate counters, already planned), `jobs/{id}` (export and deletion jobs). | Page 8 |
| DR-3 | `reminders`: add `tz` and `taskName`; `pushSubscriptions`: store the FCM `token` in place of the raw endpoint and keys, and `doors: [...]` in place of one `door` (on Android and desktop one subscription serves every door). Sending moves from a per-minute scan to one queued task per reminder. **Also needs SECURITY §4.4 and §4.5 amended by the security lead.** | A per-minute scan of all due reminders can't work at 10 million users (page 9) |
| DR-4 | Retire `private/aiKey`; drop `households/{hid}/people` (D-OWN-6). | Gemini dropped; owner answer |
| DR-5 | Add `settings/locale` and `settings/onboarding`. Money amounts stored as whole minor units with a currency code; body values stored in SI units. | Worldwide (page 11) |
| DR-6 | Custom claims `hid`, `plan`, `db` on the sign-in token, set by functions. | Fewer rule lookups; plan checks without a read; database choice per person (page 9) |
| DR-7 | Index policy: no collection-group index on `updatedAt`, `createdAt` or `fireAt`; exempt them. | Hot-spot avoidance (page 9) |
| DR-8 | Every record carries a schema version `v` (default 1). | Safe changes later (page 12) |

## 7.10 Not verified

- Read counts are estimates from the design; `s4-reads.js` and the perf script must measure them with a seeded
  test database (the current stub is empty).
- The Firestore cache eviction behaviour with our window sizes needs a device test.
- That a collection-scope index on `updatedAt` is spread per parent path (and so is not a hot spot across users)
  must be confirmed in the load test before launch.
