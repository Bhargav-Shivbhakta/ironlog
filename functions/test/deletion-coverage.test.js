'use strict';
// Account deletion covers everything (release hardening 2026-12-26). The privacy policy says: "your account, your data and your files are
// erased", and names what is kept. This test lists every top-level collection the server code names, and for each one says how deletion
// erases it or why it is kept. A new collection fails here until someone decides. Then it seeds one person in every erased place and
// checks that nothing of theirs is left, and nothing of anyone else's is gone.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'); const path = require('path');
const { testCtx } = require('./support/ctx');
const { MemDb } = require('./support/memdb');
// MemDb filters by field only; the real SDK also filters on the document id ('__name__', as eraseIdem does). Teach the fake that one thing.
function withNameFilter(db) {
  const C = Object.getPrototypeOf(db.collection('x')); const Q = Object.getPrototypeOf(C);
  if (!Q.__named) { const where = Q.where; Q.where = function (f, op, v) { const q = where.call(this, f === '__name__' ? '__id__' : f, op, v); return q; }; Q.__named = true; }
  return db;
}
const D = require('../data-rights/deletion');
const { sha256 } = require('../lib/crypto');

const ERASED = {
  users: 'recursiveDelete(users/{uid}) with every subcollection',
  households: 'household.detach: the membership; the last member closes the household (recursiveDelete) and its files',
  circles: 'circles.detachAll',
  community: 'community.erase: shared routines and reviews, owner records, own reports, community/people/users/{uid}',
  waitlist: 'eraseWaitlist: waitlist/{sha256(lower-case email)} of the account address',
  idem: 'eraseIdem: idem/ai_{uid}_* (stored AI answers); TTL too',
  deletions: 'tombstone {status, doneAt, expireAt} only; TTL after 30 days',
};
for (const c of D.BY_UID) ERASED[c] = 'BY_UID: where uid == {uid}';
for (const c of D.BY_DOC) ERASED[c] = 'BY_DOC: {collection}/{uid}';
for (const [c, f] of D.BY_FIELD) ERASED[c] = `BY_FIELD: where ${f} == {uid}`;
const KEPT = {
  billingEvents: 'policy: billing event records without personal details, up to 400 days (TTL)',
  reports: 'policy: reports the person made about other people\'s content',
  adminLog: 'admin actions; holds a uid only for an admin "look up user" (pseudonymous); no email or content',
  opsErrors: 'error reports, scrubbed of personal data, no sender id (ops/client-error.js); TTL',
  opsRate: 'a hashed client key per hour; TTL 2 days',
  ipLimits: 'sha256(ip|day) counters; TTL 2 days',
  signupTickets: 'keyed by a hash of the email, age band and birth year for 30 minutes; TTL 1 day',
  helperTicks: 'household chore ticks from a helper link (no account data); closed with the household; TTL',
  caches: 'public food, beauty and weather lookups; no person',
  featureStats: 'anonymous counts', siteStats: 'anonymous counts', vitalStats: 'anonymous counts',
  config: 'site switches', site: 'site settings', siteVersions: 'landing page history', ops: 'backups, spend, alerts: no person',
};
const NOT_FIRESTORE = new Set(['exports', 'skinPhotos', 'projects', 'locations']);   // Storage prefixes and Google API paths

