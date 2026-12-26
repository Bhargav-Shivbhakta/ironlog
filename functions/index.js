'use strict';
// Production entry: every deployed function. Thin on purpose: each export builds a context, calls one module function, and returns.
// Callables enforce App Check; webhooks verify their own signatures inside the module (no App Check possible); the one public
// non-signature endpoint is healthIngest (per-person token; exception to docs 08-server F2, needs a DECISIONS entry).
// Not covered by the unit tests (they test the modules on fakes). Load check: `node -e "require('./index.js')"`.
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { onTaskDispatched } = require('firebase-functions/v2/tasks');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onDocumentWritten, onDocumentCreated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const v1 = require('firebase-functions/v1');
const { REGION, SECRETS, OPTIONS, warmOf } = require('./runtime/groups');
const { build } = require('./runtime/ctx');
const { callable, httpResult } = require('./lib/callable');
const { withRequest, ridOf } = require('./lib/log');
const { requireEntitled } = require('./lib/entitled');
const { fail } = require('./lib/errors');

const defined = {}; for (const names of Object.values(SECRETS)) for (const n of names) defined[n] = defined[n] || defineSecret(n);
const secretsOf = (g) => SECRETS[g].map((n) => defined[n]);
const opts = (g, extra = {}, name) => ({ region: REGION, ...OPTIONS[g], secrets: secretsOf(g), ...warmOf(name), ...extra });
const ctxFor = (g) => build({ secrets: Object.fromEntries(SECRETS[g].map((n) => [n, defined[n]])), region: REGION });
const bound = (g) => { let c; return () => (c = c || ctxFor(g)); };

// -- helpers -------------------------------------------------------------------------------------------------------------------
const call = (g, name, fn) => { const c = bound(g); return onCall({ ...opts(g, {}, name), enforceAppCheck: true, consumeAppCheckToken: false }, (req) => callable(c(), name, HttpsError, (r) => fn(c(), r))(req)); };
// signed-in + bundle + rate group, then `fn(ctx, uid, data)` (for adapter functions that take a uid)
const withUid = (g, name, o, fn) => call(g, name, async (ctx, req) => { const { uid } = await requireEntitled(ctx, req, o); return fn(ctx, uid, req.data || {}); });
const hook = (g, name, fn, { cors = false } = {}) => { const c = bound(g); return onRequest({ ...opts(g, {}, name), cors }, async (req, res) => {
  res.set('cache-control', 'no-store'); if (req.method !== 'POST') { res.status(405).json({ code: 'input.invalid' }); return; }
  const out = await httpResult(c(), name, () => fn(c(), { headers: req.headers, rawBody: req.rawBody ? req.rawBody.toString('utf8') : '', body: req.body })); res.status(out.status).json(out.body); }); };

// Modules load on first use, not at start-up: an instance only pays for the code its own function runs (each module is required once, then kept).
const lazy = (path) => { let m; return new Proxy({}, { get: (_, k) => (m = m || require(path))[k] }); };
const ai = lazy('./ai/door'); const byok = lazy('./ai/byok');
const ent = lazy('./billing/entitlements'); const paddle = lazy('./billing/paddle'); const apple = lazy('./billing/apple'); const google = lazy('./billing/google');
const plaid = lazy('./adapters/plaid'); const truelayer = lazy('./adapters/truelayer'); const junction = lazy('./adapters/junction'); const terra = lazy('./adapters/terra');
const ingest = lazy('./adapters/ingest'); const food = lazy('./adapters/food'); const mapbox = lazy('./adapters/mapbox'); const weather = lazy('./adapters/openmeteo');
const receipts = lazy('./adapters/receipts'); const reg = lazy('./push/register'); const rem = lazy('./push/reminders');
const exp = lazy('./data-rights/export'); const del = lazy('./data-rights/deletion'); const safety = lazy('./data-rights/safety'); const purgeMod = lazy('./data-rights/purge');
const registry = lazy('./runtime/registry'); const account = lazy('./account/account');
const files = lazy('./adapters/files'); const voice = lazy('./adapters/voice'); const helper = lazy('./chores/helper'); const skinShare = lazy('./skin/share'); const skinStatus = lazy('./skin/status'); const dietStatus = lazy('./diet/status');
const listAdded = lazy('./push/list-added'); const hh = lazy('./sharing/household'); const circles = lazy('./sharing/circles'); const daily = lazy('./push/daily'); const notify = lazy('./push/notify');

