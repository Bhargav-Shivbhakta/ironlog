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
const { REGION, SECRETS, OPTIONS } = require('./runtime/groups');
const { build } = require('./runtime/ctx');
const { callable, httpResult } = require('./lib/callable');
const { requireEntitled } = require('./lib/entitled');
const { fail } = require('./lib/errors');

const defined = {}; for (const names of Object.values(SECRETS)) for (const n of names) defined[n] = defined[n] || defineSecret(n);
const secretsOf = (g) => SECRETS[g].map((n) => defined[n]);
const opts = (g, extra = {}) => ({ region: REGION, ...OPTIONS[g], secrets: secretsOf(g), ...extra });
const ctxFor = (g) => build({ secrets: Object.fromEntries(SECRETS[g].map((n) => [n, defined[n]])), region: REGION });
const bound = (g) => { let c; return () => (c = c || ctxFor(g)); };

// -- helpers -------------------------------------------------------------------------------------------------------------------
const call = (g, name, fn) => { const c = bound(g); return onCall({ ...opts(g), enforceAppCheck: true, consumeAppCheckToken: false }, (req) => callable(c(), name, HttpsError, (r) => fn(c(), r))(req)); };
// signed-in + bundle + rate group, then `fn(ctx, uid, data)` (for adapter functions that take a uid)
const withUid = (g, name, o, fn) => call(g, name, async (ctx, req) => { const { uid } = await requireEntitled(ctx, req, o); return fn(ctx, uid, req.data || {}); });
const hook = (g, name, fn) => { const c = bound(g); return onRequest({ ...opts(g), cors: false }, async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ code: 'input.invalid' }); return; }
  const out = await httpResult(c(), name, () => fn(c(), { headers: req.headers, rawBody: req.rawBody ? req.rawBody.toString('utf8') : '', body: req.body })); res.status(out.status).json(out.body); }); };

const ai = require('./ai/door'); const byok = require('./ai/byok');
const ent = require('./billing/entitlements'); const paddle = require('./billing/paddle'); const apple = require('./billing/apple'); const google = require('./billing/google');
const plaid = require('./adapters/plaid'); const truelayer = require('./adapters/truelayer'); const junction = require('./adapters/junction'); const terra = require('./adapters/terra');
const ingest = require('./adapters/ingest'); const food = require('./adapters/food'); const mapbox = require('./adapters/mapbox'); const weather = require('./adapters/openmeteo');
const receipts = require('./adapters/receipts'); const reg = require('./push/register'); const rem = require('./push/reminders');
const exp = require('./data-rights/export'); const del = require('./data-rights/deletion'); const safety = require('./data-rights/safety'); const { purge } = require('./data-rights/purge');
const registry = require('./runtime/registry');
const hh = require('./sharing/household'); const circles = require('./sharing/circles'); const daily = require('./push/daily');

// -- AI ------------------------------------------------------------------------------------------------------------------------
exports.aiRun = call('ai', 'aiRun', (c, r) => ai.run(c, r));
exports.byokSave = call('ai', 'byokSave', (c, r) => byok.save(c, r));
exports.byokRemove = call('ai', 'byokRemove', (c, r) => byok.remove(c, r));
exports.byokTest = call('ai', 'byokTest', (c, r) => byok.test(c, r));
exports.byokToggle = call('ai', 'byokToggle', (c, r) => byok.toggle(c, r));
exports.receiptRead = call('ai', 'receiptRead', (c, r) => receipts.read(c, r));

// -- billing -------------------------------------------------------------------------------------------------------------------
exports.startTrial = withUid('billing', 'startTrial', { allowFree: true }, (c, uid) => ent.startTrial(c, uid));
exports.billingId = withUid('billing', 'billingId', { allowFree: true }, (c, uid) => paddle.newBillingId(c, uid));
exports.billingPortal = withUid('billing', 'billingPortal', { allowFree: true, rate: 'billingPortal' }, (c, uid) => paddle.portalLink(c, uid));
exports.appleRefresh = withUid('billing', 'appleRefresh', { allowFree: true }, (c, uid, d) => apple.refreshEntitlement(c, uid, d));
exports.googleRefresh = withUid('billing', 'googleRefresh', { allowFree: true }, (c, uid, d) => google.refreshEntitlement(c, uid, d));
exports.paddleWebhook = hook('billing', 'paddleWebhook', (c, r) => paddle.handleWebhook(c, { signature: r.headers['paddle-signature'], rawBody: r.rawBody }));
exports.appleNotifications = hook('billing', 'appleNotifications', (c, r) => apple.handleNotification(c, { signedPayload: (r.body || {}).signedPayload }));
exports.googlePlayRtdn = hook('billing', 'googlePlayRtdn', (c, r) => google.handlePush(c, { authorization: r.headers.authorization, body: r.body }));
exports.entitlementSweep = onSchedule({ ...opts('billing'), schedule: 'every day 03:17', timeoutSeconds: 300 }, async () => { const c = bound('billing')(); await ent.sweep(c, {}); });

