# 9. Scaling to 10 million users

Limits and prices are from official pages, listed with links and "checked / not checked this session" in
[16-sources.md](16-sources.md). Usage figures are **assumptions**, stated so they can be replaced by measurements.

## 9.1 Assumptions (replace with real numbers after launch)

| Symbol | Meaning | Assumed |
|---|---|--:|
| MAU | people who open the app in a month | 100 k / 1 M / 10 M |
| d | share of MAU active on a day (DAU ÷ MAU) | 0.30 |
| A | active days per MAU per month = 30 × d | 9 |
| r | billed reads per active day (3 opens, live changes) | 60 |
| w | writes per active day | 25 |
| s | stored data per person, with indexes | 3 MB after a year |
| p | share of people with push on × reminders a day | 0.30 × 4 |
| k | doors a person uses | 1.5 |

## 9.2 Limits that shape the design

| Limit or guidance | Value | Our answer |
|---|---|---|
| Document size | 1 MiB | One record per item (D-3); arrays bounded by nature |
| Rule lookups | 10 per request, 20 per batch | Batch caps (page 7) |
| Sequential values in an indexed field | 500 writes per second to that collection | Per-person collections; no collection-group index on timestamps (DR-7) |
| Close-together document ids under load | "contention errors" | Random ids at the top level (`users`, `households`, `invites`); date-keyed ids only inside one person's collection |
| New traffic to a key range | Throughput "can double every few minutes" once load is sustained | Ramp-up plan for launches, migrations and load tests; no big-bang backfills |
| Single-document update rate | No fixed number; contention at high rates | No shared counters or shared documents written by many people |
| Databases per project | up to 100; exactly one has free quota | One database per region when needed (9.6) |
| Real-time at scale | The guide is aimed at apps "beyond thousands of operations per second or hundreds of thousands of concurrent users" | We reach that near 10 M; talk to Google before then; split by region |
| Listener billing | Per document returned, not per open connection; reconnect after 30 minutes offline = a new query | Delta listeners with a fresh mark (page 7) |
| Cloud Tasks | 500 dispatches per second per queue; 1,000 queues per region; schedule ≤ 30 days ahead; task ≤ 1 MiB | Many queues; wake-up tasks for far reminders (page 8) |
| FCM | Default 600 k messages per minute per project; +25 % by request; bigger raises need notice | Smooth the top-of-the-hour spike; ask early (9.5) |
| reCAPTCHA (App Check on the web) | 10 k assessments free per month, then $8 up to 100 k, then $1 per 1,000 | The largest cost line; see 9.4 and OD-7 |

## 9.3 Hot-spot checklist (design rules)

| # | Rule |
|---|---|
| H1 | No document that all users, or all members of a large group, write to. No global counters, "latest" docs or leaderboards. |
| H2 | No client collection-group queries. Server collection-group queries only in sharded sweeps (by uid prefix). |
| H3 | Top-level ids are random. Time-ordered ids exist only under one person or one household. |
| H4 | Fields holding times are not indexed at collection-group scope. |
| H5 | Anything every client reads but nobody writes (flags, catalogues, texts, starter templates) is a **static file on the CDN**, not a database document. |
| H6 | A household is two people, so its documents are never hot. Should larger groups come, this is revisited. |
| H7 | Server jobs over all users are queues of small per-person tasks, never one long loop. |
| H8 | Usage metering (AI) is per person (`limits/{uid}`); project totals come from logs and the provider's own spend limit, not from a shared counter. |

## 9.4 Cost per person per month (formulas)

Prices used: Firestore reads $0.03, writes $0.09, deletes $0.01 per 100,000; storage $0.000205479 per GiB as listed
(about $0.15 per GiB-month at 730 hours); Hosting transfer $0.15 per GB; functions $0.40 per million requests and
$0.000024 per vCPU-second; Identity Platform tiers; reCAPTCHA $1 per 1,000. The Firestore page showed one price
table; if a multi-region location costs more, multiply the Firestore lines by that factor.

