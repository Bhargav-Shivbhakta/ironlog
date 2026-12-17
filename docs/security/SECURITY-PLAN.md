# Security plan for the Home Hub product

Security lead, 2026-12-17. Draft for review. Nothing here is built or deployed.
Requirement: CEO, 2026-12-17 ([ceo-requests](../product/ceo-requests-2026-12-17.md)): "as secure as any app in the
world"; revenue from subscriptions only (no ads, no selling or sharing data); a sideloaded or modified copy must not
unlock paid features, and it never harms the device or the person's data.
Builds on [SECURITY.md](../SECURITY.md) (findings SEC-001…022, §4 requirements), [architecture pages 8, 10, 11, 12](../architecture/),
[app-store-readiness.md](../product/app-store-readiness.md), [sharing-model.md](../product/sharing-model.md), the draft
[`firestore.rules`](../../firestore.rules), [`core/identity`](../../core/README.md) and [`native/ios`](../../native/ios/README.md).
Paid access in detail: [ENTITLEMENTS.md](ENTITLEMENTS.md). This file is public: no keys, ids or personal data.

## 1. Principles

1. **Paid value lives on the server.** Sync, backup, sharing, AI, health import, bank link and receipts all run
   through our server. That is what people pay for, and it is what we can protect.
2. **The client is never trusted.** Every app (web, Android, iPhone) is code on someone else's device. It can be read,
   changed and re-signed. Our server decides every paid action from its own records.
3. **A pirated or modified app gets the free tier only.** It can sign in, see Today, read, export and delete the
   person's own data. Every paid write and call is refused.
4. **Be honest about limits.** No client-side protection is unbreakable. Attestation (App Check, Play Integrity, App
   Attest) raises the cost of cracking and stops bots, but a determined person can get around it. So the design makes
   cracking pointless: even a perfect crack gets no paid server feature.
5. **Never harm.** We never brick a device, wipe data, collect extra data to catch pirates, or punish a paying user
   for their device. A failed check means "free tier and a clear message", nothing more.
6. **Least data, least privilege.** Each part sees only what it needs. Health and money data are never used for ads,
   profiling or sale (App Store 5.1.3, 5.1.2(vi)), and we say so in the policy.
7. **Defence in depth.** Rules, functions, App Check, quotas, monitoring, each assuming the one before it failed.
8. **Prove each control with a test** that runs in the emulator, free, on every pull request.

## 2. Entitlements (summary)

Full design in [ENTITLEMENTS.md](ENTITLEMENTS.md). In short:

- One source of truth: `entitlements/{uid}`, a server-only collection written only by verified Paddle webhooks,
  App Store Server Notifications V2 / Server API, Google Play RTDN / Developer API, and a daily reconcile sweep.
- Mirrored into a Firebase Auth custom claim `ent` with a per-bundle end time, capped at 7 days ahead, carried in a
  1-hour ID token.
- Firestore rules check the bundle (Body, Day, Home, Everything) on every paid write. Reads, export and delete of
  your own data are never gated.
- Every paid Cloud Function (AI, health aggregator, Shortcut bridge, bank link, receipts) calls one guard that reads
  `entitlements/{uid}` directly.
- Grace, refunds, household sharing of Everything, store family sharing (off at launch) and offline grace (a signed
  7-day entitlement token) are in ENTITLEMENTS §6–8.

## 3. Anti-tamper and app integrity

### 3.1 What each layer stops (and what it doesn't)

| Layer | Stops | Does not stop |
|---|---|---|
| Server entitlement (ENTITLEMENTS) | Any client, genuine or not, using paid features without a paid record | A paying person sharing their login (3.5) |
| App Check, enforced | Scripts, bots, copies on other domains, re-signed Android and iPhone builds talking to our backend | A person changing our web code in their own browser on our domain (it is still "our site" to reCAPTCHA) |
| Play Integrity verdicts we check ourselves | Sideloaded or re-signed APKs (`UNRECOGNIZED_VERSION`, `UNLICENSED`), emulators and some rooted phones | A well-hidden rooted phone; a verdict replayed from a genuine phone (we bind it to the request, 3.3) |
| App Attest / DeviceCheck | Re-signed iPhone builds, simulators, jailbreak tools that fake requests | A jailbroken phone running the genuine app |
| Quotas and device limits | One paid account feeding many people; cost attacks | Nothing on its own |

### 3.2 Firebase App Check

