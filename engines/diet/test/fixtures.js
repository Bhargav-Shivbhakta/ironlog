// Made-up sample data for the Diet engine tests. No real person, food plan or number from the live app.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const TODAY = '2026-12-17';
export const FOODS = [
  { id: 'rice', name: 'Rice', basis: 100, unit: 'g', calories: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4, groceryProductId: 'p-rice' },
  { id: 'chick', name: 'Chicken', basis: 100, unit: 'g', calories: 165, protein: 31, carbs: 0, fat: 3.6, pieceG: 150, satFat: 1, sodium: 74 },
  { id: 'oil', name: 'Oil', basis: 15, unit: 'ml', calories: 120, protein: 0, carbs: 0, fat: 14, density: 0.92, groceryProductId: 'p-oil' },
  { id: 'egg', name: 'Egg', basis: 1, unit: 'piece', calories: 70, protein: 6, carbs: 0.5, fat: 5, pieceG: 50, iron: 0.9 },
  { id: 'whey', name: 'Whey', basis: 1, unit: 'scoop', calories: 120, protein: 24, carbs: 3, fat: 1.5, pieceG: 30, groceryProductId: 'p-whey' },
  { id: 'milk', name: 'Milk', basis: 100, unit: 'ml', calories: 50, protein: 3.4, carbs: 5, fat: 2, density: 1.03, calcium: 120 },
  { id: 'apple', name: 'Apple', basis: 1, unit: 'piece', calories: 95, protein: 0.5, carbs: 25, fat: 0.3, pieceG: 180, fiber: 4.4 },
  { id: 'oats', name: 'Oats', basis: 40, unit: 'g', calories: 150, protein: 5, carbs: 27, fat: 3 },
];
export const UNITS = ['g', 'oz', 'ml', 'cup', 'tbsp', 'tsp', 'piece', 'serving', 'scoop', 'kg'];
export function makeState(seed, { days = 12 } = {}) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const foods = JSON.parse(JSON.stringify(FOODS));
  const recipes = [
    { id: 'r-bowl', name: 'Rice bowl', servings: 2, items: [{ foodId: 'rice', qty: 200, unit: 'g' }, { foodId: 'chick', qty: 1, unit: 'piece' }, { foodId: 'oil', qty: 1, unit: 'tbsp' }] },
    { id: 'r-oats', name: 'Oat bowl', servings: 1, items: [{ foodId: 'oats', qty: 40, unit: 'g' }, { foodId: 'milk', qty: 1, unit: 'cup' }, { foodId: 'apple', qty: 0.5, unit: 'piece' }] },
    { id: 'r-shake', name: 'Shake', servings: 1, group: 'g1', items: [{ foodId: 'whey', qty: 1, unit: 'scoop' }, { foodId: 'milk', qty: 200, unit: 'ml' }] },
    { id: 'r-egg', name: 'Eggs', servings: 1, group: 'g1', items: [{ foodId: 'egg', qty: 3, unit: 'piece' }] },
    { id: 'r-pot', name: 'Big pot stew', servings: 1, items: [{ foodId: 'chick', qty: 600, unit: 'g' }, { foodId: 'rice', qty: 400, unit: 'g' }], batch: { on: true, days: 3, perDay: 1, cookedG: 1500, split: r() < 0.5 ? { pa: 60, pb: 40 } : undefined } },
    { id: 'r-fruit', name: 'Fruit', servings: 1, items: [{ foodId: 'apple', qty: 1, unit: 'piece' }] },
  ];
  const meals = [];
  for (const pid of ['pa', 'pb']) {
    meals.push({ id: pid + '-m1', profileId: pid, slot: 'Breakfast', name: 'Breakfast', time: '8:00 AM', icon: 'b', recipeIds: ['r-oats', 'r-shake', 'r-egg'] });
    meals.push({ id: pid + '-m2', profileId: pid, slot: 'Lunch', name: 'Lunch', time: '1:00 PM', icon: 'l', recipeIds: ['r-bowl'] });
    meals.push({ id: pid + '-m3', profileId: pid, slot: 'Dinner', name: 'Dinner', time: '7:30 PM', icon: 'd', recipeIds: ['r-pot', 'r-fruit'] });
    meals.push({ id: pid + '-m4', profileId: pid, slot: 'Snack', name: 'Snack', time: 'Anytime', icon: 's', recipeIds: ['gone', 'r-fruit'] });
  }
  const profiles = { pa: { name: 'Pat', goals: { calories: 1800 + Math.floor(r() * 5) * 100, protein: 120, carbs: 200, fat: 60 } }, pb: { name: 'Bee', goals: r() < 0.3 ? {} : { calories: 2200, protein: 140, carbs: 250, fat: 70 } } };
  const diary = [], end = Date.parse(TODAY + 'T00:00:00Z');
  let n = 0;
  for (let d = -days; d <= 1; d++) for (const pid of ['pa', 'pb']) {
    const date = keyOf(end + d * 86400000), cnt = Math.floor(r() * 5);
    for (let i = 0; i < cnt; i++) {
      const m = pick(meals.filter((x) => x.profileId === pid)), status = pick(['eaten', 'eaten', 'planned', 'skipped', undefined]);
      const items = [{ foodId: pick(foods).id, qty: 1 + Math.floor(r() * 200), unit: 'g' }];
      diary.push({ id: 'd-' + (++n), date, profileId: pid, mealId: r() < 0.7 ? m.id : undefined, name: r() < 0.7 ? m.name : 'Extra ' + n, detail: r() < 0.2 ? 'Quick add' : 'x', icon: 'i', servings: pick([1, 1, 0.5, 2]), recipeServings: pick([1, 1, 2]), nutrition: { calories: Math.round(r() * 700), protein: Math.round(r() * 50), carbs: Math.round(r() * 80), fat: Math.round(r() * 30), fiber: 3, satFat: 2 }, status, replaced: r() < 0.08 ? true : undefined, note: '', consumption: items.map((i) => ({ foodId: i.foodId, qty: i.qty })) });
    }
  }
  const pantry = foods.filter((f) => !f.groceryProductId).map((f) => ({ foodId: f.id, qty: 500 + Math.floor(r() * 500) }));
  return { foods, recipes, meals, profiles, diary, pantry, planSeeded: {} };
}
export const clone = (x) => JSON.parse(JSON.stringify(x));
// A deterministic clock and random for ids: the live code and the port are given the same sequence.
export function clockOf(seed) { let t = 1760000000000, rr = rng(seed); return { now: () => (t += 7), rand: () => rr() }; }
export const GROCERY = () => ({
  products: [{ id: 'p-rice', name: 'Rice bag', purchaseUnit: 'kg', purchaseQty: 5, servingUnit: 'cup', servingSize: 0.2 }, { id: 'p-oil', name: 'Oil', purchaseUnit: 'l', purchaseQty: 1 }, { id: 'p-whey', name: 'Whey tub', purchaseUnit: 'piece', purchaseQty: 30, servingUnit: 'scoop', servingSize: 1 }],
  inventory: { 'p-rice': { onHand: 0.9, status: 'half' }, 'p-oil': { onHand: 0.12, status: 'low' }, 'p-whey': { onHand: 3, status: 'low' } },
  stockLog: [{ pid: 'p-rice', date: '2026-09-01', delta: 1 }, { pid: 'p-rice', date: '2026-12-10', delta: 0.5 }],
  weeks: { w1: { items: [{ productId: 'p-oil', purchasedQty: 0, plannedQty: 1 }] } }, activeWeek: 'w1',
});
