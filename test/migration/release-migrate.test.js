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
    runTransaction: async (fn) => { const ops = []; const tx = { get: async (ref) => snap(ref.path), set: (ref, d) => { ops.push([ref.path, d]); } }; const r = await fn(tx); for (const [p, d] of ops) { store.set(p, JSON.parse(JSON.stringify(d))); log.push([uid, p]); } return r; },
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
  const cfg = { hid: 'h1', time: '2027-01-10T00:00:00.000Z', people: { alex: 'uidAlex', sam: 'uidSam' }, noLogin: { jo: 'pJo' }, oldUid: 'uidAlex', skinPlanFile: require('path').join(__dirname, 'skin-plan.sample.js'), skinAppFile: require('path').join(__dirname, 'skin-app.sample.html') };
  return { store, log, sessions, cfg };
}
const oldOf = (store) => JSON.stringify([...store].filter(([k]) => /^users\/uidAlex\/(apps|profiles|[a-z]+-profiles|todo-shared|budget-shared)\//.test(k)).sort());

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
      assert.ok(d.deleted === false || d.deleted === true, 'deleted present (queries ask deleted == false): ' + path); assert.equal(d.v, 1, path);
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

test('create-only: a record made AFTER the plan (a day kind the rules would let a set replace) is kept and counted, never overwritten', async () => {
  const { sessions, cfg, store } = world();
  const p = await core.plan('today', sessions, cfg); const it = p.items.find((i) => /\/water\//.test(i.path) && i.state === 'copy');
  store.set(it.path, { owner: 'uidAlex', sips: ['typed in the new app'] });                 // between the dry run / COPY prompt and the write
  const w = await core.write(p, sessions, () => NOW);
  assert.equal(w.appeared, 1); assert.deepEqual(store.get(it.path).sips, ['typed in the new app']);
  assert.equal(w.written, p.items.filter((i) => i.state === 'copy').length - 1);
  const again = await core.write(p, sessions, () => NOW); assert.equal(again.written, 0); assert.equal(again.already, w.written, 'a repeated write of the same plan copies nothing');
});

test('budget: personal and shared spaces, who -> uid, createdAt -> madeAt, both category lists, prefs; a 1-cent change fails the hidden money check', async () => {
  const { sessions, cfg, store } = world();
  const p = await core.plan('budget', sessions, cfg); await core.write(p, sessions, () => NOW);
  const st1 = store.get('households/h1/transactions/st1');
  assert.equal(st1.who, 'uidAlex'); assert.equal(st1.owner, null); assert.equal(st1.madeAt, 1800000000002); assert.equal(st1.createdAt, NOW);
  assert.equal(store.get('households/h1/transactions/st3').who, null); assert.equal(p.reported.budgetUnknownWho, 1);
  assert.equal(store.get('users/uidAlex/budgetCategories/c1').kind, 'expense'); assert.equal(store.get('users/uidAlex/budgetCategories/i1').kind, 'income');
  assert.equal(store.get('users/uidSam/debts/d1').balance, 500.1); assert.ok(store.get('users/uidSam/taxReturns/y2026'));
  assert.equal(store.get('households/h1/recurring/r1').who, 'uidSam'); assert.deepEqual(store.get('users/uidAlex/settings/budget').acct, { a1: true });
  assert.equal([...store.keys()].filter((k) => /^users\/uidAlex\/transactions\//.test(k)).length, 3, 'the item without an id gets a derived one');
  const v = await core.verify('budget', sessions, cfg); assert.equal(v.pass, true);
  const money = v.rows.find((r) => /Money totals/.test(r.name)); assert.deepEqual([money.old, money.new], ['hidden', 'match'], 'no amounts in the report');
  const t = store.get('users/uidSam/transactions/tx3'); t.amount = 40.01; store.set('users/uidSam/transactions/tx3', t);
  const bad = await core.verify('budget', sessions, cfg); assert.equal(bad.pass, false); assert.equal(bad.rows.find((r) => /Money totals/.test(r.name)).new, 'differ');
});

test('grocery: the engine\'s own import (products with defaults, pantry with the copy\'s extra item, weeks, lines, moves, settings with the cycle from the old code), all household records', async () => {
  const { sessions, cfg, store } = world();
  const p = await core.plan('grocery', sessions, cfg); await core.write(p, sessions, () => NOW);
  const keys = [...store.keys()].filter((k) => k.startsWith('households/h1/'));
  for (const k of ['products', 'pantry', 'shopWeeks', 'shopLines', 'pantryMoves']) assert.ok(keys.some((x) => x.startsWith('households/h1/' + k + '/')), k);
  assert.equal(store.get('households/h1/pantry/p-rice').onHand, 2, 'modernState wins'); assert.equal(store.get('households/h1/pantry/p-oil').onHand, 1);
  assert.equal(p.reported.pantryCopyDiffers, 1); assert.equal(p.reported.groceryIdTwice, 1, 'the second extra-1 line got its own id');
  const st = store.get('households/h1/settings/grocery'); assert.equal(st.owner, null); assert.equal(st.weeklyBudget, 120); assert.ok(Object.keys(st.cycle).length >= 1 && st.cycle[1][0].p, 'cycle from apps/grocery.html');
  assert.ok(store.get('households/h1/products/p-milk').purchaseUnit, 'product details filled in');
  assert.equal(store.get('households/h1/shopLines/line-1-p-rice-0').boughtAt, '2027-01-03');
  const v = await core.verify('grocery', sessions, cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
  const k = 'households/h1/shopLines/line-2-p-milk-0', l = store.get(k); l.actualPrice = 3.5; store.set(k, l);
  assert.equal((await core.verify('grocery', sessions, cfg)).rows.find((r) => /money/.test(r.name)).new, 'differ');
});
test('grocery code reader: plain literals only', () => {
  const { literal } = require('../../src/migration/grocery-code');
  assert.deepEqual(literal("x;const A={1:[['a',2]],b:'c'};", 'A'), { 1: [['a', 2]], b: 'c' });
  assert.throws(() => literal('const A=[foo(1)];', 'A'), /plain literal/); assert.throws(() => literal('const A=[B,1];', 'A'), /another name/);
  assert.throws(() => literal('const A=[(()=>1)()];', 'A'), /plain literal/); assert.throws(() => literal('const Z=1;', 'A'), /not found/);
});

test('pledge: the engine\'s own move: one record per owner, deleted kept as deleted, photo copied as it was, unusable ones reported', async () => {
  const { sessions, cfg, store } = world();
  const p = await core.plan('pledge', sessions, cfg); await core.write(p, sessions, () => NOW);
  const a = store.get('users/uidAlex/pledges/lg-pl1'); assert.equal(a.title, 'Walk daily'); assert.equal(a.prize.image, 'data:image/png;base64,iVBORw0KGgo='); assert.equal(a.prize.imageRef, null); assert.equal(a.deleted, false);
  assert.equal(store.get('users/uidSam/pledges/lg-pl3').deleted, true); assert.equal(store.get('users/uidSam/pledges/lg-pl2').claimed, '2027-01-09');
  assert.equal(p.reported.pledgeOwnerUnknown, 1); assert.equal(p.reported.pledgeWithoutTitleOrStart, 1);
  const v = await core.verify('pledge', sessions, cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
});

test('skin: stock, one check-in per day and kind, tracking as the app saves it, weekly reviews; no photos, no vault, gaps reported', async () => {
  const { sessions, cfg, store } = world();
  const p = await core.plan('skin', sessions, cfg); await core.write(p, sessions, () => NOW);
  const pr = store.get('users/uidAlex/skinProducts/old-cleanser'); assert.equal(pr.remaining, 80.5); assert.equal(pr.refills, 1); assert.equal(pr.startDate, '2026-12-01'); assert.equal(pr.name, 'Imported product');
  assert.ok(!store.has('users/uidAlex/skinProducts/old-gone'), 'no capacity: not a product (the engine\'s rule)');
  assert.equal(store.get('users/uidAlex/skinCheckins/2027-01-02_pimples').value, 2); assert.equal(p.reported.skinCheckinSameDayTwice, 1);
  assert.equal(JSON.parse(store.get('users/uidAlex/skinTracking/2027-01-02').fields).hydration, 4); assert.ok(!store.has('users/uidAlex/skinTracking/bad'));
  assert.ok(JSON.parse(store.get('users/uidAlex/skinReviews/weekly').json)); assert.deepEqual(JSON.parse(store.get('users/uidAlex/skinReviews/monthly').json)['2027-01'], { results: { a: 'better' }, score: 7, note: '' }); assert.equal(p.reported.skinTicksByPosition, 1); assert.equal(p.reported.skinPhotoDatesOnly, 1);
  assert.ok(![...store.keys()].some((k) => /\/(skinPhotos|skinVault|skinDone)\//.test(k)), 'never photos, vault or ticks');
  const v = await core.verify('skin', sessions, cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
});
test('skin product names come from the old app\'s per-profile list in its code (plain data only)', () => {
  const fs = require('fs'), os = require('os'), path = require('path'), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skin-')), 'skin.html');
  fs.writeFileSync(f, "<script>const SKIN_PRODUCTS_ALEX = [\n {id:'cleanser', name:'Gentle cleanser', capacity:120}\n];</script>");
  const { productNames } = require('../../src/migration/convert-skin');
  assert.deepEqual(productNames('Alex', f), { cleanser: 'Gentle cleanser' }); assert.deepEqual(productNames('Sam', f), {});
});

test('the app views catch what the copiers review found: the older prototype shapes FAIL verify (Training, Water, Diet, Chores, To-Do lists)', async () => {
  const { convertTraining } = require('../../src/migration/convert-training'), { convertDiet } = require('../../src/migration/convert-diet'), { convertChores, convertTasks } = require('../../src/migration/convert-home');
  const proto = { training: (o, c, s) => convertTraining(o, c, s), today: (o, c, s) => convertTraining(o, c, s), diet: (o, c, s) => convertDiet(o, c, s), chores: (o, c, s) => convertChores(o, c, s), todo: (o, c, s) => convertTasks(o, c, s) };
  const writes = { training: /^users\/[^/]+\/(workouts|cardio|checkins|body)\/[^/]+$/ };
  for (const [name, conv] of Object.entries(proto)) {
    const a = APPS[name], keep = { convert: a.convert, writes: a.writes, load: a.load };
    a.convert = conv; if (writes[name]) a.writes = writes[name]; delete a.load;
    try {
      const { sessions, cfg } = world(); const p = await core.plan(name, sessions, cfg); await core.write(p, sessions, () => NOW);
      const v = await core.verify(name, sessions, cfg);
      assert.equal(v.pass, false, name + ': the prototype shape must fail'); assert.ok(v.rows.some((r) => /^App view/.test(r.name) && !r.pass), name + ': an app-view row catches it');
    } finally { Object.assign(a, keep); if (!keep.load) delete a.load; }
  }
});

test('engine shapes: Training (backup.js toRecords), Water (dayRecord, settings, template), Diet (targets, profileId), Chores (old field names, people by id), To-Do (lists first)', async () => {
  const { sessions, cfg, store } = world(), run = async (n) => { const p = await core.plan(n, sessions, cfg); await core.write(p, sessions, () => NOW); return p; };
  await run('training');
  const w = store.get('users/uidAlex/workouts/2027-01-04:normal:mon'); assert.ok(Array.isArray(w.exercises) && w.day === 'mon' && w.sessionDurationSec > 0, 'workout as the app stores it');
  assert.equal(store.get('users/uidAlex/checkins/2027-01-04').weight, 70); assert.ok(store.get('users/uidAlex/body/stats').heightCm); assert.ok(store.get('users/uidAlex/cardio/2027-01-04-0'));
  await run('today');
  const day = store.get('users/uidAlex/water/2027-01-04'); assert.equal(day.totalMl, 750); assert.equal(day.goalMl, 3000);
  assert.equal(store.get('users/uidAlex/water/2027-01-03').totalMl, 500, 'log-only day'); assert.equal(store.get('users/uidAlex/water/2027-01-03').sips[0].src, 'old'); assert.equal(store.get('users/uidAlex/water/2027-01-05').totalMl, 500, 'log wins when the sips disagree');
  assert.equal(store.get('users/uidAlex/waterPlan/settings').goal, 2500); assert.equal(store.get('users/uidAlex/waterPlan/settings').unit, 'ml');
  assert.equal(store.get('users/uidAlex/water/2027-01-07').sips[0].src, 'training', 'Training-only day');
  await run('diet');
  assert.equal(store.get('users/uidAlex/goals/targets').kcal, 1800, 'the Training override wins'); assert.ok(!store.has('users/uidAlex/goals/nutrition'));
  assert.equal(store.get('users/uidAlex/diary/d1').profileId, 'uidAlex');
  await run('chores');
  const c = store.get('households/h1/chores/c1'); assert.equal(c.freqType, 'weekly'); assert.equal(c.rotationEnabled, true); assert.deepEqual(c.assignedTo, ['uidAlex', 'pJo'], 'people by uid / person id, as the door passes them'); assert.deepEqual(c.rotationMembers, ['uidAlex', 'uidSam', 'pJo']);
  const h = store.get('households/h1/choreLog/h1'); assert.equal(h.kind, undefined); assert.deepEqual(h.doers, ['uidAlex', 'pJo']); assert.equal(h.by, 'uidAlex & pJo');
  const log = []; const s2 = world(); const p = await core.plan('todo', s2.sessions, s2.cfg); await core.write(p, { uidAlex: { ...s2.sessions.uidAlex, db: { ...s2.sessions.uidAlex.db, runTransaction: (fn) => s2.sessions.uidAlex.db.runTransaction(async (tx) => fn({ get: tx.get, set: (r, d) => { log.push(r.path); tx.set(r, d); } })) } }, uidSam: s2.sessions.uidSam }, () => NOW);
  assert.ok(log.findIndex((x) => /taskLists/.test(x)) < log.findIndex((x) => /\/tasks\//.test(x)), 'lists are written before tasks');
  assert.equal(s2.store.get('households/h1/taskLists/l2').owner, null);
  assert.deepEqual(s2.store.get('users/uidSam/tasks/t1').subtasks.map((x) => x.title), ['Buy stamps', 'Post it']);
  const sh = s2.store.get('households/h1/tasks/s1'); assert.deepEqual(sh.assignees, ['uidAlex']); assert.equal(sh.givenBy, 'uidSam'); assert.equal(sh.a, undefined);
  await run('training'); assert.deepEqual(store.get('users/uidAlex/trainingPlan/units').byId.sq, 'lb'); assert.ok(store.get('users/uidAlex/trainingPlan/startOverride'));
});

// copiers reviews 2 and 3: a CONVERTER bug in any field of any record kind must fail verify. Each break is made in the converter's output
// (the app's convert is wrapped, so the plan, the write and verify's own re-plan all carry it, as a real bug would), not in the store.
const plan = (fn) => (r) => { const j = JSON.parse(r.json); fn(j); r.json = JSON.stringify(j); };
const BREAKS = [
  ['grocery', /\/products\//, (r) => { r.macros = { ...r.macros, protein: (r.macros.protein || 0) + 5 }; }, 'product macros (review 4)'],
  ['pledge', /\/pledges\//, (r) => { r.length += 7; }, 'pledge length (review 4)'],
  ['skin', /\/skinProducts\//, (r) => { r.name = 'Other'; }, 'skin product name (review 4)'],
  ['skin', /uidAlex\/skinPlan\/plan$/, (r) => { const j = JSON.parse(r.json); j.routines.find((x) => x.id === 'am').steps[1].amount = 'lots'; r.json = JSON.stringify(j); }, 'routine step amount (review 4)'],
  ['skin', /uidAlex\/skinPlan\/plan$/, (r) => { const j = JSON.parse(r.json); j.routines.find((x) => x.id === 'am').time = '08:00'; r.json = JSON.stringify(j); }, 'routine time (review 4)'],
  ['skin', /uidAlex\/skinPlan\/plan$/, (r) => { const j = JSON.parse(r.json), st = j.routines.find((x) => x.id === 'pm').steps.find((x) => x.freq.t === 'dates'); st.freq.dates.splice(5, 1); r.json = JSON.stringify(j); }, 'one dropped due day (review 4)'],
  ['calendar', /\/occasions\/rem-2$/, (r) => { r.note = 'x'; }, 'occasion note (review 4, Low)'],
  ['calendar', /\/occasions\/rem-2$/, (r) => { r.remind = 'week'; }, 'occasion remind (review 4, Low)'],
  ['clock', /\/alarms\/alarm-1$/, (r) => { r.days = [1, 2]; }, 'alarm days'],
  ['clock', /\/alarms\/alarm-2$/, (r) => { r.sound = 'chime'; }, 'alarm sound'],
  ['clock', /uidAlex\/focusSessions\//, (r) => { r.date = '2027-01-03'; }, 'focus session day'],
  ['clock', /uidAlex\/settings\/clock$/, (r) => { r.timers[1].endAt += 60000; }, 'running timer end'],
  ['clock', /uidAlex\/settings\/clock$/, (r) => { r.worldCities.pop(); }, 'world city'],
  ['clock', /uidAlex\/settings\/clock$/, (r) => { r.focusGoal = 180; }, 'focus goal'],
  ['clock', /uidAlex\/settings\/clock$/, (r) => { r.stopwatch.acc = 0; }, 'stopwatch time'],
  ['calendar', /\/occasions\/rem-1$/, (r) => { r.circle = 'other'; }, 'occasion circle'],
  ['calendar', /\/occasions\/rem-3$/, (r) => { r.day = 28; }, 'Feb 29 day'],
  ['calendar', /\/occasionCategories\/cat-1$/, (r) => { r.name = 'Other'; }, 'kind name'],
  ['training', /\/workouts\//, (r) => { r.exercises[0].id = 'other'; }, 'exercise id'],
  ['training', /\/cardio\//, (r) => { r.duration = 999; }, 'cardio duration'],
  ['training', /\/checkins\//, (r) => { r.sleep = (r.sleep || 0) + 1; }, 'check-in sleep'],
  ['training', /\/trainingPlan\/units$/, (r) => { r.byId = {}; }, 'units setting'],
  ['today', /\/water\/2027-01-04$/, (r) => { r.goalMl = 1; }, 'per-day goal'],
  ['today', /\/waterPlan\/settings$/, (r) => { r.unit = 'oz'; }, 'water unit'],
  ['diet', /users\/uidAlex\/recipes\//, (r) => { r.items = []; }, 'recipe ingredients'],
  ['diet', /\/goals\/targets$/, (r) => { r.kcal += 1; }, 'calorie target'],
  ['chores', /\/chores\/c1$/, (r) => { r.name = 'Renamed'; }, 'chore name'],
  ['chores', /\/chores\/c1$/, (r) => { r.assignedTo = ['Alex', 'Jo']; }, 'chore people as names'],
  ['chores', /\/choreLog\//, (r) => { r.date = '2000-01-01'; }, 'completion date'],
  ['todo', /users\/uidAlex\/tasks\//, (r) => { r.title = 'x'; }, 'task title'],
  ['todo', /users\/uidSam\/tasks\/t1$/, (r) => { r.subtasks[0] = { id: 'st1', text: 'Buy stamps', done: false }; }, 'sub-step text instead of title'],
  ['todo', /\/taskLists\/l1$/, (r) => { r.name = 'x'; }, 'list name'],
  ['todo', /\/taskLists\/l1$/, (r) => { r.color = '#000000'; }, 'list colour'],
  ['budget', /\/transactions\/tx1$/, (r) => { r.categoryId = 'zz'; }, 'transaction category'],
  ['budget', /\/settings\/budget$/, (r) => { r.acct = {}; }, 'settings acct'],
  ['grocery', /\/products\/p-rice$/, (r) => { r.name = 'x'; }, 'product name'],
  ['grocery', /\/pantryMoves\//, (r) => { r.date = '2000-01-01'; }, 'pantry move date'],
  ['grocery', /\/settings\/grocery$/, (r) => { r.startDate = '2000-01-01'; }, 'settings start date'],
  ['pledge', /\/pledges\/lg-pl1$/, (r) => { r.title = 'x'; }, 'pledge title'],
  ['pledge', /\/pledges\/lg-pl2$/, (r) => { r.days = [1]; }, 'pledge days'],
  ['pledge', /\/pledges\/lg-pl1$/, (r) => { r.misses = (r.misses || 0) + 3; }, 'pledge misses'],
  ['skin', /\/skinProducts\//, (r) => { r.startDate = '2000-01-01'; }, 'skin start date'],
  ['skin', /\/skinProducts\//, (r) => { r.capacity += 50; }, 'product capacity'],
  ['skin', /\/skinTracking\//, (r) => { r.fields = '{}'; }, 'tracking fields'],
  // copiers confirm 2026-12-22, M1: the programme's aims, review fields, ticked milestones; Grocery's cycles
  ['skin', /uidAlex\/skinPlan\/plan$/, plan((j) => { j.programme[0].objective = 'Other aim'; }), 'programme month aim'],
  ['skin', /uidAlex\/skinPlan\/plan$/, plan((j) => { j.programme[1].fields = []; }), 'month review fields emptied'],
  ['skin', /uidAlex\/skinPlan\/plan$/, plan((j) => { j.milestoneDone['review-m1'] = '2027-01-09'; }), 'milestone tick date'],
  ['skin', /uidAlex\/skinPlan\/plan$/, plan((j) => { j.milestoneDone['review-m2'] = j.milestoneDone['review-m1']; delete j.milestoneDone['review-m1']; }), 'ticked review (the wrong month)'],
  ['skin', /uidAlex\/skinPlan\/plan$/, plan((j) => { j.milestones[0].text = 'Something else'; }), 'own milestone text'],
  ['skin', /uidAlex\/skinPlan\/plan$/, plan((j) => { j.goal = { text: 'x' }; }), 'goal that was never there'],
  ['skin', /uidAlex\/skinPlan\/plan$/, plan((j) => { j.routines[0].steps.reverse(); }), 'step order'],
  ['skin', /\/skinReviews\/weekly$/, (r) => { const j = JSON.parse(r.json); Object.values(j)[0].spots = 3; r.json = JSON.stringify(j); }, 'weekly review count'],
  ['grocery', /\/settings\/grocery$/, (r) => { r.cycles.splice(0, 1); }, 'dropped cycle'],
  ['grocery', /\/settings\/grocery$/, (r) => { r.cycles[0].items = []; }, 'cycle with no items'],
  ['grocery', /\/settings\/grocery$/, (r) => { r.cycles[1].start = '2000-01-01'; }, 'cycle start moved'],
  ['grocery', /\/settings\/grocery$/, (r) => { delete r.cycle; }, 'old cycle dropped'],
  ['grocery', /\/settings\/grocery$/, (r) => { delete r.everyWeek; }, 'every-week list dropped'],
  ['grocery', /\/shopWeeks\//, (r) => { r.completed = !r.completed; }, 'week completed'],
  ['todo', /users\/uidAlex\/tasks\/t2$/, (r) => { delete r.completedOn; }, 'finished task with no day'],
  ['todo', /users\/uidAlex\/tasks\//, (r) => { r.extra = 1; }, 'field that was never in the old data'],
  ['schedule', /\/routines\/Monday$/, (r) => { r.blocks[1].link = null; }, 'block link'],
  ['notes', /\/lists\/nt-old-note-1$/, (r) => { r.html = 'x'; }, 'note text'],
  ['notes', /\/lists\/nt-old-note-1$/, (r) => { r.pin = false; }, 'note pin'],
  ['notes', /\/lists\/nt-old-note-2$/, (r) => { r.from = null; }, 'note source'],
  ['notes', /\/lists\/nt-old-note-3$/, (r) => { r.deleted = false; }, 'binned note brought back'],
  ['notes', /\/lists\/cl-old-cl-a$/, (r) => { r.title = 'x'; }, 'list title'],
  ['notes', /\/lists\/cl-old-cl-a$/, (r) => { r.due = null; r.remind = 'off'; }, 'list due day'],
  ['notes', /\/lists\/cl-old-cl-a$/, (r) => { r.color = ''; }, 'list colour'],
  ['notes', /\/lists\/cl-old-cl-d$/, (r) => { r.tpl = []; }, 'template items'],
  ['notes', /\/listItems\/i-old-cl-a-i1$/, (r) => { r.done = false; }, 'item tick'],
  ['notes', /\/listItems\/i-old-cl-a-i3$/, (r) => { r.parent = null; }, 'sub-item parent'],
  ['notes', /\/listItems\/i-old-cl-a-i3$/, (r) => { r.assignee = null; }, 'item assignee'],
  ['notes', /\/listItems\/i-old-cl-a-i2$/, (r) => { r.order = 1; }, 'item order'],
  ['notes', /\/listItems\/i-old-cl-a-i2$/, (r) => { r.t = 'x'; }, 'item words'],
  ['schedule', /\/blockDone\//, (r) => { r.source = 'auto:x'; }, 'tick source'],
  ['schedule', /\/routines\/Monday$/, (r) => { r.blocks[0].start = '05:00'; }, 'block start'],
  ['schedule', /\/blockDone\//, (r) => { r.blockId = 'b-nothing'; }, 'tick block id'],
  ['schedule', /\/events\//, (r) => { r.title = 'x'; }, 'event title'],
  ['schedule', /\/settings\/schedule$/, (r) => { r.auto.workoutsOn = !r.auto.workoutsOn; }, 'settings auto'],
  // Calendar check A13: an event without the new shape, or with a wrong one, never (or wrongly) shows in the new Calendar
  ['schedule', /\/events\/one$/, (r) => { delete r.start; delete r.repeat; }, 'event without the new shape'],
  ['schedule', /\/events\/fortnight$/, (r) => { r.repeat.every = 1; }, 'fortnightly event repeating weekly'],
  ['schedule', /\/events\/one$/, (r) => { r.start.date = '2027-01-13'; }, 'event on the wrong day in the new shape'],
  ['schedule', /\/events\/one$/, (r) => { r.legacy = false; }, 'event a Calendar edit would not write back to Schedule'],
];
for (const [app, re, br, what] of BREAKS) {
  test(`verify bites a converter bug: ${app} with a wrong ${what} FAILS`, async () => {
    { const { sessions, cfg } = world(); const p = await core.plan(app, sessions, cfg); await core.write(p, sessions, () => NOW); assert.equal((await core.verify(app, sessions, cfg)).pass, true, 'the clean copy passes'); }
    const a = APPS[app], orig = a.convert; let hit = 0;
    a.convert = (o, c, s, M) => { orig(o, c, s, M); const k = Object.keys(s.out).find((x) => re.test(x)); if (k) { br(s.out[k]); hit++; } };
    try {
      const { sessions, cfg } = world(); const p = await core.plan(app, sessions, cfg); await core.write(p, sessions, () => NOW);
      assert.ok(hit > 0, 'the break found its record: ' + re);
      const v = await core.verify(app, sessions, cfg);
      assert.equal(v.rows.find((r) => /identical to the conversion/.test(r.name)).pass, true, 'the store holds exactly the (broken) conversion: only an independent check can see it');
      assert.equal(v.pass, false);
    } finally { a.convert = orig; }
  });
}
test('verify never prints health or money sums (ml, kcal, cents): those rows say hidden / match', async () => {
  for (const app of ['today', 'diet', 'budget', 'grocery', 'skin']) {
    const { sessions, cfg } = world(); const p = await core.plan(app, sessions, cfg); await core.write(p, sessions, () => NOW);
    for (const r of (await core.verify(app, sessions, cfg)).rows) if (/calor|kcal|money|stock left|values|\bml\b|ingredients/i.test(r.name)) assert.equal(r.old, 'hidden', app + ': ' + r.name);
  }
});

test('the owners\' programmes (CEO 2026-12-21): Training plan -> trainingPlan/plan of its owner, the new app builds the same days as the old app; a changed plan FAILS', async () => {
  const { PLAN } = await import('../../engines/training/test/fixtures.js');            // made-up plan data
  const w = world(), plan = JSON.parse(JSON.stringify(PLAN)); plan.diet = Object.assign({}, plan.diet, { profileId: 'sam' });
  w.store.set('users/uidAlex/apps/hub/data/plan', { json: JSON.stringify(plan), v: 1 });
  const p = await core.plan('training', w.sessions, w.cfg); await core.write(p, w.sessions, () => NOW);
  const rec = w.store.get('users/uidSam/trainingPlan/plan'); assert.equal(rec.json, JSON.stringify(plan), 'stored as the old app stored it, for its owner');
  const v = await core.verify('training', w.sessions, w.cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
  const row = v.rows.find((r) => /programme days/.test(r.name)); assert.ok(row && row.old > 10 && row.old === row.new);
  const a = APPS.training, orig = a.convert; a.convert = (o, c, s2, M) => { orig(o, c, s2, M); const k = Object.keys(s2.out).find((x) => /trainingPlan\/plan$/.test(x)); const j = JSON.parse(s2.out[k].json); j.workouts = {}; s2.out[k].json = JSON.stringify(j); };
  try { const x = world(); x.store.set('users/uidAlex/apps/hub/data/plan', { json: JSON.stringify(plan), v: 1 }); const q = await core.plan('training', x.sessions, x.cfg); await core.write(q, x.sessions, () => NOW); assert.equal((await core.verify('training', x.sessions, x.cfg)).pass, false); } finally { a.convert = orig; }
});
test('the owners\' routines: Skin from the old app\'s plan code -> skinPlan/plan, every day\'s steps as the old app shows them; a dropped step FAILS', async () => {
  const w = world(); const p = await core.plan('skin', w.sessions, w.cfg); await core.write(p, w.sessions, () => NOW);
  const pl = JSON.parse(w.store.get('users/uidAlex/skinPlan/plan').json);
  assert.equal(pl.templateStart, '2026-10-01'); assert.equal(pl.start, '2026-12-01', 'the old programme start');
  assert.deepEqual(pl.routines.map((r) => r.id).sort(), ['am', 'mask', 'pm']); assert.deepEqual(pl.routines.find((r) => r.id === 'am').steps.map((x) => x.freq.t), ['daily', 'daily']);
  assert.equal(pl.routines.find((r) => r.id === 'pm').steps.find((x) => x.name === 'Serum').freq.t, 'dates');
  assert.ok(w.store.get('users/uidSam/skinPlan/plan'), 'each owner gets their own');
  const v = await core.verify('skin', w.sessions, w.cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
  const a = APPS.skin, orig = a.convert; a.convert = (o, c, s2, M) => { orig(o, c, s2, M); const k = Object.keys(s2.out).find((x) => /uidAlex\/skinPlan\/plan$/.test(x)); const j = JSON.parse(s2.out[k].json); j.routines.find((r) => r.id === 'pm').steps.pop(); s2.out[k].json = JSON.stringify(j); };
  try { const x = world(); const q = await core.plan('skin', x.sessions, x.cfg); await core.write(q, x.sessions, () => NOW); assert.equal((await core.verify('skin', x.sessions, x.cfg)).pass, false); } finally { a.convert = orig; }
});

test('the owners\' Diet plan: plan phases -> goals/menus (a Training programme the new Diet reads), private goals and weight goal -> goals/targets; a changed phase FAILS', async () => {
  const { PLAN } = await import('../../engines/training/test/fixtures.js');            // made-up plan; the daily numbers below are made up too
  const plan = JSON.parse(JSON.stringify(PLAN)); plan.diet = Object.assign({}, plan.diet, { profileId: 'sam' });
  plan.phases.forEach((ph, i) => Object.assign(ph, { cal: 1800 + 100 * i, protein: 110 + 5 * i }, i === 0 ? { carbs: 150, fat: 50 } : {}));
  const setup = (x) => {
    x.store.set('users/uidAlex/apps/hub/data/plan', { json: JSON.stringify(plan), v: 1 });
    x.store.set('users/uidAlex/apps/hub/data/personal', { json: JSON.stringify({ v: 1, nutrition: { sam: { calories: 1650, protein: 105, carbs: 160, fat: 55 } }, goals: { Sam: { start: 70, target: 65, startDate: '2027-01-01', endDate: '2027-06-01' } } }), v: 1 });
    const k = 'users/uidAlex/apps/nourish-diet-v2/data/state', st = JSON.parse(x.store.get(k).json);
    st.profiles.sam.goalsPending = true; st.bPhaseApplied = 1; st.bMenuBackup = { goals: { calories: 1700, protein: 100 } }; x.store.set(k, { json: JSON.stringify(st) });
  };
  const w = world(); setup(w); const p = await core.plan('diet', w.sessions, w.cfg); await core.write(p, w.sessions, () => NOW);
  const m = w.store.get('users/uidSam/goals/menus'); assert.ok(m, 'the plan owner gets the programme');
  assert.equal(m.programmes[0].phases.length, plan.phases.length); assert.equal(m.using, 'training-plan'); assert.equal(m.backup.kcal, 1700);
  const t = w.store.get('users/uidSam/goals/targets'); assert.equal(t.kcal, 1650, 'the waiting profile takes its private goals, as the old app does'); assert.equal(t.goalWeightKg, 65); assert.equal(t.dateTo, '2027-06-01');
  assert.equal(w.store.get('users/uidAlex/goals/targets').kcal, 1800, 'a profile not waiting keeps its own goals (with its override)'); assert.equal(w.store.get('users/uidAlex/goals/targets').goalWeightKg, undefined);
  const v = await core.verify('diet', w.sessions, w.cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
  const row = v.rows.find((r) => /programme days/.test(r.name)); assert.ok(row && row.pass && row.old === 'hidden', 'checked through the new Diet\'s own code; health numbers not printed');
  for (const brk of [(r) => { r.programmes[0].phases[1].kcal += 50; }, (r) => { r.programmes[0].phases.pop(); }]) {
    const a = APPS.diet, orig = a.convert; a.convert = (o, c, s2, M) => { orig(o, c, s2, M); brk(s2.out['users/uidSam/goals/menus']); };
    try { const x = world(); setup(x); const q = await core.plan('diet', x.sessions, x.cfg); await core.write(q, x.sessions, () => NOW); assert.equal((await core.verify('diet', x.sessions, x.cfg)).pass, false); } finally { a.convert = orig; }
  }
  const a = APPS.diet, orig = a.convert; a.convert = (o, c, s2, M) => { orig(o, c, s2, M); s2.out['users/uidSam/goals/targets'].goalWeightKg = 60; };
  try { const x = world(); setup(x); const q = await core.plan('diet', x.sessions, x.cfg); await core.write(q, x.sessions, () => NOW); assert.equal((await core.verify('diet', x.sessions, x.cfg)).pass, false, 'a wrong weight goal fails'); } finally { a.convert = orig; }
});

test('Clock: a focus session counts on the day the owners saw it (--zone), and the new Clock adds the same minutes per day', async () => {
  const w = world(); w.cfg.zone = 'Asia/Kolkata'; const p = await core.plan('clock', w.sessions, w.cfg); await core.write(p, w.sessions, () => NOW);
  const days = [...w.store].filter(([k]) => /^users\/uidAlex\/focusSessions\//.test(k)).map(([, v]) => v.date).sort();
  assert.deepEqual(days, ['2027-01-04', '2027-01-05'], '23:30 UTC is the next morning in that zone');
  const v = await core.verify('clock', w.sessions, w.cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
  assert.ok(v.rows.some((r) => /focus minutes on each day/.test(r.name) && r.old === 75 && r.new === 75));
});
test('Calendar: only the oldest birthdays list -> occasions tagged Birthday with the two built-in kinds, as the old page reads it', async () => {
  const w = world(); w.store.delete('users/uidAlex/apps/calendar/data/reminders'); w.store.delete('users/uidAlex/apps/calendar/data/reminderCategories');
  const p = await core.plan('calendar', w.sessions, w.cfg); await core.write(p, w.sessions, () => NOW);
  const o = w.store.get('households/h1/occasions/b-old'); assert.equal(o.categoryId, 'cat-birthday'); assert.equal(o.month, 1);
  assert.ok(w.store.get('households/h1/occasionCategories/cat-anniversary'));
  const v = await core.verify('calendar', w.sessions, w.cfg); assert.equal(v.pass, true, JSON.stringify(v.rows.filter((r) => !r.pass)));
});

test('verify reads back only this app\'s records: another app\'s copies in a shared collection (settings) do not disturb it', async () => {
  const w = world(); for (const app of ['schedule', 'budget']) { const p = await core.plan(app, w.sessions, w.cfg); await core.write(p, w.sessions, () => NOW); }
  for (const app of ['schedule', 'budget']) assert.equal((await core.verify(app, w.sessions, w.cfg)).pass, true, app);
});

// Calendar check A13 and the Release 1 rule "copy -> the app's real engine shows it" (tools/release/app-view.js builds the real store)
test('copied events, every old shape: the new Schedule and the new Calendar show them on the days the old app did, each once', async () => {
  const { sessions, cfg } = world(); const p = await core.plan('schedule', sessions, cfg); await core.write(p, sessions, () => NOW);
  const rows = (await core.verify('schedule', sessions, cfg)).rows.filter((r) => /event days/.test(r.name));
  assert.equal(rows.length, 3); for (const r of rows) { assert.ok(r.old > 100, r.name + ' compared ' + r.old); assert.equal(r.new, r.old, r.name); }
});
test('copy -> each Release 1 app\'s own engine loads it (no row empty, none failing)', async () => {
  const need = { clock: /reminders the list shows/, pledge: /new Pledge lists/, chores: /new Chores loads/, budget: /own items each person sees/, schedule: /event days the new Schedule/, todo: /new To-Do loads/, water: /drunk total/, skin: /new Skin loads/, diet: /diary entries on each/, notes: /notes each person sees/ };
  for (const [app, re] of Object.entries(need)) {
    const { sessions, cfg } = world(); const p = await core.plan(app, sessions, cfg); await core.write(p, sessions, () => NOW);
    const v = await core.verify(app, sessions, cfg), r = v.rows.find((x) => re.test(x.name));
    assert.ok(r && r.old > 0, app + ': something to show'); assert.equal(v.pass, true, app + ': ' + JSON.stringify(v.rows.filter((x) => !x.pass)));
  }
});
