import test from 'node:test';
import assert from 'node:assert/strict';
import { createTogether } from '../together.js';

const DAY = '2026-12-22';
const FOODS = [{ id: 'f1', name: 'Rice', unit: 'g', basis: 100, calories: 130, protein: 3, carbs: 28, fat: 0 }];
const RECIPE = { id: 'r1', name: 'Rice bowl', servings: 4, items: [{ foodId: 'f1', qty: 400, unit: 'g' }] };
function mk({ canEdit = () => true } = {}) {
  const docs = new Map(), key = (owner, id) => (owner || 'me') + '/' + id;
  const store = { me: () => 'me', create: async (k, data, o) => { docs.set(key(o.owner, o.id), data); return { id: o.id }; }, softDelete: async (r) => { docs.delete(key(r.owner, r.id)); } };
  const view = async (o = {}) => { const uid = o.owner || 'me'; return { S: { foods: FOODS, recipes: [RECIPE], profiles: {}, pantry: [], meals: [{ id: 'm-' + uid, slot: 'Lunch', name: 'Lunch', profileId: uid }], diary: [...docs].filter(([k]) => k.startsWith(uid + '/')).map(([k, d]) => ({ ...d, id: k.split('/')[1] })) } }; };
  let t = 1; return { docs, run: createTogether({ store, view, canEdit: async (u) => canEdit(u), handOff: async () => {}, now: () => t++ }) };
}
const plates = [{ person: null, servings: 1.5 }, { person: 'sam', servings: 1 }];

test('each plate goes into its owner’s day with their servings; a second tap logs nothing again; Undo takes both back', async () => {
  const { docs, run } = mk(), r = await run(DAY, { recipeId: 'r1', slot: 'Lunch', plates });
  assert.deepEqual(r.logged, ['me', 'sam']); assert.equal(docs.size, 2);
  const [mine, sams] = [...docs.values()];
  assert.equal(mine.profileId, 'me'); assert.equal(mine.nutrition.calories, 195); assert.equal(sams.profileId, 'sam'); assert.equal(sams.nutrition.calories, 130); assert.equal(sams.mealId, 'm-sam');
  const again = await run(DAY, { recipeId: 'r1', slot: 'Lunch', plates }); assert.equal(again.ok, false); assert.deepEqual(again.already, ['me', 'sam']); assert.equal(docs.size, 2);
  await r.undo(); assert.equal(docs.size, 0);
});
test('without the other person’s edit right only my own plate is written', async () => {
  const { docs, run } = mk({ canEdit: (u) => u === 'me' }), r = await run(DAY, { recipeId: 'r1', slot: 'Lunch', plates });
  assert.deepEqual(r.logged, ['me']); assert.deepEqual(r.refused, ['sam']); assert.equal(docs.size, 1);
});
