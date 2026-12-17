# Home Hub server (`functions/`)

Firebase Cloud Functions, 2nd gen, Node 22, plain CommonJS, no build step. Every outside service is a complete adapter written to the
provider's published docs (the URL is in each adapter's header), server-side only, keys from Secret Manager, behind a toggle that
is **off until a key exists**. **Nothing here has been run against a live service or a deployed project.**

## Run the tests

```
cd functions && npm install --ignore-scripts && node --test "test/*.test.js"
```

- **The Firestore emulator could not be downloaded in the build workspace** (storage.googleapis.com blocked). All tests run on an
  in-memory fake (`test/support/memdb.js`) that implements the Admin SDK subset the code uses (get/set/create/update/delete,
  where/orderBy/limit, collectionGroup, transactions, batch, recursiveDelete, `{__delete}` for FieldValue.delete). Same call shapes.
  `npm run test:emulator` is wired for a machine that has the emulator, but no emulator tests exist yet.
- Provider calls use scripted responses from the providers' published samples plus error cases (bad key, out of credit, rate limit,
  down, malformed) in `test/fixtures/`. Apple tests build a real certificate chain with the `openssl` CLI (skipped if it is missing).
- `index.js` is only load-checked (`test/index.test.js`: it exports every function; every queue maps to a task function; every secret
  read in code is declared). `runtime/ctx.js` (firebase-admin binding) is **not executed by any test**.

## Layout

| Folder | What |
|---|---|
| `lib/` | errors table, App Check/auth/entitlement guard (`entitled.js`), rate limits and quotas, idempotency, AES-GCM, schema check, http with retries, log scrubber, DI context |
| `config/plans.js` | bundles, grace days, AI caps and prices, rate limits, degrade ladder. Model ids and prices live here only |
| `billing/` | entitlements record + claims mirror, Paddle, Apple (App Store Server Notifications v2), Google Play RTDN |
| `ai/` | the AI door (13 tasks), prompts, safety, Anthropic client, bring-your-own-key, 14 quality cases in `cases/` (invented data) |
| `push/` | FCM HTTP v1, quiet hours, reminders (one Cloud Task per reminder), device registration |
| `adapters/` | Plaid, TrueLayer, Junction, Terra, health ingest token, Open Food Facts, FatSecret, Mapbox, Open-Meteo, receipts |
| `data-rights/` | export, account deletion, purge, report, block |
| `runtime/` | production wiring only: `ctx.js` (admin SDK), `groups.js` (memory, instances, secrets per group), `registry.js` |

## Status of every outside service: built, not tested live

| Adapter | Flag `config/flags.adapters.<name>.enabled` | Secrets | One-click live test (`adapterSelfTest`) |
|---|---|---|---|
| Anthropic (AI door) | none: on when the key exists | `ANTHROPIC_API_KEY`, `ENC_KEY_*` | `anthropic` (one ~8-token Haiku call) |
| Paddle | none: on when keys exist | `PADDLE_WEBHOOK_SECRET`, `PADDLE_API_KEY`, `PADDLE_ENV`, `PADDLE_PRICE_MAP` | `paddle` (reads event types; no money) |
| Apple, Google Play | none | `APPLE_*`, `GOOGLE_*` (see `runtime/groups.js`) | none: use the store sandbox (README of each file) |
| FCM | none | `FCM_PROJECT_ID` (+ service account) | `fcm` (gets a token, sends nothing) |
| Plaid | `plaid` (`env` sandbox/production) | `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_WEBHOOK_URL`, `ENC_KEY_1` | `plaid` (creates a link token) |
| TrueLayer | `truelayer` | `TL_CLIENT_ID`, `TL_CLIENT_SECRET`, `TL_REDIRECT_URI`, `ENC_KEY_1` | `truelayer` (builds an auth link; finish the sandbox login by hand once) |
| Junction / Terra | `junction` / `terra` (Junction wins if both are on) | `JUNCTION_*` / `TERRA_*` | `junction`, `terra` |
| Open Food Facts | `openfoodfacts` | `OFF_CONTACT` (a contact string for the User-Agent) | `openfoodfacts` |
| FatSecret | `fatsecret` | `FS_CLIENT_ID`, `FS_CLIENT_SECRET` | `fatsecret` |
| Mapbox | `mapbox` | `MAPBOX_TOKEN` | `mapbox` |
| Open-Meteo | `openmeteo` | optional `OPEN_METEO_API_KEY`, `OPEN_METEO_BASE` | `openmeteo` |

**Switch on:** `firebase functions:secrets:set NAME` for each secret (use the value `off` for services without a key yet; `off` and
empty count as not set), set the flag in the `config/flags` document, deploy. **Test:** sign in as an account whose token has
`admin: true` (set by hand with the Admin SDK, never from the app) and call `adapterSelfTest({adapter:'plaid'})` (or `'all'`).
It returns `{ok}` or `{ok:false, code}`.

**Not verified against the provider docs** (pages not retrievable while building; each is marked "confirm in live test" in the file header):
Plaid exchange/remove shapes, TrueLayer data-API shapes beyond the token endpoint, Terra signing page, FatSecret barcode URL,
Open Food Facts v2 reference, Mapbox error table, Google `subscriptionsv2` get path. Also **re-verify the Apple root fingerprint**
(`APPLE_ROOT_SHA256`, default Apple Root CA G3) at apple.com/certificateauthority. Paddle's webhook tolerance is the docs' 5 s
(`PADDLE_TOLERANCE_SEC`); ENTITLEMENTS.md says 5 minutes: decide. Open-Meteo's free API is non-commercial: a paid key is needed at launch.
FatSecret needs a static egress IP (Cloud NAT). I believe GoCardless closed new sign-ups, so TrueLayer was chosen: unverified.

