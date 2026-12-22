'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const { onListLineCreated } = require('../push/list-added');

async function mk(o = {}) {
  const c = testCtx({ secrets: { FCM_PROJECT_ID: 'demo-hub' }, googleToken: async () => 'ya29.fcm', ...o });
  await c.db.doc('households/h1/members/alex').set({ displayName: 'Alex Doe' }); await c.db.doc('households/h1/members/sam').set({ displayName: 'Sam' });
  await c.db.doc('users/sam/pushSubscriptions/s1').set({ token: 't'.repeat(40), doors: ['grocery'], platform: 'web' });
  if (o.settings) await c.db.doc('users/sam/settings/notify').set(o.settings);
  return c;
}
const line = (x = {}) => ({ hid: 'h1', data: { createdBy: 'alex', source: 'custom', name: 'SECRET ITEM', ...x } });
const ok = { json: { name: 'projects/demo/messages/0:1' } };

test('a line added by hand rings the other person once, without the item name, then stays quiet for 15 minutes', async () => {
  const c = await mk({ responses: [ok, ok] });
  assert.equal((await onListLineCreated(c, line())).sent, 1);
  const out = JSON.stringify([c._.sent, c._.calls]); assert.match(out, /Alex added to the list/); assert.ok(!out.includes('SECRET ITEM'));
  assert.equal((await onListLineCreated(c, line())).sent, 0);
  c._.clock.t += 16 * 60000; assert.equal((await onListLineCreated(c, line({ source: 'substitute' }))).sent, 1);
});
test('automatic lines, asks, strangers and the person’s own switches say nothing', async () => {
  for (const x of [{ source: 'schedule' }, { source: 'rollover' }, { source: 'ask' }, { createdBy: 'nobody' }, { deleted: true }]) assert.equal((await onListLineCreated(await mk(), line(x))).sent, 0, JSON.stringify(x));
  for (const settings of [{ on: false }, { apps: { grocery: false } }, { kinds: { 'grocery.added': false } }, { quiet: { from: '00:00', to: '23:59' }, tz: 'UTC' }])
    assert.equal((await onListLineCreated(await mk({ settings }), line())).sent, 0, JSON.stringify(settings));
});
