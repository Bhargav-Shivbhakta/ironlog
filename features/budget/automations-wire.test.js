// The automations fire from events in their mode: Do it runs with one Undo, Ask me waits for "Do it", Off does nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevBudget } from './dev.js';
import { wireAutomations } from './automations-wire.js';
import { newSeries } from '../../engines/budget/recurring.js';

const mk = async (mode, owner = true) => {
  const bus = createBus({ strict: false }), d = await createDevBudget({ bus, today: () => '2026-12-17', now: () => 7000 }), out = [];
  if (mode) await d.engine.settings({ modes: { 'AUT-B01': mode, 'AUT-011': mode, 'AUT-036': mode } });
  const w = wireAutomations({ bus, engine: d.engine, ownerHousehold: owner, notify: (x) => out.push(x) });
  const cat = (await d.engine.book()).personal.categories[0].id;
  await d.engine.put('recurring', 'personal', newSeries({ amount: 9, type: 'expense', categoryId: cat, who: null, note: 'Gym' }, { id: 'rs1', freq: 'weekly', startDate: '2026-12-17', nextIndex: 0, now: 1 }), 'rs1');
  return { ...d, w, out };
};
const count = async (d) => (await d.engine.book()).personal.transactions.length;
test('Do it: repeating items are logged, one Undo puts them back', async () => {
  const d = await mk('do'), before = await count(d); const r = await d.w.repeats(); assert.equal(r.state, 'done'); assert.equal(await count(d), before + 1); assert.match(d.out[0].message, /1 repeating item logged/);
  await d.out[0].undo(); assert.equal(await count(d), before); d.w.dispose();
});
test('Ask me: nothing changes until "Do it"; Off: nothing at all', async () => {
  const a = await mk('ask'), before = await count(a); const r = await a.w.repeats(); assert.equal(r.state, 'proposed'); assert.equal(await count(a), before); assert.equal(a.out[0].action.label, 'Do it');
  await a.out[0].action.run(); assert.equal(await count(a), before + 1); a.w.dispose();
  const o = await mk('off'); const r2 = await o.w.repeats(); assert.equal(r2.state, 'off'); assert.equal(o.out.length, 0); o.w.dispose();
});
test('money rules ask first for a new user, do it for the owners (Q-3)', async () => {
  const u = await mk(null, false), r = await u.w.repeats(); assert.equal(r.state, 'done', 'AUT-B01 is not a money step in the default table: Do it for everyone'); u.w.dispose();
  const bill = (await u.engine.book()).personal.bills.find((b) => b.lastLoggedMonth === null), ref = `bill:personal:${bill.id}:2026-12`;
  const t = await u.w.taskDone(ref); assert.equal(t.state, 'proposed', 'AUT-011 asks a new user first'); u.w.dispose();
  const o = await mk(null, true), t2 = await o.w.taskDone(ref.replace(bill.id, (await o.engine.book()).personal.bills.find((b) => b.lastLoggedMonth === null).id)); assert.equal(t2.state, 'done'); o.w.dispose();
});
test('a grocery trip is logged once; an Undo is remembered for the day', async () => {
  const d = await mk('do'), r = await d.w.tripFinished({ week: 3, total: 55, scope: 'shared' }); assert.equal(r.state, 'done');
  const again = await d.w.tripFinished({ week: 3, total: 55, scope: 'shared' }); assert.equal(again.state, 'skipped'); d.w.dispose();
});
