# 8. Server side

The server is small on purpose (principles 2 and 3, page 1). It does what a browser can't be trusted to do, or can't
do while closed. Everything is Cloud Functions (2nd generation, which run on Cloud Run) in the same region as the
database, deployed from `functions/` in this repo. Security requirements are in [SECURITY.md §4.5](../SECURITY.md).

## 8.1 Rules for every function

| # | Rule |
|---|---|
| F1 | Callable functions only for anything a client starts. **App Check enforced**, Firebase ID token verified, input checked against a schema (type, size, allowed values), caller checked against the data it names. |
| F2 | No public HTTP endpoint except the two webhooks (billing, and the task handlers, which accept only Cloud Tasks' signed identity). No `Access-Control-Allow-Origin: *`. |
| F3 | **No trigger on the kinds people write all day.** Triggers exist only on: `reminders`, `inbox`, Auth user creation and deletion. |
| F4 | Each function group runs as its own service account with only the roles it needs. |
| F5 | Every function is idempotent: safe to run twice with the same input (deterministic ids, "already done" checks). |
| F6 | Logs hold ids, counts, timings and outcomes. Never tokens, push addresses, prompts, AI answers, names, health or money values. |
| F7 | Every function has a time-out, a memory size and an instance cap set in code, per environment (8.6). |
| F8 | Functions never write into a person's shareable data, with two listed exceptions: the one-off migration and "accept on your behalf" jobs the person asked for (import). AI returns proposals only. |
| F9 | Each file ≤ 400 lines; one folder per group; shared helpers in `functions/lib/`. |

## 8.2 The functions

| Group | Function | Type | What it does | Limits |
|---|---|---|---|---|
| **Account** | `onUserCreated` | Auth trigger | Creates `users/{uid}`, default `account/entitlement` (free), default share docs, region claim | — |
| | `revokeSessions` | callable | Sign out everywhere (SEC-011) | 5 per day |
| **Household** | `createHousehold`, `createInvite`, `joinHousehold`, `leaveHousehold`, `removeMember` | callable | As DATA-MODEL §3.2.1. Also sets the `hid` claim, refreshes plan sharing for a Household plan | as §3.2.1 (5 invites per day; 5 failed joins per hour) |
| **Billing** | `billingWebhook` | HTTP (signature checked) | Verifies the provider's signature, ignores event ids already processed, writes `account/entitlement`, sets the `plan` claim (page 11) | provider's IPs + signature |
| | `startTrial` | callable | Starts the 14-day Plus trial once per account | once; verified email |
| | `billingPortal` | callable | Returns a short-lived link to manage or cancel | 10 per day |
| | `entitlementSweep` | scheduled, daily | Ends trials and lapsed grace periods; fixes drift between provider and our records | sharded by uid prefix |
| **AI** | `ai` | callable (streamed) | The one AI door (page 10) | per-plan caps |
| **Reminders** | `onReminderWritten` | Firestore trigger | Creates, moves or cancels the queued task for that reminder | — |
| | `sendReminder` | task handler | Re-reads the reminder; if still due, checks quiet hours, sends the push, marks it sent, writes the next time for repeats | queue rate |
| | `onInboxCreated` | Firestore trigger | Queues a push for "served to you" and hand-overs | — |
| | `onListLineCreate` | Firestore trigger (`households/{hid}/shopLines/{id}`) | "Sam added to the list" push to the other member: no item names, one per 15 minutes, their notify switches and quiet hours apply (`push/list-added.js`) | — |
| | `registerPush` / `unregisterPush` | callable | Validates and stores a device's push token for a door | 20 per day |
| **Daily plan** | `dailyPlan` | task handler, one task per active person per day | Time-based automations with the app closed: bill tasks, occasion reminders, restock nudges, tomorrow's first reminders; then queues itself for the next day if the person was active in the last 14 days | 1 per person per day |
| **Data rights** | `requestExport` → `runExport` | callable → task | Builds a full export (JSON + images) in a private bucket; emails a link valid 7 days | 2 per week |
| | `requestDeletion` → `runDeletion` | callable → task after 14 days | Marks the account; after the wait, deletes Firestore data (recursive), Storage files, push tokens, billing link, Auth user; leaves the household | cancel any time in the wait |
| | `onUserDeleted` | Auth trigger | Safety net: same clean-up if an Auth user is removed another way | — |
| **Housekeeping** | TTL policies (no function) | Firestore TTL | Remove `changes` and `inbox` after 30 days, `pantryMoves` after 60, sent `reminders` after 7, soft-deleted records after 30, used invites, old rate counters | TTL field per record |
| | `backupDaily` | scheduled | Firestore scheduled backups (daily, kept 7; weekly, kept 8) and point-in-time recovery are switched on in config; this job only checks they ran and alerts | — |
| | `storageSweep` | scheduled, weekly | Removes Storage files no record points to | sharded |
| **Ops** | `logClient` | callable | Receives sampled client errors and speed marks (no personal data), writes structured logs | 30 per person per hour; sampled |
| | `costGuard` | Pub/Sub from a budget alert | Applies the degrade ladder (8.7) | — |
| **Migration** | `migrateLegacy` | admin script, not deployed | One-off conversion of the two current users (DATA-MODEL §4) | run by hand |

Not functions: feature flags (a static file on Hosting), food search (Open Food Facts, called from the browser
through `core/net.js`), weather (same).

## 8.3 Reminders: from "scan every minute" to one queued task per reminder

DATA-MODEL §3.7 scans all due reminders every minute. That is right for two people and wrong for millions (one
function would have to read up to a million documents in a minute). The data stays the same; the delivery changes:

| Step | What happens |
|---|---|
| 1 | The app (or `dailyPlan`) writes `users/{uid}/reminders/{id}` with `fireAt`, `tz`, generic `title`/`body`, `link`, `door`, `state: pending`. Only the **next** occurrence of an item is stored. |
| 2 | `onReminderWritten` creates a Cloud Task named from `uid`, reminder id and `fireAt`, scheduled for `fireAt`. A changed time makes a new task; the old one finds a mismatch and does nothing. Deleting or cancelling needs no call. |
| 3 | Tasks can be scheduled at most 30 days ahead. A reminder further out gets a "wake-up" task at 29 days that re-queues it. |
| 4 | `sendReminder` runs at the time: re-reads the reminder (still `pending`, same `fireAt`?), applies quiet hours, sends through FCM to the person's tokens (matching door first, then Today), sets `state: sent`, and for repeats writes the next `fireAt` (which queues the next task). |
| 5 | A token that FCM reports as gone is deleted. After 3 failures in a row a token is dropped. |
| 6 | Queues are split (`reminders-00` … `reminders-NN`, chosen by a hash of the uid), each with a dispatch rate, so a spike at 07:00 is smoothed over a minute or two rather than breaking a quota (page 9). |

One subscription or many (what "per door" means on each system):

| System | What exists | How it is handled |
|---|---|---|
| iPhone | Each home-screen icon has its own storage, worker and push subscription; permission is asked per icon | One `pushSubscriptions` record per icon, `doors: ['diet']`. A Diet reminder goes to the Diet icon's token; if there is none, to Today's; if none, to any |
| Android, desktop | One origin, one worker, so **one subscription shared by every door**; permission is asked once | One record per browser, `doors` lists every door that registered there. `registerPush` adds the door to the list instead of making a second record |
| Sending | — | `sendReminder` picks tokens whose `doors` include the reminder's door (else Today's, else any), **one message per token**, so a shared subscription never rings twice |
| Opening | — | The message carries a route name. On tap the worker focuses an open window of that door or opens the door's URL; an installed app whose scope covers it opens, otherwise Today or the browser does |
| Sign-out on one door | — | The door is removed from `doors`; the token is deleted when the list is empty |