// -- AI ------------------------------------------------------------------------------------------------------------------------
exports.aiRun = call('ai', 'aiRun', (c, r) => ai.run(c, r));
exports.byokSave = call('ai', 'byokSave', (c, r) => byok.save(c, r));
exports.byokRemove = call('ai', 'byokRemove', (c, r) => byok.remove(c, r));
exports.byokTest = call('ai', 'byokTest', (c, r) => byok.test(c, r));
exports.byokToggle = call('ai', 'byokToggle', (c, r) => byok.toggle(c, r));
exports.receiptRead = call('ai', 'receiptRead', (c, r) => receipts.read(c, r));

// -- billing -------------------------------------------------------------------------------------------------------------------
exports.startTrial = withUid('billing', 'startTrial', { allowFree: true }, (c, uid) => ent.startTrial(c, uid));
// buying, cancelling and restoring never wait on a verified email (cancel as easily as sign-up, health-compliance §5.1 rule 4); the free trial does (one per person)
exports.billingId = withUid('billing', 'billingId', { allowFree: true, verified: false }, (c, uid) => paddle.newBillingId(c, uid));
exports.billingPortal = withUid('billing', 'billingPortal', { allowFree: true, rate: 'billingPortal', verified: false }, (c, uid) => paddle.portalLink(c, uid));
exports.appleRefresh = withUid('billing', 'appleRefresh', { allowFree: true, verified: false }, (c, uid, d) => apple.refreshEntitlement(c, uid, d));
exports.googleRefresh = withUid('billing', 'googleRefresh', { allowFree: true, verified: false }, (c, uid, d) => google.refreshEntitlement(c, uid, d));
exports.paddleWebhook = hook('billing', 'paddleWebhook', (c, r) => paddle.handleWebhook(c, { signature: r.headers['paddle-signature'], rawBody: r.rawBody }));
exports.appleNotifications = hook('billing', 'appleNotifications', (c, r) => apple.handleNotification(c, { signedPayload: (r.body || {}).signedPayload }));
exports.googlePlayRtdn = hook('billing', 'googlePlayRtdn', (c, r) => google.handlePush(c, { authorization: r.headers.authorization, body: r.body }));
exports.entitlementSweep = onSchedule({ ...opts('billing'), schedule: 'every day 03:17', timeoutSeconds: 300 }, async () => { const c = bound('billing')(); await ent.sweep(c, {}); });

// -- push and reminders ----------------------------------------------------------------------------------------------------------
exports.registerPush = call('push', 'registerPush', (c, r) => reg.register(c, r));
exports.unregisterPush = call('push', 'unregisterPush', (c, r) => reg.unregister(c, r));
exports.onReminderWrite = onDocumentWritten({ ...opts('push'), document: 'users/{uid}/reminders/{id}' }, async (e) => {
  const after = e.data && e.data.after && e.data.after.exists ? e.data.after.data() : null; const before = e.data && e.data.before && e.data.before.exists ? e.data.before.data() : null;
  await rem.onReminderWritten(bound('push')(), { uid: e.params.uid, id: e.params.id, after, before }); });
exports.onInboxCreate = onDocumentCreated({ ...opts('push'), document: 'users/{uid}/inbox/{id}' }, async (e) => { await rem.onInboxCreated(bound('push')(), { uid: e.params.uid, id: e.params.id, data: e.data.data() }); });
exports.onListLineCreate = onDocumentCreated({ ...opts('push'), document: 'households/{hid}/shopLines/{id}' }, async (e) => { await listAdded.onListLineCreated(bound('push')(), { hid: e.params.hid, data: e.data.data() }); });
const SHARDS = 8;   // queues reminders00..reminders07; REMINDER_SHARDS (secret) may use fewer
for (let i = 0; i < SHARDS; i++) exports[`reminders${String(i).padStart(2, '0')}`] = onTaskDispatched({ ...opts('push'), retryConfig: { maxAttempts: 3, minBackoffSeconds: 30 }, rateLimits: { maxConcurrentDispatches: 20 } }, async (req) => { await rem.sendReminder(bound('push')(), req.data); });

