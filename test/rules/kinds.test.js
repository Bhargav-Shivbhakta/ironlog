// One allow and one deny check for EVERY kind in the registry (data/kinds.js), so a kind can't be added without a rules test.
// tools/check/rc-data.js fails when this file stops reading the registry. The named tests in the other files go deeper per kind.
// STATUS: runs on the emulator via `node tools/ci/submit.js --name rules --preset rules` (first run 2026-12-18).
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, partnerWrite, H, getEnv } = require('./helpers');
useRules('demo-hub-kinds');

const SPECIAL = ['shares', 'changes', 'inbox', 'healthInbox', 'pushSubscriptions', 'pledgeProofShares'];  // own match blocks, tested in personal.test.js (healthInbox, pushSubscriptions: functions-only.test.js)
const PATCH = { pledgeShares: { reply: 'yes', replyBy: 'B' } };                           // a partner may only write their answer on a pledge that names them (rules)
const NAMED = { pledgeShares: { active: true, supporter: { uid: 'B' } }, pledgeProofs: { pledge: 'p1', date: '2027-01-01', img: 'data:image/jpeg;base64,AAAA' } };   // pledgeProofs: a photo record must be one (review M4)
// household kinds whose record belongs to one member: the id and fields that name the writer (focusPresence: {room}_{uid}, household.test.js goes deeper)
const HOWN = { focusPresence: (u) => ({ id: 'ROOM1_' + u, data: { room: 'ROOM1', uid: u, state: 'idle' } }) };
const SEEDED = ['workouts', 'diary', 'trainingPlan', 'body', 'checkins', 'water'];   // helpers.js already gives A's share docs for these
const setShare = (kind, level) => getEnv().withSecurityRulesDisabled(async ctx => {
  const t = new Date(), by = { createdBy: 'A', createdAt: t, updatedBy: 'A', updatedAt: t };
  await ctx.firestore().doc('users/A/shares/' + kind).set(Object.assign({ owner: 'A', level }, by));
});

test('every registry kind: the owner (or a household member) writes; a stranger and signed-out do not; partner follows the share level', async t => {
  const { KINDS } = await import('./kinds.registry.mjs').catch(() => import('../../data/kinds.js'));   // rc-run.js copies the registry next to the tests
  for (const kind of Object.keys(KINDS).filter(k => !SPECIAL.includes(k))) {
    const k = KINDS[kind];
    await t.test(kind, async () => {
      if (k.scope !== 'H') {                                       // personal copy: users/A/<kind>/<id>
        const p = 'users/A/' + kind + '/reg1';
        await assertSucceeds(as('A').doc(p).set(stamp('A', { owner: 'A', ...NAMED[kind] })));
        await assertSucceeds(as('A').doc(p).get());
        await assertFails(as('X').doc(p).get());                   // stranger
        await assertFails(as(null).doc(p).get());                  // signed out
        await assertFails(as('X').doc('users/A/' + kind + '/reg2').set(stamp('X', { owner: 'A' })));
        if (k.share === 'S') {
          if (!SEEDED.includes(kind)) await assertFails(as('B').doc(p).get());          // no share doc = not shared
          await setShare(kind, 'view');
          await assertSucceeds(as('B').doc(p).get());
          if (!NAMED[kind]) await assertFails(partnerWrite('B', 'A', kind, 'reg1', 'update', PATCH[kind] || { note: 'x' }));   // view: no write
          await setShare(kind, 'edit');
          await assertSucceeds(partnerWrite('B', 'A', kind, 'reg1', 'update', PATCH[kind] || { note: 'x' })); // edit: write + history entry
          await setShare(kind, 'none');
          await assertFails(as('B').doc(p).get());
        } else {                                                   // never-shareable: closed to the partner at any level
          await assertFails(as('B').doc(p).get());
          await assertFails(partnerWrite('B', 'A', kind, 'reg3', 'create', {}));
        }
      }
      if (k.scope !== 'U') {                                       // household copy: households/h1/<kind>/<id>
        const own = HOWN[kind], p = H + '/' + kind + '/' + (own ? own('A').id : 'reg1');
        await assertSucceeds(as('A').doc(p).set(stamp('A', { owner: null, ...(own ? own('A').data : {}) })));
        await assertSucceeds(as('B').doc(p).get());                // the other member
        await assertFails(as('X').doc(p).get());                   // not a member
        await assertFails(as(null).doc(p).get());
        await assertFails(as('X').doc(H + '/' + kind + '/' + (own ? own('X').id : 'reg2')).set(stamp('X', { owner: null, ...(own ? own('X').data : {}) })));
      }
    });
  }
});
