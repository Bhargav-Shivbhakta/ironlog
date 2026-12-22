// The busy-week rule's Diet port: a long dinner on a busy evening -> the quick recipe's ingredients on the list, and back again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { createBusyPorts } from '../busy.js';

const DAY = '2026-12-17';
const S = { foods: [{ id: 'f-oats', name: 'Porridge oats', unit: 'g' }, { id: 'f-tofu', name: 'Smoked tofu', unit: 'g' }],
  recipes: [{ id: 'slow', name: 'Stew', minutes: 90, servings: 1, items: [{ foodId: 'f-oats', qty: 100 }] }, { id: 'fast', name: 'Tofu wrap', minutes: 10, servings: 1, items: [{ foodId: 'f-tofu', qty: 200 }] }],
  meals: [{ profileId: 'alex', slot: 'Dinner', recipeIds: ['slow'] }] };

test('a busy evening is found, the quick meal is added, and Undo takes exactly that back', async () => {
  const { g } = await makeGrocery({ date: DAY });
  const ports = createBusyPorts({ grocery: async () => g, diet: async () => S, today: () => DAY, busy: async () => [{ date: DAY, at: '19:00', title: 'Parents’ evening' }] });
  const b = await ports.busyDay(); assert.equal(b.date, DAY); assert.equal(b.why, 'Tofu wrap, 10 min');
  const names = async () => (await g.linesOf((await g.settings()).activeWeek)).filter((l) => !l.deleted).map((l) => l.name || l.productId);
  await g.ensureWeek((await g.settings()).activeWeek); const before = await names();
  const token = await ports.quickMeal(DAY); assert.equal(token.added.length, 1);
  assert.ok((await names()).includes('Smoked tofu'));
  await ports.unQuick(JSON.parse(JSON.stringify(token))); assert.deepEqual(await names(), before);
  const quiet = createBusyPorts({ grocery: async () => g, diet: async () => S, today: () => DAY, busy: async () => [] });
  assert.equal(await quiet.busyDay(), null);
});
