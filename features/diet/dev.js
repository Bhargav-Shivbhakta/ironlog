// The dev wiring of the Diet feature: an in-memory store and bus, the Diet engine, made-up sample data and a Grocery stub.
// Real Firebase and the real Grocery port replace the backend and `inventory`; nothing else in features/diet changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDiet } from '../../engines/diet/index.js';
import { FOODS, RECIPES, MEALS, GROCERY, PROFILE } from './sample.js';

const clean = (o) => JSON.parse(JSON.stringify(o));
// Long-content pass (?long=1): names about 60 % longer with long German-style words, a very long unbroken word, big numbers, and (?many=1) huge lists.
const LONGW = ['Hähnchenbrustfilet', 'Kartoffelgurkensalat', 'Frühlingszwiebelsuppe', 'Vollkornbrötchen'];
export const lengthen = (n, i = 0) => n + ' mit ' + LONGW[i % LONGW.length] + (i % 5 === 0 ? ' Pneumonoultramicroscopicsilicovolcanoconiosis' : '');
export function stretch(FOODS, RECIPES, MEALS, GROC, many) {
  const F = FOODS.map((f, i) => ({ ...f, name: lengthen(f.name, i), calories: f.calories * 40 })), R = RECIPES.map((r, i) => ({ ...r, name: lengthen(r.name, i) })), M = MEALS.map((m, i) => ({ ...m, slot: ['Frühstücksmahlzeit', 'Mittagessen im Büro', 'Nachmittagssnack', 'Abendessen mit Familie'][i % 4], name: ['Frühstücksmahlzeit', 'Mittagessen im Büro', 'Nachmittagssnack', 'Abendessen mit Familie'][i % 4] }));
  if (many) for (let i = 0; i < 60; i++) F.push({ ...FOODS[i % FOODS.length], id: 'many' + i, name: lengthen('Food number ' + i, i), groceryProductId: undefined });
  const g = GROC(); g.products = g.products.map((p, i) => ({ ...p, name: lengthen(p.name, i) })); if (many) for (let i = 0; i < 40; i++) { g.products.push({ id: 'px' + i, name: 'Pantry item ' + i, purchaseUnit: 'g', purchaseQty: 500 }); g.inventory['px' + i] = { onHand: 500 - i, status: 'full' }; }
  return { F, R, M, g };
}
// opts: {today, setup: true to start with targets saved, allergies: object|null, bus, kv}
export async function createDevDiet({ today, bus = createBus({ now: () => Date.now() }), kv = memoryKv(), setup = true, long = false, many = false, train = false, partner = null, allergies = { answered: true, none: false, items: [{ key: 'peanuts', strength: 'allergy' }, { key: 'sesame', strength: 'intolerance' }] }, now = Date.now } = {}) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0, seeding = true; const store = createStore({ backend, bus, ids: () => 'dev' + ++n });
  // ?partner=1: a second person ('sam') in the household who has given Diet edit; ?partner=view: view only
  const pm = (partner == null && typeof location !== 'undefined' ? (/[?&]partner=(\w+)/.exec(location.search) || [])[1] : partner) || null;
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: (action) => !!pm && (seeding || action === 'read' || pm !== 'view'), historyEntry: (e) => ({ ...e }) });
  const st = long || many ? stretch(FOODS, RECIPES, MEALS('alex'), GROCERY, many) : null; let g = st ? st.g : GROCERY(); const grocery = { read: async () => JSON.parse(JSON.stringify(g)), write: async (x) => { g = JSON.parse(JSON.stringify(x)); } };
  let drank = 0; const todo = []; const BLOCKS = [['07:30', 'Breakfast'], ['12:30', 'Lunch'], ['18:00', 'Gym'], ['19:30', 'Dinner']];
  const at = typeof location !== 'undefined' && /[?&]hour=(\d+)/.exec(location.search);   // ?hour=12: the hour Cook together picks its meal by
  const ports = { hour: at ? () => +at[1] : undefined, blocks: async () => BLOCKS.map(([start, label], i) => ({ id: 'b' + i, label, start })), people: async () => [{ id: 'alex', name: 'You' }, { id: 'sam', name: 'Sam' }], water: { add: async (ml) => { drank += ml; return { ok: true, total: drank }; } }, todo: { add: async (t) => { todo.push(t); return t; }, remove: async (t) => { const i = todo.indexOf(t); if (i >= 0) todo.splice(i, 1); } } };
  const engine = createDiet({ store, bus, today, now, kv, inventory: grocery, appVersion: 'dev', textVersion: 'draft-1', ...(pm ? { partnerUid: 'sam', mayEdit: () => pm !== 'view' } : {}) });
  for (const f of (st ? st.F : FOODS)) { const { id, ...d } = clean(f); await store.create('foods', d, { id }); }
  for (const r of (st ? st.R : RECIPES)) { const { id, ...d } = clean(r); await store.create('recipes', d, { id }); }
  for (const m of (st ? st.M : MEALS('alex'))) { const { id, ...d } = clean(m); await store.create('meals', d, { id }); }
  if (pm) {
    const sam = (kind, data, id) => store.create(kind, data, { id, owner: 'sam' });
    await sam('meals', { slot: 'Dinner', name: 'Dinner', time: '7:00 PM', icon: 'soup', recipeIds: ['r-dinner'], rule: 'Half the rice', profileId: 'sam' }, 'sam-dinner');
    await sam('recipes', clean((({ id, ...d }) => d)((st ? st.R : RECIPES).find((r) => r.id === 'r-dinner'))), 'r-dinner');
    await sam('goals', { kcal: 1700, protein: 100, carbs: 180, fat: 55 }, 'targets');
    await sam('goals', { answered: true, none: false, items: [{ key: 'treenuts', strength: 'allergy' }], share: true }, 'allergies');
  }
  seeding = false;
  if (setup) {
    await engine.setup.save({ birthYear: PROFILE.birthYear, heightCm: PROFILE.heightCm, weightKg: PROFILE.weightKg, sex: PROFILE.sex, goal: 'lose', goalWeightKg: 74, paceKgWeek: 0.5, activity: 'active', proteinRule: 'active' });
    // two months of made-up weigh-ins so the weight insights have something to say
    const d0 = new Date(today() + 'T00:00:00Z');
    for (let i = 56; i >= 0; i -= 2) { const d = new Date(d0.getTime() - i * 864e5), key = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); await store.create('checkins', { date: key, weight: Math.round((80 - (56 - i) * 0.03 + (i % 4) * 0.1) * 10) / 10 + 0, steps: 6800 }, { id: key }); }
  }
  // a few foods logged yesterday, so Recent has something to show
  const y = new Date(today() + 'T00:00:00Z'); y.setUTCDate(y.getUTCDate() - 1); const yk = y.toISOString().slice(0, 10);
  for (const f of FOODS.filter((x) => !(x.allergens || []).length && !(x.mayContain || []).length).slice(0, 4)) await engine.diary.logFood(yk, f.id, f.defaultQty || f.basis, f.unit);
  if (train) await store.create('workouts', { date: today(), sessionDurationSec: 3600, exercises: [] }, { id: 'w-dev' });
  if (allergies) await engine.allergies.set(allergies);
  return { engine, store, server, kv, bus, grocery, ports, todo, groceryState: () => g };
}