Lock-screen text stays generic (SECURITY §4.4). Reminders for the partner (a shared event) are written by the
function into the partner's space, as today's design says.

## 8.4 App Check, abuse and rate limits

| Layer | What | Where |
|---|---|---|
| App Check | Enforced on Firestore, Storage, Auth and every callable. Web provider: reCAPTCHA Enterprise at launch. Token lifetime set long (hours to days) because each refresh is a paid assessment (page 9). A debug provider only in dev. | Firebase console + `core/identity` |
| Sign-up abuse | Email verification before invites, trial or AI; Auth's own per-IP limits; email-enumeration protection on. | Auth settings |
| Per-person rate limits | Counters in `limits/{uid}` (admin only): a small window counter per function group, checked in a transaction. Limits are the "Limits" column above. | `functions/lib/limit.js` |
| Per-household limits | Members ≤ 2; invites per day. | household functions |
| Payload limits | Every callable: ≤ 32 KB input unless stated (label photo ≤ 1.5 MB after on-device shrinking). | schema |
| Firestore | Rules cap documents at 60 fields; `data/store/` caps strings and arrays per kind (T-102 field rules). | rules + store |
| Storage | Images only, ≤ 5 MB each; per-person total checked by `storageSweep` and at upload through a size counter in `account/usage`. | storage rules + function |
| Global | Instance caps per function; the degrade ladder (8.7). | config |