- **Enforced** on Firestore, Cloud Storage, Auth and every callable function (page 8 F1). Monitor mode for 1 to 2 weeks
  in staging first; then enforce. Debug provider only in dev and CI, never in a production build (a check fails the
  release if the debug provider is compiled in).
- Providers: **Play Integrity** (Android), **App Attest** with DeviceCheck fallback (iPhone, iOS 14+), **reCAPTCHA**
  (web; Essentials is free up to 10,000 assessments a month per organisation, Premium $8 a month to 100,000, then
  $1 per 1,000, [Google's tier page](https://docs.cloud.google.com/recaptcha/docs/compare-tiers), read 2026-12-17).
- Token lifetime: long for Firestore (hours; each refresh costs an assessment, OD-7). **Limited-use (replay-protected)
  tokens** for `ai`, bank link and receipt calls, so one captured token can't be replayed.
- **Known gap to fix:** the owners' iPhone shell (`native/ios`) writes health data straight to Firestore over REST
  with only an ID token. Once App Check is enforced those writes fail. Before enforcing: send the App Check token
  header from the shell, or move the write behind the health function (3.6).
- App Check alone does not prove a purchase. It proves "this request probably came from our app". The entitlement does
  the rest.

### 3.3 Play Integrity, checked on our server

App Check's Play Integrity provider uses its own default checks and does not hand us the verdict. For paid calls on
Android we also make a **standard Play Integrity request** and decode it on our server
([verdict fields](https://developer.android.com/google/play/integrity/verdicts), read 2026-12-17):

| Field | We require | If not |
|---|---|---|
| `requestDetails.requestHash`, `requestPackageName`, `timestampMillis` | Hash of (uid, call name, a server nonce); our package; under 5 minutes old | Reject the verdict (replay or wrong app) |
| `appIntegrity.appRecognitionVerdict` | `PLAY_RECOGNIZED` | Free tier + "get it from Google Play" |
| `appIntegrity.certificateSha256Digest` | Our Play app-signing certificate digest (kept in server config, not secret) | Same |
| `accountDetails.appLicensingVerdict` | `LICENSED` (installed or updated from Play) | Same |
| `deviceIntegrity.deviceRecognitionVerdict` | Contains `MEETS_DEVICE_INTEGRITY` for paid calls | See below |

- Default quota is 10,000 requests a day across all installs; more on request
  ([overview](https://developer.android.com/google/play/integrity/overview)). So we ask **once per install per day**
  and cache the server result (`installs/{uid}/{installId}.integrity`, admin only), not on every call.
- A **paying** person on a phone that fails device integrity only (rooted, custom system), with a genuine, licensed
  app and a real Play purchase, is not a pirate. Proposal: they keep paid features through the **web app**, and the
  Android app shows "This phone can't be checked. Use Home Hub on the web, or a standard phone". CEO question 3.
- iPhone: App Attest keys are tied to our team id and bundle id; a re-signed copy can't produce a valid attestation.
  The server checks the attestation and assertion counter through App Check.
- Certificate and signature checks inside the app (Android signing certificate, iPhone team id) are a **speed bump
  only**. They give a friendlier message earlier. The server check is the real one.

### 3.4 No paid logic or keys in the client

- No AI key, store key, bank key or webhook secret ever ships in any app (K-2; page 8 §8.5).
- The client holds no "is paid" boolean that unlocks anything on the server. The UI reads `account/entitlement` to
  decide what to **show**; the server decides what **works**.
- Prices, product ids and bundle contents come from server config, so a client can't change what it buys.
- Paid features that are pure screens over server data (plans, AI proposals, imports) show nothing useful without
  the server. Paid features that compute on the device (for example a rule-based progression) are accepted as
  crackable: they only touch the person's own local data (ENTITLEMENTS §8).

### 3.5 Rate limits, quotas and account sharing

| Control | Limit (proposal) | Where |
|---|---|---|
| Per-account call rates | Page 8 "Limits" column; AI caps page 10 | `limits/{uid}`, admin only |
| Per-account monthly cost ceiling | About 10 % of the bundle price in AI cost (page 10) | `ai` |
| Registered installs per account | 10. Each install has a random id kept in the Keychain / Keystore / IndexedDB; no hardware ids | `installs/{uid}/{installId}`, admin only |
| Active syncing installs at once | 5 per person. A 6th asks the person to sign out an old one from a list | `registerInstall` callable |
| New installs per day | 3. More than that asks for an email code | same |
| Household | 2 people (page 8) | household functions |
| Circles | 5 people, 5 per app, 10 total (sharing-model) | circle functions |

- Abuse signals: many installs in many countries in a day, many failed integrity checks, a stream of new trials from
  one payment method. Response, in order: email the account owner ("new device signed in"), ask for re-sign-in, then
  free tier for paid features until the owner confirms. Never delete data; never lock the free tier.
- We store an install's country (from the request, coarse) and last-seen date only. No IP history beyond 30 days in
  logs, no device fingerprinting.

### 3.6 Endpoints that can't carry App Check

- **Apple Shortcuts health bridge** (CEO request): Shortcuts can't make App Check tokens. It gets its own HTTPS
  function with a **per-person ingest token**: 256 random bits, shown once, stored only as a hash, scoped to "add
  health samples for this uid", revocable in Settings, 1,000 samples a day, Body bundle checked on every call. This
  is a third public HTTP endpoint, an exception to page 8 F2 that needs a DECISIONS entry.
- Store webhooks (Paddle, Apple, Google): signature or identity checked (ENTITLEMENTS §3.2).

### 3.7 What a non-genuine copy sees

- The free apps on the device, with the person's local data untouched.
- With App Check enforced, a re-signed Android or iPhone copy can't reach our backend at all, so it can't sync even
  free data. The message offers the official store link and the web app, which is free and works on any browser.
- Text (draft): "This copy of Home Hub isn't from an official store, so paid apps and sync are off. Your data on this
  phone is safe. Get Home Hub from Google Play, the App Store or our website."
- No countdowns, no threats, no data upload, no wipe.

## 4. Security of everything

### 4.1 Threat model (STRIDE) per area

S = spoofing, T = tampering, R = repudiation, I = information disclosure, D = denial of service, E = elevation of privilege.

| Area | Main threats | Controls |
|---|---|---|
| Sign-in and account | S: stolen password, phishing, SIM swap. E: session theft. R: "I didn't do that" | Passkeys, MFA (TOTP), Apple sign-in, email enumeration protection, session revoke, new-device email, security log (4.2) |
| Entitlements and billing | S: forged webhook. T: client flips flags. E: free → paid. R: chargeback fraud | Signature checks, server-only records, claims with expiry, idempotency, audit of every change (ENTITLEMENTS) |
| Firestore data and sharing | I: reading another person's data. T: writing it. E: partner or coach goes beyond the role | Least-privilege rules, fail closed, edit history, allow + deny tests (4.5) |
| Functions and AI door | E: calling paid functions free. D: cost attack. I: prompt injection leaking data. T: bad AI output saved | App Check, entitlement guard, quotas, fixed task list, schema in and out, no tools, review before save (4.7) |
| Health data (Shortcut, cloud sign-ins, HealthKit) | I: leak of health data. S: fake samples. T: overwrite typed values | Scoped ingest token, typed-value protection (native README), no iCloud, no ads use, consent (4.8) |
| Money (Budget, bank link, receipts) | I: account numbers, balances. E: aggregator token theft | Aggregator tokens only in a server-only collection, encrypted with a key in Secret Manager; read-only bank scopes; no payments between people (4.8) |
| Storage and photos | I: skin photos. D: storage fill | Rules per uid, size caps, end-to-end encryption for skin photos (4.4) |
| Push and reminders | I: health details on the lock screen. S: push to the wrong device | Generic text, tokens private, deleted on failure (SECURITY §4.4) |
| Web client and supply chain | T: XSS, poisoned CDN or package. I: same-origin neighbours | Strict CSP, safe HTML helper, vendored and pinned code, SRI, own origin (4.6) |
| Native shells | T: re-signed builds. I: local caches | App Check, Keychain / Keystore, no paid logic, ship web code inside the app (App Store 2.5.2) |
| Repo, CI and deploy | T: malicious push or action. I: secret leak | Branch protection, required checks, pinned actions, workload identity federation, secret scanning (4.6) |
| Staff and admin access | E: an insider reads data. R: no trail | No standing admin access to production data; break-glass role with alert; Cloud Audit Logs (4.9) |

### 4.2 Authentication

| Control | Plan | Note |
|---|---|---|
| Email + password | Keep (K-8). Password policy on; reset with a neutral message (SEC-018) | — |
| **Passkeys** | Proposed as the default for new accounts (OD-6 asked for fast sign-in per icon) | Firebase Auth has no built-in passkey sign-in that I could confirm (**check**). Fallback design: WebAuthn verified in a function, then a Firebase custom token |
| **MFA** | TOTP second factor, offered to all, required for accounts with a bank link | Needs the Identity Platform upgrade (check price). SMS only as a last resort (SIM swap) |
| **Sign in with Apple** | With the iPhone app, and at once if Google sign-in is added (App Store 4.8) | Store the token needed to revoke it on account deletion |
| Session revoke | `revokeSessions` (page 8) revokes refresh tokens; functions use `checkRevoked`; a "Devices" list in Settings signs out one install | Rules can't see revocation for up to 1 hour (token life) |
| Account deletion | In the app, page 8 `requestDeletion` → `runDeletion`; also cancels web subscriptions and warns about store ones (app-store-readiness §5) | Test: nothing remains (admin script) |
| K-8 | K-8 says "email and password only". Passkeys and Apple sign-in need a K-8 amendment by the CEO | Not changed here |

### 4.3 Encryption in transit and at rest

- In transit: TLS everywhere (Google front ends, Hosting with HSTS). No plain HTTP endpoint.
- At rest: Google encrypts Firestore, Storage and backups by default. Customer-managed keys (CMEK) only if a big customer
  or an audit asks (extra cost and operational risk).
- Server-side secrets that belong to a person (bank aggregator tokens, health cloud refresh tokens) are encrypted again
  in the app layer with a key in Secret Manager, so a database export alone doesn't reveal them.
- On devices: the Firestore cache and local stores are cleared on sign-out (SEC-011). iPhone: data protection class
  "complete until first unlock" or stronger. Android: encrypted storage for tokens.

### 4.4 End-to-end encryption: locked notes and skin photos

| Part | Design |
|---|---|
| Keys | Each person has one random 256-bit **data key**, made on the device. Content is encrypted with AES-256-GCM (WebCrypto / CryptoKit / Android Keystore) before upload |
| Unlocking | The data key is stored only **wrapped**: by a key from the person's passphrase (PBKDF2-SHA256, 600,000 rounds or more, or the passkey PRF extension where supported, **check**), and by a **recovery code** (shown once, 24 words) |
| Devices | Each device keeps the unwrapped key in the Keychain / Keystore / a non-extractable WebCrypto key. Sign-out removes it |
| Sharing (skin photos with the partner) | Per-person key pair (P-256); the item key is wrapped for each reader's public key. Removing a reader means re-wrapping with a new item key |
| What we can't do | We can't read, search, AI-process or recover these items. Lose passphrase **and** recovery code = the items are gone. Said plainly before turning it on |
| Export rules | Own cryptography changes the App Store export-compliance answer (app-store-readiness §13). Use only standard algorithms through the OS. Legal checks the paperwork |
| Tests | Known-answer tests; the server and the emulator only ever see ciphertext; a wrong key fails closed |

### 4.5 Least-privilege rules with allow and deny tests

- Every match block fails closed; no catch-all (draft rules already do this).
- For every rule: at least one **allow** test (the right person can) and one **deny** test (stranger, partner at the
  wrong level, coach on a non-plan kind, lapsed plan, flipped client flags). Tests exist in `test/rules/` (57, not run,
  T-115) plus the 8 in ENTITLEMENTS §9.
- Each Cloud Function group has its own service account with only its roles (page 8 F4). No default compute account.
- The rules and the catalogue of kinds are generated from one file so they can't drift.

### 4.6 Secrets, CSP and supply chain

- **Secret Manager** for every server secret (AI key, Paddle, Apple and Google service credentials, signing key for
  offline tokens, aggregator keys). Read only by the function group that needs it. Rotated yearly and at once on
  suspicion. CI uses workload identity federation, no key files (page 8 §8.5).
- **CSP:** strict (`script-src 'self'`, Trusted Types, `frame-ancestors 'none'`) on our own origin with real headers
  (SECURITY §4.1, page 12). Checkout screen allows only Paddle's origins.
- **Dependencies:** vendored and pinned with the version in the name (K-6); any CDN file has SRI; `package-lock.json`
  committed; `npm ci --ignore-scripts` in CI; licence check.
- **GitHub:** Dependabot (security and version updates), CodeQL (free for public repos), secret scanning with push
  protection, gitleaks on full history (SEC-020), every Action pinned to a commit hash, branch protection with required
  checks, signed release tags, 2-factor for everyone with push access.
- **OpenSSF Scorecard** in the nightly run, as a public score we can improve.

### 4.7 The AI door

- One callable, fixed task list, typed input, no "send any prompt" endpoint (page 10).
- Prompt injection: food names, notes and label photos go in as **data fields** in a structured message, never as
  instructions; the answer must fit a schema; the door has no tools, no browsing, no memory; output is escaped and
  range-checked before showing; health limits enforced in code before and after.
- Cost: per-call output limit, per-person daily and monthly caps, per-person cost ceiling, project spend limit, kill
  switch per task, limited-use App Check tokens, the degrade ladder (page 8 §8.7).
- Logs: counts and outcomes only, never prompts or answers (page 10 §10.8).

### 4.8 Health and money data

- **No ads, ever.** No ad SDKs, no advertising ids, no data brokers, no selling or sharing. Written in the privacy policy
  and the health-data page. A CI check fails if a known ad or analytics SDK appears in any build.
- **HealthKit:** read only what each screen needs; purpose strings name each type; no health data in iCloud; never write
  estimates to HealthKit; no use for marketing or "use-based data mining" (App Store 5.1.3, 5.1.2(vi)). Same for Health
  Connect on Android.
- Health data from devices is never shared to a circle by default (sharing-model §6).
- **Money:** Budget stays a personal tracker in v1. A bank link, if added, is read-only, through a regulated aggregator,
  Home bundle only, tokens encrypted server-side, MFA required, no payments between people (App Store 3.2.1(viii)).
- Lock-screen and push text stays generic.
- US: Washington's My Health My Data Act and the FTC Health Breach Notification Rule likely apply to a health app like
  ours (**check with the lawyer**, T-507).

### 4.9 Logging and audit trail without personal data

- Server logs: ids, counts, timings, outcomes, reason codes (page 8 F6). Never tokens, prompts, names, emails, health or
  money values. A log-scrubbing test runs each function with marker values and fails if a marker reaches the log.
- **Security log per person**, readable by them in Settings: sign-ins, new installs, MFA changes, entitlement changes,
  exports, sharing changes. Admin-written; kept 1 year.
- Cloud Audit Logs: admin activity (on by default). Data-access logs for the admin and billing collections only (cost).
- Staff access to production data: none by default. A break-glass role, granted for 1 hour, alerts the CEO and is
  written to the audit log.
- Log retention 30 days; security log 1 year; billing events 400 days.

### 4.10 Backups and restore drills

- Firestore point-in-time recovery (7 days) and scheduled backups (daily kept 7, weekly kept 8) (page 8).
- Deleted accounts leave backups within the stated retention (about 35 days, app-store-readiness §5).
- **Restore drill every quarter** into a side database: restore one invented test account, check counts, time it.
  The result goes in the runbook. Until launch, drills run in the emulator.

### 4.11 Incident response and breach notice

- Runbooks in `docs/runbooks/` (to write): suspected key leak, data exposure, account takeover wave, payment fraud,
  bad release, provider breach.
- Roles: incident lead (security lead), decider (CEO), scribe. A private channel; a timeline from the first minute.
- Steps: contain (kill switch, revoke keys, read-only mode) → assess what data and whose → fix → notify → review.
- **GDPR:** tell the lead supervisory authority within **72 hours** of becoming aware of a personal-data breach,
  unless it is unlikely to risk people's rights; tell the people affected without undue delay if the risk is high.
  US state laws and the FTC rule have their own clocks (**check**, T-507).
- A ready template for the notice in plain words: what happened, what data, what we did, what you should do.

### 4.12 Testing by others

| When | What | Rough cost (estimate) |
|---|---|---|
| Now | `security.txt` and a vulnerability disclosure page with a safe-harbour promise | Free |
| Before public launch | **Independent pen test**: web app, functions, rules, billing webhooks, Android and iPhone builds; retest after fixes | $8,000–25,000 |
| After launch | **Bug bounty**, starting private and small, on a platform or self-run | $5,000–15,000 a year in rewards, plus platform fees if managed |
| Year 2+ | **SOC 2 Type I**, then Type II; or ISO 27001 if EU business customers ask | See §6 |

## 5. Build order

### 5.1 Now, free (emulator, CI, no paid services)

| # | Build | Test that proves it |
|---|---|---|
| 1 | Run the 57 rules tests in GitHub's runners (T-115) | All pass; a deliberately broken rule makes one fail |
| 2 | Kind catalogue and `bundleOf` in rules; ENTITLEMENTS §9 tests 1–8 | **Flipped-flags client denied** on paid writes; own reads and deletes allowed |
| 3 | `entitlements/{uid}`, billing functions with **recorded fixtures** for Paddle, Apple, Google | §9 tests 9–14 |
| 4 | `requireEntitled` guard and the AI door with the stub model | No App Check → denied; no bundle → denied; body claiming a plan ignored |
| 5 | Install registry, device limits, quotas in `limits/{uid}` | 6th active install asks; quota exceeded → calm error, free tier intact |
| 6 | Offline entitlement token (Ed25519) and the "kept, not synced" queue | Wrong signature, uid, install or expired → refused; refused writes stay on the device |
| 7 | Shortcut ingest token function | Wrong or revoked token → 401; lapsed Body → 403; token never logged |
| 8 | E2EE library for locked notes (web) | Known-answer tests; emulator holds ciphertext only |
| 9 | CSP, safe HTML helper, SRI, Dependabot, CodeQL, secret scanning, pinned actions, Scorecard | CI fails on a planted `innerHTML`, a planted key, an unpinned action |
| 10 | Log-scrubbing test; security log per person | Marker values never reach logs |
| 11 | Account deletion end to end | Admin script finds nothing left |
| 12 | Fix list in SECURITY.md §3 for the live app | Each has a regression check |

### 5.2 Needs seed money

| Item | Why it waits |
|---|---|
| Firebase Blaze for production, App Check enforced with real providers | Pay-as-you-go billing |
| Apple developer account ($99 a year), Google Play account ($25 once), as an organisation | Store accounts |
| Live Paddle account, App Store and Play products, sandbox testing on real devices | Accounts and devices |
| reCAPTCHA above the free tier; Identity Platform for MFA; SMS if used | Usage cost |
| Play Integrity server checks on real devices; App Attest on real iPhones | Needs the store builds |
| Pen test, bug bounty, legal review, cyber insurance | Outside services |
| Paid health aggregator, bank aggregator | Per-user fees |

## 6. Costs (all estimates unless a source is given)

| Item | Cost | Source |
|---|---|---|
| Emulator, CodeQL, Dependabot, secret scanning, gitleaks, Scorecard, App Check itself, App Attest | $0 | public-repo GitHub features; Firebase |
| Play Integrity | $0 up to 10,000 requests a day by default | [overview](https://developer.android.com/google/play/integrity/overview) |
| reCAPTCHA | $0 to 10,000 a month; $8 a month to 100,000; then $1 per 1,000 | [tiers](https://docs.cloud.google.com/recaptcha/docs/compare-tiers) |
| RevenueCat (if chosen) | $0 to $2.5k monthly tracked revenue, then 1 % | [pricing](https://www.revenuecat.com/pricing.md) |
| Secret Manager, Cloud KMS (if used) | Under $5 a month at launch | estimate, check |
| Apple / Google developer accounts | $99 a year / $25 once | estimate, check |
| Identity Platform MFA (TOTP) | Likely $0 at small scale; SMS per message | estimate, check |
| Pen test before launch | $8,000–25,000 | estimate |
| Bug bounty | $5,000–15,000 a year | estimate |
| SOC 2 Type I (tool + auditor) | $15,000–40,000 first year | estimate |
| SOC 2 Type II | $25,000–60,000 a year | estimate |
| ISO 27001 (first year, certification) | $20,000–50,000 | estimate |
| Cyber insurance | $1,000–3,000 a year | estimate |

SOC 2 / ISO 27001 path: write the policies now as we build (access, change, backup, incident); use a compliance tool
once there is revenue; Type I after about a year of running controls; Type II after a 3 to 6 month observation window.
Only worth it when business customers or partners ask for it.

## 7. Questions for the CEO (3)

1. **Bundles:** is the split right? Body = Training, Diet, Skin, Pledge; Day = To-Do, Schedule, Calendar, Clock,
   Notes, Checklists; Home = Chores, Grocery, Budget; Everything = all, shared with your household. Rules are built
   from this list.
2. **End-to-end encryption for locked notes and skin photos:** OK that we then can't recover them if both passphrase
   and recovery code are lost, AI can't read them, and the App Store export paperwork changes? I recommend yes, opt-in.
3. **Paying users on rooted or unusual Android phones:** keep paid features working for them on the web app only
   (recommended), or also in the Android app with a weaker check?

## 8. Not verified

- Nothing here has run. The emulator could not be downloaded in this workspace (T-115).
- Read today: RevenueCat pricing, reCAPTCHA tiers, Play Integrity verdict fields and quota. Not re-read: store grace
  options, passkeys and MFA in Firebase, Firebase claim size limit, App Store export rules, US health-breach rules,
  all cost estimates in §6.
- Owner console state (rules, key restrictions, sign-up off) is still unconfirmed (SECURITY.md §5).