// -- bank ----------------------------------------------------------------------------------------------------------------------
const bank = { bundle: 'h', rate: 'bank' }; const bankLink = { ...bank, mfa: 'bank' };   // linking a bank needs a second factor in this sign-in
exports.bankStatus = withUid('bank', 'bankStatus', bank, (c, uid) => require('./adapters/bank-status').status(c, uid));
exports.bankLinkToken = withUid('bank', 'bankLinkToken', bankLink, (c, uid, d) => plaid.createLinkToken(c, uid, d));
exports.bankExchange = withUid('bank', 'bankExchange', bankLink, (c, uid, d) => plaid.exchange(c, uid, d.publicToken, d.institution));
exports.bankSyncNow = withUid('bank', 'bankSyncNow', bank, (c, uid, d) => registry.bankSync(c, uid, d.itemKey));
exports.bankUnlink = withUid('bank', 'bankUnlink', bank, (c, uid, d) => registry.bankUnlink(c, uid, d.itemKey));
exports.bankAuthLink = withUid('bank', 'bankAuthLink', bankLink, (c, uid, d) => truelayer.authLink(c, uid, d));
exports.bankAuthExchange = withUid('bank', 'bankAuthExchange', bankLink, (c, uid, d) => truelayer.exchange(c, uid, d));
exports.plaidWebhook = hook('bank', 'plaidWebhook', (c, r) => plaid.handleWebhook(c, { header: r.headers['plaid-verification'], rawBody: r.rawBody }));
exports.bankSync = onTaskDispatched({ ...opts('bank'), retryConfig: { maxAttempts: 3, minBackoffSeconds: 60 } }, async (req) => { const c = bound('bank')(); await registry.bankSync(c, req.data.uid, req.data.itemKey); });

// -- health --------------------------------------------------------------------------------------------------------------------
const hlth = { bundle: 'b', rate: 'health' };
exports.healthWidget = withUid('health', 'healthWidget', hlth, (c, uid, d) => registry.healthWidget(c, uid, d));
exports.healthTokenCreate = call('health', 'healthTokenCreate', (c, r) => ingest.createToken(c, r));
exports.healthTokenRevoke = call('health', 'healthTokenRevoke', (c, r) => ingest.revokeToken(c, r));
exports.healthTokenList = call('health', 'healthTokenList', (c, r) => ingest.listTokens(c, r));
exports.junctionWebhook = hook('health', 'junctionWebhook', (c, r) => junction.handleWebhook(c, { headers: r.headers, rawBody: r.rawBody }));
exports.terraWebhook = hook('health', 'terraWebhook', (c, r) => terra.handleWebhook(c, { header: r.headers['x-terra-signature'] || r.headers['terra-signature'], rawBody: r.rawBody }));
exports.healthIngest = hook('health', 'healthIngest', (c, r) => ingest.ingest(c, { authorization: r.headers.authorization, body: r.body }));

// -- lookups -------------------------------------------------------------------------------------------------------------------
exports.foodSearch = call('lookups', 'foodSearch', (c, r) => food.search(c, r));
exports.foodBarcode = call('lookups', 'foodBarcode', (c, r) => food.barcode(c, r));
exports.mapsRoute = call('lookups', 'mapsRoute', (c, r) => mapbox.route(c, r));
exports.mapsGeocode = call('lookups', 'mapsGeocode', (c, r) => mapbox.geocode(c, r));
exports.dietStatus = call('ai', 'dietStatus', (c, r) => dietStatus.dietStatus(c, r));   // 'ai' group: it reads whether the AI key exists
exports.weatherForecast = call('lookups', 'weatherForecast', (c, r) => weather.forecast(c, r));

