// Shape A grants (sharing-model §7.1): roles viewer / editor / coach on A's own data. Owner A, household partner B,
// friends C (viewer), D (coach), E (editor), F (role/level mismatch), G (coach with edit on a non-plan kind), N (stranger).
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, upd, partnerWrite } = require('./helpers');

const grant = (by, owner, grantee, kind, role, level, t) => Object.assign(
  { owner, grantee, kind, role, level, createdBy: 'fn', createdAt: t, updatedBy: 'fn', updatedAt: t });
useRules('demo-hub-grants', async (db, by) => {
  const t = new Date(), g = (id, grantee, kind, role, level, extra) =>
    db.doc('users/A/grants/' + id).set(Object.assign(grant(by, 'A', grantee, kind, role, level, t), extra));
  await g('C__workouts', 'C', 'workouts', 'viewer', 'view');
  await g('C__busySlots', 'C', 'busySlots', 'viewer', 'view');
  await g('C__personalPlan', 'C', 'personalPlan', 'viewer', 'view');          // should never exist; must still open nothing
  await g('C__tasks', 'C', 'tasks', 'viewer', 'view', { grantee: 'D' });       // forged: names another grantee
  await g('D__trainingPlan', 'D', 'trainingPlan', 'coach', 'edit');
  await g('D__workouts', 'D', 'workouts', 'coach', 'view');
  await g('D__goals', 'D', 'goals', 'coach', 'view');
  await g('E__workouts', 'E', 'workouts', 'editor', 'edit');
  await g('E__diary', 'E', 'diary', 'editor', 'edit');
  await g('F__workouts', 'F', 'workouts', 'viewer', 'edit');                   // viewer can never write
  await g('G__workouts', 'G', 'workouts', 'coach', 'edit');                    // coach writes plan kinds only
  await g('B__checkins', 'B', 'checkins', 'viewer', 'view');                   // B's household level for checkins is 'none'
  await g('B__workouts', 'B', 'workouts', 'viewer', 'view');                   // lower than B's household 'edit'
  await db.doc('users/A/busySlots/s1').set(Object.assign({ owner: 'A', start: 1, end: 2 }, by('fn')));
  await db.doc('users/A/personalPlan/main').set(Object.assign({ owner: 'A', json: '{}' }, by('A')));
  await db.doc('users/A/goals/main').set(Object.assign({ owner: 'A', calories: 2000 }, by('A')));
  await db.doc('users/A/trainingPlan/main').set(Object.assign({ owner: 'A', customExercises: {} }, by('A')));
  for (const u of ['C', 'D', 'E', 'F', 'G', 'N']) await db.doc('users/' + u).set({ displayName: u });
});

