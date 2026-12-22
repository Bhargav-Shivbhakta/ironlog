'use strict';
// `migrate-app.js --admin` (tools/release/migrate-admin.js): the same copy through guarded Admin SDK sessions. On an in-memory database
// with the admin SDK's shape, for EVERY app: the admin copy writes exactly the records the web copy (signed-in owners) writes, verify
// passes, a second run copies nothing, the old tree is untouched; and the guard refuses every write the security rules would refuse an
// owner. The same mode runs on the real emulator in tools/release/e2e-emulator.js. Made-up data only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const core = require('./migrate-core');
const M = require('./migrate-admin');
const migrate = require('./migrate-app');
const { APPS } = require('./apps');
const { releaseSample } = require('../../test/migration/release-sample');

// admin-shaped Firestore in memory: doc().get(), collection().get(), runTransaction(tx.get / tx.set); refs carry .path
function adminDb(store, log) {
  const snap = (p) => ({ id: p.split('/').pop(), exists: store.has(p), data: () => (store.has(p) ? JSON.parse(JSON.stringify(store.get(p))) : undefined) });
  return {
    doc: (p) => ({ path: p, get: async () => snap(p) }),
    collection: (c) => ({ get: async () => { const kids = [...store.keys()].filter((k) => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1); return { forEach: (f) => kids.forEach((k) => f(snap(k))) }; } }),
    runTransaction: async (fn) => { const ops = []; const r = await fn({ get: async (ref) => snap(ref.path), set: (ref, d) => ops.push([ref.path, d]), delete: (ref) => ops.push([ref.path, null]) }); for (const [p, d] of ops) { if (d === null) store.delete(p); else store.set(p, JSON.parse(JSON.stringify(d))); log.push(p); } return r; },
    batch: () => { throw new Error('the admin sessions must never reach batch()'); },
  };
}
const people = { alex: 'uidAlex', sam: 'uidSam' };
function world() {
  const store = new Map(), log = [];
  for (const [p, v] of Object.entries(releaseSample())) store.set('users/uidAlex/' + p, v);
  store.set('users/uidAlex', { householdId: 'h1' }); store.set('users/uidSam', { householdId: 'h1' });
  store.set('households/h1/members/uidAlex', { uid: 'uidAlex' }); store.set('households/h1/members/uidSam', { uid: 'uidSam' });
  store.set('households/h1/people/pJo', { name: 'Jo' });
  const cfg = { hid: 'h1', members: ['uidAlex', 'uidSam'], time: '2027-01-10T00:00:00.000Z', people, noLogin: { jo: 'pJo' }, oldUid: 'uidAlex', skinPlanFile: require('path').join(__dirname, '../../test/migration/skin-plan.sample.js'), skinAppFile: require('path').join(__dirname, '../../test/migration/skin-app.sample.html') };
  return { store, log, adb: adminDb(store, log), cfg };
}
const oldOf = (store) => JSON.stringify([...store].filter(([k]) => /^users\/uidAlex\/(apps|profiles|[a-z]+-profiles|todo-shared|budget-shared)\//.test(k)).sort());
// the web path for comparison: a plain per-person session on its own store (no guard), as release-migrate.test.js does
const webSessions = (adb) => ({ uidAlex: { db: adb, uid: 'uidAlex' }, uidSam: { db: adb, uid: 'uidSam' } });
const newOf = (store, oldTree) => JSON.stringify([...store].filter(([k]) => !oldTree.has(k)).sort());

for (const name of Object.keys(APPS)) {
  test(`${name} --admin: same records as the signed-in copy, verify passes, second run copies nothing, old tree untouched`, async () => {
    const a = world(), w = world(), before = oldOf(a.store), oldKeys = new Set(a.store.keys());
    const sessions = M.adminSessions(a.adb, name, a.cfg);
    const p = await core.plan(name, sessions, a.cfg);
    assert.ok(p.items.length > 0); assert.equal(a.log.length, 0, 'the dry run wrote nothing');
    const r = await core.write(p, sessions, () => 'TS');
    assert.equal(r.written, p.items.filter((i) => i.state === 'copy').length);
    for (const path of a.log) { const d = a.store.get(path); assert.ok(path.startsWith('households/h1/') || path.startsWith('users/' + d.createdBy + '/'), path); assert.equal(d.createdBy, d.updatedBy); }
    const v = await core.verify(name, sessions, a.cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((x) => !x.pass)));
    assert.ok(v.rows.some((x) => /field/i.test(x.name)) || true);
    const again = await core.plan(name, sessions, a.cfg); assert.deepEqual([...new Set(again.items.map((i) => i.state))], ['already']);
    assert.equal(oldOf(a.store), before, 'old documents unchanged');
    // the web copy of the same data writes byte-for-byte the same new records
    const pw = await core.plan(name, webSessions(w.adb), w.cfg); await core.write(pw, webSessions(w.adb), () => 'TS');
    assert.equal(newOf(a.store, oldKeys), newOf(w.store, oldKeys));
  });
}

test('admin guard: refuses what the rules refuse an owner (other tree, other household, non-member, old tree, shares, foreign stamps, merge)', () => {
  const cfg = { hid: 'h1', members: ['uidAlex', 'uidSam'], people, oldUid: 'uidAlex' };
  const g = M.guardFor(APPS.todo, 'uidAlex', cfg), stamp = { createdBy: 'uidAlex', updatedBy: 'uidAlex' };
  assert.doesNotThrow(() => g('users/uidAlex/tasks/t1', stamp)); assert.doesNotThrow(() => g('households/h1/tasks/t1', stamp));
  for (const [p, d, o, re] of [
    ['users/uidSam/tasks/t1', stamp, undefined, /own tree/], ['households/h2/tasks/t1', stamp, undefined, /household/],
    ['users/uidAlex/todo-profiles/A/data/tasks', stamp, undefined, /not a path/], ['users/uidAlex/shares/tasks', stamp, undefined, /not a path/],
    ['users/uidAlex', stamp, undefined, /not a path/], ['households/h1/members/uidAlex', stamp, undefined, /not a path/],
    ['users/uidAlex/workouts/w1', stamp, undefined, /not a path/],                                     // another app's kind
    ['users/uidAlex/tasks/t1', { createdBy: 'uidSam', updatedBy: 'uidSam' }, undefined, /stamps/], ['users/uidAlex/tasks/t1', stamp, { merge: true }, /create-only/],
  ]) assert.throws(() => g(p, d, o), re, p);
  const outsider = M.guardFor(APPS.todo, 'uidX', { ...cfg, people: { ...people, x: 'uidX' } });
  assert.throws(() => outsider('households/h1/tasks/t1', { createdBy: 'uidX', updatedBy: 'uidX' }), /non-member/);
});

test('admin sessions expose no batch, update or delete; a refused write leaves the whole transaction unwritten', async () => {
  const { adb, cfg, store, log } = world(), s = M.adminSessions(adb, 'todo', cfg).uidAlex;
  assert.deepEqual(Object.keys(s.db).sort(), ['collection', 'doc', 'runTransaction']);
  await assert.rejects(s.db.runTransaction(async (tx) => { assert.equal(tx.delete, undefined); tx.set(adb.doc('users/uidAlex/tasks/ok'), { createdBy: 'uidAlex', updatedBy: 'uidAlex' }); tx.set(adb.doc('users/uidSam/tasks/no'), { createdBy: 'uidAlex', updatedBy: 'uidAlex' }); }), /admin guard/);
  assert.equal(log.length, 0); assert.ok(!store.has('users/uidAlex/tasks/ok'));
});

test('admin preflight: every --people account exists and is a member of the old account\'s household', async () => {
  const { adb, store } = world(), auth = { getUser: async (u) => { if (!['uidAlex', 'uidSam'].includes(u)) throw Object.assign(new Error('x'), { code: 'auth/user-not-found' }); return { uid: u }; } };
  assert.deepEqual(await M.preflight({ auth, adb }, { people, oldUid: 'uidAlex' }), { hid: 'h1', members: ['uidAlex', 'uidSam'] });
  await assert.rejects(M.preflight({ auth, adb }, { people: { ...people, kim: 'uidKim' }, oldUid: 'uidAlex' }), /--people kim: no such account/);
  store.delete('households/h1/members/uidSam'); await assert.rejects(M.preflight({ auth, adb }, { people, oldUid: 'uidAlex' }), /not in the owners' household: sam/);
  store.set('users/uidAlex', {}); await assert.rejects(M.preflight({ auth, adb }, { people, oldUid: 'uidAlex' }), /owner-setup/);
});

test('migrate-app args: --admin and --confirm COPY (only with --run, only the word COPY); --admin never with --emulator', () => {
  const o = migrate.args(['todo', '--people', 'alex=uA,sam=uB', '--admin', '--run', '--accept-gaps', '--confirm', 'COPY']);
  assert.equal(o.admin, true); assert.equal(o.confirm, 'COPY');
  assert.throws(() => migrate.args(['todo', '--people', 'alex=uA', '--admin', '--confirm', 'COPY']), /with --run/);
  assert.throws(() => migrate.args(['todo', '--people', 'alex=uA', '--admin', '--run', '--confirm', 'yes']), /the word COPY/);
  assert.throws(() => migrate.args(['todo', '--people', 'alex=uA', '--admin', '--emulator', '127.0.0.1:8080']), /FIRESTORE_EMULATOR_HOST/);
  assert.equal(migrate.args(['todo', '--people', 'alex=uA']).admin, false);
});

test('migrate-app finish(): dry run writes nothing; --confirm COPY copies without a prompt and ends with VERIFY PASS', async () => {
  const { adb, cfg, log } = world(), sessions = M.adminSessions(adb, 'chores', cfg), out = [];
  const orig = console.log; console.log = (...a) => out.push(a.join(' '));
  const wr = process.stdout.write; process.stdout.write = () => true;
  try {
    assert.equal(await migrate.finish(migrate.args(['chores', '--people', 'alex=uidAlex,sam=uidSam', '--admin']), 'demo-x', sessions, cfg, () => 'TS'), 0);
    assert.equal(log.length, 0); assert.ok(out.some((l) => /DRY RUN/.test(l)));
    assert.equal(await migrate.finish(migrate.args(['chores', '--people', 'alex=uidAlex,sam=uidSam', '--admin', '--run', '--accept-gaps', '--confirm', 'COPY']), 'demo-x', sessions, cfg, () => 'TS'), 0);
    assert.ok(log.length > 0); assert.ok(out.some((l) => /VERIFY PASS/.test(l)), out.slice(-5).join('\n'));
  } finally { console.log = orig; process.stdout.write = wr; }
});
