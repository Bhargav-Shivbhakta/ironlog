# Launch readiness: everything outside A1–A17 (audit 2026-12-22)

Auditor: launch-readiness auditor, 2026-12-22. Updated 2026-12-22 by launch builder B (OP-1–8, SC-4–6, SU-1/2/4, LG-22, PR-12, RL-4). Scope: a **public, paid, worldwide** launch of Wrenna as a web app (PWA),
with the iPhone app later. This list covers **what [LAUNCH.md](LAUNCH.md) A1–A17 does not**, the per-app work. B1–B8 items
are listed here only where they need more than LAUNCH.md says.

Each row was checked in the code or docs named in "Evidence". Nothing was deployed or run against the real project.
"Built, untested live" = the code exists and has unit tests on fakes or the emulator, but has never run against the real
provider or the real Firebase project. **Not legal advice**: the legal rows say what is missing, and a lawyer decides what is enough.

Status key: **Done** · **Built, untested live** · **Missing** (a row is Missing when part of it is missing; the evidence column says which part).
Who: **CEO** (a decision, an account, a payment, a signature) · **Lawyer** · **Eng** (engineering).

## 1. Legal

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| LG-1 | Terms of service (18+, no medical advice, acceptable use, liability, governing law) | Missing | No terms page anywhere in the repo; only drafts of parts in `docs/legal/health-compliance.md` §2.4 W1, §5, §6 | Lawyer + CEO | Hand the lawyer health-compliance.md §2.4/§5/§6 as the brief (job 4, §8); CEO picks the company that signs and the governing law |
| LG-2 | Privacy policy (what, why, where stored, who receives it, retention, rights, contact) | Missing | No policy page. `docs/LEGAL.md` LEG-011 and health-compliance §4.4 list the contents; it must name every processor in LG-11 | Lawyer + Eng | Eng drafts the factual data inventory (collections, processors, retention from `functions/data-rights/purge.js`); lawyer writes the policy (job 2) |
| LG-3 | Washington MHMDA "Consumer health data privacy policy" (a separate, linked page) | Missing | health-compliance §4.2 (US states row) | Lawyer | Part of the LG-2 job; link it from the sign-up and footer |
| LG-4 | Cookie and consent banner | Missing | No banner. The app stores only essential data on the device (IndexedDB, localStorage) and has no analytics, but door pages load Google reCAPTCHA (`app/index.html` CSP `script-src`), which sets cookies for App Check | Lawyer + Eng | Lawyer decides if reCAPTCHA needs consent in the EU/UK (ePrivacy); if not, one line in the policy is enough; if so, a banner before App Check starts |
| LG-5 | Health-data consent screens C1–C8 (explicit, separate, per purpose, logged with version) | Missing | health-compliance §4.3. No consent screen or consent log in `features/` or `doors/`. The sign-up form (`doors/signin.js`) asks only for an email and password | Eng + Lawyer | Mockup of the sign-up with C1 and the W1 checkbox, then a `consents` record (what, version, time) |
| LG-6 | Age gate (18+, decided by the CEO) before any data | Missing | Decision in DECISIONS.md (2026-12-17 "minimum age 18"). No birth-date screen at sign-up (`doors/signin.js`). Only Diet setup refuses minors (`engines/diet/targets.js:27`); the AI door blocks `ageBand === 'under18'` (`functions/ai/door.js:43`), but nothing in the client ever writes `ageBand` | Eng | Birth-year step on the sign-up (health-compliance §6.3), written to `users/{uid}.ageBand` by a function, not the client |
| LG-7 | Health, diet and allergen disclaimers (W1–W17) | Missing | Allergen wording is in place (`engines/diet/allergen.js`), and Diet setup has the safety screen (`features/diet/setup.js`). W1 at sign-up, W9 (Training), W10 (Skin), W11 on every AI answer and W15 have no screen yet. Wording is still a draft for dietitian and lawyer review (health-compliance §2.4) | Eng + Lawyer + CEO | One grep-able list of W-ids per screen, checked by a test; dietitian sign-off on §2.3 numbers |
| LG-8 | "Not a medical device" opinion (FDA, MDR, UK, Canada, Australia, India) | Missing | health-compliance §8 job 1 | Lawyer + CEO | CEO picks launch countries (cheapest: US first); lawyer reads the store text, landing page and AI prompt (`functions/ai/prompt.js`) |
| LG-9 | Money disclaimers (Budget, bank link, "Can we afford it?") | Built, untested live | "An estimate from your numbers, not financial advice." in `features/budget/app.js:159` and `engines/budget/services/ai.js:31`. None in the Terms yet (LG-1) | Lawyer | Add a money clause to the Terms; lawyer confirms the bank-link wording |
| LG-10 | Children: COPPA, GDPR Art. 8, the helper links for children | Missing | The chores helper link is built for "a cleaner or a child (no account)" (`functions/chores/helper.js:2`, `helper/helper.js`); it shows a label (a child's name) and chores, sets no cookies and has a frame-buster. The household can also add people without a login (`addPerson`). No notice on the helper page and nothing in a policy about parents adding a child's name | Lawyer + Eng | Lawyer confirms "parent-provided label, no data collected from the child" is enough; add one line of notice on the helper page and in the policy |
| LG-11 | Data processing list (every processor, what it receives, where, transfer basis) | Missing | `docs/THIRD-PARTY.md` (2026-12-13) lists the OLD app's services (Gemini, GitHub API) and not the new server's: Anthropic, Paddle, Apple, Google Play, Plaid, TrueLayer, Kroger, Resend, Mapbox, FatSecret, Open-Meteo, Junction, Terra, Strava, Stripe (stakes), Google and Microsoft calendars, the voice provider (`functions/runtime/groups.js` SECRETS) | Eng → Lawyer | Generate the table from `functions/runtime/groups.js` SECRETS + each adapter's header (what is sent); lawyer adds transfer basis |
| LG-12 | DPAs with processors; Anthropic DPA and zero data retention | Missing | Nothing on file. `docs/architecture/10-ai.md:161` says the AI provider's retention terms "must be confirmed by the legal lead". health-compliance §4.2 (EU row) needs Art. 28 contracts | CEO + Lawyer | CEO accepts the Anthropic commercial terms and DPA on the company account and asks Anthropic about zero data retention for the API key used in `functions/ai/anthropic.js`; same for Firebase/Google Cloud, Paddle and Resend |
| LG-13 | GDPR/CCPA rights: export | Built, untested live | `functions/data-rights/export.js` (`requestExport`, `runExport`), mail via `functions/adapters/resend.js`. **Bug:** it needs a verified email (`requireEntitled` default, `functions/lib/entitled.js`), and the app never sends a verification email (AC-1), so a new user cannot export | Eng | Pass `verified: false` for export (fresh sign-in is the proof), or ship AC-1 first |
| LG-14 | GDPR/CCPA rights: deletion | Built, untested live | `functions/data-rights/deletion.js` (14-day wait, undo, Auth user last); UI in `features/today/settings-account.js`. **Bug:** same verified-email need as LG-13 (`requestDeletion`, `cancelDeletion`). **Gap:** a web (Paddle) subscription is not cancelled; the client only says "Cancel your store plan too" (health-compliance §5.1 rule 8 says the web plan must stop) | Eng | `verified: false` for deletion; on `runDeletion`, cancel the Paddle subscription through the API before erasing |
| LG-15 | GDPR: access log (who saw or changed what; the person's own security log) | Missing | SECURITY-PLAN §4.9 "Security log per person"; no code (`grep securityLog` finds nothing). Edit history exists for partner changes (`users/{uid}/changes`, `firestore.rules`) | Eng | Admin-written `users/{uid}/security/{id}` for sign-ins, exports, deletions, sharing and plan changes; a read-only list in Settings |
| LG-16 | DPIA, record of processing, EU and UK representative | Missing | health-compliance §4.2, §8 job 3 | Lawyer + CEO | Only if EU/UK are in the first launch; otherwise record "EU/UK later" in DECISIONS.md |
| LG-17 | Refund policy | Missing | Refunds are handled in code (`functions/billing/entitlements.js`: refund → free tier at once), but there is no written policy. EU 14-day withdrawal and the express "start now" waiver (health-compliance §5.2) are not in any screen | Lawyer + CEO | CEO picks the policy (e.g. "refund within 14 days, no questions"); lawyer checks it against Paddle's own buyer terms |
| LG-18 | Subscription auto-renew disclosures (price, period, renewal, cancel, next to the button; trial end date; reminders) | Missing | No checkout (BL-1). Trial and renewal reminders (California ARL 15–45 days, trial-end notice) have no code: no reminder in `functions/billing/` or `functions/push/` | Eng + Lawyer | Write the checkout text per health-compliance §5.1; add a scheduled "trial ends in 3 days" and "renews on" message |
| LG-19 | EU withdrawal button (Directive 2023/2673, from 19 June 2026) | Missing | health-compliance §5.2 EU row | Eng | A "Withdraw from contract" button in Settings → Plan for EU buyers, calling Paddle's cancel + refund |
| LG-20 | Accessibility statement and contact (EAA) | Missing | health-compliance §7.1; no page | Eng + CEO | A short page: standard (WCAG 2.1 AA), known gaps, contact address |
| LG-21 | Trademark (Wrenna) and domain | Missing | DECISIONS.md 2026-12-22: "Pending: CEO registrar check (wrenna.com / wrenna.app) and USPTO/EUIPO search in classes 9 and 42" | CEO + Lawyer | CEO buys the domain(s) today (cheap, reversible); lawyer runs the clearance search before any spend on brand |
| LG-22 | Third-party content in the public repo (character banners, Porsche photos) | Built (new app); old Hub at Release 2 | The new app, help centre and `dist/` hold none and link none (test `tools/release/launch-ops.test.js`); the Today banner is the kit's drawn sky; Hosting serves only `dist/`. Still in the repo for the old Hub only: `assets/banners/` (RELEASE.md L) | Eng | Delete with the old Hub at Release 2 + history rewrite |
| LG-23 | Owners' personal data in the public repo and history | Missing | `assets/bhargav-plan.js`, `assets/owner-personal.js`, `assets/skin-plan.js` still tracked (P-R2 and P-HR blocked, BOARD.md) | CEO + Eng | CEO does the Firebase check that unblocks Release 2; then the approved history rewrite |
| LG-24 | Attributions (Open Food Facts ODbL, Open-Meteo CC BY) and commercial terms | Missing | Settings → About lists fonts, icons and Firebase only (`features/today/settings.js:143`). Open-Meteo's free API is non-commercial (LEG-008); the server reads `OPEN_METEO_API_KEY` but no paid plan is on record | Eng + CEO | Add the two credits to About and next to the data; CEO buys the Open-Meteo commercial plan or switches provider |
| LG-25 | Company, insurance, store developer accounts as an organisation | Missing | health-compliance §8 jobs 8 and 10 | CEO | Form the company first: Paddle, Apple, Plaid and the DPAs all need the legal entity |
| LG-26 | Pledge money stakes kept off | Done | Off until a lawyer says yes (`docs/legal/pledge-stakes.md`; `functions/pledge/stakes.js` locks). Keep `STRIPE_SECRET_KEY` unset at launch | CEO | Nothing for launch; confirm "off" in the release checklist |

## 2. Billing

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| BL-1 | Checkout (web, Paddle) | Missing | Server side is built (`functions/billing/paddle.js`: webhook signature, `billingId`, portal link). The client has no checkout: the paywall says "Buying apps is not open yet." (`features/app-sheets.js:44`). Paddle.js is not loaded and its origins are not in the door CSP (`app/index.html`) | Eng + CEO | CEO opens a Paddle account (needs LG-25) and creates the products; Eng adds Paddle.js overlay checkout to the paywall and its origins to the CSP |
| BL-2 | Prices | Missing | Landing shows "$X" and "Price and plan details to be set by the CEO." (`design/landing.html`); bundles "still to be confirmed" (`docs/security/ENTITLEMENTS.md` §2); `PADDLE_PRICE_MAP` is a secret to set | CEO | Fix the price per app and the bundle; Eng fills `PADDLE_PRICE_MAP` |
| BL-3 | Trial | Built, untested live | `startTrial` once per account, 14 days, all bundles (`functions/billing/entitlements.js:91`, `functions/config/plans.js` TRIAL). It needs a verified email, which nobody can get today (AC-1). No trial-end reminder (LG-18). No guard against a new account per trial beyond the email | Eng | Ship AC-1; add the trial-end message |
| BL-4 | Cancel | Built, untested live | `billingPortal` opens Paddle's portal (`functions/billing/paddle.js`); Apple and Google cancel in their stores. No "Cancel" button in the app yet (Settings → Plan does not exist) | Eng | A Plan screen with source-aware cancel text (health-compliance §5.3) |
| BL-5 | Grace and payment failure | Built, untested live | `GRACE_DAYS` paddle 7, apple 16, google 7 (`functions/config/plans.js:14`); `past_due` keeps access (`entitlements.js`). The "Update your payment" banner (ENTITLEMENTS §6) is not in the client | Eng | Banner from `account/entitlement` status |
| BL-6 | Refunds and chargebacks | Built, untested live | Refund → free tier at once (`entitlements.js` `subEnd`); Paddle fixture tests (`functions/test/billing-paddle.test.js`). Policy: LG-17 | Eng | One Paddle sandbox refund end to end |
| BL-7 | Tax/VAT, Paddle as merchant of record | Built, untested live | Decision OD-3 (DECISIONS); `docs/architecture/11-billing-locale-a11y.md`. Depends on a live Paddle account; prices must show tax-inclusive where required | CEO | Paddle account verification (company, bank, domain review: Paddle reviews the website, so LG-1, LG-2, LG-17 must be live first) |
| BL-8 | Paywall copy | Missing | Placeholder only (`features/app-sheets.js:44`, `features/apps-edit.js:16` "Price coming soon.") | Eng + Lawyer | Write it with LG-18's disclosure lines |
| BL-9 | Entitlement checks on every paid call | Missing | One guard `functions/lib/entitled.js`, used by AI tasks, bank, health, files, notify, skin share. **Not gated:** the Kroger cart callables (Grocery = Home bundle) use only `requireSignedIn` (`functions/grocery-kroger.js:30`); `calendarSync` is signed-in only (`functions/calendar/sync.js:143`), while ENTITLEMENTS §5.2 says "Calendar import: Day" and DECISIONS says Calendar is free. The Firestore rules gate paid kinds (`firestore.rules` `bundleOf`, `hasBundle`), **but** the old-Hub block lets any signed-in account write anything, with no size or bundle check, under `users/{uid}/apps/**` and nine other names (`firestore.rules:261-266`) | Eng + CEO | Add `bundle:'h'` to Kroger; CEO says whether calendar import is Day or free; restrict `legacyTop` to the owners or remove it before sign-up opens (SC-2) |
| BL-10 | Apple and Google in-app purchases | Built, untested live | `functions/billing/apple.js`, `google.js` and their tests. No store app exists (DECISIONS "Launch shape: no App Store" for v1) | Eng | Not needed for the web launch; keep the webhooks off (secrets unset) |
| BL-11 | Household (Everything covers the partner) | Built, untested live | ENTITLEMENTS §7; `functions/sharing/household.js` | Eng | One end-to-end sandbox run with two test accounts |

## 3. Accounts

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| AC-1 | Email verification | Missing | The client never calls `sendEmailVerification` (`core/identity/firebase-adapters.js`, `doors/signin.js`). Every server call that needs a verified email (trial, AI, Kroger, calendar, export, deletion) fails with `auth.emailUnverified` for every new user (`functions/lib/entitled.js:28`) | Eng | Send it right after `signUp`; show a "Check your inbox / Send again" state; refresh the token after the link |
| AC-2 | Password reset | Built, untested live | `doors/signin.js` "Forgot password?" → Firebase's own email and page (`firebase-adapters.js:9`); neutral answer. The email comes from Firebase's default sender and project domain, not the brand (see PR-6) | Eng + CEO | Custom action URL and sender on the Wrenna domain in the Firebase console |
| AC-3 | Sign-up open to the public | Missing | RELEASE.md A2: "Sign-up stays off." `doors/signin.js` already handles `sign-up-closed` | CEO | Turn on only after AC-1, LG-5, LG-6 and SC-2 |
| AC-4 | Account deletion | Built, untested live | See LG-14 (the verified-email bug and the Paddle cancel gap). The old shared login must never be deleted (RELEASE.md box, `deletion.oldHubInUse`) | Eng | As LG-14 |
| AC-5 | Sign in with Apple and Google | Missing | No provider code in `core/identity/` (email and password only). DECISIONS 2026-12-17: "passkeys first plus Sign in with Apple"; RULES K-8 still says email and password only | CEO + Eng | CEO amends K-8; Eng adds Google and Apple (Apple is required in the App Store once Google is offered, 4.8) |
| AC-6 | Two-factor (TOTP) | Missing | The server demands a second factor for bank linking (`functions/index.js` `bankLink = {mfa:'bank'}`), but the client has no enrolment (`grep multiFactor` finds nothing in the app). So bank linking cannot work. Needs Identity Platform | Eng + CEO | CEO upgrades to Identity Platform; Eng adds TOTP enrolment in Settings → Account |
| AC-7 | Session limits and "sign out everywhere" | Missing | `revokeEverywhere` is never passed to `createFirebaseAuth` (`doors/backends.js:53`) and no server function revokes tokens (no `revokeSessions` in `functions/index.js`); `requireSignedIn` does check revocation. The install registry and device limits (SECURITY-PLAN §3.5, `registerInstall`) are not built | Eng | Add a `revokeSessions` callable (Admin `revokeRefreshTokens`) and wire it; the install registry can follow |
| AC-8 | Passkeys | Missing | SECURITY-PLAN §4.2 (unconfirmed in Firebase) | Eng | Can follow after launch |

## 4. Operations

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| OP-1 | Production hosting with real headers | Built, untested live | `firebase.json` hosting (targets `production`, `staging`, public `dist/`; generated by `tools/release/hosting-config.js`): HSTS, X-Frame-Options DENY, CSP `frame-ancestors 'none'` plus each page's own full CSP at deploy time, Referrer-Policy, Permissions-Policy, nosniff, COOP; hashed files a year, the rest no-cache; `/` → `/app/`. Tests: `tools/release/launch-ops.test.js` (B, 2026-12-22) | CEO | RELEASE.md G: domain, environments, first staging deploy |
| OP-2 | Staging project | Missing (CEO) | Code side built: staging target with `noindex`, `hosting-config.js retarget` points a build at another project, deploy workflow per GitHub environment (RELEASE.md G). The project itself does not exist yet | CEO | Create it (RELEASE.md G step 1) |
| OP-3 | Error reporting (our own, no personal data) | Built, untested live | `clientError` (`functions/ops/client-error.js`, hosting rewrite `/api/client-error`): scrubbed (no emails, links, ids, quoted text, 4+ digit numbers), 8 KB, 20/hour per sender (salted daily hash, no IP kept), 120/min per instance, one doc per fingerprint with TTL. Client: `doors/error-report.js` (uncaught errors, rejections, crash screen "Send report"), wired in `doors/boot.js`. Tests: `functions/test/ops.test.js`, `doors/error-report.test.js` | CEO | TTL policy on `opsErrors`, `ERROR_SALT` (RELEASE.md I) |
| OP-4 | Uptime monitoring and alerts | Built, untested live | `uptimeCheck` every 15 min (`functions/ops/uptime.js`): key callables (401 without App Check = up), the error endpoint, the site's `/app/`, one Firestore read; mails `OPS_ALERT_EMAIL` after 2 failed runs and on recovery (`ops/alert.js` → `adapters/resend.js sendOps`) | CEO | Set `OPS_ALERT_EMAIL`, `SITE_URL`, Resend (RELEASE.md I) |
| OP-5 | Public status page | Missing | 12-release §12.8 "A simple public status page before launch." | Eng | A hosted status page fed by OP-4 |
| OP-6 | Backups and point-in-time recovery | Built, untested live | `backupFirestore` daily 02:41 UTC (`functions/ops/backup.js`): export to `gs://<BACKUP_BUCKET>/daily/<date>`, counts in `ops/backups/runs/<date>`, exports older than 30 days removed (plus the bucket lifecycle rule). PITR still a CEO command | CEO | RELEASE.md H (bucket, roles, secret, PITR) |
| OP-7 | Restore drill | Built, untested live | `tools/release/restore-drill.js` (scratch database `restore-drill-*`, never `(default)`; compares counts with the backup's; times it) and [runbooks/data-restore.md](runbooks/data-restore.md). Never run against a real backup | CEO + Eng | First drill on staging after H; write the time in the runbook |
| OP-8 | Cost alerts and budget caps (Firebase, AI) | Built, untested live | Per-person day cap `AI_CAPS.costUsdDay` added to the month cap; global cap on our key (`functions/ops/spend.js`): sharded spend counter on every call (`ai/anthropic.js`), kill switch and the DEGRADE ladder set automatically and cleared only if set automatically; `spendWatch` mails. Firestore anomaly: hourly `usageWatch` (Monitoring API) and two alert policies in `tools/ops/monitoring/`. Not done: Google Cloud budget and Anthropic limit (CEO) | CEO | RELEASE.md I steps 1–4 |
| OP-9 | Rate limits | Built, untested live | `functions/lib/limit.js`, per-function `rate` groups, burst limits (`plans.js` BURST, LIMITS) | Eng | Load test on staging |
| OP-10 | Abuse and spam protection | Built, untested live | `reportItem`, `blockUser` (`functions/data-rights/safety.js`); helper and share links are signed and rate-limited. No sign-up abuse control beyond Firebase's own (no trial-farm check, no install registry) | Eng | Firebase Auth sign-up quota per IP; watch trial starts per day |
| OP-11 | App Check enforced | Missing | Callables enforce it (`enforceAppCheck: true`, `functions/index.js`), but `APP_CHECK_SITE_KEY = ''` (`app/config.js:18`), so every callable answers `appcheck.required` today. Firestore, Storage and Auth enforcement must stay off while the old Hub shares the project (RELEASE.md A3) | CEO + Eng | CEO registers reCAPTCHA Enterprise; Eng sets the site key. Firestore enforcement after the old Hub is retired (RELEASE.md F) |
| OP-12 | Functions and rules deployed, secrets set | Missing | RELEASE.md A3 written and emulator-tested; "Not tested: anything against the real project" (RELEASE.md, last section). `RELEASED = []` (`app/config.js:14`) | CEO | Run RELEASE.md A0–A4 on the CEO's Mac |
| OP-13 | `LOG_SALT` set in production | Missing | `functions/lib/log.js` (user codes in logs) and `functions/lib/limit.js` `ipKey` (every `ipLimits/` key, sign-up included) use it as their HMAC key. Without it they fall back to unkeyed hashes; in production that is never silent: each function instance logs a WARNING `config.logSaltMissing` at startup (`limit.js` `warnIfNoSalt`, tested in `functions/test/accounts-ip.test.js`). No deploy step sets it yet | CEO + Eng | Eng adds `LOG_SALT` to the functions' deploy (a Secret Manager secret or the release environment; never in the public repo); the CEO creates 32+ random characters for it once; after the deploy, Cloud Logging shows no `config.logSaltMissing` |

## 5. Support

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| SU-1 | Help centre | Built, untested live | `app/help/` (index, getting started, sharing and access levels, privacy, billing, each app's basics, contact), written by `tools/release/help-pages.js`, door CSP, kit tokens, in the release build; not yet linked from Settings | Eng + CEO | Link it from Settings and the landing page; lawyer links in privacy/billing (comments in the pages) |
| SU-2 | Contact and support email | Missing (CEO) | Placeholders `support@`, `privacy@`, `security@wrenna.example` in one place (`tools/release/help-pages.js`); the production deploy refuses to run while they remain | CEO | RELEASE.md K |
| SU-3 | In-app feedback | Missing | Nothing in `features/` (`reportItem` is for abuse) | Eng | "Send feedback" in Settings that opens mail with the version filled in |
| SU-4 | Incident runbooks (breach 72 h / 60 days, key leak, bad release, cost spike, restore) | Built, untested live | [runbooks/](runbooks/README.md): incident, outage, data restore, AI cost spike, security report. Not rehearsed | Eng + Lawyer | Rehearse on staging; lawyer writes the breach notice text |
| SU-5 | `security.txt` and a vulnerability disclosure page | Missing | SECURITY-PLAN §4.12 "Now"; no file | Eng | `/.well-known/security.txt` with a contact and a short safe-harbour page |

## 6. Product

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| PR-1 | Onboarding (sign up, choose apps, about you, invite partner, install, notifications) | Missing | BOARD T-502 "To do (mockup first)"; Diet has its own setup (`features/diet/setup.js`) | Eng + CEO | Mockup that folds in LG-5, LG-6 and W1 |
| PR-2 | Empty, loading and error states | Missing (per app) | Tracked app by app under A1–A17; error copy from server codes exists (`doors/signin.js`, `features/` toasts) | Eng | No extra row of work beyond A1–A17 |
| PR-3 | Welcome email | Missing | Only the export template exists (`functions/adapters/resend.js` TEMPLATES) | Eng | Add `welcome` after AC-1 |
| PR-4 | Receipt emails | Built, untested live | Paddle sends receipts as merchant of record | CEO | Brand the Paddle receipts (logo, support address) |
| PR-5 | Plan emails (trial ending, renewal, cancel confirmation, payment failed) | Missing | No templates; see LG-18 | Eng | Templates in `resend.js`, sent by the entitlement sweep |
| PR-6 | Sender domain with SPF, DKIM and DMARC | Missing | `MAIL_FROM` unset ("Home Hub <hello@your-verified-domain>", `resend.js:5`); Firebase Auth emails use Firebase's default sender | CEO | After LG-21: verify the domain in Resend and in Firebase Auth templates; add SPF, DKIM, DMARC records |
| PR-7 | Notification permission prompt | Built, untested live | `engines/notify/permission.js`, `features/notify/device.js`; generic lock-screen text rule (LEG-009) | Eng | Ask in context (first reminder), never at first open; check on iPhone home-screen web app |
| PR-8 | Languages and localisation (worldwide) | Missing | DECISIONS OD-9 "English at launch, built for more languages", but there is no Locale engine or string table (`engines/` has none; strings are inline). `lang="en"` | CEO + Eng | CEO confirms English-only at launch and which countries (that also shrinks LG-8, LG-16) |
| PR-9 | Currencies | Built, untested live | One currency per household in Budget (`engines/budget/core.js:19`); Paddle shows local prices | Eng | Check non-USD formatting in Budget at 390 px |
| PR-10 | Time zones | Built, untested live | `engines/time/civil.js`, `functions/push/tz.js` with tests | Eng | Covered |
| PR-11 | Offline | Built, untested live | Per app in A11 | Eng | Covered by A11 |
| PR-12 | Old brand name in the product | Built | Every user-facing string in `features/`, `engines/`, `native/ios` and `functions/` reads `BRAND.name` (`core/brand.js`; server copy `functions/config/brand.js`, compared by a test); a test fails on "Home Hub" in any user-facing string (`tools/release/launch-ops.test.js`) | Eng | — |

## 7. Marketing

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| MK-1 | Landing page | Missing | A design mockup only: `design/landing.html` (price "$X", links to `#`, `#contact`, `#health-data`) | Eng + CEO | Finish it with real links to the terms, privacy policy, health-data page, help and sign-up; host on the domain |
| MK-2 | SEO metadata | Missing | `design/landing.html` has a `description`; no canonical URL, `robots.txt` or `sitemap.xml` | Eng | Add them with MK-1 |
| MK-3 | Social preview images (Open Graph, Twitter) | Missing | No `og:` or `twitter:` tags in `design/landing.html` or `app/index.html` | Eng | One 1200×630 image and the tags |
| MK-4 | App Store metadata | Missing | Not needed for the web launch; `docs/product/app-store-readiness.md` covers it later | — | After the iPhone app |
| MK-5 | Analytics that respect privacy | Missing | 12-release §12.8: "counts by feature name only… no third-party analytics script". No code. (The approved "insights" are in-app user analytics, `engines/insights/`, not product analytics) | Eng | Counts through the same endpoint as OP-3; no IDs, no third party |

## 8. Security

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| SC-1 | Independent pen test | Missing | SECURITY-PLAN §4.12 "Before public launch" ($8k–25k estimate) | CEO | Book it for the release candidate on staging |
| SC-2 | Rules review (this audit's code read, not a pen test) | Missing | Findings: (1) the old-Hub rule allows any signed-in account unlimited, unvalidated writes under ten names in its own tree (`firestore.rules:261-266`): once sign-up is public this skips every bundle and size check and is a cost risk; (2) the rules tests ran on GitHub's emulator (RELEASE.md, "How this was tested") but are not deployed; STATUS.md still lists K-1 as never run | Eng | Limit `legacyTop` to the owners' accounts (a custom claim set by `owner-setup.js`) before AC-3; update STATUS K-1 |
| SC-3 | Functions review | Missing | Findings: Kroger not bundle-gated (BL-9); no token revocation callable (AC-7); export and deletion blocked for unverified users (LG-13, LG-14); webhook signatures checked (`paddle.js` `verifySignature`, Apple JWS, Google identity); log-scrub marker tests exist (`functions/test/ai.test.js`, `core.test.js`) | Eng | Fix the three findings, then the pen test |
| SC-4 | Dependency audit | Built, untested live | `firebase-admin` 14.7.0 and `firebase-functions` 7.4.1 (7.3+ is the first that accepts admin 14) in `functions/`; `npm audit --omit=dev`: 0 vulnerabilities (2026-12-22); all functions tests pass; `index.js` loads. Not run against the real SDK services. No Dependabot config (alerts only, RELEASE.md J) | Eng | Deploy to staging and smoke-test |
| SC-5 | CSP on the production pages | Built, untested live | Hosting sends `frame-ancestors 'none'` and X-Frame-Options DENY on every response, and each built page's own CSP as a header (OP-1). The old Hub pages stay on GitHub Pages without headers until retirement | Eng | Check the headers on staging (the deploy workflow's last step does) |
| SC-6 | Secret scanning | Missing (CEO) | `.github/workflows/codeql.yml` (JavaScript + workflows, security-extended, pinned). The new workflows pin every action to a commit SHA; `checks.yml` and `rules-check.yml` still use `@v4` tags (not touched) | CEO + Eng | CEO: RELEASE.md J (secret scanning, push protection); Eng: pin the two old workflows |
| SC-7 | Keys only on the server | Done | All provider keys are Secret Manager secrets (`functions/runtime/groups.js`); the client holds only the public Firebase config and (later) the reCAPTCHA site key; the user's own AI key is stored server-side (`functions/ai/byok.js`) | — | Re-check with SC-6 on the full history |
| SC-8 | Provider production approvals (Plaid, Kroger, TrueLayer, Strava, calendar OAuth verification) | Missing | Adapters say "built, not tested live" (e.g. `functions/adapters/plaid.js`); Google calendar scopes need Google's OAuth verification; Plaid production needs its security review | CEO | Launch with these off and turn them on one by one; start Google's OAuth verification early (weeks) |

## 9. Release

| # | Item | Status | Evidence | Who | Smallest next step |
|---|---|---|---|---|---|
| RL-1 | Staged rollout plan | Missing | RELEASE.md covers the two owners' per-app release (`RELEASED` list). No plan for the public: no invite list, no percentage rollout, no beta | CEO + Eng | Three steps: owners → 20–50 invited testers (an allow-list) → public, each with a go/no-go list |
| RL-2 | Feature flags | Built, untested live | Server flags in Firestore `config/flags` (kill switches, `adapters.*.enabled`) read by `functions/lib/entitled.js`; client door list in `app/config.js`. No per-user allow-list or share-of-users flag (12-release §12.6), no `minVersion` | Eng | Add an allow-list flag for RL-1 |
| RL-3 | Rollback | Built, untested live | RELEASE.md §C (door list), §D (rules), functions delete. Hosting rollback needs OP-1 (Firebase Hosting keeps releases; GitHub Pages does not) | Eng | Rehearse a rollback on staging |
| RL-4 | Release pipeline (PR → staging → tagged production with approval) | Built, untested live | `.github/workflows/deploy.yml`: manual dispatch only, tests + build first, OIDC (or an environment-secret key), per-environment variables, production approval in GitHub, live header check after deploy | CEO | RELEASE.md G steps 3–5 |

---

## Must have before public launch

1. **Company formed** and a **domain bought**, trademark search started (LG-21, LG-25).
2. **Terms, privacy policy, health-data page, refund policy** written by a lawyer and live (LG-1, LG-2, LG-3, LG-17), with a **processor list** (LG-11) and **DPAs**, including Anthropic's (LG-12).
3. **Age gate (18+), sign-up consent and W1**, before any data is stored (LG-5, LG-6, LG-7 sign-up part).
4. **Email verification** (AC-1), and **export and deletion working for unverified accounts** (LG-13, LG-14). Deletion also cancels the Paddle plan.
5. **Checkout with the auto-renew disclosure, prices, cancel button, trial-end and renewal messages** (BL-1, BL-2, BL-4, LG-18), on a verified Paddle account (BL-7).
6. **Entitlement gaps closed**: Kroger gated, calendar decided, and the old-Hub rule limited to the owners (BL-9, SC-2).
7. **Sign out everywhere** works (AC-7).
8. **Production hosting with headers** on the domain, a **staging project**, and a deploy pipeline (OP-1, OP-2, RL-4, SC-5).
9. **App Check site key set**, functions and rules deployed, secrets set (OP-11, OP-12).
10. **Backups, PITR and one restore drill** (OP-6, OP-7).
11. **Budget alerts and an AI spend limit** (OP-8).
12. **Error reporting and uptime alerts** (OP-3, OP-4).
13. **Support and privacy email addresses**, a small help centre, the breach runbook (SU-1, SU-2, SU-4).
14. **Mail sender domain with SPF, DKIM and DMARC** (PR-6).
15. **Third-party banners and the owners' personal data out of the public repo** (LG-22, LG-23); attributions and Open-Meteo's commercial terms (LG-24).
16. **Dependency upgrade, GitHub secret scanning, CodeQL**, then an **independent pen test** (SC-1, SC-4, SC-6).
17. **Landing page** with the legal links and real prices (MK-1).
18. **The brand name** in every user-facing string (PR-12).
19. **A staged rollout** through invited testers first (RL-1, RL-2).

## Can follow soon after

- Sign in with Apple and Google, passkeys, TOTP two-factor (AC-5, AC-6, AC-8). Bank linking needs two-factor, so keep it off until then.
- The per-person security log (LG-15), install registry and device limits (AC-7 second half).
- EU withdrawal button, DPIA and EU/UK representative (LG-19, LG-16), if the EU and UK are not in the first launch.
- More languages (PR-8); currencies and time zones are already handled.
- Status page, privacy-respecting product counts, feedback in the app (OP-5, MK-5, SU-3).
- The degrade ladder wired to real spend (OP-8 second half).
- SEO extras and social preview images (MK-2, MK-3); the App Store listing and store billing with the iPhone app (MK-4, BL-10).
- Accessibility statement (LG-20; needed within weeks under the EAA once EU users are served).
- Provider approvals one by one: Plaid, Kroger, calendars, health aggregators (SC-8).
- `security.txt` and a disclosure page (SU-5).

---

## 10. Launch platform build (2026-12-22): what changed

Built on fakes, stubs and the rules emulator (GitHub). **Not run against the real Firebase project, Paddle or Resend.**

| # | New status | What was built | Evidence |
|---|---|---|---|
| AC-1 | Built, untested live | Verification email at sign-up (`core/identity/firebase-adapters.js` `signUp`) and on request; "Check your inbox to finish setting up" banner with Send again / I've confirmed (new token) / hide (`doors/account.js`, mounted by `doors/door.js`); a call refused with `auth.emailUnverified` brings it back with the reason. Calls that must never wait on email no longer need it: export, deletion, cancel deletion, billing id, cancel portal, restore, leave/remove household, stop helper and skin links, report, block | `doors/account.test.js`, `functions/test/launch-account.test.js`, `tools/test/launch-platform.js` (GitHub PASS) |
| AC-2 | Built, untested live (2026-12-26) | Our own page for the email links (`doors/auth-action.js`: reset, confirm, change and undo of email), plain error words with no account enumeration (`core/identity/auth-errors.js`), 10-character passwords, change email and password with re-authentication (`doors/account.js`). Needs the console's action URL, enumeration protection and password policy (RELEASE-BROWSER step 13). Full answer: [ACCOUNTS.md](ACCOUNTS.md) | `core/identity/*.test.js`, `doors/account.test.js`, `tools/test/auth-action.js` |
| LG-13, LG-14 | Built, untested live | Export and deletion work unverified with a sign-in from the last 10 minutes (`lib/entitled.js` `recentIfUnverified`); an unverified export is not mailed, the link waits in the app | `launch-account.test.js` |
| LG-14 (Paddle) | Built, untested live | `runDeletion` cancels every Paddle plan that would bill again (`billing/paddle.js` `cancelForDeletion`, POST `/subscriptions/{id}/cancel`, `effective_from: immediately`) before anything is erased; if Paddle fails nothing is erased and the queue retries. `requestDeletion` now answers `webSubscription` / `storeSubscription` | Paddle stub tests in `launch-account.test.js` |
| LG-5 (part), LG-6 | Built, untested live | Sign-up asks for the date of birth and three unticked boxes (terms + privacy, W1, C1) with links; under 18 (so under 13) no account is made, this tab stops offering sign-up; `completeSignup` re-checks and writes `users/{uid}.ageBand` (the field `ai/door.js` reads) and birth year only, consents with version in `account/consent` | `core/identity/identity.test.js`, `launch-account.test.js`, `tools/test/launch-platform.js` |
| AC-7 | Built, untested live | `revokeSessions` callable (Admin `revokeRefreshTokens`), wired as `revokeEverywhere` in `doors/backends.js`; `identity.signOutEverywhere()`; Account rows in `doors/account.js` `accountBlock`/`accountAct`. **Not yet in the Account sheet** (`features/today/settings-account.js`, Today builder). ID tokens already issued keep working with Firestore for up to an hour | `doors/backends.test.js`, `launch-account.test.js` |
| BL-9 | Built, untested live | Kroger and `groceryRecipe` need Home, Strava needs Body, `notifyMember` any paid plan; free lookups capped per account and per IP; own-key AI verified and rate limited; Calendar free fixed in ENTITLEMENTS; every callable audited (ENTITLEMENTS §5.3) | `launch-account.test.js`, `grocery-kroger.test.js` |
| LG-6 (raw SDK) | Built, untested live | `signupTicket` before the account, Identity Platform blocking function `beforeUserCreated` refuses an account without one, `onUserCreated` applies it. Deployed only with `IDENTITY_PLATFORM=on` after the CEO upgrade (RELEASE.md K2) | `launch-account.test.js` |
| SC-2 (1) | Built, emulator-tested | Old-Hub folders: writes only for uids in `config/legacyHub.owners` (server-held, `functions/scripts/legacy-owners.js`), depth 2 or 4, ≤1000 fields, `json` ≤900,000 chars. RELEASE.md A3 step 2 now writes the list first | `test/rules/legacy-owners.test.js` + `legacy.test.js`: 229/229 on the emulator |
| LG-1/2/4/17/18/20 (drafts) | Draft | `app/legal/` terms, privacy, health disclaimer, refunds and auto-renewal, cookies, accessibility, each marked "DRAFT — for lawyer review", linked from sign-in | `tools/test/launch-platform.js` (390, 1440, Larger text) |
| LG-11 | Draft | `docs/THIRD-PARTY.md` §0 processor list | — |
| AC-6 | Missing (by plan) | Bank linking stays off: `bankStatus` answers `enabled:false, offReason:'twoStepNotReady'` with a plain message until `config/flags.bankLinking` | `functions/test/bank-status.test.js` |

### What two-step sign-in (TOTP) needs before bank linking can open

1. **Identity Platform**: upgrade the Firebase project's Authentication to Identity Platform (CEO; per-user pricing above the free tier) and turn on TOTP multi-factor in the console.
2. **Verified email first**: Firebase allows a second factor only on a verified account (AC-1 is now built).
3. **Enrolment screen** in Settings → Account: `multiFactor(user).getSession()`, `TotpMultiFactorGenerator.generateSecret`, show the QR code and the key, confirm with a 6-digit code, `enroll`; list and remove factors. Needs a fresh sign-in (`auth/requires-recent-login`).
4. **Sign-in step**: catch `auth/multi-factor-auth-required`, `getMultiFactorResolver`, ask for the code, `resolveSignIn` (in `doors/signin.js`).
5. **Recovery**: what happens when the phone is lost (recovery codes are not offered by Firebase TOTP; a support process or a second factor), written into the help pages.
6. **Server**: already checks `firebase.sign_in_second_factor` for bank calls (`lib/entitled.js` `mfa`); then set `config/flags.bankLinking = true`.
7. Tests on the Auth emulator (it supports TOTP), then Plaid's production review (SC-8).

---

## 11. Launch ops (2026-12-23): code-side gaps closed

Built and tested on fakes, a local release build and GitHub runners. **Not run against the real project or a live site** (no deploy was made).

| # | New status | What was built | Evidence |
|---|---|---|---|
| PR-2 (error pages) | Built, untested live | 404, 500 and offline pages for the site and the app, one source (`tools/release/error-pages.js`): the wren, one heading, a way back, no hint line. Hosting serves `site/404.html` (status 404) for every missing path; the site's own small worker (`site/site-sw.js`, registered by the landing after load) answers a failed site navigation with `offline.html` or `500.html`; `app/sw.js` redirects a 404 / 5xx / no-page navigation to `app/404.html`, `app/500.html`, `app/offline.html`; an unknown `#route` shows the shell's "doesn't exist" screen (`features/not-found.js`, route `notfound`), an unknown `#app-page` goes to that app's home. Error pages, door pages and `/admin/` send `X-Robots-Tag: noindex` | `tools/release/error-pages.test.js`, `app/sw.test.js`, `core/router/router.test.js`, `features/not-found.test.js`; screenshots 390/1440 of all 8 states |
| MK-2, MK-3 | Built | JSON-LD on the landing (Organization, WebSite, SoftwareApplication, FAQPage from the faq section; `tools/landing/structured-data.mjs`); help pages get description, canonical and Open Graph; the sitemap lists only indexable pages (the legal drafts say noindex, so they are out until signed off); robots.txt also keeps `/admin/` out. No price in the JSON-LD until BL-2 | `tools/landing/structured-data.test.mjs` (schema.org shapes, every public page) |
| SC (dependencies) | Built | `.github/dependabot.yml` (npm `/`, `/functions`, GitHub Actions; Firebase SDK majors by hand); `checks.yml` job `audit`: `npm audit --omit=dev --audit-level=high` for both. Today: 0 findings in both | `npm audit` runs |
| RL (smoke) | Built, untested live | After every deploy (`deploy.yml`) and every applied release or rollback run (`release.yml`): `door-probe.js --live` and `live-probe.js` (`--hosting` for the release build) against `LIVE_URL` (deploy: `LIVE_URL` or `SITE_URL`); a failure opens a GitHub issue with the failed checks. `deploy.yml` takes a `ref` input: redeploying the last good commit is the GitHub rollback; [runbooks/outage.md](runbooks/outage.md) lists every rollback path | `tools/release/door-live.test.js` |
| OP-8 (AI tokens) | Built | Input budget per task (`functions/ai/budget.js`): estimate, trim lists oldest first then long text, never send over the cap (repair turns included), photos never dropped: too big = rules version, no charge. Cache: both system blocks marked; reads and writes logged (`tokensCached`, `tokensCacheWrite`); the shared prefix is past the 512-token minimum of Haiku 5.5 / Sonnet 5.5, but the tool schema comes first in the cached prefix, so the cache is per task, not shared across tasks. Evals: 78 cases (every task, 14 prompt-injection cases in notes, recipe text, email bodies and calendar titles); `functions/scripts/ai-evals.js` exits 1 on any injection success. Fallback to the rules on 5xx, 429, timeout confirmed | `functions/test/ai-budget.test.js`, `ai-evals.test.js`, `ai.test.js` |
| MK-5 | Built, untested live | Screen counts by name only (`open.<route>`), `POST /api/feature-count` → `featureCount` (`functions/ops/feature-count.js`) → `featureStats/{day}_{shard}`; no id, IP, time or cookie; names from the route table only. Off: the person's switch (Settings › Privacy rows in `features/privacy/rows.js`), GPC / Do Not Track, the demo, GitHub Pages; ours: flag `killSwitch.featureCounts`. Admin Health page: "Screens opened, last 30 days" | `core/usage/counts.test.js`, `functions/test/feature-count.test.js`, `test/rules/landing.test.js` |
| SC (logs) | Built | One helper (`functions/lib/log.js`): debug/info/warn/error with `LOG_LEVEL`, a request id `rid` on every line of a call (and the Cloud trace), no uid (a salted `user` hash only when `LOG_SALT` is set), emails, links and uid-shaped values dropped from messages and fields | `functions/test/log.test.js` |
| LG-4 | Draft, off | The "essential cookies only" notice (`features/privacy/cookie-notice.js`, `COOKIE_NOTICE = false`), its Settings › Privacy row, and the text on `app/legal/cookies.html` (plus the counts paragraph there and in the privacy draft) | `features/privacy/privacy.test.js` |
| Images | Built | Every image in `site/` and `app/` is SVG (the Open Graph card stays PNG for other sites' crawlers); width and height everywhere; below-the-first-screen images lazy | `tools/release/images.test.js` |

Still open: wiring `PRIVACY_GROUP` into Settings v2's Privacy page (`features/settings/whole.js`, in progress by its owner); setting `LOG_SALT`; `LIVE_URL`/`SITE_URL` per environment; a live `ai-evals.js --live` run on staging.
