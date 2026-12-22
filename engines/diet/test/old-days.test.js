// History opens any day (DIET-171): reads, changes and Undo reach entries far older than the usual 14-day window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevDiet } from '../../../features/diet/dev.js';
import { createModel } from '../../../features/diet/model.js';

const T = '2026-12-17', OLD = '2026-03-02';

test('a day months back shows its entries; a change and its Undo touch only that change; removeDay reaches it', async () => {
  const d = await createDevDiet({ today: () => T }), { engine } = d, food = (await engine.diary.state()).S.foods[0];
  await engine.diary.logFood(OLD, food.id, food.defaultQty || food.basis, food.unit);
  assert.equal((await engine.diary.state()).S.diary.some((e) => e.date === OLD), false, 'outside the window until the day is opened');
  const m = createModel({ engine, today: () => T, kv: d.kv, grocery: d.grocery });
  await m.load(); m.goTo(-290); await m.load();
  assert.equal(m.v.date, OLD); assert.equal(m.v.rows.length, 1);
  const id = m.v.rows[0].id, res = await engine.diary.setStatus(OLD, id, 'skipped');
  assert.equal(res.changed, true);
  m.goTo(0); await m.load();                                       // back to today, then Undo the old change
  const before = (await engine.diary.state()).S.diary.length;
  await engine.diary.revert(res.undo);
  assert.equal((await engine.diary.state()).S.diary.length, before, 'Undo from today changes nothing else');
  m.goTo(-290); await m.load();
  assert.equal(m.v.rows[0].status, 'eaten');
  const r = await engine.library.removeDay(OLD); assert.equal(r.count, 1);
});