## Server contract for client builders

Callables (App Check enforced, region `europe-west2`, errors arrive as `HttpsError` with `message` = code and
`details = {code, retry, fallback, retryAfterSec}`; the client shows its own text for each code). `*` = needs a bundle.

| Callable | Data in | Out |
|---|---|---|
| `aiRun` | `{task, input, requestId?}` | `{source:'ai'|'rules', result, reason?, fallback?}`: model-side trouble returns `source:'rules'`, never an error |
| `byokSave/Remove/Test/Toggle` | `{key}` / none / none / `{on}` | status in `users/{uid}/account/byok` (read-only to the app) |
| `receiptRead`* | `{image(base64), mime, currency?}` | `{merchant, date, total, lines[]}` (Home) |
| `startTrial`, `billingId`, `billingPortal`, `appleRefresh`, `googleRefresh` | none / none / none / `{signedTransaction}` / `{purchaseToken}` | trial end / `{billingId}` for checkout `custom_data` / `{url}` / refreshed entitlement |
| `registerPush`, `unregisterPush` | `{token, door, platform}` / `{token, door?}` | `{id, doors}` |
| `bankLinkToken`*, `bankExchange`*, `bankSyncNow`*, `bankUnlink`*, `bankAuthLink`*, `bankAuthExchange`* (Home) | provider shapes in the adapter headers | link token / item key / counts |
| `healthWidget`*, `healthTokenCreate/Revoke/List`* (Body) | `{providers?, redirect?}` / `{label}` | widget URL / token shown once |
| `foodSearch`, `foodBarcode`, `mapsRoute`, `weatherForecast` | `{q}` / `{code}` / `{from, to, mode}` / `{lat, lng}` | normalised items; each has a fallback |
| `requestExport` | none | `{jobId}`; progress and the 7-day link (`url`, `expiresAt`) appear in `users/{uid}/account/export` |
| `requestDeletion`, `cancelDeletion` | `{immediate?}` (needs a login in the last 10 min) / none | `{status, runAt, activeSubscription}`: the app tells the person to cancel a store plan first |
| `reportItem`, `blockUser`, `unblockUser` | `{kind:'person'|'item', targetId, reason, note?, itemKind?, householdId?}` / `{targetUid}` | `{id}` / `{blocked}` |

HTTP endpoints (no App Check; each checks its own signature): `paddleWebhook`, `appleNotifications`, `googlePlayRtdn`,
`plaidWebhook`, `junctionWebhook`, `terraWebhook`, and **`healthIngest`** (`POST {samples:[...]}`, `Authorization: Bearer hh_...`, the
Apple Shortcut bridge; an exception to 08-server F2, needs a DECISIONS entry).

Error codes (`*` = retry may help, `→rules` = fall back to the on-device version): auth.required, emailUnverified, revoked, recentLogin ·
appcheck.required · entitlement.required · feature.off→rules · quota.exceeded* · rate.limited* · call.inFlight* · input.invalid, tooLarge ·
not.found · blocked · server.error* · ai.capped, unavailable*, busy*, badOutput, safePath, keyInvalid, keyNoAccess, outOfCredit,
rateLimited*, modelUnavailable (all →rules), ai.tooLarge, consentRequired, noOwnKey · billing.badSignature, stale, unknownLink,
providerDown*, alreadyUsed · per adapter `bank|health|food|maps|weather|receipt . off, badKey, outOfCredit, rateLimited*, down*,
malformed, reauth, notReady*, noRoute, notFound, badRequest`. The full table is `lib/errors.js`.

**New server-only collections** (no client rules, so denied): `userSecrets, bankItems, bankStates, healthTokens, healthLinks,
healthAccounts, caches, idem, deletions, config/flags` and `billingLinks/*`. **Written by functions, read by the person**
(these need `firestore.rules` and kind-registry rows, **not added here**): `users/{uid}/bankFeed`, `users/{uid}/healthInbox`,
`users/{uid}/account/{entitlement, byok, export, deletion, blocks}` (read-only to the client). `reports` and `blocks` are server-only.
TTL policies needed on the `expireAt` field of `billingEvents`, `jobs`, `deletions`, `idem`, `caches`. Composite indexes for the
purge: `node data-rights/purge.js` prints them.

Deletion keeps: reports about other people's content, billing events (no personal fields, 400 days), backups until they age out.
Retention clock: soft-deleted records, changes and inbox 30 days (purge runs daily 04:07).

## Decisions made while building

- Logs hold ids, counts, timings, outcomes only (allow-list); free text, tokens and keys are never logged (`test/index.test.js`).
- Entitlements are read from our own record on every paid call; the custom claim is a 7-day-capped hint.
- AI: model-side trouble is a `rules` result, not an error. Safety limits are enforced in code (calorie floor 1200, load jump ≤10%).
- BYOK key: AES-256-GCM, master key from Secret Manager, uid as AAD.
- FCM carries web push; direct VAPID is not built. TrueLayer for UK/EU, Junction and Terra both (flag picks).
- Deletion waits 14 days, "Delete now" needs a fresh login; the Auth user is deleted last so a failed run can retry.
- Export keeps the link in the person's own doc as well as mailing it, because no mail provider is chosen.

## Not done

Household callables (`createHousehold`, invite, join, leave; only `syncHousehold` and `isBlocked` are provided for them to call) ·
`dailyPlan` scheduled AI · direct VAPID web push · a mail provider (the port is stubbed: `runtime/ctx.js`) · MFA enforcement before
bank link · `firestore.rules`, `firebase.json`, indexes and the kind registry (outside this folder; rows listed above) · DECISIONS
entries (ingest endpoint) · emulator-based tests · deployment of anything, and any live call.
