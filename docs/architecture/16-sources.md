# 16. Sources for limits and prices

Every limit or price stated in these pages, with its official source and whether the page was **read in this work
session** (2026-12-13/14). Prices change: re-check before any budget is set. "Stored copy" means the fetch tool
returned a copy of the page saved on the date shown.

## 16.1 Read this session

| Fact used | Value | Source | Copy date |
|---|---|---|---|
| Firestore operations | reads $0.03, writes $0.09, deletes $0.01, TTL deletes $0.01 per 100,000 | [Firestore pricing](https://cloud.google.com/firestore/pricing) | 2026-10-27 |
| Firestore storage | $0.000205479 per GiB as listed (about $0.15 per GiB-month at 730 hours); backups $0.000041096 per GiB; restore $0.20 per GiB | same | same |
| Firestore free quota | 1 GiB stored; 50,000 reads, 20,000 writes, 20,000 deletes a day; one free database per project | same and [Usage and limits](https://firebase.google.com/docs/firestore/quotas) | 2026-12-13 |
| Document size | 1 MiB | [Usage and limits](https://firebase.google.com/docs/firestore/quotas) | 2026-12-13 |
| Request size | 10 MiB | same | same |
| Rule lookups (`get`, `exists`, `getAfter`) | 10 per single-document or query request; 20 per batch, transaction or multi-document read | same | same |
| Index entries per document | 40,000 | same | same |
| Databases per project | up to 100 | same | same |
| Sequential values in an indexed field | "the maximum write rate to the collection is 500 writes per second" | [Best practices](https://firebase.google.com/docs/firestore/best-practices) | 2026-12-13 |
| Close-together documents | "Avoid high read or write rates to lexicographically close documents"; no monotonically increasing ids | same | same |
| Ramp-up | "write throughput can double every few minutes" | same and [Real-time queries at scale](https://firebase.google.com/docs/firestore/real-time_queries_at_scale) | — |
| Single-document update rate | No fixed number: "depends highly on the workload" | [Best practices](https://firebase.google.com/docs/firestore/best-practices) | 2026-12-13 |
| Real-time scale | Guide is for apps "beyond thousands of operations per second or hundreds of thousands of concurrent users"; billed "for the documents returned … not for maintaining an open connection" | [Real-time queries at scale](https://firebase.google.com/docs/firestore/real-time_queries_at_scale) | — |
| Listener billing | Reconnect after more than 30 minutes offline is charged "as if you had issued a brand-new query"; minimum one read per query; rule lookups are charged, once per dependent document; offsets charge skipped documents | [Understand Firestore billing](https://firebase.google.com/docs/firestore/pricing) | 2026-12-13 |
| Cloud Tasks | task ≤ 1 MiB; schedule ≤ 30 days ahead; 500 dispatches per second per queue; 1,000 queues per region; tasks kept 31 days; named-task de-duplication up to 24 hours | [Cloud Tasks quotas](https://docs.cloud.google.com/tasks/docs/quotas) | 2026-12-10 |
| FCM | default 600 k messages per minute; +25 % by request; larger temporary raises need 15–30 days' notice; 429 when over | [FCM throttling and quotas](https://firebase.google.com/docs/cloud-messaging/throttling-and-quotas) | 2026-12-13 |
| Functions (2nd generation = Cloud Run) | $0.40 per million requests; $0.000024 per vCPU-second; $0.0000025 per GiB-second; free: 2 million requests, 180,000 vCPU-seconds, 360,000 GiB-seconds a month | [Cloud Run pricing](https://cloud.google.com/run/pricing) | 2026-10-27 |
| Sign-in (Identity Platform, email and social) | free to 50 k MAU; $0.0055 to 100 k; $0.0046 to 1 M; $0.0032 to 10 M; $0.0025 above | [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing) | 2026-10-27 |
| Hosting | 10 GB stored and 10 GB a month transferred free; then $0.026 per GB stored, $0.15 per GB transferred | [Hosting usage, quotas and pricing](https://firebase.google.com/docs/hosting/usage-quotas-pricing) | 2026-12-13 |
| reCAPTCHA (web App Check provider) | Premium tier: 10,000 assessments a month free; $8 flat to 100,000; then $1 per 1,000 (Enterprise: $1 per 1,000 committed, 12-month term) | [reCAPTCHA tiers](https://docs.cloud.google.com/recaptcha/docs/compare-tiers) | 2026-12-13 |
| Claude Haiku 4.5 | $1 input, $5 output, $1.25 cache write (5 min), $2 (1 h), $0.10 cache read per million tokens | [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) | read live |
| Claude Haiku 5.5 (listed as latest Haiku) | $0.10 input, $0.50 output, $0.125 / $0.20 cache write, $0.01 cache read per million tokens, for prompts up to 100,000 tokens | same | read live |
| Batch interface | 50 % off input and output | same | read live |
| US-only processing | 1.1× on all token prices (Haiku 5.5; Haiku 4.5 does not support it); no EU-only option listed | same | read live |
| Prompt cache | minimum 512 tokens (Haiku 5.5), 4,096 (Haiku 4.5); 5-minute default, 1-hour option; write 1.25× / 2×, read 0.1×; up to 4 breakpoints; isolated per organisation and workspace | [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) | read live (first part of the page) |
| Cloud Tasks price | $0.40 per million billable operations after 1 million free a month; 32 KB chunks | [Cloud Tasks pricing](https://cloud.google.com/tasks/pricing) | 2026-10-23 (verifier) |
| App Check token lifetime | 30 minutes to 7 days, default 1 hour; the SDK refreshes at about half the lifetime | [App Check, reCAPTCHA Enterprise provider](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) | 2026-12-13 (verifier) |
| Paddle | 5 % + $0.50 per checkout transaction, tax and chargebacks included; under $10 "contact us for bespoke pricing" | [Paddle pricing](https://paddle.com/pricing) | 2026-12-13 |

## 16.2 Stated from the project's own verified documents

| Fact | Where |
|---|---|
| Web push on the iPhone needs an app added to the Home Screen (iOS 16.4+); one subscription per icon | DATA-MODEL §3.7; two-icon test (DECISIONS) |
| Each iPhone home-screen icon has its own storage and sign-in | Two-icon test (DECISIONS 2026-12-13) |
| Rule lookup counts for partner reads and writes (4, 6, 5, 11) | DATA-MODEL §3.5, revision 7, verifier pass |
| Current sizes, reads and timings | PERFORMANCE.md, CHECKS-BASELINE.md |

## 16.3 Not checked this session (treat as unconfirmed)

| Statement in these pages | Status |
|---|---|
| Cloud Scheduler price | Not used in a formula; not read |
| Firestore price differences by location (multi-region may cost more) | The price page showed one table; location pages not read |
| Firestore point-in-time recovery window (7 days) and scheduled backup options | From SECURITY.md §4.6 and memory; not re-read |
| "One App Check refresh = one billed reCAPTCHA assessment" | Assumed; not stated on the pages read. The App Check cost line depends on it |
| Whether plain Firebase Authentication (without the Identity Platform upgrade) is free above 50,000 MAU | Not confirmed; the cost model assumes the fee applies |
| Any maximum for concurrent Firestore connections or writes per second per database | None found on the pages read; older figures exist but are not used here |
| Per-instance concurrency default for 2nd-generation functions | From memory |
| Import maps and `modulepreload` in Safari 16.4+ | From memory; to confirm in the device test |
| A manifest `start_url` carrying a one-time code on the iPhone (door hand-off) | No longer needed: the owner chose a separate sign-in per icon (OD-6) |
| Lemon Squeezy fees | Not read |
| Anthropic rate-limit tiers, data retention and processing regions | Not read; legal lead to confirm (T-507) |
| Open-Meteo and Open Food Facts terms for commercial use | Not read here; see THIRD-PARTY.md and T-507 |

## 16.4 Tool limits met while researching

- The first research pass was cut short by a fetch limit; after it reset, the pages in 16.1 were read. Direct
  downloads of the same pages were blocked by the workspace's network settings, so everything came through the
  fetch tool (some as stored copies, dates above).
- The prompt-caching page was read to its first 100,000 characters only.
