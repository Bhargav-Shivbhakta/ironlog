# 12. Environments and release

Covers the architecture part of T-505. Release rules R-1 to R-3 and SECURITY SEC-013 ("a push to `main` deploys to
everyone immediately") are the starting point.

## 12.1 Environments

| | dev | staging | production |
|---|---|---|---|
| Firebase project | own project | own project | **the current project** (`iron-log-bfc55`, owner answer OD-4) |
| Who uses it | builders, the emulators, CI | verifiers, the owner's sign-off, load tests (or a fourth project for big ones) | customers |
| Data | invented only | invented + a scrubbed seed set | real |
| Sign-up | open to the team | open to the team | public |
| AI key | own workspace, tiny spend limit | own workspace, small limit | own workspace, real limit |
| Billing provider | sandbox | sandbox | live |
| App Check | debug provider | enforced | enforced |
| Budget guard | alert + automatic billing cut-off | alert + cut-off | alerts + the degrade ladder (page 8) |
| Function instance caps | 2 | 5 | by stage (page 9) |
| Site | `localhost` and preview links | staging domain | the product domain |

- The same code runs everywhere; the environment comes from `config/env.<name>.js`, picked by host name at boot.
- The current project becomes production. The migration converts the old paths into the new kinds **in the same
  database**, and the old paths stay read-only for 30 days as the fallback (DATA-MODEL §4). Dev and staging are new,
  separate projects.
- Most development needs no project at all: the test harness and the emulators run offline.

## 12.2 Hosting

| Topic | Decision |
|---|---|
| Where | **Firebase Hosting**, one site per environment, custom domain on production. Reasons: one tool for site, rules and functions; preview links per pull request; instant roll-back to an earlier release; headers and rewrites in `firebase.json`; same vendor as the backend. |
| Headers | CSP, `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options` on every response (SECURITY §4.1). |
| Caching | Hashed files: `Cache-Control: public, max-age=31536000, immutable`. Door pages, manifests, `sw.js`, the import map, `flags.json`: `no-cache`. |
| Cost | $0.15 per GB after 10 GB a month. With immutable caching a person downloads the app once per version. If transfer cost ever matters, a cheaper CDN can sit in front without code changes. |
| GitHub Pages | Retired for the product (it shares an origin with other sites on the account, SEC-009, and allows no headers). |

## 12.3 The release step (the one "build" we argue for)

Rule A-6 used to say "no build step". The **source keeps that promise**: open the repo with a static server and it runs;
the test harness runs it as written. What we add is a small, deterministic step in CI that only *packages* files:

| What it does | Why it is needed |
|---|---|
| Gives every file a content hash in its name and writes the import map | Hand-bumping `?v=` and `CACHE_NAME` (R-1) can't work for several hundred small modules; hashed names make caching safe and permanent |
| Writes the `modulepreload` list per door | Without it the browser discovers imports one level at a time, and S-3 (1 s on 4G) is out of reach |
| Minifies JS and CSS (no bundling, no code changes) | S-1 and S-2 are measured on what we ship |
| Writes the service worker's precache list and the version file | No hand-kept lists (today's list has 10 files that don't exist) |
| Computes CSP hashes for the inline boot script | Strict CSP |
| Builds the Firebase SDK file in `core/vendor/` when its version changes | One small, pinned copy with only what we use |

| Guard | Detail |
|---|---|
| Size | `tools/release/` is plain Node scripts, each ≤ 400 lines, one pinned minifier as the only dependency |
| Same behaviour | CI runs the browser checks against the **packaged** output as well as the source |
| No lock-in | Delete the step and the source still runs; only speed and cache-busting are lost |
| Not a framework | No bundler config, no transpiling, no JSX, no TypeScript compile. Optional: type-checking of JSDoc comments as a check, with no output |

Approved by the owner (OD-1, 2026-12-13); rule A-6 is reworded in RULES.md (A-6a, page 1).

## 12.4 Pipeline (from GitHub)

| Stage | Trigger | Steps | Gate |
|---|---|---|---|
| Pull request | every push to a branch | static checks → unit tests → rules tests in the emulator → function tests → browser checks (quick) → size and read budgets → preview deploy | all green; lead review |
| Staging | merge to `main` | package → deploy rules, indexes, functions, site to staging → smoke tests → full browser checks on staging | all green |
| Production | a version tag, by the release manager | **owner's approval** (a protected environment in GitHub) → deploy in order: indexes → rules → functions → site → post-deploy smoke test → watch dashboards for 30 minutes | approval + green |
| Nightly | schedule | full check sweep, dependency and licence scan, secret scan of history, AI test cases | report |

- CI signs in to Google Cloud by workload identity federation; no long-lived keys (K-2).
- This ends "push to `main` goes live" (SEC-013): `main` reaches staging only.
- Branch protection: no direct pushes to `main` once the product is public; until then the owner's "push when
  asked" rule applies to the old app.
- Deploy order matters: new indexes and rules first, so new code never meets old rules.

## 12.5 Versions, caches and updates

| Topic | Decision |
|---|---|
| Version | `YYYY.MM.DD.n` plus the commit id, in `/version.json` and shown in Settings › About. |
| Cache busting | By content hash. `CACHE_NAME` is the version. R-1's check becomes "the release step ran and the map matches the files". |
| Getting an update | The service worker fetches the new version in the background. The shell shows "Update ready"; it applies on the next navigation or app start. Nothing reloads under the person's hands. |
| Forced update | `minVersion` in `flags.json` for security fixes: older clients finish saving, then reload. |
| Old clients | Any client up to 30 days old must keep working: data changes follow expand → migrate → contract (12.7). |
| Each icon updates on its own | On the iPhone every icon has its own cache; the version file tells each when to update. |

## 12.6 Feature flags

| Topic | Decision |
|---|---|
| Store | `config/flags.json` on Hosting, per environment, cached a few minutes. No database read, no extra SDK (hot-spot rule H5). |
| Kinds | on/off; share of users (by a hash of the uid, so one person always gets the same answer); allow-list of accounts (testers); kill switch (`ai`, `signups`, `readOnly`, per AI task); `minVersion`. |
| Server | Functions read the same file's server copy from config; a kill switch works on both sides. |
| Changing a flag | A commit to the flags file, deployed alone in under a minute, logged in the release notes. Kill switches may be flipped by the owner or the on-call person. |
| Lifetime | Every flag has an owner and a removal date; a check lists flags past their date. |
| Not for | Plan gating (that is Entitlements) or permissions (that is Sharing). |

## 12.7 Roll-back and data changes

| What | How to undo |
|---|---|
| Site | Roll back to the previous Hosting release (seconds). Clients pick it up like any update. |
| Functions | Redeploy the previous tag; each function group can be rolled back alone. |
| Rules and indexes | Redeploy the previous tag's files. Index removals are delayed one release so a roll-back never lacks an index. |
| A bad flag | Flip it back. |
| Data shape changes | Never rolled back; designed not to need it. **Expand** (new field or kind; old and new code both work) → **migrate** (lazy on write, or a queued job per person) → **contract** (remove the old field one release later). Every record has `v`. Owner approval and D-5's plan for anything that rewrites data. |
| Accidental data loss | Point-in-time recovery (7 days) and daily backups (page 8); restore into a side database and copy back the affected people. Rehearsed twice a year. |
| Code history | `git revert`, never a forced push (R-3). |

## 12.8 Monitoring, errors and cost alerts

| Area | What we watch | Alert when |
|---|---|---|
| Availability | Uptime checks on each door page and a health callable | 2 failures in a row |
| Functions | Error rate, latency, instance count, dead-letter queues, per function | error rate > 2 % for 5 min; any dead letter |
| Firestore | Reads, writes, deletes per minute; denied requests; contention errors; quota use | denied-request jump; any contention; 80 % of a quota |
| Reminders | Queue depth, send delay, FCM errors, quota use | delay > 2 min; quota > 70 % |
| AI | Calls, cost, cache-hit rate, safe-path rate, cap-reached rate | cost per payer above model; hit rate drops |
| Billing | Webhook failures, sweep corrections | any failure; corrections > a handful |
| Client | Errors by version and door (through `logClient`), first-screen time, sync failures | new error in > 0.5 % of sessions after a release |
| Security | App Check rejections, sign-in anomalies, rule denials by path | spikes |
| Cost | Budgets per project and per service (Firestore, functions, sign-in, App Check, Hosting, AI) with 50 / 90 / 100 % alerts; daily cost per MAU against page 9 | any threshold; the degrade ladder above it |

| Topic | Decision |
|---|---|
| Client error reports | Our own small endpoint (`logClient`) into Google Cloud's logging and error grouping: no third party receives user data. Reports carry version, door, screen name, error text and stack; never record contents. Sampled. Consent-aware (Telemetry). |
| Product numbers | Counts by feature name only, opt-in where the law requires consent. No third-party analytics script. |
| Runbooks | `docs/runbooks/` (to write with T-505): bad release, cost spike, provider outage, AI off, push backlog, data restore, key rotation, account deletion by hand. |
| Status | A simple public status page before launch. |

## 12.9 Not verified

- No pipeline exists yet beyond `.github/workflows/checks.yml`. Everything here is a design for T-505.
- That preview links and App Check work together needs a test (previews use the debug provider).
- The 30-minute watch and the alert thresholds are starting values.