// -- sharing: household, circles, grants -----------------------------------------------------------------------------------------
for (const n of ['createHousehold', 'createInvite', 'joinHousehold', 'leaveHousehold', 'removeMember', 'addPerson', 'renamePerson', 'removePerson', 'setPartnerEdit']) exports[n] = call('core', n, (c, r) => hh[n](c, r));
// a changed name or colour (users/{uid}, written by its owner) reaches the household's member record, which only functions write
exports.onProfileWrite = onDocumentWritten({ ...opts('core'), document: 'users/{uid}' }, async (e) => { if (e.data && e.data.after && e.data.after.exists) await hh.syncMember(bound('core')(), { uid: e.params.uid }); });
for (const n of ['createCircle', 'createCircleInvite', 'previewCircleInvite', 'acceptCircleInvite', 'changeCircleRole', 'leaveCircle', 'removeCircleMember', 'closeCircle', 'transferCircle', 'claimCircle', 'myCircles']) exports[n] = call('core', n, (c, r) => circles[n](c, r));
exports.onUserCreated = v1.region(REGION).runWith({ memory: '256MB', timeoutSeconds: 30 }).auth.user().onCreate(async (user) => { await hh.onUserCreated(bound('core')(), { uid: user.uid, displayName: user.displayName }); await account.applyTicket(bound('core')(), { uid: user.uid, email: user.email }); });   // the sign-up ticket's age band and consents (account/account.js)
exports.dailyPlan = onTaskDispatched({ ...opts('push'), retryConfig: { maxAttempts: 3, minBackoffSeconds: 60 }, rateLimits: { maxConcurrentDispatches: 20 } }, async (req) => { await daily.dailyPlan(bound('push')(), req.data); });

// -- account: sign-up age and consents, AI consent, sign out everywhere (account/account.js; no verified email or plan needed) ------------
exports.completeSignup = call('core', 'completeSignup', (c, r) => account.completeSignup(c, r));
exports.setConsent = call('core', 'setConsent', (c, r) => account.setConsent(c, r));
exports.revokeSessions = call('core', 'revokeSessions', (c, r) => account.revokeSessions(c, r));
exports.signupTicket = call('core', 'signupTicket', (c, r) => account.signupTicket(c, r));   // no sign-in yet: App Check, IP rate, age and consents
// The age step nobody can skip (Identity Platform blocking function). Deployed only when functions/.env sets IDENTITY_PLATFORM=on, because a
// project without Identity Platform refuses blocking functions (docs/RELEASE.md "Identity Platform"). Admin SDK and console accounts skip it.
if (process.env.IDENTITY_PLATFORM === 'on') {
  const identity = require('firebase-functions/v2/identity'); const coreCtx = bound('core');
  exports.beforeUserCreated = identity.beforeUserCreated({ region: REGION, memory: '256MiB', timeoutSeconds: 7, maxInstances: 20 }, async (event) => {
    const u = event.data || {};
    try { await account.beforeCreate(coreCtx(), { email: u.email, providers: (u.providerData || []).map((x) => x.providerId) }); }
    catch (e) { throw new identity.HttpsError('permission-denied', (e && e.code) || 'account.ageRequired'); }
  });
}

// -- data rights, safety ------------------------------------------------------------------------------------------------------------
exports.requestExport = call('rights', 'requestExport', (c, r) => exp.requestExport(c, r));
exports.requestDeletion = call('rights', 'requestDeletion', (c, r) => del.requestDeletion(c, r));
exports.cancelDeletion = call('rights', 'cancelDeletion', (c, r) => del.cancelDeletion(c, r));
exports.reportItem = call('core', 'reportItem', (c, r) => safety.reportItem(c, r));
exports.blockUser = call('core', 'blockUser', (c, r) => safety.blockUser(c, r));
exports.unblockUser = call('core', 'unblockUser', (c, r) => safety.unblockUser(c, r));
exports.dataRights = onTaskDispatched({ ...opts('rights'), retryConfig: { maxAttempts: 5, minBackoffSeconds: 300 } }, async (req) => {
  const c = bound('rights')(); if (req.data.jobId) await exp.runExport(c, req.data); else await del.runDeletion(c, req.data); });
exports.onAuthUserDeleted = v1.region(REGION).runWith({ memory: '1GB', timeoutSeconds: 540, secrets: [], failurePolicy: true }).auth.user().onDelete(async (user) => { await del.onUserDeleted(bound('rights')(), { uid: user.uid, email: user.email || null }); });   // the email also clears the waitlist entry (deletion.js eraseWaitlist); failurePolicy: retried on failure (eraseAll is idempotent)
exports.purgeOld = onSchedule({ ...opts('rights'), schedule: 'every day 04:07' }, async () => { const c = bound('rights')(); await purgeMod.purge(c, { limit: 2000 }); await del.stuck(c); await circles.reap(c); await skinShare.reap(c); });

