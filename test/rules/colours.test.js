// Person colours (households/{hid}/settings/colour-<uid>): your own always; the other person may change the colour field only, while
// your record says partnerMay. The switch opens nothing else: no Today record, no share doc, no profile.
'use strict';
const test = require('node:test');
const fs = require('node:fs'), path = require('node:path');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { as, stamp, upd, H, useRules, getEnv } = require('./helpers');
useRules('demo-colours');
const rec = (db, who) => db.doc(H + '/settings/colour-' + who);
const rules = ['../../firestore.rules', './firestore.rules'].map((f) => path.join(__dirname, f)).find((f) => fs.existsSync(f));
const KINDS = [...new Set([...[...fs.readFileSync(rules, 'utf8').match(/function shareableKind\(k\) \{\s*return k in \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]), 'settings', 'layouts', 'shares'])];

test('your own colour always; theirs only as far as their switch: the colour field and nothing else', async () => {
  await assertSucceeds(rec(as('A'), 'A').set(stamp('A', { owner: null, color: '#2862d9' })));
  await assertFails(rec(as('A'), 'B').set(stamp('A', { owner: null, color: '#2862d9' })));                        // only they make theirs
  await assertSucceeds(rec(as('B'), 'B').set(stamp('B', { owner: null, color: '#1f7a44' })));
  await assertFails(rec(as('A'), 'B').update(upd('A', { color: '#a35605' })));                                    // switch never set
  await assertFails(rec(as('A'), 'B').update(upd('A', { partnerMay: true })));                                    // cannot switch it on for them
  await assertSucceeds(rec(as('B'), 'B').update(upd('B', { partnerMay: true })));
  await assertSucceeds(rec(as('A'), 'B').update(upd('A', { color: '#a35605' })));
  await assertFails(rec(as('A'), 'B').update(upd('A', { color: 'url(x)' })));
  await assertFails(rec(as('A'), 'B').update(upd('A', { color: '#c93b76', note: 'x' })));
  await assertFails(rec(as('A'), 'B').update(upd('A', { partnerMay: false })));
  await assertFails(rec(as('A'), 'B').update(upd('A', { deleted: true })));
  await assertFails(rec(as('A'), 'B').set(stamp('A', { owner: null, color: '#c93b76', partnerMay: true })));
  await assertFails(rec(as('A'), 'B').delete());
  await assertSucceeds(rec(as('B'), 'B').update(upd('B', { partnerMay: false })));
  await assertFails(rec(as('A'), 'B').update(upd('A', { color: '#c93b76' })));
  await assertFails(rec(as('X'), 'X').set(stamp('X', { owner: null, color: '#a35605' })));                        // not a member
});

test('with their colour switch on, the partner still cannot change any of their Today records', async () => {
  await getEnv().withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await db.doc(H + '/settings/colour-B').set(stamp('B', { owner: null, color: '#1f7a44', partnerMay: true }));
    for (const k of KINDS) if (k !== 'shares') await db.doc(`users/B/${k}/x1`).set(stamp('B', { owner: 'B', title: 'mine' }));
    await db.doc('users/B/shares/dailyScores').set({ owner: 'B', level: 'view' });
  });
  await assertSucceeds(rec(as('A'), 'B').update(upd('A', { color: '#a35605' })));
  for (const k of KINDS) {
    const id = k === 'shares' ? 'dailyScores' : 'x1';
    await assertFails(as('A').doc(`users/B/${k}/${id}`).update(upd('A', { title: 'theirs', level: 'edit' })));
    await assertFails(as('A').doc(`users/B/${k}/new1`).set(stamp('A', { owner: 'B', title: 'theirs' })));
    await assertFails(as('A').doc(`users/B/${k}/${id}`).delete());
  }
  await assertFails(as('A').doc('users/B').update({ color: 'pink' }));
});
