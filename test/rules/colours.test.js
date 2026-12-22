// Person colours (households/{hid}/settings/colour-<uid>): your own always, the other person's only while their Today share gives edit (R-9).
'use strict';
const test = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { as, stamp, upd, H, useRules, getEnv } = require('./helpers');
useRules('demo-colours');
const rec = (db, who) => db.doc(H + '/settings/colour-' + who);
const share = (lvl) => getEnv().withSecurityRulesDisabled((c) => c.firestore().doc('users/B/shares/dailyScores').set({ owner: 'B', level: lvl }));

test('your own colour, and the other person’s only with edit', async () => {
  await assertSucceeds(rec(as('A'), 'A').set(stamp('A', { owner: null, color: '#2862d9' })));
  await assertFails(rec(as('A'), 'B').set(stamp('A', { owner: null, color: '#2862d9' })));      // no share doc
  await share('view');
  await assertFails(rec(as('A'), 'B').set(stamp('A', { owner: null, color: '#2862d9' })));
  await share('edit');
  await assertSucceeds(rec(as('A'), 'B').set(stamp('A', { owner: null, color: '#2862d9' })));
  await assertSucceeds(rec(as('A'), 'B').update(upd('A', { color: '#1f7a44' })));
  await share('view');
  await assertFails(rec(as('A'), 'B').update(upd('A', { color: '#a35605' })));
  await assertFails(rec(as('A'), 'B').delete());
  await assertSucceeds(rec(as('B'), 'B').update(upd('B', { color: '#a35605' })));
  await assertFails(rec(as('X'), 'X').set(stamp('X', { owner: null, color: '#a35605' })));      // not a member
});
