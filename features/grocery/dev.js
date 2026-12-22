// Dev wiring of the Grocery and Cook features: an in-memory store and bus, the Grocery engine with made-up products and a made-up Diet,
// the services (Open Food Facts lookup stays real; the paid doors are off) and the automations. Real Firebase replaces the backend later.
import { makeGrocery } from '../../engines/grocery/test/harness.js';
import { addDays } from '../../engines/time/civil.js';
import { createServices } from '../../engines/grocery/services.js';
import { createAutomations } from '../../engines/grocery/automations.js';
import { createCook } from '../../engines/grocery/cook-engine.js';
import { createModel } from './model.js';
import { memoryKv } from '../../data/sync/kv.js';

// A made-up server for the dev page (?fake=1): answers like functions/ will, with made-up data, so every sheet can be tried end to end.
export const devCall = async (name, p) => {
  if (name === 'grocery.status') return { barcode: true, receipts: true, ai: true, helper: true, offers: true, vision: true };
  if (name === 'offers.list') return { offers: [{ store: 'Supermarket', productName: 'Oat milk 1 l', price: 1.5, was: 1.9, to: '2099-01-01' }, { store: 'Market', productName: 'Eggs', price: 3.2, was: 3.9, to: '2099-01-01', cardRequired: true }] };
  if (name === 'receipts.read') return { store: 'Supermarket', date: '2026-12-17', total: 5.4, currency: 'USD', lines: [{ text: 'OAT MILK 1L', qty: 1, unitPrice: 1.9 }, { text: 'Dragon fruit', qty: 2, unitPrice: 1.75 }] };
  if (name === 'aiRun') return { source: 'ai', result: { kind: 'list', title: 'From a photo', items: [{ t: '2 dozen eggs' }, { t: 'Basmati rice' }], text: '', confidence: 0.9 } };
  if (name === 'ai.run') return p.task === 'grocery.pantryFromPhoto' ? { proposal: { items: [{ name: 'Eggs', level: 'plenty' }, { name: 'Basmati rice', level: 'low' }, { name: 'Mystery jar', level: 'some' }] } } : { proposal: { lines: [{ name: 'Flour', qty: 1 }, { name: 'Eggs', qty: 2 }] }, usage: { left: 9 } };
  if (name === 'recipe.fetch') return { title: 'Lentil dal', ingredients: ['200 g red lentils', '2 onions, chopped', '1 tin coconut milk', '2 cloves garlic'], text: '' };
  if (name === 'helperLink.create') return { id: 'h1', url: 'https://example.test/h/abc', expires: '2099' }; return {};
};
// A made-up Diet: two people, lunch and dinner; dinner is one big pot. The real adapter reads engines/diet (README "Diet adapter").
export function sampleDiet() {
  const foods = [['rice', 'Jasmine rice', 'g'], ['chicken', 'Chicken breast', 'g'], ['broc', 'Broccoli', 'g'], ['lentil', 'Red lentils', 'g'], ['spinach', 'Spinach', 'g'], ['soy', 'Soy sauce', 'ml']].map(([id, name, unit]) => ({ id, name, unit, basis: 100, calories: 120, protein: 9, carbs: 12, fat: 2 }));
  const S = { foods, profiles: { me: { name: 'Alex' }, you: { name: 'Sam' } }, recipes: [
    { id: 'r-bowl', name: 'Chicken rice bowl', servings: 1, method: 'Rinse the rice and cook it for 12 minutes\nPan-fry the chicken 6 minutes a side\nSteam the broccoli for 4 minutes\nSlice the chicken and plate each bowl', items: [{ foodId: 'chicken', qty: 150, unit: 'g' }, { foodId: 'rice', qty: 70, unit: 'g' }, { foodId: 'broc', qty: 110, unit: 'g' }, { foodId: 'soy', qty: 10, unit: 'ml' }] },
    { id: 'r-dal', name: 'Dal', servings: 6, batch: { on: true, days: 3, perDay: 1, cookedG: 0, potG: 820 }, method: 'Rinse the lentils until the water runs clear\nSimmer with water and salt for 25 minutes\nFry the onion and garlic, stir in\nWeigh the pot, then plate by weight', items: [{ foodId: 'lentil', qty: 300, unit: 'g' }, { foodId: 'spinach', qty: 120, unit: 'g' }] }],
    meals: [{ id: 'm1', profileId: 'me', slot: 'Lunch', time: '12:30', rule: 'Protein 45 g+', recipeIds: ['r-bowl'] }, { id: 'm2', profileId: 'you', slot: 'Lunch', time: '12:30', rule: 'Under 500 kcal', recipeIds: ['r-bowl'] },
      { id: 'm3', profileId: 'me', slot: 'Dinner', time: '19:30', rule: 'Protein 30 g+', recipeIds: ['r-dal'] }, { id: 'm4', profileId: 'you', slot: 'Dinner', time: '19:30', rule: 'Under 500 kcal', recipeIds: ['r-dal'] }] };
  S.recipes.push({ id: 'r-stirfry', name: 'Stir-fry', servings: 1, method: 'Fry the chicken 6 minutes\nAdd the vegetables for 5 minutes', items: [{ foodId: 'chicken', qty: 120, unit: 'g' }, { foodId: 'broc', qty: 120, unit: 'g' }] });   // quick, in no meal yet
  const log = [];
  return { S, log, state: async () => S, logMine: async (d, id) => { log.push(['me', id]); }, logPartner: async (d, pid, id) => { log.push([pid, id]); }, askPartner: async (d, pid, id) => { log.push(['ask ' + pid, id]); }, undoMine: async () => { log.pop(); },
    saveCookedWeight: async (rid, g) => { S.recipes.find((r) => r.id === rid).batch.cookedG = g; },
    mealCreate: async ({ person, slot, recipeIds = [] }) => { const id = 'm-' + person + '-' + slot; S.meals.push({ id, profileId: person, slot, time: '12:00 PM', recipeIds: [...recipeIds], rule: '' }); return { ok: true, id, undo: async () => { S.meals.splice(S.meals.findIndex((x) => x.id === id), 1); } }; },
    addRecipe: async (pid, mid, rid) => { const m = S.meals.find((x) => x.id === mid); m.recipeIds = [...m.recipeIds, rid]; return { undo: async () => { m.recipeIds = m.recipeIds.filter((x) => x !== rid); } }; },
    removeRecipe: async (pid, mid, rid) => { const m = S.meals.find((x) => x.id === mid), was = m.recipeIds; m.recipeIds = was.filter((x) => x !== rid); return { undo: async () => { m.recipeIds = was; } }; } };
}
// deps: {bus?, today: () => 'YYYY-MM-DD', hour?, kv?, shared?: bool, call?, fetchJson?, flags?}
export async function createDevGrocery({ today, hour = () => new Date().getHours(), kv = memoryKv(), shared = true, call = null, fetchJson = null, flags = {}, people = null } = {}) {
  const G = await makeGrocery({ date: today() }); await G.g.saveSettings({ startDate: addDays(today(), -((new Date(today() + 'T12:00:00Z').getUTCDay() + 1) % 7)) });
  const services = createServices({ call, fetchJson: fetchJson || (async (u) => (await fetch(u)).json()), kv, flags, online: () => (typeof navigator === 'undefined' ? true : navigator.onLine) });
  await G.store.create('products', { name: 'Rice milk', store: 'Supermarket', note: '', price: 1.7, link: '', category: 'food', purchaseUnit: 'l', purchaseQty: 1, servingUnit: 'cup', servingSize: 240, allergens: [], mayContain: [], allergenSource: 'label', macros: {} }, { id: 'p-ricemilk' });   // made up: a safe swap for oat milk
  for (const id of ['p-rice', 'p-milk', 'p-eggs', 'p-bread']) await G.g.assumeFull(id); await G.g.editPantry('p-bread', 'onHand', 0.1);   // made-up pantry: bread is low
  const automations = createAutomations({ grocery: G.g, bus: G.bus, store: G.store, today, newUser: true }); await automations.load();
  const ppl = people || [{ id: 'me', name: 'Alex', allergies: [] }, { id: 'you', name: 'Sam', allergies: [{ allergen: 'peanuts', strength: 'allergy' }] }];
  const diet = sampleDiet(), model = createModel({ engine: G.g, services, automations, people: () => ppl, today, ports: { diet, busy: async () => [{ date: today(), at: '18:00', title: 'swim class' }] } }); await services.refresh();
  const cook = createCook({ timers: async (t) => ({ msg: t.name + ' started' }), bus: G.bus, diet, kv, today, hour, me: 'me', canEditPartner: () => shared });
  return { model, cook, engine: G.g, store: G.store, bus: G.bus, services, automations, diet };
}
