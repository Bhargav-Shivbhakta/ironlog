# Entitlements: who may use what, decided on our server

Security lead, 2026-12-17. Draft for review. Nothing here is built or deployed.
Requirement: CEO, 2026-12-17 ([ceo-requests](../product/ceo-requests-2026-12-17.md), "Security and how we earn").
Companion: [SECURITY-PLAN.md](SECURITY-PLAN.md). Builds on [architecture page 11](../architecture/11-billing-locale-a11y.md),
[page 8](../architecture/08-server.md), [sharing-model.md](../product/sharing-model.md) and the draft [`firestore.rules`](../../firestore.rules).
This page replaces the plan names in page 11 (`free`, `plus`, `household`) with bundles. Page 11 and T-509 must be updated to match (not done here).
This file is public. It names designs, never keys, ids or personal data.

## 1. The rule in one line

**A paid feature works only when our server has a record of a paid subscription for that account, bought through
web checkout (Paddle), the App Store or Google Play.** The app never decides. A cracked or modified app can show any
screen it likes, but every paid write, sync, AI answer, health import, bank link and receipt read is refused by the
server, so the copy gets the free tier and nothing more.

## 2. Bundles

The CEO named four bundles: Body, Home, Day, Everything. Today stays free (DECISIONS 2026-12-13).
**The app list per bundle below matches the CEO cost model (10 million users sheet, 2026-12-17); still to be confirmed by the CEO.** Checklists is retired (DECISIONS). It lives in one server config file,
so changing it is configuration, not a release.

| Bundle | Apps (proposal) | Paid server features it unlocks |
|---|---|---|
| Free | Today, Clock, Calendar (DECISIONS: Clock and Calendar are free), plus the "basic version" of each cross-app link (DECISIONS: a simple list inside Diet, and so on) | Sign-in, sync of free kinds, export, delete. No AI |
| **Body** | Training, Diet, Water, Skin, Pledge | Their sync, their AI tasks, health import (Shortcut bridge, cloud sign-ins, health aggregator) |
| **Day** | To-Do (with Up next), Schedule, Clock focus extras | Their sync, their AI tasks |
| **Home** | Grocery (with Cook), Budget, Chores, Notes and lists | Their sync, their AI tasks, bank link, receipt reading |
| **Everything** | All of the above | All of the above, plus sharing the plan with the household (section 7) |

Each data kind is one of three classes. The class list is generated from one catalogue (`functions/lib/catalog.js`,
to write) into both the rules and the functions, so they can't drift.

| Class | Meaning | Example (proposal) |
|---|---|---|
| `free` | Anyone signed in may write | Today layout, settings, `tasks` without paid fields |
| `basic` | Free to write, but some **fields** need the bundle | `tasks.repeat` (Day), `lists` with more than one list per screen is a UI limit only |
| `paid` | Writing needs the bundle | `workouts`, `diary`, `routines`, `transactions`, `chores` |

Reading **your own** data is never gated. Data belongs to the person: a lapsed or free account can always see,
export and delete everything it ever stored (GDPR access and portability; App Store 5.1.1(v)). The free tier is
"read, export and delete everything; add new records only in free kinds".

## 3. One source of truth

```
Paddle webhook ─────────┐
App Store Server        │     functions/billing/*  (verify signature, store event, apply by event time)
  Notifications V2 ─────┼──►  entitlements/{uid}   (server-only; no client rule at all)
Google Play RTDN ───────┤          │
  (Pub/Sub)             │          ├──► Auth custom claim `ent` (short expiry per bundle)
Daily reconcile sweep ──┘          ├──► users/{uid}/account/entitlement (read-only copy for the UI)
                                   ├──► households/{hid}.ent (for shared household records)
                                   └──► circles/{cid}.ent   (for circle spaces)
```

### 3.1 Records

