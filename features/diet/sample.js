// Made-up sample data for the Diet screens (no real person, product or price). Foods are in the engine's shape: nutrition per `basis` of `unit`.
// allergens = what the food contains (an array, even when empty, means "known"); mayContain = the label's "may contain"; price = cost of one basis amount.
const F = (id, name, unit, basis, k, p, c, f, x = {}) => ({ id, name, unit, basis, calories: k, protein: p, carbs: c, fat: f, fiber: x.fi || 0, sugar: x.su || 0, satFat: x.sf || 0, sodium: x.na || 0, calcium: x.ca || 0, iron: x.fe || 0, potassium: x.ka || 0, vitaminD: x.vd || 0,
  allergens: x.al || [], mayContain: x.may || [], price: x.price, defaultQty: x.d, pieceG: x.pg, density: x.den, groceryProductId: x.gp, source: x.src || 'label' });
export const FOODS = [
  F('oats', 'Oats', 'g', 100, 379, 13.2, 66, 6.9, { fi: 10, su: 1, sf: 1.2, na: 2, ca: 52, fe: 4.3, ka: 362, al: ['wheat'], may: [], price: 0.45, d: 60, gp: 'p-oats' }),
  F('milk', 'Milk', 'ml', 100, 64, 3.4, 4.8, 3.6, { su: 4.8, sf: 2.3, na: 44, ca: 120, ka: 150, vd: 0.1, al: ['milk'], price: 0.12, d: 250, gp: 'p-milk', den: 1.03 }),
  F('berries', 'Mixed berries', 'g', 100, 50, 0.7, 12, 0.3, { fi: 2.4, su: 7, na: 1, ca: 12, ka: 150, price: 1.1, d: 100 }),
  F('egg', 'Eggs', 'piece', 1, 72, 6.3, 0.4, 4.8, { su: 0.2, sf: 1.6, na: 71, ca: 28, fe: 0.9, ka: 69, vd: 1.1, al: ['eggs'], price: 0.3, d: 2, pg: 50, gp: 'p-eggs' }),
  F('toast', 'Wholemeal toast', 'piece', 1, 90, 3.6, 15, 1.2, { fi: 2.5, su: 1.5, na: 160, ca: 40, fe: 1, ka: 90, al: ['wheat'], price: 0.1, d: 2, pg: 35 }),
  F('lentils', 'Lentil soup', 'g', 100, 100, 6, 15, 1.8, { fi: 5, su: 2, na: 240, ca: 20, fe: 2, ka: 300, al: ['celery'], price: 0.2, d: 350 }),
  F('rice', 'Rice, cooked', 'g', 100, 130, 2.7, 28, 0.3, { na: 1, ca: 10, fe: 0.2, ka: 35, price: 0.1, d: 150, gp: 'p-rice' }),
  F('salad', 'Green salad with dressing', 'g', 100, 95, 1.5, 5, 7.5, { fi: 2, su: 3, sf: 1, na: 180, ca: 40, fe: 1, ka: 250, al: ['mustard'], price: 0.3, d: 100 }),
  F('apple', 'Apple', 'piece', 1, 95, 0.5, 25, 0.3, { fi: 4.4, su: 19, na: 2, ca: 11, ka: 195, price: 0.4, d: 1, pg: 180 }),
  F('pb', 'Peanut butter', 'g', 100, 588, 25, 20, 50, { fi: 6, su: 9, sf: 10, na: 430, ca: 43, fe: 1.9, ka: 650, al: ['peanuts'], may: ['treenuts'], price: 0.8, d: 15, gp: 'p-pb' }),
  F('yogurt', 'Greek yogurt', 'g', 100, 97, 9, 4, 5, { su: 4, sf: 3.3, na: 36, ca: 110, ka: 140, al: ['milk'], price: 0.5, d: 170, gp: 'p-yogurt' }),
  F('honey', 'Honey', 'g', 100, 304, 0.3, 82, 0, { su: 82, na: 4, ca: 6, fe: 0.4, ka: 52, price: 1.2, d: 10 }),
  F('tofu', 'Tofu', 'g', 100, 144, 17, 3, 9, { su: 0.6, sf: 1.3, fi: 2, na: 14, ca: 350, fe: 2.7, ka: 240, al: ['soy'], price: 0.7, d: 150, gp: 'p-tofu' }),
  F('veg', 'Stir-fry vegetables', 'g', 100, 40, 2, 7, 0.3, { fi: 2.5, su: 3.5, na: 30, ca: 35, fe: 0.8, ka: 260, price: 0.4, d: 200 }),
  F('seeds', 'Sunflower seeds', 'g', 100, 584, 21, 20, 51, { fi: 8.6, su: 2.6, sf: 4.5, na: 9, ca: 78, fe: 5.2, ka: 645, price: 0.6, d: 20 }),
  F('whey', 'Whey protein', 'scoop', 1, 120, 24, 2.4, 1.8, { su: 1.5, sf: 0.9, na: 60, ca: 120, fe: 0.3, ka: 150, al: ['milk'], may: ['soy'], price: 0.9, d: 1, pg: 30, gp: 'p-whey' }),
  F('banana', 'Banana', 'piece', 1, 105, 1.3, 27, 0.4, { fi: 3.1, su: 14, sf: 0.1, na: 1, ca: 6, fe: 0.3, ka: 422, price: 0.25, d: 1, pg: 120 }),
  F('flatwhite', 'Flat white', 'serving', 1, 120, 6.5, 9, 6.5, { su: 9, sf: 4, na: 90, ca: 230, ka: 300, vd: 0.2, al: ['milk'], price: 3.2, d: 1, src: 'restaurant' }),
  F('dal', 'Dal', 'g', 100, 116, 7, 18, 2.5, { su: 1.5, sf: 0.5, fi: 6, na: 220, ca: 25, fe: 2.5, ka: 320, price: 0.2, d: 300 }),
  F('hummus', 'Hummus', 'g', 100, 166, 8, 14, 10, { su: 0.3, sf: 1.4, fi: 6, na: 380, ca: 38, fe: 2.4, ka: 230, al: ['sesame'], price: 0.7, d: 60 }),
  F('choc', 'Dark chocolate', 'g', 100, 600, 7.8, 46, 43, { su: 24, sf: 24, fi: 11, na: 20, ca: 73, fe: 12, ka: 715, may: ['treenuts', 'milk'], price: 1.4, d: 20 }),
  F('dates', 'Dates', 'g', 100, 282, 2.5, 75, 0.4, { su: 63, fi: 8, na: 2, ca: 39, fe: 1, ka: 656, price: 0.9, d: 30 }),
  F('oatdrink', 'Oat drink, barista', 'ml', 100, 59, 1, 6.8, 3, { su: 3.3, sf: 0.3, fi: 0.8, na: 40, ca: 120, ka: 130, vd: 1.1, al: ['wheat'], may: ['soy'], price: 0.15, d: 250, src: 'label' }),
];
const R = (id, name, items, o = {}) => ({ id, name, servings: 1, items: items.map(([foodId, qty, unit]) => ({ foodId, qty, unit })), ...o });
export const RECIPES = [
  R('r-oats', 'Oats, milk and berries', [['oats', 60, 'g'], ['milk', 250, 'ml'], ['berries', 100, 'g']], { group: 'g-bf' }),
  R('r-eggs', 'Eggs on toast', [['egg', 2, 'piece'], ['toast', 2, 'piece']], { group: 'g-bf' }),
  R('r-lunch', 'Lentil soup, rice and salad', [['lentils', 350, 'g'], ['rice', 150, 'g'], ['salad', 100, 'g']]),
  R('r-apple', 'Apple and sunflower seeds', [['apple', 1, 'piece'], ['seeds', 20, 'g']], { group: 'g-sn' }),
  R('r-yogurt', 'Greek yogurt and honey', [['yogurt', 170, 'g'], ['honey', 10, 'g']], { group: 'g-sn' }),
  R('r-dinner', 'Tofu stir-fry and rice', [['tofu', 150, 'g'], ['veg', 200, 'g'], ['rice', 150, 'g']]),
  R('s-overnight', 'Overnight oats', [['oats', 50, 'g'], ['milk', 150, 'ml'], ['yogurt', 100, 'g'], ['berries', 80, 'g']]),
  R('s-dal', 'Dal and rice', [['dal', 300, 'g'], ['rice', 150, 'g']]),
  R('s-pbtoast', 'Peanut butter toast', [['toast', 2, 'piece'], ['pb', 20, 'g']]),
  R('s-smoothie', 'Protein smoothie', [['whey', 1, 'scoop'], ['banana', 1, 'piece'], ['milk', 250, 'ml']]),
];
export const MEALS = (pid) => [
  { id: 'm-bf', profileId: pid, slot: 'Breakfast', name: 'Breakfast', time: '8:00 AM', icon: 'b', recipeIds: ['r-oats', 'r-eggs'] },
  { id: 'm-lu', profileId: pid, slot: 'Lunch', name: 'Lunch', time: '12:30 PM', icon: 'l', recipeIds: ['r-lunch'] },
  { id: 'm-sn', profileId: pid, slot: 'Snack', name: 'Snack', time: '4:00 PM', icon: 's', recipeIds: ['r-apple', 'r-yogurt'] },
  { id: 'm-di', profileId: pid, slot: 'Dinner', name: 'Dinner', time: '7:30 PM', icon: 'd', recipeIds: ['r-dinner'] },
];
// The Grocery stub: the same state shape the Grocery engine keeps (products, inventory, weeks). Replaced by Grocery's own port when it exists.
export const GROCERY = () => ({
  products: [{ id: 'p-milk', name: 'Milk', purchaseUnit: 'ml', purchaseQty: 2000 }, { id: 'p-tofu', name: 'Tofu', purchaseUnit: 'g', purchaseQty: 400 }, { id: 'p-oats', name: 'Oats', purchaseUnit: 'g', purchaseQty: 1000 },
    { id: 'p-rice', name: 'Rice', purchaseUnit: 'g', purchaseQty: 5000 }, { id: 'p-pb', name: 'Peanut butter', purchaseUnit: 'g', purchaseQty: 350 }, { id: 'p-yogurt', name: 'Greek yogurt', purchaseUnit: 'g', purchaseQty: 1000 },
    { id: 'p-whey', name: 'Whey protein', purchaseUnit: 'g', purchaseQty: 1000, servingUnit: 'scoop', servingSize: 30 }, { id: 'p-eggs', name: 'Eggs', purchaseUnit: 'piece', purchaseQty: 12 }],
  inventory: { 'p-milk': { onHand: 600, status: '25' }, 'p-tofu': { onHand: 0, status: 'finished' }, 'p-oats': { onHand: 1200, status: 'full' }, 'p-rice': { onHand: 1800, status: '25' }, 'p-pb': { onHand: 340, status: 'full' }, 'p-yogurt': { onHand: 510, status: 'half' }, 'p-whey': { onHand: 600, status: 'half' }, 'p-eggs': { onHand: 8, status: '75' } },
  stockLog: [], weeks: { w1: { items: [] } }, activeWeek: 'w1',
});
// A made-up person for the dev page and tests (round numbers, nobody real). Allowlisted by name in tools/check/rc-config.json.
export const PROFILE = { name: 'Alex', sex: 'male', birthYear: 1996, heightCm: 175, weightKg: 80 };
// Stubs for the paid or server parts (docs: needs-paid list in the README): a barcode table, a label reader, and an AI estimate. Each returns the same shape a real service will.
export const BARCODES = { '5012345678900': { name: 'Oat drink, barista', source: 'label', unit: 'ml', basis: 100, calories: 59, protein: 1, carbs: 6.8, fat: 3, sugar: 3.3, satFat: 0.3, fiber: 0.8, sodium: 40, calcium: 120, potassium: 130, vitaminD: 1.1, allergens: ['wheat'], mayContain: ['soy'], defaultQty: 250, price: 0.15, via: 'Barcode 5 012345 678900 · Open Food Facts (stub)' } };
export const LABEL_SAMPLE = { name: 'Granola bar', source: 'label', unit: 'piece', basis: 1, calories: 190, protein: 4, carbs: 27, fat: 7.5, sugar: 11, satFat: 1.5, fiber: 2.5, sodium: 85, calcium: 20, iron: 1, potassium: 120, allergens: ['wheat', 'treenuts'], mayContain: ['peanuts'], defaultQty: 1, via: 'Read from the label photo (stub)' };
export const estimateDish = (text) => ({ name: /pad thai/i.test(text) ? 'Pad thai, restaurant portion' : (text || 'Restaurant dish').slice(0, 50), source: 'restaurant', unit: 'serving', basis: 1, calories: 650, protein: 22, carbs: 85, fat: 24, sugar: 18, satFat: 4, fiber: 4, sodium: 1400, calcium: 80, iron: 3, potassium: 450, defaultQty: 1, via: 'AI estimate (stub) · check it if you can' });
export const PHOTO_SAMPLE = { name: 'Photo of your meal', source: 'photo', unit: 'serving', basis: 1, calories: 540, protein: 28, carbs: 52, fat: 22, sugar: 6, satFat: 5, fiber: 6, sodium: 900, calcium: 90, iron: 3, potassium: 600, defaultQty: 1, via: 'Estimated from your photo (stub)' };