| Line | Formula | Per MAU per month |
|---|---|--:|
| Firestore reads | A × r × $0.03 / 100 k = 540 reads | $0.00016 |
| Firestore writes | A × w × $0.09 / 100 k = 225 writes | $0.00020 |
| Firestore storage | s × $0.15 per GiB | $0.00045 |
| TTL deletes | about 60 × $0.01 / 100 k | $0.00001 |
| Hosting | about 1.5 MB transferred × $0.15 per GB | $0.00023 |
| Functions and queues (reminders, daily plan) | 30 × p = 36 reminders → about 90 requests, 150 reads/writes | $0.00030 |
| Push (FCM) | free | $0 |
| Sign-in (Identity Platform tiers, blended) | 100 k: $0.0028 · 1 M: $0.0044 · 10 M: $0.0033 | about $0.0033 |
| App Check (reCAPTCHA) | assessments = k × refreshes; with a 7-day token about 6.5 a month × $0.001 | about $0.0065 |
| **Free user, total** | | **about $0.011** |
| Free user without the App Check line | | about $0.005 |

| Paid plans add | Formula | Typical | At the cap |
|---|---|--:|--:|
| AI, Claude Haiku 4.5 ($1 in, $5 out, $0.10 cached per million tokens) | calls × (1,200 × $1 + 2,500 × $0.10 + 600 × $5) ÷ 1 M = **$0.0045 per call** | 15 calls: $0.07 | 200 calls: $0.89 (the cost ceiling, page 10, stops it near $0.50) |
| AI, Claude Haiku 5.5 ($0.10 in, $0.50 out, $0.01 cached) | same token counts = **$0.00045 per call** | 15 calls: $0.007 | 200 calls: $0.09 |
| Payment fee (5 % + $0.50 per transaction) | Plus monthly $4.99 → $0.75; yearly $39.99 → $2.50 a year; Household monthly $7.99 → $0.90 | | |

What it means:

| Question | Answer |
|---|---|
| Margin of one Plus monthly user | $4.99 − $0.75 − $0.01 − $0.07 ≈ **$4.16** |
| Free users one Plus user pays for | about 380 (at $0.011 each) |
| Break-even share of paying users | about 0.3 %; a 2 % share leaves a wide margin |
| Biggest free-tier costs | App Check and sign-in fees, not the database. Both are per-person fees we can act on (OD-7) |
| Matches PRODUCT.md? | Yes: "about $0.01" per free user; AI "about $0.06" typical on Haiku 4.5 |

## 9.5 What changes at each size

| | 100 k MAU | 1 M MAU | 10 M MAU |
|---|---|---|---|
| Daily active | 30 k | 300 k | 3 M |
| Writes per day / average per second / peak (×4) | 0.75 M / 9 / 35 | 7.5 M / 87 / 350 | 75 M / 870 / 3,500 |
| Reads per day | 1.8 M | 18 M | 180 M |
| Open connections at peak (8 % of DAU) | 2.4 k | 24 k | 240 k |
| Stored data | 0.3 TB | 3 TB | 30 TB |
| Reminders per day / busiest minute (5 %) | 120 k / 6 k | 1.2 M / 60 k | 12 M / 600 k |
| Infrastructure per month (MAU × $0.011) | $1.1 k | $11 k | $110 k |
| **Database** | One database | One database; second region prepared | One database per region (2–4); talk to Google about quotas and real-time scale |
| **Functions** | Caps as page 8 | `ai` min 1 instance; caps ×5 | Caps by measured load; per-region deployment |
| **Reminders** | 4 queues | 16 queues; jitter of ± 60 s for non-alarm reminders | 64+ queues; FCM quota raise requested in advance; per-region projects if needed |
| **App Check** | reCAPTCHA, long tokens | Decide OD-7 with real cost | Custom provider or negotiated price |
| **Sign-in** | Standard | Standard | Volume pricing talk with Google |
| **Hosting** | Firebase Hosting | Same; watch transfer | Same, or a cheaper CDN in front if transfer cost matters |
| **AI** | Standard rate limits | Higher usage tier; Batch API for planned jobs (half price) | Committed pricing; second provider path through the same door |
| **Operations** | Alerts to the owner | On-call rota, runbooks, weekly cost review | Dedicated operations role; contractual support plan with Google |
| **Process** | Checks in CI | Load test before each large release | Canary releases by region |