// -- grocery: Kroger cart (grocery-kroger.js) ------------------------------------------------------------------------------------
const kroger = lazy('./grocery-kroger');
for (const [n, f] of [['krogerStatus', 'status'], ['krogerConnect', 'connect'], ['krogerDisconnect', 'disconnect'], ['krogerStores', 'stores'], ['krogerMatch', 'match'], ['krogerAdd', 'add'], ['krogerOffers', 'offers']]) exports[n] = call('grocery', n, (c, r) => kroger[f](c, r));
const recipe = lazy('./grocery-recipe'); const groceryStatus = lazy('./grocery-status');
exports.groceryStatus = call('grocery', 'groceryStatus', (c, r) => groceryStatus.status(c, r));
exports.groceryRecipe = call('lookups', 'groceryRecipe', (c, r) => recipe.read(c, r));
// Kroger sends the person's browser back here (GET, no App Check possible): the one-use state is the proof
const krogerCtx = bound('grocery');
exports.groceryKrogerCallback = onRequest(opts('grocery'), async (req, res) => {
  res.set('cache-control', 'no-store'); res.set('referrer-policy', 'no-referrer');
  const out = await kroger.callback(krogerCtx(), req.query || {}).catch(() => ({ status: 500, text: 'Something went wrong. Go back to the app.' }));
  if (out.redirect) res.redirect(303, out.redirect); else res.status(out.status).type('text/plain').send(out.text);
});

// -- calendar: other calendars (Google, Microsoft, iCloud), holidays and links, and sharing free times (calendar/*.js) -------------------
const calSync = lazy('./calendar/sync'); const calShare = lazy('./calendar/share');
exports.calendarSync = call('calendar', 'calendarSync', (c, r) => calSync.run(c, r));
exports.calendarShare = call('calendar', 'calendarShare', (c, r) => calShare.run(c, r));
// Google and Microsoft send the browser back here (GET, no App Check possible): the one-use state is the proof
const calendarCtx = bound('calendar');
exports.calendarOauthCallback = onRequest(opts('calendar'), async (req, res) => {
  res.set('cache-control', 'no-store'); res.set('referrer-policy', 'no-referrer');
  const out = await calSync.callback(calendarCtx(), req.query || {}).catch(() => ({ status: 500, text: 'Something went wrong. Go back to the app.' }));
  if (out.redirect) res.redirect(303, out.redirect); else res.status(out.status).type('text/plain').send(out.text);
});
// the booking and poll pages and the private .ics link, for people without the app: the 192-bit token in the address is the proof
// rate limited per caller IP hash and per link (calendar/share.js serve; launch audit B8); out.headers carries Retry-After on a 429
const limit = require('./lib/limit');
exports.calendarPublic = onRequest(opts('calendar'), async (req, res) => {
  const out = await calShare.serve(calendarCtx(), { method: req.method, query: req.query || {}, body: req.body, ip: limit.ipOf({ rawRequest: req }) }).catch(() => ({ status: 500, type: 'text/plain', body: 'Something went wrong.', headers: {} }));
  res.set(out.headers); res.status(out.status).type(out.type).send(out.body);
});

// -- admin: the one-click live test ------------------------------------------------------------------------------------------------
// Callable by an account whose token has admin:true (set by hand with the Admin SDK; never from the app). Runs one adapter's selfTest.
exports.adapterSelfTest = call('admin', 'adapterSelfTest', async (c, r) => {
  if (!(r.auth && r.auth.token && r.auth.token.admin === true) || !(r.app && r.app.appId)) fail('entitlement.required');
  return registry.selfTest(c, String((r.data || {}).adapter || ''));
});

// One-off R-9 migration (CEO 2026-12-18): admin token only; dryRun unless {apply:true}. See sharing/migrate-r9.js.
exports.migrateR9 = call('admin', 'migrateR9', async (c, r) => {
  if (!(r.auth && r.auth.token && r.auth.token.admin === true) || !(r.app && r.app.appId)) fail('entitlement.required');
  return require('./sharing/migrate-r9').migrate(c, { apply: (r.data || {}).apply === true });
});

// -- admin site (admin/, docs/ADMIN.md): each checks the admin claim and a fresh sign-in, validates, and logs to adminLog ----------------
const adminSite = lazy('./admin/index');
for (const n of ['setLanding', 'restoreLanding', 'setFlag', 'setBudget', 'setSupport', 'getStats', 'communityQueue', 'communityReview', 'waitlistList', 'waitlistDelete']) exports[n] = call('site', n, (c, r) => adminSite[n](c, r));

