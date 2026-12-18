'use strict';
// tools/release/migrate-core.js on an in-memory Firestore (compat-shaped: doc, collection, batch). The same code runs against the
// emulator with the real security rules in test/rules/migrate.test.js. Made-up data only (test/migration/release-sample.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../tools/release/migrate-core');
const { APPS, NOT_READY } = require('../../tools/release/apps');
const { releaseSample } = require('./release-sample');

function memDb(store, uid, log) {
  const snap = (path) => ({ id: path.split('/').pop(), exists: store.has(path), data: () => (store.has(path) ? JSON.parse(JSON.stringify(store.get(path))) : undefined) });
  const db = {
    doc: (path) => ({ path, get: async () => snap(path) }),
    collection: (col) => ({ get: async () => { const kids = [...store.keys()].filter((k) => k.startsWith(col + '/') && k.split('/').length === col.split('/').length + 1); return { forEach: (f) => kids.forEach((k) => f(snap(k))) }; } }),
    batch: () => { const ops = []; return { set: (ref, data) => { ops.push([ref.path, data]); }, commit: async () => { for (const [p] of ops) if (store.has(p)) throw Object.assign(new Error('exists'), { code: 'permission-denied' }); for (const [p, d] of ops) { store.set(p, JSON.parse(JSON.stringify(d))); log.push([uid, p]); } } }; },
  };
  return { db, uid };
}
const NOW = 'TS';
function world() {
  const store = new Map(), log = [];
  for (const [p, v] of Object.entries(releaseSample())) store.set('users/uidAlex/' + p, v);
  store.set('users/uidAlex', { householdId: 'h1' }); store.set('households/h1/people/pJo', { name: 'Jo' });
  const sessions = { uidAlex: memDb(store, 'uidAlex', log), uidSam: memDb(store, 'uidSam', log) };
  const cfg = { hid: 'h1', time: '2027-01-10T00:00:00.000Z', people: { alex: 'uidAlex', sam: 'uidSam' }, noLogin: { jo: 'pJo' }, oldUid: 'uidAlex' };
  return { store, log, sessions, cfg };
}
const oldOf = (store) => JSON.stringify([...store].filter(([k]) => /^users\/uidAlex\/(apps|profiles|[a-z]+-profiles|todo-shared)\//.test(k)).sort());

for (const name of Object.keys(APPS)) {
  test(`${name}: dry run plans, run copies only this app's new paths, verify passes, second run copies nothing, old tree untouched`, async () => {
    const { store, log, sessions, cfg } = world(), before = oldOf(store);
    const p = await core.plan(name, sessions, cfg);
    assert.ok(p.items.length > 0, 'something to copy');
    assert.equal(log.length, 0, 'the plan wrote nothing');
    for (const it of p.items) assert.match(it.path, APPS[name].writes, it.path);
    const w = await core.write(p, sessions, () => NOW);
    assert.equal(w.written, p.items.filter((i) => i.state === 'copy').length);
    for (const [uid, path] of log) {
      assert.ok(path.startsWith('households/h1/') || path.startsWith('users/' + uid + '/'), 'each record written by its own person: ' + path);
      const d = store.get(path); assert.equal(d.createdBy, uid); assert.equal(d.createdAt, NOW); assert.ok(d.migratedFrom);
      assert.ok(!/^users\/[^/]+\/(apps|profiles|[a-z]+-profiles|todo-shared|shares|changes)\//.test(path), 'never the old tree or share settings: ' + path);
    }
    const v = await core.verify(name, sessions, cfg);
    assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
    const later = await core.verify(name, sessions, { ...cfg, time: '2027-02-01T09:30:00.000Z' });              // --verify on another day
    assert.equal(later.pass, true, 'a later verify: ' + JSON.stringify(later.rows.filter((r) => !r.pass)));
    const again = await core.plan(name, sessions, cfg);
    assert.deepEqual([...new Set(again.items.map((i) => i.state))], ['already']);
    assert.equal((await core.write(again, sessions, () => NOW)).written, 0);
    assert.equal(oldOf(store), before, 'old documents unchanged');
  });
}

test('schedule: routines from the engine (ids, oldest saved shape), ticks by block id, one past the day reported, settings, events without To-Do items', async () => {
  const { sessions, cfg, store } = world();
  const p = await core.plan('schedule', sessions, cfg); await core.write(p, sessions, () => NOW);
  const mon = store.get('users/uidAlex/routines/Monday');
  assert.deepEqual(mon.blocks.map((b) => b.id), ['b-0700-gym', 'b-0900-work']); assert.equal(mon.blocks[1].link.app, 'url'); assert.equal(mon.set, 'main');
  assert.equal(store.get('users/uidSam/routines/Wednesday').blocks[0].activity, 'Class', 'MonWed -> Monday and Wednesday');
  assert.equal(store.get('users/uidAlex/blockDone/2027-01-04_b-0900-work').done, true);
  assert.equal([...store.keys()].filter((k) => /blockDone/.test(k)).length, 3);
  assert.equal(p.reported.tickPastTheDay, 1); assert.equal(p.reported.eventsThatAreTasks, 1);
  assert.deepEqual(store.get('users/uidAlex/settings/schedule').auto, { workoutsOn: true, groceryOn: false, groceryWeekday: 6 });
  assert.equal(store.get('households/h1/events/e1').owner, null); assert.ok(!store.has('users/uidSam/events/tk1') && !store.has('users/uidSam/events/imp-tk1'));
});

test('a record the new app already made is kept, never overwritten, and reported (verify fails on that count)', async () => {
  const { sessions, cfg, store } = world();
  store.set('users/uidAlex/tasks/t1', { owner: 'uidAlex', title: 'made in the new app' });
  const p = await core.plan('todo', sessions, cfg); assert.equal(p.items.find((i) => i.path === 'users/uidAlex/tasks/t1').state, 'inTheWay');
  await core.write(p, sessions, () => NOW); assert.equal(store.get('users/uidAlex/tasks/t1').title, 'made in the new app');
  const v = await core.verify('todo', sessions, cfg); assert.equal(v.pass, false); assert.equal(v.rows.find((r) => /already had/.test(r.name)).new, 1);
});

test('a broken copy is caught: a changed field fails the content check', async () => {
  const { sessions, cfg, store } = world();
  const p = await core.plan('diet', sessions, cfg); await core.write(p, sessions, () => NOW);
  const k = [...store.keys()].find((x) => /users\/uidAlex\/diary\//.test(x)); const d = store.get(k); d.nutrition = { calories: 1 }; store.set(k, d);
  const v = await core.verify('diet', sessions, cfg); assert.equal(v.pass, false);
  assert.ok(v.rows.find((r) => /identical/.test(r.name) && !r.pass)); assert.ok(v.rows.find((r) => /Calories/.test(r.name) && !r.pass));
});

test('without the partner signed in: the dry run says "not checked" for their records and the run refuses', async () => {
  const { sessions, cfg } = world(); delete sessions.uidSam;
  const p = await core.plan('training', sessions, cfg);
  assert.ok(p.items.some((i) => i.state === 'unknown' && i.key === 'partner')); await assert.rejects(core.write(p, sessions, () => NOW), /sign in every person/);
});

test('apps without a converter are refused before anything is read; too-big records are not copied', async () => {
  for (const n of Object.keys(NOT_READY)) await assert.rejects(core.plan(n, {}, {}), /not ready/);
  await assert.rejects(core.plan('nope', {}, {}), /unknown app/);
  const { sessions, cfg, store } = world();
  const st = JSON.parse(store.get('users/uidAlex/apps/nourish-diet-v2/data/state').json); const big = st.diary[0]; for (let i = 0; i < 70; i++) big['f' + i] = i;
  store.set('users/uidAlex/apps/nourish-diet-v2/data/state', { json: JSON.stringify(st) });
  const p = await core.plan('diet', sessions, cfg); assert.equal(p.items.filter((i) => i.state === 'tooBig').length, 1);
});