function collectionsInCode() {
  const ROOT = path.join(__dirname, '..'); const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', 'test', 'scripts'].includes(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p); } };
  walk(ROOT); const out = new Map();
  for (const f of files) { const t = fs.readFileSync(f, 'utf8'); const rel = path.relative(ROOT, f);
    for (const m of t.matchAll(/\.(?:doc|collection)\(\s*['`]([a-zA-Z]+)(?:\/|['`])/g)) out.set(m[1], rel);
    for (const m of t.matchAll(/`([a-z][a-zA-Z]+)\/\$\{/g)) out.set(m[1], rel); }
  return out;
}

test('every top-level collection the server writes is either erased on deletion or kept for a stated reason', () => {
  const found = collectionsInCode(); assert.ok(found.size > 30, 'the scan finds the collections (' + found.size + ')');
  const open = [...found].filter(([c]) => !ERASED[c] && !KEPT[c] && !NOT_FIRESTORE.has(c)).map(([c, f]) => `${c} (${f})`);
  assert.deepEqual(open, [], 'decide for each: erase it in data-rights/deletion.js, or keep it and say why (and check the privacy policy)');
  const both = Object.keys(ERASED).filter((c) => KEPT[c]); assert.deepEqual(both, []);
});

const AUTH_EMAIL = 'person.a@example.test';
function seeded() {
  const deleted = []; const storageDel = [];
  const c = testCtx({ deleted, storage: { deletePrefix: async (p) => { storageDel.push(p); } } });
  c.auth.email = async (uid) => (uid === 'ua' ? 'Person.A@Example.test' : null);
  const db = c._.db; withNameFilter(db);
  db.seed('idem/ai_ua_abc', { __id__: 'ai_ua_abc', state: 'done', result: { text: 'an AI answer' } }); db.seed('idem/ai_ub_abc', { __id__: 'ai_ub_abc', state: 'done' }); db.seed('idem/ai_uab_x', { __id__: 'ai_uab_x' });
  db.seed('invites/iu', { createdBy: 'ub', usedBy: 'ua', type: 'household' });
  db.seed('users/ua', { displayName: 'A', householdId: 'h1' }); db.seed('users/ua/todo/t1', { title: 'x' }); db.seed('users/ua/account/usage', { ai: 1 });
  db.seed('users/ub', { displayName: 'B', householdId: 'h1' }); db.seed('users/ub/todo/t9', { title: 'keep' });
  db.seed('households/h1', { createdBy: 'ub' }); db.seed('households/h1/members/ua', {}); db.seed('households/h1/members/ub', {});
  for (const col of D.BY_UID) { db.seed(`${col}/a-${col}`, { uid: 'ua' }); db.seed(`${col}/b-${col}`, { uid: 'ub' }); }
  for (const col of D.BY_DOC) { db.seed(`${col}/ua`, { x: 1 }); db.seed(`${col}/ub`, { x: 1 }); }
  db.seed('userSecrets/ua', { pastHouseholds: ['hOld'] }); db.seed('households/hOld', { createdBy: 'uc' }); db.seed('households/hOld/members/uc', {});
  db.seed('invites/ia', { createdBy: 'ua', type: 'household' }); db.seed('invites/ib', { createdBy: 'ub', type: 'household' });
  db.seed('groceryKrogerStates/ka', { uid: 'ua' }); db.seed('groceryKrogerStates/kb', { uid: 'ub' });
  db.seed(`waitlist/${sha256(AUTH_EMAIL)}`, { email: AUTH_EMAIL, first: 1 }); db.seed(`waitlist/${sha256('someone.else@example.test')}`, { email: 'someone.else@example.test' });
  db.seed('community/owners/items/r1', { uid: 'ua', kind: 'routines' }); db.seed('community/routines/items/r1', { by: 'A', state: 'live' });
  db.seed('billingEvents/e1', { provider: 'paddle', type: 'x' });
  return { c, db, deleted, storageDel };
}

test('deletion: every erased place is empty for the person, the partner keeps everything, the waitlist address goes', async () => {
  const { c, db, deleted, storageDel } = seeded();
  await D.eraseAll(c, 'ua');
  const left = db.paths('').filter((p) => /(^|\/)(ua|a-[a-zA-Z]+|ia|iu|ka|r1|ai_ua_abc)(\/|$)/.test(p) && p !== 'deletions/ua');
  assert.deepEqual(left, [], 'nothing of the person is left');
  assert.equal(db.read(`waitlist/${sha256(AUTH_EMAIL)}`), undefined, 'the account address is off the waitlist (matched case-insensitively)');
  assert.ok(db.read(`waitlist/${sha256('someone.else@example.test')}`), 'other addresses stay');
  for (const p of ['users/ub', 'users/ub/todo/t9', 'households/h1/members/ub', 'invites/ib', 'groceryKrogerStates/kb', 'billingEvents/e1', 'idem/ai_ub_abc', 'idem/ai_uab_x', 'households/hOld/members/uc', ...D.BY_UID.map((x) => `${x}/b-${x}`), ...D.BY_DOC.map((x) => `${x}/ub`)]) assert.ok(db.read(p), 'kept: ' + p);
  assert.deepEqual(deleted, ['ua'], 'the Auth user goes, last');
  assert.ok(storageDel.includes('users/ua/') && storageDel.includes('exports/ua/') && storageDel.includes('skinPhotos/ua/') && storageDel.includes('households/h1/files/ua/'));
  assert.ok(!storageDel.includes('households/h1/'), 'the household goes on (the partner is in it): its folder stays');
  assert.ok(storageDel.includes('households/hOld/files/ua/') && !storageDel.includes('households/hOld/'), 'K-10 H5: the files in a household left earlier go; that household stays');
  assert.equal(db.read('deletions/ua').householdId, 'h1', 'K-10 H4: the household id is saved before detach');
});

test('deletion: the last member closes the household, and its whole file folder goes', async () => {
  const { c, db, storageDel } = seeded(); db.store.delete('households/h1/members/ub');
  await D.eraseAll(c, 'ua');
  assert.equal(db.paths('households/h1').length, 0); assert.ok(storageDel.includes('households/h1/'));
});

test('deletion by the Auth trigger: the address comes with the event (the Auth user is already gone)', async () => {
  const { c, db } = seeded(); c.auth.email = async () => null;
  await D.onUserDeleted(c, { uid: 'ua', email: AUTH_EMAIL.toUpperCase() });
  assert.equal(db.read(`waitlist/${sha256(AUTH_EMAIL)}`), undefined);
});

test('K-10 H4: a run that fails after leaving the household is retried and still erases the household files', async () => {
  const { c, db, storageDel } = seeded(); db.store.delete('households/h1/members/ub'); let failOnce = true;
  const real = c.storage.deletePrefix; c.storage.deletePrefix = async (p) => { if (p === 'users/ua/' && failOnce) { failOnce = false; throw new Error('storage 503'); } return real(p); };
  await assert.rejects(D.eraseAll(c, 'ua')); assert.equal(db.read('users/ua').householdId, '', 'detach ran');
  await D.eraseAll(c, 'ua');
  assert.ok(storageDel.includes('households/h1/files/ua/') && storageDel.includes('households/h1/'));
});
test('K-10 H5: leaving a household records it (server-only), so a later deletion erases the files left there', async () => {
  const household = require('../sharing/household'); const { c, db, storageDel } = seeded();
  await household.detach(c, 'ua'); assert.deepEqual(db.read('userSecrets/ua').pastHouseholds, ['hOld', 'h1']);
  db.seed('users/ua', { displayName: 'A', householdId: '' }); await D.eraseAll(c, 'ua');
  assert.ok(storageDel.includes('households/h1/files/ua/') && storageDel.includes('households/hOld/files/ua/'));
});
test('the tombstone after a full run holds no household id or anything personal', async () => {
  const { c, db } = seeded(); db.seed('deletions/ua', { status: 'pending', runAt: c._.clock.t, requestedAt: c._.clock.t });
  assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt: c._.clock.t }), { done: true });
  assert.deepEqual(Object.keys(db.read('deletions/ua')).sort(), ['doneAt', 'expireAt', 'status']);
});
test('stuck deletions (pending a day past their time) raise one alert with counts only', async () => {
  const c = testCtx(); const db = c._.db; c.flags = async () => ({});
  db.seed('deletions/u1', { status: 'pending', runAt: c._.clock.t - 3 * 86400e3, cancelFailedAt: 1 }); db.seed('deletions/u2', { status: 'pending', runAt: c._.clock.t - 3600e3 });
  db.seed('deletions/u3', { status: 'blocked', runAt: 1 }); db.seed('deletions/u4', { status: 'done', doneAt: 1 });
  assert.deepEqual(await D.stuck(c), { stuck: 1 });
  assert.ok(c._.logs.some(([lvl, m, f]) => lvl === 'E' && m === 'ops alert' && f.kind === 'deletion'), 'an ops alert of kind deletion');
  assert.equal(require('../adapters/resend').OPS_TITLES.deletion, 'Account deletions are late');
  db.store.delete('deletions/u1'); assert.deepEqual(await D.stuck(c), { stuck: 0 });
});