At no step does the client code change shape: the database id, queue count, caps and flags are configuration.

## 9.6 Data location and several databases

| Topic | Decision |
|---|---|
| Launch | **The current project's existing database**, for everyone (owner answer OD-4, 2026-12-13: keep the current project). It is also the one database with free quota. The app is local-first, so distance costs little. Whether its location is acceptable for EU customers is for legal (T-507). |
| The location is permanent | A database's location can't be changed. If EU storage is needed, an **EU database is added to the same project** (up to 100 per project), not a new project. |
| Ready for more | The sign-in token carries a `db` claim (default: the existing database). `data/store/` opens the database named there. Adding an EU (or other) database later is configuration plus a new copy of rules, indexes and functions. |
| A household lives in one database | Rules can't look up documents in another database, and the partner check needs both people's documents. A person joining a household in another region is moved (a `moveRegion` job: export, import, verify counts, switch the claim) or the join is refused with an explanation. |
| When to split | When peak writes pass about 2,000 per second, when a region's latency complaints are real, or when a law requires local storage. |
| What is global anyway | Sign-in accounts, the billing provider, FCM, and AI processing (the provider's regions; page 10). |
| Backups | Stay in the same location as the database. |

## 9.7 Push fan-out at the top of the hour

| Problem | Answer |
|---|---|
| Many reminders share a minute (07:00, 08:00 …) in each time zone | Time zones already spread the day. Inside a minute: queues dispatch at a set rate, so a burst is sent over 1–2 minutes |
| FCM default quota 600 k per minute | Non-alarm reminders get ± 60 s of jitter when written. Above about 400 k a minute we request more quota well ahead |
| One person with many devices and icons | Send to the matching door's tokens first; at most 5 tokens per send |
| Retries after an outage | Reminders older than 30 minutes are dropped and marked `missed`, never sent late in a flood |

## 9.8 Load-test plan

| Stage | When | What | Pass |
|---|---|---|---|
| L0 Model | Before the core build | Check the formulas above against a spreadsheet and the Firebase pricing calculator | Reviewed by the performance engineer |
| L1 Screen budgets | Every push (CI) | Reads, writes and listeners per screen with a seeded database | Budgets of page 7 |
| L2 Rules and functions | Before each release with server changes | Emulator suite; each callable driven at 10× its expected rate; limits and caps observed | No error but "rate limited"; no data leak |
| L3 Synthetic users, 10 k DAU | Before public launch, in a load-test project | Scripted clients (Node, the real SDK) replaying a day: opens, ticks, logs, partner edits; ramp up over 30 minutes | p95 write < 500 ms; no contention errors; cost within 20 % of the model |
| L4 100 k DAU | Before 1 M MAU | Same, run from many machines; reminder storm of 60 k in a minute; AI door with a stubbed provider at 50 calls per second | Same, and queues drain within 2 minutes |
| L5 1 M DAU slice | Before 10 M MAU, agreed with Google | One region's share; database split rehearsal (`moveRegion`) | Same; no manual step during the test |
| Always | Monthly | Compare the billing export per MAU with 9.4 | Within 25 %, or the model is corrected |

Load tests never run against production data, ramp gradually (traffic to new key ranges needs minutes to spread),
and use invented accounts only.

## 9.9 Not verified

- Usage assumptions (9.1) are guesses until real telemetry exists.
- Whether plain Firebase Authentication without the Identity Platform upgrade avoids the MAU fee at this size was
  not confirmed; the table assumes the fee.
- App Check token lifetime (30 minutes to 7 days, default 1 hour, refreshed at about half the lifetime) was checked by
  the verifier on 2026-12-14; that one refresh is one billed assessment is assumed. With refresh at half-life the
  line is about 6 to 9 assessments a month, so $0.006 to $0.009.
- Firestore multi-region prices were not re-checked. Cloud Tasks: $0.40 per million operations after 1 million free a
  month (checked by the verifier, 2026-12-14).
- Paddle's FAQ says transactions under $10 get "bespoke pricing"; the $4.99 fee line may differ (T-506).
- No published maximum for concurrent Firestore connections was found on the pages read.