## 8.5 Secrets and configuration

| Secret | Where | Read by |
|---|---|---|
| Anthropic API key (one per environment, own workspace with a spend limit) | Secret Manager | `ai` only |
| Billing provider API key and webhook secret | Secret Manager | billing group only |
| Email provider key (export links, receipts if not sent by the billing provider) | Secret Manager | data-rights group |
| reCAPTCHA / App Check secret | managed by Firebase | — |
| Web push (VAPID) private key | managed by FCM (or Secret Manager if we ever send web push directly) | reminders group |

- No secret in the repo, in function environment variables in plain text, or in logs (K-2).
- CI signs in to Google Cloud with **workload identity federation** (no key file in GitHub).
- The public Firebase web config per environment is in `config/env.<name>.js`; it is public by design and protected
  by rules, App Check and key restrictions (K-3).
- Secrets are rotated on a schedule (yearly) and at once if a leak is suspected; rotation steps are in the runbook
  (page 12).

## 8.6 Regions, sizes and instance caps

| Topic | Decision |
|---|---|
| Region | Functions in the region next to the database (for an EU database: a west-Europe region). One region per database (page 9). |
| Concurrency | 2nd-generation functions serve many requests per instance; set 80 for callables, 1 for `runExport` and `runDeletion`. |
| Memory / time-out | 256 MB / 30 s default; `ai` 512 MB / 60 s; export and deletion 1 GB / 9 min, re-queued in pages. |
| Instance caps (max) | dev 2 · staging 5 · production set per stage of growth (page 9): start `ai` 20, `sendReminder` 50, others 10. A cap is a safety belt, raised on purpose, never left unlimited. |
| Minimum instances | 0 everywhere at launch; 1 for `ai` once paying users exceed about 1,000 (avoids cold starts; costs idle time). |
| Retries | Task handlers retry with back-off, 5 attempts, then go to a dead-letter queue that raises an alert. |

## 8.7 The degrade ladder (what to switch off when cost or load runs away)

| Step | Trigger (per day, set in config) | Action | Who is affected |
|---|---|---|---|
| 1 | 150 % of expected spend | Alert only | nobody |
| 2 | 200 % | New free sign-ups paused; AI limited to paying users at half the cap | new and trial users |
| 3 | 300 % | AI off (rules versions keep working); exports queued, not run | Plus features |
| 4 | 500 % or the owner's hard limit | Dev and staging: billing disabled. **Production: read-only mode by flag**, owner paged | everyone |

The owner's earlier decision (a $5 alert with automatic billing cut-off) fits dev and staging. For production,
cutting billing stops a paid product for everyone, so the ladder above is proposed instead (open decision OD-8).

## 8.8 Not verified

- SECURITY §4.4 (endpoint and keys, VAPID key in Secret Manager) and §4.5 (prefer a scheduled function) describe
  the earlier push design; the queue-per-reminder design and FCM tokens need the security lead's amendment (DR-3).
- Shared-subscription behaviour on Android and desktop, and which app opens on tap, need a device test.
- Function names, limits and caps are a design; each group gets a security review (K-10) before it ships.
- Whether callable streaming fits the AI door's needs on all browsers must be tested; the fallback is a normal
  callable that returns the whole answer.
- Cloud Tasks price ($0.40 per million operations, first million a month free) checked by the verifier on 2026-12-14
  (see [16-sources.md](16-sources.md)).
- Auth `onUserCreated` / `onUserDeleted` triggers for 2nd-generation functions are marked **Preview** by Firebase;
  re-check before relying on them.
