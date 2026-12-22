// The automatic daily plan, the allowance record and notes on a chore (made-up Alex and Sam).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyPlan } from '../daily.js';
import { summary, toMinor, money } from '../allowance.js';
import { createBus } from '../../../core/bus/bus.js';
import { createDevChores } from '../../../features/chores/dev.js';
import { createApp } from '../../../features/chores/lazy.js';

const r = (id, who, minutes, status = 'today') => ({ id, name: id, who, minutes, status });
test('daily plan: overdue first, within the minutes, nobody’s chore to the lighter day, always at least one', () => {
  const [a, s] = dailyPlan([r('a', 'alex', 20), r('b', 'alex', 15), r('late', 'alex', 10, 'overdue'), r('free', null, 10), r('next', 'alex', 5, 'upcoming'), r('long', 'sam', 90)], ['alex', 'sam'], 30);
  assert.deepEqual(a.tasks.map((x) => x.id), ['late', 'b']); assert.deepEqual(a.later.map((x) => x.id), ['a', 'free']); assert.deepEqual(s.tasks.map((x) => x.id), ['long']);
});
test('allowance: whole minor units; only finished chores since the rate was set; undone payments do not count', () => {
  assert.equal(toMinor('0.5'), 50); assert.equal(toMinor('2,25'), 225); assert.equal(toMinor('-1'), null); assert.equal(toMinor('1.234'), null); assert.equal(money(50), '0.50');
  const h = [{ date: '2026-12-10', by: 'sam', doers: ['sam'] }, { date: '2026-12-14', by: 'sam', doers: ['sam'] }, { date: '2026-12-15', by: 'alex', doers: ['alex'] }];
  const s = summary({ rates: { sam: { rate: 50, since: '2026-12-12' } }, paid: [{ who: 'sam', amount: 20 }, { who: 'sam', amount: 99, undone: true }] }, h, 'sam');
  assert.equal(s.done, 1); assert.equal(s.earned, 50); assert.equal(s.owed, 30);
});
test('on the real engine: a new rate keeps what was earned; notes are added, only your own removed; both pages draw', async () => {
  const { engine: e, model: m } = await createDevChores({ bus: createBus({ strict: false }), today: () => '2026-12-14', history: true }); await m.load();
  await e.allowance.setRate('alex', 50); await e.allowance.pay('alex', 25); await e.allowance.setRate('alex', 80);
  const s = await e.allowance.summary('alex'); assert.equal(s.rate, 80); assert.equal(s.paid, 25); assert.equal(s.owed, s.earned - 25);
  const id = m.b.all[0].id, n = await e.notes.add(id, '  Bins go out tonight  '); assert.equal(n.note.text, 'Bins go out tonight');
  assert.equal((await e.notes.list(id)).length, 1); assert.ok((await e.notes.add(id, '   ')).error);
  await e.notes.remove(id, n.note.id); assert.equal((await e.notes.list(id)).length, 0); await e.notes.restore(id, n.note); assert.equal((await e.notes.list(id)).length, 1);
  const app = createApp({ m, eng: e });
  for (const p of ['daily', 'allowance']) { const D = await app.prep(p, undefined, {}), c = app.views[p](m, D); assert.ok(c.b.length > 50, p); }
});

test('a list may fill its budget exactly, and money keeps its cents', async () => {
  const { dailyPlan } = await import('../daily.js'), { toMinor } = await import('../allowance.js');
  const row = (id, minutes) => ({ id, name: id, who: 'a', minutes, status: 'today' });
  assert.equal(dailyPlan([row('x', 10), row('y', 20)], ['a'], 30)[0].tasks.length, 2);
  assert.equal(toMinor('0.29'), 29); assert.equal(toMinor('1,15'), 115);
});
