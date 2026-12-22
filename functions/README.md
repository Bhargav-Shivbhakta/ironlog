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
| `ai/` | the AI door (its task list is ai/tasks.js), prompts, safety, Anthropic client, bring-your-own-key, 14 quality cases in `cases/` (invented data) |
| `push/` | FCM HTTP v1, direct web push (RFC 8291 + VAPID), quiet hours, reminders (one Cloud Task per reminder), `dailyPlan`, device registration |
| `adapters/` | Plaid, TrueLayer, Junction, Terra, health ingest token, Open Food Facts, FatSecret, Mapbox, Open-Meteo, receipts |
| `sharing/` | household, circles (shared spaces and grants), invites |
| `data-rights/` | export, account deletion, purge, report, block |
| `scripts/` | `make-indexes.js` builds `/firestore.indexes.json` from the code |
| `runtime/` | production wiring only: `ctx.js` (admin SDK), `groups.js` (memory, instances, secrets per group), `registry.js` |

## Status of every outside service: built, not tested live

| Adapter | Flag `config/flags.adapters.<name>.enabled` | Secrets | One-click live test (`adapterSelfTest`) |
|---|---|---|---|
| Anthropic (AI door) | none: on when the key exists | `ANTHROPIC_API_KEY`, `ENC_KEY_*` | `anthropic` (one ~8-token Haiku call) |
| Paddle | none: on when keys exist | `PADDLE_WEBHOOK_SECRET`, `PADDLE_API_KEY`, `PADDLE_ENV`, `PADDLE_PRICE_MAP` | `paddle` (reads event types; no money) |
| Apple, Google Play | none | `APPLE_*`, `GOOGLE_*` (see `runtime/groups.js`) | none: use the store sandbox (README of each file) |
| FCM | none | `FCM_PROJECT_ID` (+ service account) | `fcm` (gets a token, sends nothing) |
| Direct web push | `webpush` | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (`node push/webpush.js --keys`), `VAPID_SUBJECT` | `webpush` (checks the key pair; a real send needs a subscription from the app) |
| Resend (mail) | `resend` | `RESEND_API_KEY`, `MAIL_FROM` (a verified domain) | `resend` (sends to Resend's test address) |
| Plaid | `plaid` (`env` sandbox/production) | `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_WEBHOOK_URL`, `ENC_KEY_1` | `plaid` (creates a link token) |
| TrueLayer | `truelayer` | `TL_CLIENT_ID`, `TL_CLIENT_SECRET`, `TL_REDIRECT_URI`, `ENC_KEY_1` | `truelayer` (builds an auth link; finish the sandbox login by hand once) |
| Junction / Terra | `junction` / `terra` (Junction wins if both are on) | `JUNCTION_*` / `TERRA_*` | `junction`, `terra` |
| Open Food Facts | `openfoodfacts` | `OFF_CONTACT` (a contact string for the User-Agent) | `openfoodfacts` |
| FatSecret | `fatsecret` | `FS_CLIENT_ID`, `FS_CLIENT_SECRET` | `fatsecret` |
| Mapbox | `mapbox` | `MAPBOX_TOKEN` | `mapbox` |
| Open Beauty Facts | `openbeautyfacts` | `OFF_CONTACT` (shared with OFF) | none (use `foodBarcode {kind:'beauty'}` once) |
| Voice to text (OpenAI) | `voice` | `VOICE_API_KEY` | none: one real clip from the app |
| Cloud Storage (attachments, chore photos) | `storage` | none (the project bucket) | none |
| Chores helper link | `helper` | `HELPER_SIGNING_KEY` + `flags.publicBaseUrl` | none |
| Open-Meteo | `openmeteo` | optional `OPEN_METEO_API_KEY`, `OPEN_METEO_BASE` | `openmeteo` |

**Switch on:** `firebase functions:secrets:set NAME` for each secret (use the value `off` for services without a key yet; `off` and
empty count as not set), set the flag in the `config/flags` document, deploy. **Test:** sign in as an account whose token has
`admin: true` (set by hand with the Admin SDK, never from the app) and call `adapterSelfTest({adapter:'plaid'})` (or `'all'`).
It returns `{ok}` or `{ok:false, code}`.

**Re-checked against the provider docs on 2026-12-17** (changed or confirmed): Plaid exchange and remove (confirmed); Terra widget session is `POST https://access.tryterra.co/api/v2/widget/session` and the webhook header is `X-Terra-Signature` (both fixed); FatSecret barcode now uses `find-by-id/v2` (one call; v1 shape still handled) and error 211 is "not found"; Open Food Facts product path is `/api/v2/product/{barcode}` (no `.json`); Google `subscriptionsv2.get` path (confirmed); TrueLayer Data API v1 URLs and `from`/`to` query (confirmed; without `X-PSU-IP` a connection refreshes 4 times a day); Resend request and error table (confirmed, cited in the file).
**Still not verified** (page not reachable or silent): TrueLayer v1 response field names and error body; Terra data-record field names and signature tolerance (docs give none: ours is 5 minutes); Mapbox error table and rate-limit headers; Open Food Facts nutriment key names and rate limits; Google `subscriptionState` value list. The newer TrueLayer Data API v3 (async transactions requests) is the upgrade path. Also **re-verify the Apple root fingerprint** (`APPLE_ROOT_SHA256`, default Apple Root CA G3) at apple.com/certificateauthority.
Decided: Paddle's webhook tolerance is the docs' 5 seconds (`PADDLE_TOLERANCE_SEC`; ENTITLEMENTS.md updated). Open-Meteo's free API is non-commercial: a paid key is needed at launch. FatSecret needs a static egress IP (Cloud NAT). I believe GoCardless closed new sign-ups, so TrueLayer was chosen: unverified.

## Server contract for client builders

Callables (App Check enforced, region `us-central1` (database region unknown: set `runtime/groups.js`), errors arrive as `HttpsError` with `message` = code and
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
| `registerPush` (web) | `{subscription:{endpoint, keys:{p256dh, auth}}, door}` (a `PushSubscription.toJSON()`) | `{id, doors}`; sent through our own VAPID sender; every register also starts the `dailyPlan` chain |
| `createHousehold`, `createInvite`, `joinHousehold`, `leaveHousehold`, `removeMember`, `addPerson`, `renamePerson`, `removePerson` | none / none / `{code}` / none / `{uid}` / `{name}` / `{id, name}` / `{id}` | household invite code is 8 characters, 24 h, one use; 5 wrong tries an hour locks for an hour (`invite.locked`); default shares written as `edit` |
| `createCircle`, `createCircleInvite`, `previewCircleInvite`, `acceptCircleInvite` | `{app, name, age16:true}` / `{cid, role, extra?, mutual?}` / `{code}` / `{code, age16:true}` | apps and roles in `config/sharing.js`; the preview says what the person will see; code is 10 characters, 72 h |
| `changeCircleRole`, `leaveCircle`, `removeCircleMember`, `closeCircle`, `transferCircle`, `claimCircle`, `myCircles` | `{cid, uid, role}` / `{cid, deleteMine?}` / `{cid, uid}` / `{cid}` / `{cid, uid}` / `{cid}` / none | close = read-only 14 days, then erased; an owner who deletes their account offers a shared space for 14 days (`claimCircle`) |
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

**Task queues** (Cloud Tasks, one function each): `reminders00`..`reminders07`, `bankSync`, `dataRights`, `dailyPlan`. **Scheduled:** `entitlementSweep` 03:17, `purgeOld` 04:07 (also reaps closed circles). **Auth triggers:** `onUserCreated` (makes `users/{uid}`), `onAuthUserDeleted`.

Money and health: linking a bank needs a second factor in the current sign-in (`auth.mfaRequired`; `config/flags.mfa.bank=false` relaxes it for the sandbox only). `healthIngest` has a per-token limit of 12 requests a minute, 256 KB a request, 1,000 samples a day, and every sample is range-checked.

**dailyPlan** queues generic reminders (no names or amounts) for bills due within 3 days, an evening nudge for overdue bills, and a night-before reminder for occasions; it respects `users/{uid}/automations/rules` (master, pause, per-rule off, `ask` = a proposal instead) and runs only for people with a push device used in the last 14 days. Bill status is a golden-tested port of `engines/budget/bills.js`.

**New server-only collections** (no client rules, so denied): `userSecrets, bankItems, bankStates, healthTokens, healthLinks,
healthAccounts, caches, idem, deletions, config/flags` and `billingLinks/*`. **Written by functions, read by the person**
(these need `firestore.rules` and kind-registry rows, **not added here**): `users/{uid}/bankFeed`, `users/{uid}/healthInbox`,
`users/{uid}/account/{entitlement, byok, export, deletion, blocks}` (read-only to the client). `reports` and `blocks` are server-only.
TTL policies needed on the `expireAt` field of `billingEvents`, `jobs`, `deletions`, `idem`, `caches`, `choreHelpers`, `skinShares`. Composite indexes for the
purge: `node data-rights/purge.js` prints them.

Deletion keeps: reports about other people's content, billing events (no personal fields, 400 days), backups until they age out.
Retention clock: soft-deleted records, changes and inbox 30 days (purge runs daily 04:07).

## Server contract added in integration round 3 (implemented in the server round below, except where "Open" says otherwise)

**AI tasks for Notes** (`aiRun {task, input, requestId}` → `{source:'ai'|'rules', result}`; add to `functions/ai/tasks.js`; bundle `h` (Home), tier haiku except `notes.readImage` = vision; the client never sends locked notes, names or other people's data; every answer is a proposal the person confirms). Source of truth: the header of `engines/notes/ai.js`.

| Task | Input | Result |
|---|---|---|
| `notes.readImage` | `{image: {mediaType: jpeg\|png\|webp, data: base64 ≤ 2,200,000 chars}, hint: 'list'\|'note'\|'sticker'}` | `{kind: 'list'\|'note', title, items: [{t, parent?: index, section?}], text, confidence: 0..1}` (confidence 0 when it is not a list or note) |
| `notes.structure` | `{text ≤ 8000}` | `{title, items: [{t, section?}], tags: [string]}` |
| `notes.sections` | `{items: [string ≤ 60], sections: [string]}` | `{assign: [{t, section}]}` (section must be one of the names given or `Other`) |
| `notes.splitItems` | `{text ≤ 4000}` | `{target?: string, items: [string]}` |
| `notes.tags` | `{title, text ≤ 2000, known: [string]}` | `{tags: [string]}` |
| `notes.summarise` | `{text ≤ 20000}` | `{summary, bullets: [string]}` |

**To-Do** uses the same door: `todo.breakDown {title}` → `{steps: [text] ≤ 12}`, `todo.splitDump {text, today}` → `{tasks: [{title, due?, time?, priority?}] ≤ 25}`. Its repeat phrases use the existing `schedule.parseRepeat` (client name `adapters.ai.parseRepeat`, input `{text, today?}`; the client reads `result.rules[0]`). Client names map in `features/integration/server.js` (functions/ names win).

**Callables the clients still ask for and `functions/` does not export** (the client answers `unavailable` with a plain message until they exist): `adapters.voice.transcribe {audio ≤ 5 MB, lang}` → `{text}`; `adapters.storage.upload {taskId|noteId, name, type, size, file}` → `{path}`, `.get {path}` → `{url}`, `.remove {path}`; `adapters.emailin.address` → `{address}`; `adapters.status`; `push.schedule {reminders: [{id, kind, ref, date, time, tz, text, actions?, snoozeMin?}]}` and `push.cancel {ids}`; the circle callables listed above (`createCircle`, `myCircles`, …) are in the table but not yet exported.

**Reminders (`nextFire`, AUT-060):** `nextFire` must honour the reminder's `tz` (a repeating reminder drifts an hour after a clock change if it adds 24 h to an instant: compute the next local wall-clock time, then convert), and must carry `actions` and `snoozeMin` through to the push payload so a notification's Snooze button snoozes by the person's own setting. Clock's AUT-060 depends on both.

**Data:** `listItems` (a Notes list's items, one record each; `circles/{cid}/listItems/{id}` too), `healthInbox` (now a client kind; functions still write it) and `clockLog` (Clock's history beyond the 200 kept on the device) are in `data/kinds.js`, `firestore.rules`, `test/rules/` and `docs/DATA-MODEL.md` §5; `firestore.indexes.json` was regenerated by `scripts/make-indexes.js`. Circle records are written by the client through `data/store/circles.js`: record plus a `circles/{cid}/changes/{id}` entry in one batch, `owner: null`.

**Skin (from `features/skin/README.md` Questions)**
- **Weather:** `weatherForecast` days must carry `uvMax` (Open-Meteo daily `uv_index_max`) and `humidityPct` (`relative_humidity_2m`, the day's mean) beside `maxC`, `minC`, `rainPct`; add both to `DAILY` in `adapters/openmeteo.js` and `normalize`. Skin's client reads `{date, uvMax|null, tempMaxC, tempMinC|null, humidityPct|null, rainPct|null}` and Water reads `{date, tempMaxC, humidityPct}`. Flag `skinUv`.
- **AI tasks** (`aiRun`, bundle `b`, consent flag, flag `skinAi`; describe change, never diagnose): `skin.readLabel {image}` (vision) → `{name, ingredients: [string], confidence}`; `skin.compare {before: image, after: image, area}` (vision, asks the person every time) → `{notes: [string ≤ 3]}`.
- **Beauty barcode:** a beauty source (Open Beauty Facts) behind `foodBarcode {code, kind: 'beauty'}`, or a new callable.
- **Clinician link:** callables `skinShareCreate`, `skinShareRevoke`, `skinShareOpens` (client paths `skin/share/create|revoke|opens`) and a static viewer page; the decryption key stays in the URL `#` part, the server holds only sealed data. Flag `skinShare`.
- **Storage:** bucket rules for `skinPhotos/{uid}/…` (owner only, size cap). The kinds `skinPhotos` and `skinVault` (sealed photo records; the wrapped key and recovery data, end-to-end: the server never holds the key) are in the registry and rules as owner-only, never shared.

## Built in the server round (Diet, Schedule, Notes, Chores, Skin, Push)

Nothing here was run against a live service. **New callables** (all App Check, signed in; `*` = bundle): `dietStatus` (booleans only), `mapsGeocode {q, near?, limit?}` -> `{results:[{name,address,lat,lng}], lat, lng}` (Mapbox v6; **never cached**: Mapbox forbids caching temporary results),
`storagePut {noteId|taskId, name, type, size?, file(base64), scope?:'me'|'household'}`* (or the sealed form `{skinPath, type:'application/octet-stream', file}`, see round 5 below) -> `{path,name,type,size}`, `storageGet {path}` -> `{url, expiresAt}` (10 min), `storageDrop {path}` (no bundle needed), `voiceTranscribe {audio(base64)|{data,mime}, mime?, lang?}` -> `{text}`,
`choreProofPut {choreId, entryId, image, mime}`* -> `{path}`, `choreProofDrop {path}`, `choreHelperCreate {label, choreIds, days}`* -> `{id, url, expiresAt}`, `choreHelperRevoke {id}`,
`skinShareCreate {bundle:{ciphertext, iv}, days?}`* -> `{id, url, expiresAt}`, `skinShareRevoke {id}`, `skinShareOpens {id}` -> `{opens:[{at}]}`. **Public HTTPS (no App Check; CORS open; each checks its own token or id):** `choreHelperPage` (POST `{token}` -> label, expiry, chores, `ticked` today), `choreHelperTick` (POST `{token, choreId}` -> `{ok, state:'pending', duplicate?}`) and `skinShareData` (POST `{id}` -> sealed bytes).
Client names to map in `features/integration/server.js` (not edited here): `adapters.storage.upload/get/remove` -> `storagePut/storageGet/storageDrop` (payload `{noteId|taskId, name, type, size, file}` already matches), `adapters.voice.transcribe` -> `voiceTranscribe`, `skin/share/create|revoke|opens` -> `skinShareCreate|Revoke|Opens`, `helperLink.create` -> `choreHelperCreate`.
**AI tasks added** (`aiRun`, same door: entitlement, caps, size, schema, safety, no PII in logs): `diet.estimatePlate`, `schedule.readTimetable`, `todo.breakDown`, `todo.splitDump`, the six `notes.*`, `skin.readLabel`, `skin.compare` (behind `config/flags.skinAi === true`; under-18 refused; `consent:true` and exactly two photos required). The answer is returned as **both `proposal` and `result`** (clients read either).
- `diet.importRecipe {url}` → `{name, servings, ingredients: [string]}` (bundle `b`): the server reads the public page (`diet/recipe-page.js`, same fetch limits as `groceryRecipe`, within the door's 5 calls a minute) and the model returns its lines. AI off → `{source:'rules', reason:'feature.off'}` and nothing is fetched; an unreadable page → `reason:'not.found'`, no charge.
- `diet.estimatePlate` marks every answer `source:'photo', isEstimate:true, allergensVerified:false` whatever the model says, and throws away any "free of / safe for" wording. `allergens`/`mayContain` use the 14 declared names only.
- Food answers (`foodSearch`, `foodBarcode`) now carry `allergens` and `mayContain` from Open Food Facts tags. **`null` means unknown**: no data, or an empty list on a product whose ingredients are not marked complete. Never read an empty/absent list as "free".
- `schedule.parseRepeat` answers `{rules:[{freq, interval, byDay?, dayOfMonth?, until?}]}`. **To-Do's client reads a flat `{freq:'daily'|'days'|'weekly'|'weekdays'|'monthly', every, weekday}` and Calendar's `{freq, every, days}`: the integration layer must unwrap `rules[0]` and rename `interval`->`every`, `byDay`->weekday/days.** Not changed here.
- `weatherForecast` days now also carry `uvMax`, `humidityPct` (mean of the day's hourly values), `tempMaxC`, `tempMinC` (null when missing).
- Reminders: `nextFire(r, after, tz)` moves the date in the reminder's own time zone (23/25-hour days, spring-forward gaps, fall-back repeats tested in London, New York, Sydney); `anchor` ("HH:MM", written after the first send) keeps the chosen wall time. The push carries `actions` (stop, snooze, done, open; max 3), `snoozeMin` (1 to 120), `sourceKind`, `sourceId` (FCM `data` strings; web push JSON).
- Firestore rules: `goals/{allergies,prefs,habits,pin,menus}` are owner-only (a share level or grant on `goals` does not open them); a household member may `get` (never list, never write) `goals/allergies` while its `share` is exactly `true`. `storage.rules` (new): only `skinPhotos/{uid}/…` (owner, 3 MB, opaque bytes, Body claim), everything else denied.
- New server-only collections: `choreHelpers`, `skinShares` (TTL policy on `expireAt` needed for both). Account deletion also erases `skinPhotos/{uid}/`, the person's household files and their links.
- New config: `config/flags.publicBaseUrl` (https address of the static pages), `flags.skinShare`, `flags.skinAi`, `flags.voiceModel` (optional). New secrets (group `files`): `VOICE_API_KEY`, `HELPER_SIGNING_KEY`.

**Open / not built in this round**
- Chore helper ticks (DECISIONS "chore helper ticks"): `choreHelperTick` checks the signed token (not forged, not expired, not stopped), the chore must be on that link and still exist, is rate limited per link, and writes ONE `helperTicks/{linkId}__{choreId}__{yyyymmdd UTC}` record with `state:'pending'` (a second tap that day answers `duplicate:true`). It never touches the chore. A household member confirms or dismisses it with one tap (rules: pending -> confirmed|dismissed, only `state/decidedBy/decidedAt`; the app then marks the chore done and sets `applied`). `helperTickSweep` (hourly) confirms a tick left pending 24 h ONLY when `households/{hid}/settings/chores.helperAutoConfirm === true` (the name of that setting is my assumption: the Chores app must write it). Needs a Firestore TTL policy on `helperTicks.expireAt` (deploy step, not done). The helper can read nothing beyond the page and cannot edit or delete anything.
- Pledge AI (`pledge.suggestSource`, `pledge.rewrite`, `pledge.recap`; bundle b, haiku): shapes as in `features/pledge/README.md`; `rewrite` must keep a number in the title, `recap` may not quote a percentage.
- Static viewer pages `/helper/` and `/skin/share/` (repo root, `tools/test/viewer-pages.js`): the function base URL is the `hub-functions` meta tag in each page (default `us-central1-iron-log-bfc55.cloudfunctions.net`; change it there).
- The two static viewer pages (`/helper/`, `/skin/share/`); the page code must read the token from the `#` part and POST it.
- Voice provider facts not confirmed from the docs page I could read: max file size, error body. Model id `gpt-transcribe` is config.
- Open Food Facts allergen tag names (`en:gluten`, `en:nuts`, `en:soybeans`, `en:sesame-seeds`, `en:sulphur-dioxide-and-sulphites`, ...) and `states_tags: en:ingredients-completed` were taken from the site's allergen list and my knowledge of the taxonomy, not checked against a live product.
- `todo.splitDump` caps text at 4,000 characters and `notes.summarise` at 20,000; the clients' own limits (`RULES.maxDump`) were not cross-checked.

## Server contract added in integration round 5 (client side is done; the server builder implements)

- **`notifyMember`** (Pledge: a message to a supporter who is not me; client `features/integration/ports.js` `pledgePorts.send`). Until it exists the client name maps to `null` in `features/integration/server.js` (answers `unavailable`, Pledge says nothing was sent and carries on); when you build it, add `notifyMember` to `SERVER_NAMES` and delete its `null` line.
  Request `{toUid, type, pledgeId, name?}`. `type` is one of `pledge.invite.cancel`, `pledge.cheer`, `pledge.nudge` (nothing else: no free text, so nothing can be abused). `name` is the sender's first name, at most 40 characters, shown as "Sam cheered you on".
  Checks: signed in, App Check, entitled (the sender's Pledge bundle), rate limit per sender and per recipient; the recipient must be in the sender's household OR be a supporter on that pledge (`pledges/{pledgeId}.supporters` contains `toUid`), and must not have blocked the sender (`blockUser`). Otherwise `not.found` (never says which check failed).
  Effect: one push through the recipient's registered devices (`registerPush`) and one `reminders`-style notice record; the text is fixed on the server per `type`. Answer `{ok:true, delivered:boolean}`. `delivered:false` (no device, notices off) is not an error.
- **Skin and Training photos through `storagePut` / `storageGet` / `storageDrop`** (client `features/integration/ports.js` `storagePort`). The photos are sealed on the device, so the bytes are opaque ciphertext. Today `storagePut` accepts only `{noteId|taskId}`, a known file type checked by its first bytes, and 4 MB, so a sealed photo is refused. Needed: `storagePut {skinPath: 'skinPhotos/{uid}/{file}', type: 'application/octet-stream', file(base64)}` -> `{path}`: owner only (`{uid}` must be the caller), at most 3 MB (the `storage.rules` cap), no content check, counted in `limits/{uid}.storage`; `storageGet {path}` and `storageDrop {path}` accept that path shape for its owner. Until then Skin's upload fails with a plain "not available" and the photo stays queued on the device. `list` has no callable: the client answers `[]` (Skin only uses it to show how much is left).
- **To-Do `sharePaused`**: a task list may carry `sharePaused: true` (the person paused sharing; `engines/todo` `setListShare`). The server must honour it: no push, digest or `notifyMember`-style notice about a paused list's tasks to anyone but its owner, and circle rules already treat a paused list as not shared. Check it wherever a list's `circleId` is used server-side.
- **`settings/chores.helperAutoConfirm`** is now written by Chores (household record `settings/chores`, `owner: null`; default absent = off; only the boolean `true` turns it on). `helperTickSweep` already reads exactly that field.

## Budget receipts (integration round 6)
`storagePut {receiptPath: 'budget/receipts/{txnId}-{rand}', type: image/jpeg|png|webp|application/pdf, file(base64)}` -> `{path}` (same path back). The photo or PDF is checked by its first bytes, at most 4 MB, Home bundle, counted in `limits/{uid}.storage`; it is kept in the caller's own space (`users/{uid}/files/budget/receipts/..`), so the same client path is a different file for every person, and `storageGet {path}` / `storageDrop {path}` with that path reach only the caller's. Never replaced. `storage.rules` needs no change: the bucket stays closed to the app and only the callable reads and writes (Admin SDK). Client: `features/integration/ports.js` `createStoragePort` (the door passes it to `registerBudget` as `storage`).

## Decisions made while building

- Logs hold ids, counts, timings, outcomes only (allow-list); free text, tokens and keys are never logged (`test/index.test.js`).
- Entitlements are read from our own record on every paid call; the custom claim is a 7-day-capped hint.
- AI: model-side trouble is a `rules` result, not an error. Safety limits are enforced in code (calorie floor 1200, load jump ≤10%).
- BYOK key: AES-256-GCM, master key from Secret Manager, uid as AAD.
- FCM carries phones and most browsers; direct VAPID push (our own RFC 8291 encryption, golden-tested against the RFC's own example) is used for subscriptions registered as `subscription`. TrueLayer for UK/EU, Junction and Terra both (flag picks).
- Deletion waits 14 days, "Delete now" needs a fresh login; the Auth user is deleted last so a failed run can retry.
- Export keeps the link in the person's own doc and mails it through Resend (when switched on), so a mail outage never blocks the download.
- Circles need no bundle (the owner's purchase covers up to 5 people, sharing-model Q1 recommendation); joining needs the person to confirm they are 16 or over.
- Indexes: every client query is ANDed with `deleted == false`, so `firestore.indexes.json` has 115 composite indexes generated from the code (`node functions/scripts/make-indexes.js --check`).

## Not done

- **Nothing was deployed or called live.** `runtime/ctx.js` (the firebase-admin binding) has no test; `firestore.rules` tests in `test/rules/` are written but **not run** (no emulator here; they run in the GitHub "firestore-rules" job).
- Region: the Firestore database's location is not written anywhere in the repo, so `runtime/groups.js` says `us-central1`: set the real one before the first deploy (functions must sit next to the database).
- Rules rows for `users/{uid}/proposals` (written by `dailyPlan` in `ask` mode; the client must be able to accept or decline) and `users/{uid}/bankFeed` field list are the data lead's: `bankFeed`/`healthInbox` rules allow read, `imported`/`dismissed` updates and delete only.
- Not built: circle comments moderation queue and the support page (report/block write a queue; nobody reads it yet), MFA for other money actions, TrueLayer Data API v3, an EU-region second database.
- Docs outside `functions/` that this work touched (listed for the coordinator): `firestore.rules`, `firebase.json`, `firestore.indexes.json`, `hosting-placeholder/`, `data/kinds.js` (SERVER_TABLE rows), `docs/DATA-MODEL.md` (12 table rows), `docs/security/ENTITLEMENTS.md` (5 s), `test/rules/functions-only.test.js` and `circles.test.js`. DATA-MODEL R1/R3 still say the purge is "not built": it is now. A DECISIONS entry for the public `healthIngest` endpoint is the coordinator's.

## Warm instances (speed, off until deploy)
`runtime/groups.js` lists the calls a person waits on (`HOT`: myCircles, createHousehold, joinHousehold, foodSearch, foodBarcode, weatherForecast, healthWidget, registerPush, startTrial) with a `minInstances` of 1.
It is **off**: nothing changes unless `HUB_WARM=on` is set when you run `firebase deploy` (put `HUB_WARM=on` in `functions/.env.<project>`). Each warm instance is billed while idle, so check the cost first.
`index.js` loads each module on first use (`lazy(...)`), so an instance only loads the code its own function runs.

## Server built in the round-5 server pass (notifyMember, sealed photos, sharePaused)

Not run live. Tests: `test/notify-sealed.test.js`.
- **`notifyMember {toUid, type, pledgeId, name?}`** (`push/notify.js`, callable group `push`) -> `{ok:true, delivered}`. Types `pledge.cheer`, `pledge.nudge`, `pledge.invite.cancel` only; the text is fixed in the server; `name` must be letters, spaces and `' . -` (max 40), else `input.invalid`. Needs the Body bundle (Pledge), 30 sends an hour per sender, 5 an hour per sender-to-person pair, 20 a day to one person. The person must be in the sender's household, share a non-closed circle with them, or be the other side of a pledge's supporter link (`users/{x}/pledgeShares/{pledgeId}.supporter.uid`, or `users/{sender}/pledges/{pledgeId}.supporters`); a block in either direction, myself, an unknown person: all `not.found`. The receiver's `settings/notify` wins: `on:false`, `apps.pledge:false`, `kinds[type]:false` or `kinds.pledge:false`, `pausedDay` = today -> nothing sent or written, `delivered:false`; quiet hours -> no push but the notice is written (`held:'quiet'`). One push per device (door `pledge`, falling back to Today's devices, max 5) and one record `users/{to}/reminders/{id}` (`kind:'notice'`, `state:'sent'`, 7-day TTL). Client: add `notifyMember` to `SERVER_NAMES` in `features/integration/server.js` and delete its `null` line (not done here). The names `settings/notify.on/apps/kinds/pausedDay` are the Notifications engine's state as I read it in `engines/notify/gate.js`: confirm the engine writes them to `settings/notify`.
- **Sealed photos** (`storagePut {skinPath:'skinPhotos/{uid}/{file}', type:'application/octet-stream', file}` -> `{path}`; `storageGet`/`storageDrop {path}` accept the same path). Skin vault and Training progress photos share this path. Owner only (uid in the path = caller, else `not.found`), Body bundle to put (get and drop need none), flag `adapters.storage`, at most 3 MB decoded (`FILES.sealedMaxBytes`, equal to `storage.rules`; a test compares them), the type must be exactly `application/octet-stream`, file name `[A-Za-z0-9_-][A-Za-z0-9_.-]{0,79}` (no folders, no `..`). The bytes are **never inspected**: the server does not claim they are an image or that they are encrypted, only that it stored what it was given. Counted in `limits/{uid}.storage` (the 250 MB per-person quota, shared with attachments); `drop` subtracts the stored object's real size. A put on an existing path with the same size answers `{path}` again (a retry), another size is `input.invalid` (stored photos are never replaced, as in `storage.rules`). Account deletion already erases `skinPhotos/{uid}/`.
- **To-Do `sharePaused`**: `lib/sharepaused.js` (`mayTell`, `listPaused`) reads `users/{owner}/taskLists/{id}` (and `circles/{cid}/taskLists/{id}`); only a real `true` pauses. Today the only server path that could tell a non-owner about a task is `onInboxCreated` (a push for an inbox message): it now stays silent (`outcome:'paused'`) when the message carries `listId` (and `owner`/`from`, `circleId`) of a paused list. No server code builds a digest or a task push for other people, so nothing else needed the check; any future one must call `mayTell`. The To-Do client must put `listId`, `owner` and `circleId` on inbox messages about a task for this to bite.
- **Suite health**: scripts that edit source files live in `tools/mutation/` (`clock-break-proof.mjs`, `notes-bite.mjs`); the old draft-rules emulator test is `tools/data/rules.emulator.js`; none is picked up by `node --test`. Pledge's shareable kind is `pledgeShares` (config, catalog, migration list and `firestore.rules` agree).

## Operations (`ops/`, launch builder B 2026-12-22)

Group `ops` (`runtime/groups.js`; secrets `RESEND_API_KEY`, `MAIL_FROM`, `OPS_ALERT_EMAIL`, `BACKUP_BUCKET`, `SITE_URL`, `ERROR_SALT`, each may be `off`).
Built, tested on fakes (`test/ops.test.js`), not tested live. Setup: docs/RELEASE.md G–K; runbooks: docs/runbooks/.

| Function | When | Module |
|---|---|---|
| `backupFirestore` | daily 02:41 UTC | `ops/backup.js`: export to `gs://<BACKUP_BUCKET>/daily/<date>`, counts in `ops/backups/runs/<date>`, 30-day clean-up |
| `spendWatch` | every 10 min | `ops/spend.js`: global AI spend (every platform-key call adds its cost in `ai/anthropic.js`), automatic kill switch / degrade ladder, mail |
| `usageWatch` | hourly | `ops/usage-watch.js`: Firestore reads/writes per hour vs the 7-day median (Cloud Monitoring API) |
| `uptimeCheck` | every 15 min | `ops/uptime.js`: key callables, `clientError`, the site, Firestore; mail after 2 failed runs |
| `clientError` | HTTP, hosting rewrite `/api/client-error` | `ops/client-error.js`: scrubbed error reports, rate-limited, `opsErrors/{fingerprint}` with TTL |
| `landingEvent` | HTTP, hosting rewrite `/api/landing-event` | `ops/landing.js`: the landing page's view and sign-up counts per variant per UTC day, ten shards `siteStats/<day>_<n>`; nothing about the visitor read or kept; per-instance limit |
| `landingWaitlist` | HTTP, hosting rewrite `/api/landing-waitlist` | `ops/landing.js`: the landing waitlist (signup mode `waitlist`), one `waitlist/<sha256 of the email>` per address, no client access, the email never logged |

Alerts: `ops/alert.js` (one ERROR log line + one mail per kind per hour through `adapters/resend.js sendOps`). Brand name for server text: `config/brand.js`.
SDKs: `firebase-admin` 14.7, `firebase-functions` 7.4 (2026-12-22; 7.3+ is the first to accept admin 14). Not run against real Google services.
