import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDevGrocery } from './dev.js';
import { groceryBody } from './widget-views.js';
import { cookBody, plateBig } from './cook-views.js';
import { sheetsSmoke } from './sheets-smoke.js';

const DAY = '2026-12-17';
test('load, tick, undo: the model and the engine agree', async () => {
  const { model: m } = await createDevGrocery({ today: () => DAY }); const D = await m.load(); assert.equal(D.cur.stats.n, 4); const x = D.items[0];
  const r = await m.A.tick(x.id); assert.match(r.msg, /Bought/); assert.equal(m.D.cur.stats.bought, 1); await m.A.undoLast(); assert.equal(m.D.cur.stats.bought, 0);
});
test('adding a product somebody is allergic to asks first; Add anyway adds it', async () => {
  const { model: m } = await createDevGrocery({ today: () => DAY, people: [{ id: 'a', name: 'Rae', allergies: [{ allergen: 'eggs', strength: 'allergy' }] }] }); await m.load();
  const r = await m.A.addProduct('p-eggs', 1); assert.equal(r.warn.level, 'stop'); assert.equal(r.product.id, 'p-eggs');
  const f = await m.A.addProduct('p-eggs', 1, { force: true }); assert.ok(f.msg, 'Add anyway adds it');
});
test('only food is checked for allergens', async () => {
  const { model: m } = await createDevGrocery({ today: () => DAY, people: [{ id: 'a', name: 'Rae', allergies: [{ allergen: 'peanuts', strength: 'allergy' }] }] }); const D = await m.load();
  const soap = D.items.find((x) => x.pid === 'p-soap'); assert.equal(D.check[soap.id], undefined);
});
test('every size draws for every state, with long names and no throw', async () => {
  const { model: m } = await createDevGrocery({ today: () => DAY }); await m.load(); await m.A.addNew('A very long product name that goes on and on and on for far too long to fit anywhere', 'Corner shop with a long name', '12345.67');
  for (const s of ['S', 'M', 'L', 'W', 'T']) { const h = groceryBody(m.D, s, m.ui); assert.ok(h.length > 50, s); assert.ok(!/undefined|NaN|\[object/.test(h), s + ': ' + h.match(/undefined|NaN|\[object/)); }
  const sheets = await sheetsSmoke(m); assert.ok(sheets.length >= 10);
});
test('Cook: one, two and three people; serve logs everyone once', async () => {
  const { cook, diet } = await createDevGrocery({ today: () => DAY, hour: () => 12 }); let C = await cook.model(); assert.equal(C.slot, 'Lunch'); assert.equal(C.people.filter((p) => p.has).length, 2);
  for (const s of ['S', 'M', 'L', 'W', 'T']) assert.ok(!/undefined|NaN/.test(cookBody(C, s)), s);
  await cook.serve(); await cook.serve(); assert.equal(diet.log.length, 2, 'two people, each logged once'); C = await cook.model(); assert.ok(C.served.by.me && C.served.by.you);
  await cook.unserve(); C = await cook.model(); assert.equal(C.served, null);
  const S3 = { ...diet.S, profiles: { ...diet.S.profiles, z: { name: 'Zed' } }, meals: [...diet.S.meals, { id: 'm9', profileId: 'z', slot: 'Lunch', time: '12:30', rule: '', recipeIds: ['r-bowl'] }] };
  const c3 = (await import('../../engines/grocery/cook.js')).cookModel(S3, 'Lunch', 12); assert.equal(c3.people.filter((p) => p.has).length, 3); assert.match(cookBody({ ...C, ...c3, served: null, shared: true, me: 'me', ticks: {}, steps: {} }, 'L'), /Serve to all/);
});
test('the pot with no weight says so instead of 0 g', async () => {
  const { cook } = await createDevGrocery({ today: () => DAY, hour: () => 19 }); const C = await cook.model(); const p = C.people.find((x) => x.has); assert.equal(plateBig(p).big, '—');
  const r = await cook.weight('1,350', false, 0, p.pot.id); assert.equal(r.grams, 1350); const C2 = await cook.model(); assert.ok(plateBig(C2.people.find((x) => x.has)).big > 0);
  assert.ok((await cook.weight('', false, 0, p.pot.id)).error); assert.match((await cook.weight('500', true, 820, p.pot.id)).error, /less than the empty pot/);
});
test('every insight card action is wired: a sheet of this feature, or the door for another app', async () => {
  const { GROCERY } = await import('../../engines/grocery/insights.js'); const { CARD_SHEETS, CROSS_APP } = await import('./card-actions.js');
  const ids = new Set(); for (const d of GROCERY) for (const o of d.outcomes) if (o.action) ids.add(o.action.id);
  assert.ok(ids.size >= 4); for (const id of ids) assert.ok(CARD_SHEETS[id] || CROSS_APP.includes(id), id + ' is not wired');
});
