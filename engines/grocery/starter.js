// Fast pantry start (Must #1): a starter list of staples to tap "plenty / some / low" on, per country. Generic items, no brands.
// allergenSource 'typical' = a guess for the type of food (never a label); a person with an allergy still gets "unknown" until a label is entered.
const item = (name, category, unit, qty, price, allergens = [], store = 'Supermarket') => ({ name, category, purchaseUnit: unit, purchaseQty: qty, price, allergens, mayContain: [], allergenSource: 'typical', store });
export const STARTER = {
  US: [item('Milk', 'food', 'gallon', 1, 4, ['milk']), item('Eggs', 'food', 'piece', 12, 3.5, ['eggs']), item('Butter', 'food', 'oz', 16, 4.5, ['milk']), item('Bread', 'food', 'piece', 1, 3, ['wheat', 'gluten']), item('Rice', 'food', 'lb', 5, 6),
    item('Pasta', 'food', 'oz', 16, 1.8, ['wheat', 'gluten']), item('Flour', 'food', 'lb', 5, 3.5, ['wheat', 'gluten']), item('Sugar', 'food', 'lb', 4, 3), item('Cooking oil', 'food', 'ml', 1000, 5), item('Salt', 'food', 'oz', 26, 1),
    item('Onions', 'food', 'lb', 3, 3), item('Potatoes', 'food', 'lb', 5, 4), item('Tomatoes', 'food', 'lb', 1, 2.5), item('Bananas', 'food', 'lb', 3, 2), item('Apples', 'food', 'lb', 3, 5),
    item('Chicken', 'food', 'lb', 2, 9, ['poultry']), item('Lentils', 'food', 'lb', 2, 4), item('Canned tomatoes', 'food', 'oz', 28, 2), item('Coffee', 'food', 'oz', 12, 9), item('Tea', 'food', 'piece', 40, 4),
    item('Peanut butter', 'food', 'oz', 16, 4, ['peanuts']), item('Cereal', 'food', 'oz', 18, 4.5, ['wheat', 'gluten']), item('Yoghurt', 'food', 'oz', 32, 4.5, ['milk']), item('Cheese', 'food', 'oz', 8, 4, ['milk']),
    item('Dish soap', 'household', 'ml', 500, 3, [], 'Supermarket'), item('Toilet paper', 'household', 'piece', 12, 12, [], 'Supermarket'), item('Laundry detergent', 'household', 'ml', 2000, 12, [], 'Supermarket')],
  UK: [item('Milk', 'food', 'l', 2, 1.6, ['milk']), item('Eggs', 'food', 'piece', 12, 3, ['eggs']), item('Butter', 'food', 'g', 250, 2.3, ['milk']), item('Bread', 'food', 'piece', 1, 1.4, ['wheat', 'gluten']), item('Rice', 'food', 'kg', 1, 2),
    item('Pasta', 'food', 'g', 500, 1, ['wheat', 'gluten']), item('Flour', 'food', 'kg', 1.5, 1.3, ['wheat', 'gluten']), item('Sugar', 'food', 'kg', 1, 1.2), item('Cooking oil', 'food', 'ml', 1000, 3), item('Onions', 'food', 'kg', 1, 1.2),
    item('Potatoes', 'food', 'kg', 2, 1.8), item('Bananas', 'food', 'piece', 5, 1), item('Tea', 'food', 'piece', 80, 2.5), item('Yoghurt', 'food', 'g', 500, 1.5, ['milk']), item('Cheese', 'food', 'g', 350, 3.5, ['milk']), item('Washing-up liquid', 'household', 'ml', 500, 1.5)],
};
export const COUNTRIES = Object.keys(STARTER);
// plenty / some / low -> the amount to start with, as a share of one package
export const LEVELS = { plenty: 1, some: 0.5, low: 0.15 };
// choices: {name: 'plenty'|'some'|'low'}; returns product drafts and pantry records for the ones picked
export function startFrom(country, choices, today) {
  const list = STARTER[country] || STARTER.US;
  return list.filter((x) => LEVELS[choices[x.name]] != null).map((x) => ({ product: { ...x, id: 'starter-' + x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') },
    inv: { onHand: Math.round(x.purchaseQty * LEVELS[choices[x.name]] * 100) / 100, location: x.store, expiry: '', lastPurchased: null, status: choices[x.name] === 'plenty' ? 'full' : choices[x.name] === 'some' ? 'half' : 'low' } }));
}
