// Pause sharing (today-ten D-17): while a share record's pausedUntil is ahead, the partner reads nothing of that kind.
'use strict';
const test = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { as, upd, useRules } = require('./helpers');
useRules('demo-pause');

test('a paused share reads as not shared and returns by itself; only the owner can pause', async () => {
  const read = () => as('B').doc('users/A/workouts/w1').get(), share = (who) => as(who).doc('users/A/shares/workouts');
  await assertSucceeds(read());
  await assertFails(share('B').update(upd('B', { pausedUntil: Date.now() + 86400000 })));
  await assertSucceeds(share('A').update(upd('A', { pausedUntil: Date.now() + 86400000 })));
  await assertFails(read());
  await assertSucceeds(as('A').doc('users/A/workouts/w1').get());
  await assertSucceeds(share('A').update(upd('A', { pausedUntil: Date.now() - 1000 })));
  await assertSucceeds(read());
});
