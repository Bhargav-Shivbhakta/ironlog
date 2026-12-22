import test from 'node:test';
import assert from 'node:assert/strict';
import { dayScreen } from './desk-views.js';

const row = (id, status, extra = {}) => ({ id, slot: 'Lunch', name: 'Soup', detail: 'Soup', time: '12:30 PM', status, kcal: 100, mealId: 'm' + id, ...extra });
const model = (rows) => {
  const v = { date: '2026-12-22', off: 0, isToday: true, hasTargets: true, count: rows.length, rows, next: rows.find((r) => r.status === 'planned') || null, planned: rows.filter((r) => r.status === 'planned'),
    goals: { calories: 2000, protein: 100, carbs: 200, fat: 60 }, t: { calories: 300, protein: 20, carbs: 30, fat: 10, fiber: 3 }, ref: { fiber: 30 }, left: 1700, habits: [{ id: 'h', name: '<b>Walk</b>', on: false, streak: 1 }], lows: [{ pid: 'p1', name: 'Oats', status: 'low' }], hasWhey: true, pinName: 'Yogurt', lines: '' };
  return { v, S: { meals: [], foods: [] }, itemsOfEntry: () => [], nOfItems: () => ({ protein: 5 }), food: () => null };
};

test('laptop Day keeps every control of the widget', () => {
  const s = dayScreen(model([row('a', 'eaten'), row('b', 'planned'), row('c', 'planned')]), {}), h = s.r + s.b;
  for (const a of ['d.day|-1', 'd.day|1', 'd.sheet|week', 'd.menu', 'd.sheet|log', 'd.sheet|day', 'd.unrow|a', 'd.eat|b', 'd.skip|b', 'd.sheet|meal|b', 'd.eat|c', 'd.wcopy', 'd.whey', 'd.habit|h', 'd.sheet|habits', 'd.sheet|pantry', 'd.x.addlow|p1', 'd.logall', 'd.x.open|photo', 'd.x.open|scan']) assert.ok(h.includes(`data-act="${a}"`), a);
  assert.ok(!h.includes('<b>Walk</b>'), 'a habit name is escaped');
});
test('laptop Day with nothing on it says so and offers to log', () => {
  const s = dayScreen(model([]), {});
  assert.match(s.b, /Nothing logged today/); assert.ok(s.b.includes('data-act="d.sheet|log"'));
});