| Path | Who reads | Who writes | Holds |
|---|---|---|---|
| `entitlements/{uid}` | Cloud Functions; Firestore rules through `get()` (rules may read a document the client can't) | billing functions only | Per bundle: `status`, `expiresAt`, `graceUntil`, `source` (`paddle`, `apple`, `google`, `household`, `owner`, `trial`), `store`, `productId`, a link id, `eventTime`. Plus `effective` (the computed bundles and their end times), `v`, `updatedAt` |
| `billingEvents/{provider}_{eventId}` | functions | functions | Event id, type, event time, outcome. **No card data, no names, no emails.** Kept 400 days, then TTL |
| `billingLinks/{provider}_{linkId}` | functions | functions | Maps a Paddle customer, an Apple `originalTransactionId` or a Google `purchaseToken` to exactly one uid |
| `users/{uid}/account/entitlement` | the person | functions | A copy for showing ("Body, renews 3 Feb"). **Never a gate.** Already read-only in the draft rules (`account` is a special kind) |

Link ids sent to stores are **random per account**, not the uid: Apple `appAccountToken` (a UUID we create), Google
`obfuscatedExternalAccountId` (a random id), Paddle `custom_data.billingId`. The mapping stays on our server.

### 3.2 Per provider

| Provider | We trust | We verify | Notes |
|---|---|---|---|
| **Paddle** (web, merchant of record, OD-3) | Signed webhooks only | `Paddle-Signature` HMAC with the webhook secret from Secret Manager; time stamp within 5 seconds (Paddle's documented tolerance; retries are re-signed); event id not seen; then re-read the subscription from Paddle's API before granting | Checkout opened with `billingId`. Refund and chargeback events end the bundle at once |
| **Apple** (App Store, StoreKit 2) | App Store Server Notifications V2 (signed JWS) and the App Store Server API | JWS chain up to Apple's root certificate (Apple's server library); bundle id and environment match; `appAccountToken` maps to a uid | The app sends the StoreKit 2 signed transaction after purchase to `refreshEntitlement`; the server re-checks it with the Server API. Never trust the app's "purchase succeeded" alone |
| **Google** (Play Billing) | Real-time developer notifications (Pub/Sub, push with an OIDC identity) and the Play Developer API (`purchases.subscriptionsv2.get`) | Pub/Sub push identity; then always fetch the purchase from the API; package name matches; `obfuscatedExternalAccountId` maps to a uid | **Acknowledge** each new purchase from the server after it is verified (Play refunds unacknowledged purchases after 3 days, check). Voided purchases (refunds) end the bundle |

Rules shared by all three: idempotent (event id stored first, a repeat is acknowledged and ignored); applied by the
provider's event time, so a late "renewed" can't undo a newer "refunded"; on a write failure answer an error so the
provider retries; the daily sweep re-reads every non-free account due in the next 2 days or changed in the last day
and fixes drift.

### 3.3 RevenueCat: an option, not the start

| | Build it ourselves (recommended now) | RevenueCat |
|---|---|---|
| What it does | Our three webhook handlers + sweep, about 1,000 lines with tests | One SDK and one webhook; it talks to Apple and Google for us; dashboards, paywall tests |
| Cost | Our time; runs in the emulator for free | Free up to $2.5k monthly tracked revenue, then 1 % of tracked revenue ([pricing page](https://www.revenuecat.com/pricing.md), read 2026-12-17). Example: $50k a month → about $475 a month |
| Paddle | Native | Not named on its pricing page; it lists Stripe and "any other payment provider you integrate". **Check** before choosing |
| Security | We hold every verification step | Still need our own webhook check and our own `entitlements/{uid}`: RevenueCat becomes one more signed source, not the gate |
| Data | Only stores see purchases | One more processor to list in the privacy policy |

Recommendation: build our own now (free, in the emulator, and Paddle-first). Re-decide when the iPhone and Android
apps start, if the store work is larger than planned. Either way `entitlements/{uid}` stays the single gate.

## 4. Custom claims: fast checks with short life

Rules can't call a payment provider, and reading `entitlements/{uid}` on every write costs one read each. So the
billing functions also write a small claim on the Firebase Auth user:

```
ent: { b: 1767225600, d: 0, h: 1767225600 }   // per bundle: end time in seconds since 1970 (0 = none). Everything = all three set.
ev:  42                                         // entitlement version, for logs and support
```

- Claims ride in the Firebase ID token, which Google signs and which lasts **1 hour**. The client can't change them.
- Each bundle carries its **own end time**: rules compare it with `request.time`, so a claim stops working at period
  end even if the token is still fresh. The end time used is the paid period end plus any grace (section 6), capped at
  **7 days ahead** of now, and the sweep extends it. So a stolen or stale token never unlocks more than a week.
- After a change, the function sets the claim and writes `account/entitlement`; the genuine app sees that and refreshes
  its token. A modified app that refuses to refresh keeps an old token for at most 1 hour, then must refresh to stay
  signed in, and gets the new claim.
- **Refunds and fraud:** the claim can lag by up to 1 hour in rules. Functions (AI, health, bank, receipts) always read
  `entitlements/{uid}`, so they stop at once. Where an hour matters for Firestore writes, the rule also checks
  `entitlements/{uid}` (one extra read) for the `revoked` flag on high-value kinds only. Default: accept the 1-hour lag.
- Size: claims must stay under 1,000 bytes in total (Firebase limit, check). `ent` + `ev` + the household id claim
  (DR-6) is under 120 bytes.

## 5. Where each check happens

### 5.1 Firestore rules (sync)

**Applied** (security review 2026-12-18 M5) in [`firestore.rules`](../../firestore.rules), section "paid plans". The bundle lists sit between
`// catalog:begin` and `// catalog:end`, printed by `node functions/lib/catalog.js`; `functions/test/core.test.js` fails if the two differ.

- `create` and `update` of `users/{uid}/{kind}/{id}`: `&& paidWriteOk(uid, kind)`. Your own write uses your `ent` claim; a partner's
  or grantee's write uses the DATA OWNER's `entitlements/{uid}.effective` (a coach or buddy needs no plan of their own).
- **Not** on `read` or `delete`. Own data can always be read, exported and deleted.
- `basic` kinds (`PAID_FIELDS`, today `tasks`) are free unless a paid field holds a value (`repeat`, `reminderRule` need Day). Tasks always
  carry `repeat: null`, so the check is by value, not by key.
- Household records: `householdPaidOk(hid, kind)` reads `households/{hid}.ent` (the payer's end times, written by `syncHousehold`).
- Circles: a circle write follows the WRITER's own claim for that kind (CEO 2026-12-18), `circlePaidOk(kind)`; no extra read.
- Free (CEO bundles 2026-12-18): Today, Clock (alarms, basic focus sessions) and Calendar (events, occasions). Notes and lists are Home.
- Rule-call budget: one more `get` per partner or grantee write (about 6 of 10 per document). The emulator run (T-115)
  must confirm.
- `entitlements/*` and `billing/*` have no rule, so no client can read or write them. A test proves it.

### 5.2 Cloud Functions (every paid call)

One shared guard, `functions/lib/entitled.js`, runs first in every paid function:

```
requireEntitled(req, bundle):
  1 App Check token valid (enforced on the function; limited-use token for AI and bank calls, see SECURITY-PLAN 3.2)
  2 ID token valid and not revoked (verifyIdToken with checkRevoked)
  3 email verified
  4 read entitlements/{uid} (never the claim, never the request body)
  5 bundle effective now, or for a shared space the space owner's bundle
  6 kill switch for that feature off; per-account quota not used up (SECURITY-PLAN 3.5)
  else: 'permission-denied' with a reason code the app turns into a calm message
```

| Call | Bundle | Extra |
|---|---|---|
| `ai` (each task) | the task's app's bundle | Caps per bundle (page 10); Free = 0 |
| Health aggregator sign-in and webhooks (Garmin, Oura, …, or a paid aggregator) | Body | Webhook data for a non-entitled uid is dropped and the link is paused, so we pay nothing for it |
| Apple Shortcut health bridge (HTTPS) | Body | Per-person ingest token (SECURITY-PLAN 3.6) |
| Bank link (token exchange, refresh) | Home | Link paused on lapse (aggregators charge per linked account) |
| Receipt reading | Home | Size and count caps |
| Calendar import and sharing (`calendarSync`, `calendarShare`) | none (free) | Calendar is free (DECISIONS 2026-12-15 "Clock and Calendar are free with Today"; CEO bundles 2026-12-18). Signed in, verified email, rate limit |
| Kroger cart (`krogerConnect`, `krogerStores`, `krogerMatch`, `krogerAdd`, `krogerOffers`) | Home | Grocery is Home (launch fix 2026-12-22, `functions/grocery-kroger.js` guard). `krogerStatus` (answers `entitled`) and `krogerDisconnect` stay open to every signed-in account |
| Push of repeat reminders | The bundle of the reminder's door (`functions/lib/catalog.js` `DOOR_BUNDLE`) | Today, Clock (alarms, including repeat alarm pushes) and Calendar are free (CEO bundles 2026-12-18) |
| Clock focus extras | Day | Checked in the app and by the server that serves them; basic `focusSessions` sync is free |
| Export, deletion, sign-out everywhere, support | none | Always free; never blocked by a lapsed plan, and never by an unverified email (export and deletion then need a sign-in in the last 10 minutes; the export link is not mailed) |

### 5.3 Audit of every callable (launch review 2026-12-22, BL-9)

Read from `functions/index.js` and each module's guard. "Verified" = needs a verified email. Webhooks and public pages check their own signature or token and are not listed.

| Callable(s) | Plan checked on the server | Verified | Finding |
|---|---|---|---|
| `aiRun`, `receiptRead` | the task's bundle (`ai/door.js` `allowed`), or the person's own key | yes | OK. With their own key (BYOK): verified email, 5 a minute and 300 a day (`aiOwnDay`), no plan (DECISIONS 2026-12-16) |
| `voiceTranscribe` | any paid bundle | yes | OK |
| `byokSave`, `byokTest`, `byokToggle` on / `byokRemove`, `byokToggle` off | none | yes + `byok` rate / no | Fixed 2026-12-22. The key is AES-256-GCM encrypted in `userSecrets/{uid}` (no client rule), never returned or logged; the app sees `account/byok` {has, last4, status} only (test in `launch-account.test.js`) |
| `startTrial` | none (once per account) | yes | OK: the verified email is the anti-farming step |
| `billingId`, `billingPortal`, `appleRefresh`, `googleRefresh` | none | **no** (changed) | Buying, cancelling and restoring never wait on email |
| `bankStatus`, `bankSyncNow`, `bankUnlink` / `bankLinkToken`, `bankExchange`, `bankAuthLink`, `bankAuthExchange` | Home / Home + second factor | yes | OK. Linking is OFF at launch: `bankStatus` answers `enabled:false, offReason:'twoStepNotReady'` until `config/flags.bankLinking` is true |
| `healthWidget` | Body | yes | OK |
| `healthTokenCreate` / `healthTokenRevoke`, `healthTokenList` | none (Body is checked on every ingest call) | yes / no | Minor: a free account can make a token that then ingests nothing |
| `foodSearch`, `foodBarcode`, `mapsRoute`, `mapsGeocode`, `weatherForecast` | none (free, lead 2026-12-22) | no | Fixed: per account a minute limit and a daily cap, per caller IP a minute and a daily limit (`lib/limit.js` `lookup`, `config/plans.js` LOOKUP_CAPS; the IP is kept only as a daily hash in `ipLimits`, TTL 2 days) |
| `dietStatus`, `groceryStatus` | none | no | OK (switch status only) |
| `groceryRecipe` | **Home** (fixed 2026-12-22) | yes | Fixed |
| `krogerConnect`, `krogerStores`, `krogerMatch`, `krogerAdd`, `krogerOffers` | **Home** (fixed 2026-12-22) | yes | Fixed; test `functions/test/grocery-kroger.test.js` |
| `krogerStatus`, `krogerDisconnect` | none | yes / no | OK (a lapsed plan can always remove its link) |
| `calendarSync`, `calendarShare` | none | yes | OK: Calendar is free (this page §2 and DECISIONS) |
| `storagePut`, `storageGet`, `storageDrop`, `choreProofPut`, `choreProofDrop` | Home or Body by area / none for get and drop | yes | OK |
| `choreHelperCreate` / `choreHelperRevoke` | Home / none | yes / **no** (changed) | OK. Helper links need no account, are read-only, end after at most 90 days, at most 60 chores and 10 live links per household, and can be stopped |
| `skinShareCreate` / `skinShareRevoke`, `skinShareOpens` | Body / none | yes / no (revoke changed) | OK |
| `notifyMember` | any paid bundle (fixed 2026-12-22) | yes | Fixed |
| Household (`createHousehold`, `createInvite`, `joinHousehold`, …) and circles (`createCircle`, …) | none (sharing is free) | yes; `leaveHousehold`, `removeMember` **no** (changed) | OK. The Everything household grant is in §7 |
| `reportItem`, `blockUser`, `unblockUser` | none | **no** (changed) | Safety never waits on email |
| `requestExport`, `requestDeletion`, `cancelDeletion` | none | **no** (changed; fresh sign-in for unverified) | Fixed (LG-13, LG-14) |
| `completeSignup`, `setConsent`, `revokeSessions`, `signupTicket` (new) | none | no (`signupTicket`: no sign-in, App Check, 20 an hour per IP) | New 2026-12-22 (`functions/account/account.js`); `beforeUserCreated` blocking function when Identity Platform is on (RELEASE.md K2) |
| `stravaConnect`, `stravaExchange`, `stravaDays` / `stakeStatus`, `stakeArm`, `stakeCancel` | **Body** (fixed 2026-12-22) / none | yes | Stakes stay off behind three locks (flag `adapters.stripe.enabled`, `STRIPE_SECRET_KEY`, `liveApproved` for a live key): no money moves until the CEO approves; test in `launch-account.test.js` |
| `adapterSelfTest`, `migrateR9` | admin claim | — | OK |

## 6. Life of a subscription

| Event | Effect on `effective` | Person sees |
|---|---|---|
| Trial starts (`startTrial`, once per account, verified email) | Bundle until trial end | "Trial: 9 days left" |
| Bought or renewed | Bundle until period end | Nothing new |
| Payment failed, store in billing grace | Still entitled until the store's grace ends (Apple and Google let us set grace length; check current options). Paddle: 7 days (page 11) | Gentle banner: "Update your payment" |
| Grace over, store "account hold" | Free tier | "Body is paused. Your data is safe" |
| Cancelled | Entitled to period end | "Ends 3 Feb" |
| Refund, chargeback, revoked | Free tier at once (functions) and within 1 hour (rules) | "Body ended. Your data is safe" |
| Plan change (Body → Everything) | New bundles at once; old end times kept if later | — |
| Same purchase seen on a second account (Apple restore or a shared Google account) | Not moved silently. The second account gets "This subscription belongs to another Home Hub account. Move it here?" after sign-in on the first account or email confirmation; one move per 30 days | Clear choice |

In every free-tier state: all data stays; nothing is deleted or hidden; read, export and delete keep working.

## 7. Household and family sharing

- **Everything covers the household** (2 people, page 8 limits). `joinHousehold` and the webhook write the partner's
  `entitlements/{partnerUid}` with `source: household, grantedBy: <payer uid>`. If the payer leaves, is removed or
  the plan ends, the partner returns to their own bundles at period end (page 11 rule). One payer can cover only one
  household and one partner at a time.
- Body, Day and Home cover only the payer's own data. Writes **into** the payer's space by a partner, coach or buddy
  follow the payer's plan (`ownerHas`), so a coach needs no plan (sharing-model open question 1, recommendation "no").
- **Apple Family Sharing and Google family features: off at launch.** Our household sharing works on every platform;
  turning on store family sharing creates a second path to entitlement (Apple marks it `FAMILY_SHARED`) and makes the
  device limit unclear. Re-decide after launch.

## 8. Offline grace

- The genuine app keeps a **signed entitlement**: a small token made by `refreshEntitlement`, signed by our server
  key (Ed25519, private key in Secret Manager, public key in the app), with `uid`, install id, bundles, end times and
  an expiry of **7 days**. The app checks the signature before showing paid screens offline.
- iPhone: StoreKit 2 can also confirm a current subscription on the device without the network.
- Offline writes go into the local queue as usual. When back online the server decides. If a write is refused
  (lapsed in the meantime), the record is **kept on the device**, marked "not synced", and the person can export it
  or sync it after renewing. Nothing is thrown away.
- Honest limit: a cracked app can skip the offline check and use paid **screens** on its own device, with its own
  local data. It gets no sync, no backup, no sharing, no AI, no health or bank import. That is a notebook, not the
  product. We do not try to stop it, because the only ways (remote kill, wiping data) would harm the person.

## 9. Tests that prove it (emulator, free)

Rules tests (`test/rules/entitlements.test.js`, to write; same harness as T-115):

1. **Modified client with paid flags flipped:** a signed-in user with no `ent` claim, whose local state says
   `plan: everything`, writes `users/A/workouts/x` → denied; writes `users/A/account/entitlement` → denied; writes
   `entitlements/A` → denied; reads `entitlements/A` → denied.
2. Claim with `b` in the past → `workouts` write denied; `b` in the future → allowed; `d` only → `workouts` denied.
3. Lapsed user: read and delete of own `workouts` allowed; create denied.
4. `basic` kind: `tasks` without `repeat` allowed with no claim; with `repeat` denied.
5. Partner and coach writes follow the owner's `entitlements` doc, not the writer's claim.
6. Household record write denied when `households/{hid}.ent.h` is past.
7. Circle write denied when `circles/{cid}.ent` is past.
8. No client access to `billing/*` in any form.

Function tests (`functions/billing/*.test.js`, emulator + recorded fixtures, no live store):

9. Paddle: bad signature → 401 and no write; old time stamp → 401; repeat event → ignored; refund → bundle ends;
   out-of-order events → newest wins.
10. Apple: JWS with a wrong chain, wrong bundle id or sandbox in production → rejected; `REFUND` → ends at once.
11. Google: Pub/Sub push without the right identity → rejected; purchase not found by the API → no grant; unacknowledged
    purchase is acknowledged once.
12. `requireEntitled`: no App Check → `unauthenticated`; App Check but no bundle → `permission-denied`; request body
    that claims `plan: everything` is ignored; revoked ID token → denied.
13. Claim end time is never more than 7 days ahead; the sweep extends it and removes it on lapse.
14. Same Apple `originalTransactionId` on a second uid → no silent move.
15. Offline token: wrong signature, other uid, other install id or expired → refused by the app's check.

## 10. Not verified

- Bundle contents are a proposal. The kind-to-bundle lists above are examples from today's draft rules.
- Store grace lengths, Google's 3-day acknowledge rule, the 1,000-byte claim limit and RevenueCat's Paddle support
  were not re-read today. Check each before building.
- The rule snippets have never run. The emulator could not be downloaded in this workspace (T-115).
