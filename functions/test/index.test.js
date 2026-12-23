'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req } = require('./support/ctx');
const { camel } = require('../runtime/ctx');
const { SECRETS } = require('../runtime/groups');

test('index.js loads and exports every deployable function; every task queue name maps to an exported task function', () => {
  process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'demo-homehub';
  const ex = require('../index.js'); const names = Object.keys(ex);
  for (const n of ['aiRun', 'paddleWebhook', 'appleNotifications', 'googlePlayRtdn', 'plaidWebhook', 'junctionWebhook', 'terraWebhook', 'healthIngest', 'requestExport', 'requestDeletion', 'cancelDeletion', 'reportItem', 'blockUser', 'dataRights', 'bankSync', 'dailyPlan', 'createHousehold', 'acceptCircleInvite', 'onUserCreated', 'reminders00', 'entitlementSweep', 'purgeOld', 'onAuthUserDeleted', 'adapterSelfTest', 'mapsGeocode', 'dietStatus', 'storagePut', 'storageGet', 'storageDrop', 'voiceTranscribe', 'choreProofPut', 'choreProofDrop', 'choreHelperCreate', 'choreHelperRevoke', 'choreHelperPage', 'skinStatus', 'communityQueue', 'communityReview', 'waitlistList', 'waitlistDelete', 'skinShareCreate', 'skinShareRevoke', 'skinShareOpens', 'skinShareData', 'choreHelperTick', 'helperTickSweep', 'setPartnerEdit', 'onProfileWrite', 'migrateR9', 'groceryRecipe', 'groceryStatus', 'krogerOffers']) assert.ok(names.includes(n), n);
  for (const q of ['bank-sync', 'data-rights', 'daily-plan', 'reminders-00', 'reminders-07']) assert.ok(names.includes(camel(q)), q);
});
test('every secret a module reads is declared in some group (no silent "undefined" in production)', () => {
  const fs = require('node:fs'); const path = require('node:path'); const declared = new Set(Object.values(SECRETS).flat()); const missing = new Set();
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', 'test'].includes(f.name)) continue; const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/secret\('([A-Z][A-Z0-9_]+)'\)/g)) if (!declared.has(m[1])) missing.add(m[1]); } };
  walk(path.join(__dirname, '..')); assert.deepEqual([...missing], []);
});
test('logs never hold secrets, device tokens, free text or keys, whatever the function does', async () => {
  const MARK = ['MARK-KEY-9f3a', 'MARK-TOKEN-77c1', 'MARK-NOTE-31dd'];
  const c = testCtx(); const { reportItem } = require('../data-rights/safety'); const reg = require('../push/register');
  await reportItem(c, req('ua', { kind: 'item', targetId: 'x', reason: 'spam', note: MARK[2] }));
  await reg.register(c, req('ua', { token: `${MARK[1]}-aaaaaaaaaaaaaaaaaaaa`, door: 'today', platform: 'web' })).catch(() => {});
  await require('../ai/byok').save(c, req('ua', { provider: 'anthropic', key: require('./support/fakes').fakeKey(MARK[0]) })).catch(() => {});
  const all = JSON.stringify(c._.logs); for (const m of MARK) assert.ok(!all.includes(m), m);
  assert.ok(c._.logs.length > 0);
});
