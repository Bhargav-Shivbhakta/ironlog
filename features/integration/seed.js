// Made-up household data for the dev build and the tests: two people (Alex, Sam), a week, a pantry, a recipe book, bills. Nothing here is a real person or product.
import { FOODS, RECIPES, MEALS, PROFILE } from '../diet/sample.js';
import { seedSample as seedTraining } from '../training/sample.js';
import { seedSample as seedWater } from '../water/sample.js';
import { seedSample as seedChores } from '../chores/sample.js';
import { seedSample as seedBudget } from '../budget/sample.js';
import { weekdayBlocks, weekendBlocks } from '../schedule/sample.js';
import { addDays } from '../../engines/time/civil.js';

const P = (id, name, store, price, unit, qty, extra = {}) => ({ id, name, store, note: '', price, link: '', category: 'food', purchaseUnit: unit, purchaseQty: qty, servingUnit: unit, servingSize: 1, allergens: [], mayContain: [], allergenSource: 'label', macros: {}, ...extra });
export const PRODUCTS = [
  P('p-oats', 'Oats', 'Market', 2.2, 'g', 1000, { allergens: ['wheat'] }), P('p-milk', 'Milk', 'Supermarket', 1.6, 'ml', 2000, { allergens: ['milk'] }), P('p-eggs', 'Eggs', 'Market', 3.9, 'piece', 12, { allergens: ['eggs'] }),
  P('p-rice', 'Rice', 'Supermarket', 6.5, 'g', 5000), P('p-pb', 'Peanut butter', 'Supermarket', 3.4, 'g', 350, { allergens: ['peanuts'] }), P('p-yogurt', 'Greek yogurt', 'Supermarket', 3.1, 'g', 1000, { allergens: ['milk'] }),
  P('p-tofu', 'Tofu', 'Market', 2.4, 'g', 400, { allergens: ['soy'] }), P('p-whey', 'Whey protein', 'Supermarket', 24, 'g', 1000, { allergens: ['milk'] }),
];
export const STOCK = { 'p-oats': 'full', 'p-milk': 'full', 'p-eggs': 'full', 'p-rice': 'full', 'p-pb': 'full', 'p-yogurt': 'full', 'p-whey': 'full' };    // tofu: none at home

export async function seedHub(h, { training = true, today = h.today() } = {}) {
  const st = h.store, [diet, grocery, budget, chores, schedule] = await Promise.all(['diet', 'grocery', 'budget', 'chores', 'schedule'].map((a) => h.engine(a)));
  // Grocery: the pantry
  await grocery.saveSettings({ startDate: addDays(today, -((new Date(today + 'T12:00:00Z').getUTCDay() + 1) % 7)), activeWeek: 1, weeklyBudget: 90 });
  for (const { id, ...p } of PRODUCTS) await st.create('products', p, { id });
  for (const id of Object.keys(STOCK)) await grocery.assumeFull(id);
  // Diet: foods linked to the pantry by product id, the recipe book, meals, body stats, allergies (peanuts)
  for (const f of FOODS) { const { id, ...d } = JSON.parse(JSON.stringify(f)); await st.create('foods', d, { id }); }
  for (const r of RECIPES) { const { id, ...d } = r; await st.create('recipes', d, { id }); }
  for (const m of MEALS(h.me())) { const { id, ...d } = m; await st.create('meals', d, { id }); }
  await diet.setup.save({ birthYear: PROFILE.birthYear, heightCm: PROFILE.heightCm, weightKg: PROFILE.weightKg, sex: PROFILE.sex, goal: 'lose', goalWeightKg: 74, paceKgWeek: 0.5, activity: 'active', proteinRule: 'active' });
  await diet.allergies.set({ answered: true, none: false, items: [{ key: 'peanuts', strength: 'allergy' }] });
  // Training, Water, Chores, Budget with their own made-up data
  const t = await h.engine('training'); if (training) await seedTraining({ engine: t, store: st }, today);
  await seedWater({ store: st }, today); await (await h.engine('water')).load();
  await seedChores({ engine: chores, store: st }, today);
  await seedBudget({ engine: budget }, today); await budget.settings({ food: { limit: 400 } });
  // Schedule: a weekday routine and a weekend one
  const wk = weekdayBlocks(), we = weekendBlocks();
  await schedule.saveWeek(Object.fromEntries(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => [d, { blocks: wk }]).concat(['Saturday', 'Sunday'].map((d) => [d, { blocks: we }]))));
  return h;
}
