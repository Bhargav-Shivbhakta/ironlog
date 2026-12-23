// fix 5: quiet hours have one home, Settings › Notifications; To-Do's reminders follow them when the shell gives them (d.quietHours)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTodo } from '../index.js';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';

test('reminders wait for the Notifications quiet hours, not To-Do’s old copy', async () => {
  const mk = async (quiet) => { const store = createStore({ backend: createMemoryBackend({ server: createMemoryServer({}) }), ids: (() => { let n = 0; return () => 'x' + ++n; })() }); store.plug({ session: () => ({ uid: 'me', hid: 'h' }) });
    const t = createTodo({ store, today: () => '2026-12-14', nowMin: () => 600, nowMs: () => Date.parse('2026-12-14T10:00:00Z'), me: 'me', people: () => [], tz: 'UTC', quietHours: quiet }); await t.load();
    await t.setSettings({ remind: { on: true } }); await t.add('Call today at 21:00'); return t.reminderPlan().filter((r) => r.kind !== 'digest'); };
  const own = await mk(null), shell = await mk(() => ({ on: true, from: '20:00', to: '08:00' }));
  assert.ok(own.length && shell.length, 'a reminder is planned');
  assert.notEqual(JSON.stringify(own[0]), JSON.stringify(shell[0]), 'the shell’s quiet hours move it');
  assert.ok(shell.every((r) => r.date > '2026-12-14' && r.time === '08:00'), JSON.stringify(shell));          // 20:50 and 21:30 fall in 20:00-08:00: both wait for the morning
  assert.equal(own[0].time, '20:50', 'without the shell: To-Do’s old 22:00 copy');
});