// -- files, voice, chores helper, skin link ----------------------------------------------------------------------------------------
exports.notifyMember = call('push', 'notifyMember', (c, r) => notify.notifyMember(c, r));
exports.storagePut = call('files', 'storagePut', (c, r) => files.upload(c, r));
exports.storageGet = call('files', 'storageGet', (c, r) => files.url(c, r));
exports.storageDrop = call('files', 'storageDrop', (c, r) => files.drop(c, r));
exports.voiceTranscribe = call('files', 'voiceTranscribe', (c, r) => voice.transcribe(c, r));
exports.choreProofPut = call('files', 'choreProofPut', (c, r) => files.proofPut(c, r));
exports.choreProofDrop = call('files', 'choreProofDrop', (c, r) => files.proofDrop(c, r));
exports.choreHelperCreate = call('files', 'choreHelperCreate', (c, r) => helper.create(c, r));
exports.choreHelperRevoke = call('files', 'choreHelperRevoke', (c, r) => helper.revoke(c, r));
exports.skinStatus = call('ai', 'skinStatus', (c, r) => skinStatus.status(c, r));   // 'ai' group: it reads whether the AI key exists
exports.skinShareCreate = call('files', 'skinShareCreate', (c, r) => skinShare.create(c, r));
exports.skinShareRevoke = call('files', 'skinShareRevoke', (c, r) => skinShare.revoke(c, r));
exports.skinShareOpens = call('files', 'skinShareOpens', (c, r) => skinShare.opens(c, r));
// Public pages (no App Check possible: the reader has no app); each checks its own signed token or unguessable id, and answers any origin (no cookies are involved).
exports.choreHelperPage = hook('files', 'choreHelperPage', (c, r) => helper.page(c, { body: r.body }), { cors: true });
exports.choreHelperTick = hook('files', 'choreHelperTick', (c, r) => helper.tick(c, { body: r.body }), { cors: true });
exports.helperTickSweep = onSchedule({ ...opts('files'), schedule: 'every 60 minutes', timeoutSeconds: 120 }, async () => { await helper.sweep(bound('files')()); });
exports.skinShareData = hook('files', 'skinShareData', (c, r) => skinShare.data(c, { body: r.body }), { cors: true });

// -- Pledge: money stakes (server holds the card; nothing is charged unless every lock in pledge/stakes.js is open) and Strava days ----
const stakes = lazy('./pledge/stakes'); const strava = lazy('./adapters/strava');
exports.stakeStatus = withUid('pledge', 'stakeStatus', {}, (c, uid, d) => stakes.status(c, uid, d));
exports.stakeArm = withUid('pledge', 'stakeArm', {}, (c, uid, d) => stakes.arm(c, uid, d));
exports.stakeCancel = withUid('pledge', 'stakeCancel', {}, (c, uid, d) => stakes.cancel(c, uid, d));
exports.stakeSweep = onSchedule({ ...opts('pledge'), schedule: 'every day 04:23', timeoutSeconds: 300 }, async () => { const c = bound('pledge')(); const q = await c.db.collection('stakes').where('status', '==', 'armed').limit(500).get(); await stakes.sweep(c, q.docs.map((d) => d.data())); });
// Strava days are part of Pledge (Body). Stakes need no plan check of their own: no money moves while pledge/stakes.js's three locks are shut (CEO not approved)
exports.stravaConnect = withUid('pledge', 'stravaConnect', { bundle: 'b' }, (c, uid) => strava.connect(c, uid));
exports.stravaExchange = withUid('pledge', 'stravaExchange', { bundle: 'b' }, (c, uid, d) => strava.exchange(c, uid, d));
exports.stravaDays = withUid('pledge', 'stravaDays', { bundle: 'b' }, (c, uid, d) => strava.days(c, uid, d));