// -- push and reminders ----------------------------------------------------------------------------------------------------------
exports.registerPush = call('push', 'registerPush', (c, r) => reg.register(c, r));
exports.unregisterPush = call('push', 'unregisterPush', (c, r) => reg.unregister(c, r));
exports.onReminderWrite = onDocumentWritten({ ...opts('push'), document: 'users/{uid}/reminders/{id}' }, async (e) => {
  const after = e.data && e.data.after && e.data.after.exists ? e.data.after.data() : null; await rem.onReminderWritten(bound('push')(), { uid: e.params.uid, id: e.params.id, after }); });
exports.onInboxCreate = onDocumentCreated({ ...opts('push'), document: 'users/{uid}/inbox/{id}' }, async (e) => { await rem.onInboxCreated(bound('push')(), { uid: e.params.uid, id: e.params.id, data: e.data.data() }); });
const SHARDS = 8;   // queues reminders00..reminders07; REMINDER_SHARDS (secret) may use fewer
for (let i = 0; i < SHARDS; i++) exports[`reminders${String(i).padStart(2, '0')}`] = onTaskDispatched({ ...opts('push'), retryConfig: { maxAttempts: 3, minBackoffSeconds: 30 }, rateLimits: { maxConcurrentDispatches: 20 } }, async (req) => { await rem.sendReminder(bound('push')(), req.data); });

// -- bank ----------------------------------------------------------------------------------------------------------------------
const bank = { bundle: 'h', rate: 'bank' }; const bankLink = { ...bank, mfa: 'bank' };   // linking a bank needs a second factor in this sign-in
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
exports.weatherForecast = call('lookups', 'weatherForecast', (c, r) => weather.forecast(c, r));

// -- sharing: household, circles, grants -----------------------------------------------------------------------------------------
for (const n of ['createHousehold', 'createInvite', 'joinHousehold', 'leaveHousehold', 'removeMember', 'addPerson', 'renamePerson', 'removePerson']) exports[n] = call('core', n, (c, r) => hh[n](c, r));
for (const n of ['createCircle', 'createCircleInvite', 'previewCircleInvite', 'acceptCircleInvite', 'changeCircleRole', 'leaveCircle', 'removeCircleMember', 'closeCircle', 'transferCircle', 'claimCircle', 'myCircles']) exports[n] = call('core', n, (c, r) => circles[n](c, r));
exports.onUserCreated = v1.region(REGION).runWith({ memory: '256MB', timeoutSeconds: 30 }).auth.user().onCreate(async (user) => { await hh.onUserCreated(bound('core')(), { uid: user.uid, displayName: user.displayName }); });
exports.dailyPlan = onTaskDispatched({ ...opts('push'), retryConfig: { maxAttempts: 3, minBackoffSeconds: 60 }, rateLimits: { maxConcurrentDispatches: 20 } }, async (req) => { await daily.dailyPlan(bound('push')(), req.data); });

// -- data rights, safety ------------------------------------------------------------------------------------------------------------
exports.requestExport = call('rights', 'requestExport', (c, r) => exp.requestExport(c, r));
exports.requestDeletion = call('rights', 'requestDeletion', (c, r) => del.requestDeletion(c, r));
exports.cancelDeletion = call('rights', 'cancelDeletion', (c, r) => del.cancelDeletion(c, r));
exports.reportItem = call('core', 'reportItem', (c, r) => safety.reportItem(c, r));
exports.blockUser = call('core', 'blockUser', (c, r) => safety.blockUser(c, r));
exports.unblockUser = call('core', 'unblockUser', (c, r) => safety.unblockUser(c, r));
exports.dataRights = onTaskDispatched({ ...opts('rights'), retryConfig: { maxAttempts: 5, minBackoffSeconds: 300 } }, async (req) => {
  const c = bound('rights')(); if (req.data.jobId) await exp.runExport(c, req.data); else await del.runDeletion(c, req.data); });
exports.onAuthUserDeleted = v1.region(REGION).runWith({ memory: '1GB', timeoutSeconds: 540, secrets: [] }).auth.user().onDelete(async (user) => { await del.onUserDeleted(bound('rights')(), { uid: user.uid }); });
exports.purgeOld = onSchedule({ ...opts('rights'), schedule: 'every day 04:07' }, async () => { const c = bound('rights')(); await purge(c, { limit: 2000 }); await circles.reap(c); });

// -- admin: the one-click live test ------------------------------------------------------------------------------------------------
// Callable by an account whose token has admin:true (set by hand with the Admin SDK; never from the app). Runs one adapter's selfTest.
exports.adapterSelfTest = call('admin', 'adapterSelfTest', async (c, r) => {
  if (!(r.auth && r.auth.token && r.auth.token.admin === true) || !(r.app && r.app.appId)) fail('entitlement.required');
  return registry.selfTest(c, String((r.data || {}).adapter || ''));
});
