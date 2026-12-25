import test from 'node:test';
import assert from 'node:assert/strict';
import { potShares, platePeople, stepsOf, dayScreen } from './desk-views.js';

const row = (id, status, extra = {}) => ({ id, slot: 'Lunch', name: 'Soup', detail: 'Soup', time: '12:30 PM', status, kcal: 100, mealId: 'm' + id, ...extra });
const model = (rows) => {
  const v = { date: '2026-12-22', off: 0, isToday: true, hasTargets: true, count: rows.length, rows, next: rows.find((r) => r.status === 'planned') || null, planned: rows.filter((r) => r.status === 'planned'),
    goals: { calories: 2000, protein: 100, carbs: 200, fat: 60 }, t: { calories: 300, protein: 20, carbs: 30, fat: 10, fiber: 3 }, ref: { fiber: 30 }, left: 1700, habits: [{ id: 'h', name: '<b>Walk</b>', on: false, streak: 1 }], lows: [{ pid: 'p1', name: 'Oats', status: 'low' }], hasWhey: true, pinName: 'Yogurt', lines: '' };
  return { v, S: { meals: [], foods: [] }, itemsOfEntry: () => [], nOfItems: () => ({ protein: 5 }), food: () => null };
};

test('laptop Day keeps every control of the widget', () => {
  const s = dayScreen(model([row('a', 'eaten'), row('b', 'planned'), row('c', 'planned')]), { svc: { photo: true } }), h = s.r + s.b;
  for (const a of ['d.day|-1', 'd.day|1', 'd.sheet|week', 'd.menu', 'd.sheet|log', 'd.sheet|day', 'd.unrow|a', 'd.eat|b', 'd.skip|b', 'd.sheet|meal|b', 'd.eat|c', 'd.wcopy', 'd.whey', 'd.habit|h', 'd.sheet|habits', 'd.sheet|pantry', 'd.x.addlow|p1', 'd.logall', 'd.x.open|photo', 'd.x.open|scan']) assert.ok(h.includes(`data-act="${a}"`), a);
  assert.ok(!h.includes('<b>Walk</b>'), 'a habit name is escaped');
  const off = dayScreen(model([row('b', 'planned')]), { svc: { photo: false } }); assert.ok(!(off.r + off.b).includes('d.x.open|photo'), 'Photo of a meal is not offered while the AI is off (rating 2026-12-25)'); assert.ok((off.r + off.b).includes('d.x.open|scan'));
});
test('laptop Day with nothing on it says so and offers to log', () => {
  const s = dayScreen(model([]), {});
  assert.match(s.b, /Nothing logged today/); assert.ok(s.b.includes('data-act="d.sheet|log"'));
});
test('cook together: the pot shows a guest share and what is left; only plates I may write are offered', () => {
  const rec = { servings: 8, items: [] };
  const C = { people: [{ name: 'You', me: true }, { id: 'sam', name: 'Sam', household: true }, { id: 'g1', name: 'Kim' }], portions: [{ servings: 3 }, { servings: 2 }, { servings: 2 }], editable: { sam: true } };
  const s = potShares({ S: {}, me: 'me' }, C, rec);
  assert.deepEqual(s.shares.map((x) => [x.name, x.n, x.guest]), [['You', 3, false], ['Sam', 2, false], ['Kim', 2, true]]); assert.equal(s.left, 1); assert.equal(s.made, 8);
  assert.deepEqual(platePeople(C).map((p) => p.name), ['You', 'Sam']); assert.deepEqual(platePeople({ ...C, editable: {} }).map((p) => p.name), ['You']);
  assert.deepEqual(stepsOf('1. Boil the rice.\n2. Add lentils. Simmer.'), ['Boil the rice.', 'Add lentils.', 'Simmer.']);
});