test('viewer: reads the granted kind (doc and list); writes are denied even with a history entry', async () => {
  await assertSucceeds(as('C').doc('users/A/workouts/w1').get());
  await assertSucceeds(as('C').collection('users/A/workouts').get());
  await assertFails(partnerWrite('C', 'A', 'workouts', 'w1', 'update', { date: 'x' }));
  await assertFails(partnerWrite('C', 'A', 'workouts', 'w2', 'create', {}));
  await assertFails(as('C').doc('users/A/workouts/w1').delete());
});
test('a grant for one kind does not open another (workouts does not open body, checkins, diary)', async () => {
  for (const k of ['body/main', 'checkins/c1', 'diary/d1', 'tasks/t1', 'water/2027-01-01'])
    await assertFails(as('C').doc('users/A/' + k).get());
  await assertFails(as('C').collection('users/A/diary').get());
});
test('editor: writes with a history entry; without one, with a wrong kind or for an ungranted kind it is denied', async () => {
  await assertSucceeds(partnerWrite('E', 'A', 'workouts', 'w2', 'create', { date: '2027-02-01' }));
  await assertSucceeds(partnerWrite('E', 'A', 'workouts', 'w1', 'update', { date: '2027-02-02' }));
  await assertSucceeds(partnerWrite('E', 'A', 'diary', 'd2', 'create', { name: 'Tea' }));
  await assertFails(partnerWrite('E', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { noLog: true }));
  await assertFails(partnerWrite('E', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { logKind: 'diary' }));
  await assertFails(partnerWrite('E', 'A', 'tasks', 't2', 'create', {}));
  await assertFails(partnerWrite('E', 'A', 'workouts', 'w1', 'update', { owner: 'E' }));
  await assertFails(as('E').doc('users/A/workouts/w1').delete());                            // hard delete: owner only
  await assertFails(as('E').doc('users/A/changes/old1').get());                              // history is the owner's
});
test('coach: sets the plan (plan kinds) with a history entry; cannot write other kinds, even granted', async () => {
  await assertSucceeds(as('D').doc('users/A/trainingPlan/main').get());
  await assertSucceeds(partnerWrite('D', 'A', 'trainingPlan', 'main', 'update', { customExercises: { mon: [] } }));
  await assertFails(partnerWrite('D', 'A', 'trainingPlan', 'main', 'update', { customExercises: {} }, { noLog: true }));
  await assertFails(partnerWrite('D', 'A', 'workouts', 'w1', 'update', { date: 'x' }));      // view grant only
  await assertFails(partnerWrite('G', 'A', 'workouts', 'w1', 'update', { date: 'x' }));      // edit grant, not a plan kind
  await assertFails(as('D').doc('users/A/body/main').get());                                  // never in a default role
});
test('role and level must agree: a viewer role with level edit cannot write', async () => {
  await assertSucceeds(as('F').doc('users/A/workouts/w1').get());
  await assertFails(partnerWrite('F', 'A', 'workouts', 'w1', 'update', { date: 'x' }));
});
test('a grant naming another grantee, or a stranger without a grant, opens nothing', async () => {
  await assertFails(as('C').doc('users/A/tasks/t1').get());
  await assertFails(as('N').doc('users/A/workouts/w1').get());
  await assertFails(partnerWrite('N', 'A', 'workouts', 'w9', 'create', {}));
  await assertFails(as(null).doc('users/A/workouts/w1').get());
});
test('grants: the client can never create or delete one; only the owner can lower edit to view', async () => {
  const g = (u, id) => as(u).doc('users/A/grants/' + id);
  const full = (u) => stamp(u, { owner: 'A', grantee: u, kind: 'workouts', role: 'editor', level: 'edit' });
  await assertFails(g('N', 'N__workouts').set(full('N')));                                  // grantee makes own grant
  await assertFails(g('A', 'N__workouts').set(full('A')));                                   // owner makes a grant: via function
  await assertFails(g('A', 'C__workouts').delete());
  await assertFails(g('C', 'C__workouts').delete());
  await assertFails(g('C', 'E__workouts').update(upd('C', { level: 'edit' })));              // grantee raises
  await assertFails(g('A', 'C__workouts').update(upd('A', { level: 'edit' })));               // owner raises view -> edit
  await assertFails(g('A', 'E__workouts').update(upd('A', { level: 'view', role: 'coach' }))); // other field changed
  await assertFails(g('A', 'E__workouts').update(upd('A', { level: 'none' })));
  await assertSucceeds(g('A', 'E__workouts').update(upd('A', { level: 'view' })));
});
test('lowering a grant takes effect at once; the editor is now read-only', async () => {
  await assertSucceeds(partnerWrite('E', 'A', 'workouts', 'w1', 'update', { date: 'a' }));
  await assertSucceeds(as('A').doc('users/A/grants/E__workouts').update(upd('A', { level: 'view' })));
  await assertSucceeds(as('E').doc('users/A/workouts/w1').get());
  await assertFails(partnerWrite('E', 'A', 'workouts', 'w1', 'update', { date: 'b' }));
});
test('revoked (deleted) grant fails at once for reads and writes', async () => {
  await assertSucceeds(as('C').doc('users/A/workouts/w1').get());
  await (async () => { const { getEnv } = require('./helpers'); await getEnv().withSecurityRulesDisabled(c => c.firestore().doc('users/A/grants/C__workouts').delete()); })();
  await assertFails(as('C').doc('users/A/workouts/w1').get());
  await assertFails(as('C').collection('users/A/workouts').get());
});
test('reading grants: owner and the named grantee only', async () => {
  await assertSucceeds(as('A').collection('users/A/grants').get());
  await assertSucceeds(as('C').doc('users/A/grants/C__workouts').get());
  await assertSucceeds(as('C').collection('users/A/grants').where('grantee', '==', 'C').get());
  await assertFails(as('E').doc('users/A/grants/C__workouts').get());
  await assertFails(as('C').collection('users/A/grants').get());                              // unfiltered list leaks others
  await assertFails(as('N').doc('users/A/grants/C__workouts').get());
});
test('busy-only slots: a view grant reads them; nobody writes them from the client', async () => {
  await assertSucceeds(as('C').doc('users/A/busySlots/s1').get());
  await assertSucceeds(as('A').doc('users/A/busySlots/s1').get());
  await assertFails(as('E').doc('users/A/busySlots/s1').get());                              // no busy grant
  await assertFails(as('B').doc('users/A/busySlots/s1').get());                              // household sees events, not this kind
  await assertFails(as('C').doc('users/A/busySlots/s2').set(stamp('C', { owner: 'A', start: 1, end: 2 })));
  await assertFails(as('A').doc('users/A/busySlots/s2').set(stamp('A', { owner: 'A', start: 1, end: 2 })));
  await assertFails(as('A').doc('users/A/busySlots/s1').delete());
  await assertFails(as('C').doc('users/A/events/e1').get());                                  // titles stay hidden
});
test('personal plan doc: owner only; a stray grant, a partner or a share doc cannot open it', async () => {
  await assertSucceeds(as('A').doc('users/A/personalPlan/main').get());
  await assertSucceeds(as('A').doc('users/A/personalPlan/main').set(stamp('A', { owner: 'A', json: '{"v":1}' }), { merge: true }));
  await assertFails(as('C').doc('users/A/personalPlan/main').get());
  await assertFails(as('B').doc('users/A/personalPlan/main').get());
  await assertFails(partnerWrite('B', 'A', 'personalPlan', 'main', 'update', { json: 'x' }));
  await assertFails(partnerWrite('C', 'A', 'personalPlan', 'main', 'update', { json: 'x' }));
  await assertFails(as('A').doc('users/A/shares/personalPlan').set(stamp('A', { owner: 'A', level: 'view' })));
});
test('household and grant together: the higher access wins, a lower grant never reduces household edit', async () => {
  await assertSucceeds(as('B').doc('users/A/checkins/c1').get());                           // household none, grant view
  await assertFails(partnerWrite('B', 'A', 'checkins', 'c2', 'create', {}));                // grant is view, household none
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'h' }));  // household edit, grant view
});
test('proposals: a coach with a grant on the kind proposes to the inbox; nobody else can', async () => {
  const p = (u, extra) => stamp(u, Object.assign({ owner: 'A', from: u, type: 'proposal', kind: 'goals', status: 'new', proposal: { calories: 1900 } }, extra));
  await assertSucceeds(as('D').doc('users/A/inbox/p1').set(p('D')));
  await assertSucceeds(as('D').doc('users/A/inbox/p2').set(p('D', { kind: 'trainingPlan' })));
  await assertFails(as('D').doc('users/A/inbox/p3').set(p('D', { kind: 'body' })));          // not a proposal kind
  await assertFails(as('D').doc('users/A/inbox/p4').set(p('D', { proposal: 'x' })));         // must be a map
  await assertFails(as('D').doc('users/A/inbox/p5').set(p('D', { from: 'A' })));             // forged sender
  await assertFails(as('D').doc('users/A/inbox/p6').set(p('D', { type: 'note' })));          // coach is not a household partner
  await assertFails(as('C').doc('users/A/inbox/p7').set(p('C')));                            // viewer, no coach role
  await assertFails(as('E').doc('users/A/inbox/p8').set(p('E')));                            // editor role, no coach grant on goals
  await assertFails(as('N').doc('users/A/inbox/p9').set(p('N')));
  await assertFails(as('D').doc('users/A/inbox/p1').get());                                  // inbox is the owner's
  await assertSucceeds(as('A').doc('users/A/inbox/m1').update(upd('A', { status: 'accepted' })));
});
test('grantee history entries: a lone entry or a viewer entry is denied; the owner reads and purges them', async () => {
  const entry = (u, id) => stamp(u, { owner: 'A', kind: 'workouts', docId: id, op: 'update', before: null });
  await assertFails(as('E').doc('users/A/changes/lone9').set(entry('E', 'w1')));
  await assertFails(as('C').doc('users/A/changes/lone8').set(entry('C', 'w1')));
  await assertSucceeds(partnerWrite('E', 'A', 'workouts', 'w1', 'update', { date: 'e' }, { cid: 'e1' }));
  await assertSucceeds(as('A').doc('users/A/changes/e1').get());
  await assertFails(as('E').doc('users/A/changes/e1').get());
  await assertSucceeds(as('A').doc('users/A/changes/e1').delete());
});
