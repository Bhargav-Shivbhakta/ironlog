import test from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../convert.js';
import { makeMission, solved, stepCounter } from '../missions.js';
import { normalise } from '../alarms.js';

const cities = [{ id: 'n', label: 'New York', tz: 'America/New_York' }, { id: 't', label: 'Tokyo', tz: 'Asia/Tokyo' }];
test('converter: day changes and clock changes', () => {
  const r = convert({ date: '2026-12-23', time: '15:00', home: 'Europe/London', cities });
  assert.deepEqual(r.map((x) => [x.time, x.dayDiff]), [['10:00', 0], ['00:00', 1]]);
  assert.equal(convert({ date: '2027-03-20', time: '15:00', home: 'Europe/London', cities })[0].time, '11:00');   // the US changed, Britain not yet
  assert.equal(convert({ date: '2026-12-23', time: 'x', home: 'UTC', cities }), null);
});
test('missions: a sum, a phrase, steps', () => {
  const p = makeMission('puzzle', 7); const [a, b, c] = p.q.match(/\d+/g).map(Number); assert.equal(p.answer, a * b + c);
  assert.ok(solved(p, String(p.answer))); assert.ok(!solved(p, String(p.answer + 1))); assert.ok(!solved(p, ''));
  const t = makeMission('phrase', 3); assert.ok(solved(t, t.answer.toUpperCase() + '.')); assert.ok(!solved(t, 'no'));
  const s = makeMission('steps'), count = stepCounter(); for (let i = 0; i < 30; i++) { s.count = count(0, 0, 13, i * 600); count(0, 0, 9.8, i * 600 + 300); }
  assert.ok(solved(s)); assert.equal(stepCounter()(0, 0, 9.8, 0), 0); assert.equal(makeMission('none'), null); assert.ok(solved(null));
});
test('an alarm keeps its mission and may use the person\u2019s own sound', () => {
  const a = normalise({ id: 'a', time: '7:00', sound: 'own', mission: 'puzzle' }).alarm; assert.equal(a.sound, 'own'); assert.equal(a.mission, 'puzzle');
  assert.equal(normalise({ mission: null }, a).alarm.mission, undefined);
});

test('a steps mission is not done until every step is walked', async () => {
  const M = await import('../missions.js'), m = M.makeMission('steps', 1);
  assert.equal(M.solved(m, ''), false);
  assert.equal(M.solved({ ...m, count: M.STEPS_NEEDED - 1 }, ''), false);
  assert.equal(M.solved({ ...m, count: M.STEPS_NEEDED }, ''), true);
});
