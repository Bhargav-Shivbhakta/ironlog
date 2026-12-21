// The per-app release migration (tools/release/migrate-core.js) against the emulator with the REAL firestore.rules: each owner signed
// in as themselves (A holds the old data, B is the partner, both members of h1 with every plan), every ready app copied, verified,
// repeated, and the old tree left exactly as it was. Made-up data (test/migration/release-sample.js).
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useRules, as, firebase, getEnv } = require('./helpers');
const core = require('../../tools/release/migrate-core');
const { APPS } = require('../../tools/release/apps');
const { releaseSample } = require('../migration/release-sample');

const OLD = releaseSample();
useRules('demo-hub-migrate', async (db) => {
  for (const [p, v] of Object.entries(OLD)) await db.doc('users/A/' + p).set(v);
  await db.doc('households/h1/people/pJo').set({ name: 'Jo' });
  // the base seed has a few records whose ids the sample reuses; the "kept, not overwritten" case is tested on its own below
  for (const p of ['users/A/tasks/t1', 'users/A/diary/d1', 'users/A/body/main', 'households/h1/chores/c1']) await db.doc(p).delete();
});
const ts = () => firebase.firestore.FieldValue.serverTimestamp();
const cfg = () => ({ hid: 'h1', time: '2027-01-10T00:00:00.000Z', people: { alex: 'A', sam: 'B' }, noLogin: { jo: 'pJo' }, oldUid: 'A' });
const sessions = () => ({ A: { db: as('A'), uid: 'A' }, B: { db: as('B'), uid: 'B' } });
async function oldTree() {
  let out = ''; await getEnv().withSecurityRulesDisabled(async (ctx) => { const db = ctx.firestore(); for (const p of Object.keys(OLD).sort()) { const s = await db.doc('users/A/' + p).get(); out += p + '=' + JSON.stringify(s.data()) + '\n'; } });
  return out;
}

for (const name of Object.keys(APPS)) {
  test(`${name}: copied by the owners under the real rules, verified, second run copies nothing, old tree untouched`, async () => {
    const before = await oldTree(), s = sessions();
    const p = await core.plan(name, s, cfg());
    assert.ok(p.items.length > 0); assert.deepEqual([...new Set(p.items.map((i) => i.state))], ['copy']);
    const w = await core.write(p, s, ts); assert.equal(w.written, p.items.length);
    const v = await core.verify(name, s, cfg()); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
    // what the new app asks (data/store: every query is ANDed with deleted == false): every live copied record is found that way
    for (const col of [...new Set(p.items.map((i) => i.col))]) {
      const it = p.items.find((i) => i.col === col), want = p.items.filter((i) => i.col === col && i.data.deleted === false).length;
      const got = (await s[it.writer].db.collection(col).where('deleted', '==', false).get()).size; assert.equal(got, want, col.replace(/^users\/[^/]+/, 'users/*') + ' seen by the app');
    }
    const again = await core.plan(name, s, cfg()); assert.deepEqual([...new Set(again.items.map((i) => i.state))], ['already']);
    assert.equal(await oldTree(), before);
  });
}

test('every app in one go, in release order, then all verify again (records of one app never disturb another)', async () => {
  const s = sessions();
  for (const name of ['schedule', 'todo', 'chores', 'diet', 'training', 'today', ...Object.keys(APPS).filter((a) => !['schedule', 'todo', 'chores', 'diet', 'training', 'today'].includes(a))]) { const p = await core.plan(name, s, cfg()); await core.write(p, s, ts); }
  for (const name of Object.keys(APPS)) { const v = await core.verify(name, s, cfg()); assert.equal(v.pass, true, name + ' ' + JSON.stringify(v.rows.filter((r) => !r.pass))); }
});

test('the rules are the guard: the partner\'s records cannot be written by the old account, and nothing is written when one batch is refused', async () => {
  const s = sessions(); const p = await core.plan('training', s, cfg());
  const forged = { A: s.A, B: { db: as('A'), uid: 'B' } };                       // B's records sent from A's sign-in
  await assert.rejects(core.write(p, forged, ts), /write refused for .*partner/);
  const n = (await as('B').collection('users/B/workouts').get()).size; assert.equal(n, 0);
  // a signed-in stranger cannot read the old tree, so cannot even plan
  await assert.rejects(core.plan('training', { A: { db: as('X'), uid: 'A' } }, cfg()), /permission|PERMISSION/i);
});

test('a record already made in the new app is kept as it is (the rules would refuse an overwrite anyway)', async () => {
  const s = sessions();
  await getEnv().withSecurityRulesDisabled(async (ctx) => { await ctx.firestore().doc('users/A/tasks/t1').set({ owner: 'A', title: 'new app', createdBy: 'A', updatedBy: 'A', createdAt: new Date(), updatedAt: new Date() }); });
  const p = await core.plan('todo', s, cfg()); assert.equal(p.items.find((i) => i.path === 'users/A/tasks/t1').state, 'inTheWay');
  await core.write(p, s, ts); assert.equal((await as('A').doc('users/A/tasks/t1').get()).data().title, 'new app');
});

test('create-only under the real rules: a day record made in the new app after the plan is kept (the rules alone would allow the overwrite)', async () => {
  const s = sessions(); const p = await core.plan('training', s, cfg());
  const it = p.items.find((i) => i.kind === 'workouts' && i.key === 'owner');
  await as('A').doc(it.path).set({ owner: 'A', date: 'typed', createdBy: 'A', updatedBy: 'A', createdAt: ts(), updatedAt: ts() });
  const w = await core.write(p, s, ts); assert.equal(w.appeared, 1);
  assert.equal((await as('A').doc(it.path).get()).data().date, 'typed');
});