// -- operations: daily backup, AI spend watch, Firestore anomaly alert, error reports, uptime (ops/*.js; docs/runbooks/, docs/RELEASE.md G-J) ----
const opsMod = { backup: lazy('./ops/backup'), spend: lazy('./ops/spend'), usage: lazy('./ops/usage-watch'), errors: lazy('./ops/client-error'), uptime: lazy('./ops/uptime') };
const projectId = () => process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || (() => { try { return JSON.parse(process.env.FIREBASE_CONFIG || '{}').projectId; } catch (_) { return undefined; } })();
const opsCtx = bound('ops'); const UTC = { timeZone: 'Etc/UTC' };
exports.backupFirestore = onSchedule({ ...opts('ops'), ...UTC, schedule: 'every day 02:41', timeoutSeconds: 540 }, async () => { await opsMod.backup.run(opsCtx(), { projectId: projectId() }); });
exports.spendWatch = onSchedule({ ...opts('ops'), ...UTC, schedule: 'every 10 minutes' }, async () => { await opsMod.spend.watch(opsCtx()); });
exports.usageWatch = onSchedule({ ...opts('ops'), ...UTC, schedule: 'every 60 minutes' }, async () => { await opsMod.usage.watch(opsCtx(), { projectId: projectId() }); });
exports.uptimeCheck = onSchedule({ ...opts('ops'), ...UTC, schedule: 'every 15 minutes' }, async () => { await opsMod.uptime.run(opsCtx(), { projectId: projectId(), region: REGION }); });
// the app's error reports, through the hosting rewrite /api/client-error (same origin); no sign-in or App Check (a crash can come first)
exports.clientError = onRequest({ ...opts('ops'), secrets: [defined.ERROR_SALT], timeoutSeconds: 10, concurrency: 80 }, async (req, res) => {
  res.set('cache-control', 'no-store');
  const out = await opsMod.errors.handle(opsCtx(), { method: req.method, rawBody: req.rawBody ? req.rawBody.toString('utf8') : '', headers: req.headers, ip: req.headers['x-forwarded-for'] || req.ip || '' })
    .catch(() => ({ status: 500, body: { code: 'server.error' } }));
  if (out.body) res.status(out.status).json(out.body); else res.status(out.status).end();
});
// the landing page's view and sign-up counters and its waitlist, through the hosting rewrites /api/landing-event and /api/landing-waitlist (ops/landing.js):
// no sign-in or App Check (the page loads no Firebase SDK); nothing about the visitor is read but what the body says, and for the waitlist
// the caller's IP (the trusted X-Forwarded-For hop, lib/limit.js forwardedIp), only to key a hashed per-day rate counter (ipHit; never stored)
const landingMod = lazy('./ops/landing');
const LANDING_HOPS = Number(process.env.LANDING_XFF_HOPS) || 2;   // behind the Hosting rewrite: browser, then Hosting (lib/limit.js forwardedIp)
const landingHttp = (name, fn) => onRequest({ ...opts('ops'), timeoutSeconds: 10, concurrency: 80 }, async (req, res) => {
  res.set('cache-control', 'no-store');
  const c = opsCtx(), r = ridOf(req, c.id);
  const out = await withRequest(r.rid, () => fn(c, { method: req.method, rawBody: req.rawBody ? req.rawBody.toString('utf8') : '', headers: req.headers || {}, hops: LANDING_HOPS, ip: limit.forwardedIp(req.headers, LANDING_HOPS) }), r.trace).catch(() => ({ status: 500, body: { code: 'server.error' } }));
  if (out.status === 429 && out.body && out.body.retryAfterSec) res.set('retry-after', String(out.body.retryAfterSec));
  if (out.body) res.status(out.status).json(out.body); else res.status(out.status).end();
});
exports.landingEvent = landingHttp('landingEvent', (c, r) => landingMod.handleEvent(c, { method: r.method, rawBody: r.rawBody }));
exports.landingWaitlist = landingHttp('landingWaitlist', (c, r) => landingMod.handleWaitlist(c, r));             // Origin and JSON checked inside (ops/landing.js)
exports.landingWaitlistLeave = landingHttp('landingWaitlistLeave', (c, r) => landingMod.handleLeave(c, r));
// anonymous screen counts (LAUNCH-READINESS MK-5), through the hosting rewrite /api/feature-count (ops/feature-count.js): names and numbers only
const featureMod = lazy('./ops/feature-count');
exports.featureCount = landingHttp('featureCount', (c, r) => featureMod.handle(c, { method: r.method, rawBody: r.rawBody }));
