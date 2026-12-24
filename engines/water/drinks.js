// Drink types. A drink is logged by its volume; `sip.ml` stays the water that counts (volume x the type's "counts as" %), so totals, the plan and the streak are unchanged.
// Caffeine (mg) and energy (kcal) are typical values per 100 ml, shown as "about": brands differ. The person can add own drinks with their own numbers.
const D = (id, name, pct, caf, kcal, ml, g = 'other', na = 0, k = 0) => Object.freeze({ id, name, pct, caf, kcal, ml, g, na, k });
// groups for the picker, in this order
export const GROUPS = Object.freeze([['water', 'Water'], ['coffee', 'Coffee'], ['tea', 'Tea'], ['milk', 'Milk and plant milk'], ['juice', 'Juice and smoothies'], ['soft', 'Soft drinks'], ['sport', 'Sports and electrolytes'], ['other', 'Other drinks'], ['alcohol', 'Alcohol']]);
// rating gap 8: about 150 drinks. Sodium (na) and potassium (k) are typical mg per 100 ml, like caffeine and energy: "about", brands differ.
export const BUILTIN = Object.freeze([
  // water (the first stays plain water: the default and the fallback)
  D('water', 'Water', 100, 0, 0, 250, 'water'), D('sparkling', 'Sparkling water', 100, 0, 0, 250, 'water', 1), D('mineral', 'Mineral water', 100, 0, 0, 250, 'water', 2, 1), D('lemonwater', 'Water with lemon', 100, 0, 1, 250, 'water', 0, 3),
  D('flavoured', 'Flavoured water', 100, 0, 2, 500, 'water', 2), D('tonic', 'Tonic water', 90, 0, 34, 200, 'water', 4), D('soda-w', 'Soda water', 100, 0, 0, 250, 'water', 10), D('alkaline', 'Alkaline water', 100, 0, 0, 500, 'water', 1, 1),
  D('warmwater', 'Warm water', 100, 0, 0, 250, 'water'), D('cucumber', 'Cucumber water', 100, 0, 1, 500, 'water', 0, 4), D('mint-w', 'Mint water', 100, 0, 0, 500, 'water'), D('infused', 'Fruit-infused water', 100, 0, 3, 500, 'water', 0, 5),
  // coffee
  D('coffee', 'Coffee', 80, 40, 1, 200, 'coffee', 2, 49), D('espresso', 'Espresso', 60, 210, 9, 30, 'coffee', 14, 115), D('latte', 'Latte or cappuccino', 90, 25, 45, 250, 'coffee', 40, 140), D('iced', 'Iced coffee', 80, 30, 25, 300, 'coffee', 15, 60),
  D('americano', 'Americano', 85, 30, 1, 250, 'coffee', 2, 40), D('flatwhite', 'Flat white', 90, 45, 50, 160, 'coffee', 40, 150), D('macchiato', 'Macchiato', 70, 120, 20, 60, 'coffee', 20, 120), D('mocha', 'Mocha', 85, 25, 75, 300, 'coffee', 45, 160),
  D('coldbrew', 'Cold brew', 80, 60, 2, 350, 'coffee', 3, 60), D('decaf', 'Decaf coffee', 95, 1, 1, 250, 'coffee', 2, 49), D('instant', 'Instant coffee', 85, 25, 1, 250, 'coffee', 4, 35), D('filter', 'Filter coffee', 80, 45, 1, 250, 'coffee', 2, 49),
  D('cortado', 'Cortado', 75, 90, 35, 120, 'coffee', 30, 140), D('frappe', 'Frappé', 80, 20, 70, 400, 'coffee', 40, 110), D('turkish', 'Turkish coffee', 60, 100, 5, 60, 'coffee', 3, 60), D('chicory', 'Chicory coffee', 95, 0, 5, 250, 'coffee', 5, 30),
  D('oatlatte', 'Oat latte', 90, 25, 45, 300, 'coffee', 40, 60),
  // tea
  D('tea', 'Black tea', 90, 20, 1, 250, 'tea', 1, 37), D('green', 'Green tea', 90, 12, 1, 250, 'tea', 1, 8), D('herbal', 'Herbal tea', 100, 0, 1, 250, 'tea', 1, 9), D('matcha', 'Matcha', 90, 60, 3, 200, 'tea', 1, 30),
  D('chai', 'Chai latte', 90, 20, 50, 300, 'tea', 35, 120), D('earlgrey', 'Earl Grey', 90, 20, 1, 250, 'tea', 1, 37), D('oolong', 'Oolong tea', 90, 15, 1, 250, 'tea', 1, 12), D('white', 'White tea', 95, 10, 1, 250, 'tea', 1, 10),
  D('rooibos', 'Rooibos', 100, 0, 1, 250, 'tea', 2, 8), D('peppermint', 'Peppermint tea', 100, 0, 1, 250, 'tea', 1, 9), D('chamomile', 'Chamomile tea', 100, 0, 1, 250, 'tea', 1, 9), D('ginger', 'Ginger tea', 100, 0, 2, 250, 'tea', 1, 10),
  D('fruittea', 'Fruit tea', 100, 0, 2, 250, 'tea', 1, 10), D('icedtea', 'Iced tea', 90, 10, 30, 330, 'tea', 3, 20), D('milktea', 'Tea with milk', 90, 18, 12, 250, 'tea', 8, 50), D('bubble', 'Bubble tea', 80, 15, 80, 500, 'tea', 20, 60),
  D('yerba', 'Yerba mate', 90, 30, 2, 250, 'tea', 1, 30), D('hibiscus', 'Hibiscus tea', 100, 0, 2, 250, 'tea', 2, 20), D('lemontea', 'Lemon and honey', 100, 0, 25, 250, 'tea', 1, 15), D('turmeric', 'Turmeric latte', 90, 0, 45, 250, 'tea', 40, 130),
  // milk and plant milk
  D('milk', 'Milk', 100, 0, 60, 250, 'milk', 44, 150), D('oat', 'Plant milk', 100, 0, 45, 250, 'milk', 40, 60), D('skim', 'Skimmed milk', 100, 0, 35, 250, 'milk', 44, 156), D('whole', 'Whole milk', 100, 0, 64, 250, 'milk', 43, 150),
  D('oatmilk', 'Oat milk', 100, 0, 46, 250, 'milk', 40, 60), D('soy', 'Soy milk', 100, 0, 40, 250, 'milk', 40, 120), D('almond', 'Almond milk', 100, 0, 15, 250, 'milk', 65, 70), D('coconutmilk', 'Coconut milk drink', 100, 0, 20, 250, 'milk', 20, 20),
  D('ricemilk', 'Rice milk', 100, 0, 47, 250, 'milk', 40, 25), D('lactosefree', 'Lactose-free milk', 100, 0, 50, 250, 'milk', 44, 150), D('choc', 'Hot chocolate', 90, 2, 75, 250, 'milk', 50, 170), D('chocmilk', 'Chocolate milk', 90, 2, 70, 250, 'milk', 60, 170),
  D('kefir', 'Kefir', 90, 0, 55, 250, 'milk', 40, 150), D('lassi', 'Lassi', 90, 0, 75, 250, 'milk', 50, 160), D('buttermilk', 'Buttermilk', 95, 0, 40, 250, 'milk', 105, 150), D('protein', 'Protein shake', 85, 0, 70, 330, 'milk', 70, 200),
  D('milkshake', 'Milkshake', 80, 0, 110, 350, 'milk', 60, 170), D('drinkyog', 'Drinking yoghurt', 90, 0, 70, 200, 'milk', 45, 150),
  // juice and smoothies
  D('juice', 'Juice', 90, 0, 45, 200, 'juice', 2, 150), D('smoothie', 'Smoothie', 80, 0, 60, 300, 'juice', 5, 200), D('orange', 'Orange juice', 90, 0, 45, 200, 'juice', 1, 200), D('apple', 'Apple juice', 90, 0, 46, 200, 'juice', 4, 100),
  D('grapefruit', 'Grapefruit juice', 90, 0, 39, 200, 'juice', 1, 160), D('cranberry', 'Cranberry juice', 90, 0, 46, 200, 'juice', 2, 30), D('pineapple', 'Pineapple juice', 90, 0, 53, 200, 'juice', 2, 130), D('grape', 'Grape juice', 90, 0, 60, 200, 'juice', 5, 100),
  D('tomato', 'Tomato juice', 90, 0, 17, 200, 'juice', 250, 220), D('carrot', 'Carrot juice', 90, 0, 40, 200, 'juice', 65, 290), D('greenjuice', 'Green juice', 90, 0, 25, 300, 'juice', 40, 250), D('beet', 'Beetroot juice', 90, 0, 40, 200, 'juice', 80, 300),
  D('lemonade', 'Lemonade', 90, 0, 40, 330, 'juice', 4, 15), D('limeade', 'Limeade', 90, 0, 40, 330, 'juice', 4, 15), D('watermelon', 'Watermelon juice', 95, 0, 30, 300, 'juice', 1, 110), D('mango', 'Mango smoothie', 80, 0, 65, 300, 'juice', 5, 160),
  D('berry', 'Berry smoothie', 80, 0, 55, 300, 'juice', 5, 150), D('banana', 'Banana smoothie', 80, 0, 75, 300, 'juice', 20, 250), D('vegsmoothie', 'Vegetable smoothie', 85, 0, 35, 300, 'juice', 60, 250), D('squash', 'Squash or cordial (diluted)', 95, 0, 10, 250, 'juice', 3, 10),
  D('nosugarsquash', 'No-sugar squash (diluted)', 100, 0, 2, 250, 'juice', 3, 10), D('pomegranate', 'Pomegranate juice', 90, 0, 54, 200, 'juice', 9, 210), D('cherry', 'Tart cherry juice', 90, 0, 55, 200, 'juice', 3, 180),
  // soft drinks
  D('soda', 'Soft drink', 90, 0, 42, 330, 'soft', 10), D('cola', 'Cola', 90, 10, 42, 330, 'soft', 4, 2), D('diet', 'Diet cola', 90, 12, 0, 330, 'soft', 12, 4), D('zerocola', 'Zero-sugar cola', 90, 10, 0, 330, 'soft', 12, 4),
  D('lemonlime', 'Lemon-lime soda', 90, 0, 40, 330, 'soft', 10, 1), D('orangesoda', 'Orange soda', 90, 0, 48, 330, 'soft', 12, 2), D('gingerale', 'Ginger ale', 90, 0, 34, 330, 'soft', 8, 1), D('rootbeer', 'Root beer', 90, 0, 41, 330, 'soft', 13, 1),
  D('cream', 'Cream soda', 90, 0, 51, 330, 'soft', 12, 1), D('dietlemon', 'Diet lemonade', 95, 0, 1, 330, 'soft', 10, 1), D('energy', 'Energy drink', 80, 32, 45, 250, 'soft', 80, 5), D('sfenergy', 'Sugar-free energy drink', 80, 32, 3, 250, 'soft', 80, 5),
  D('prebiotic', 'Prebiotic soda', 95, 0, 10, 330, 'soft', 5, 10), D('sparklingjuice', 'Sparkling juice', 90, 0, 40, 330, 'soft', 3, 60), D('shot', 'Energy shot', 50, 350, 20, 60, 'soft', 30, 5),
  // sports and electrolytes
  D('sports', 'Sports drink', 100, 0, 25, 500, 'sport', 45, 12), D('coconut', 'Coconut water', 100, 0, 19, 330, 'sport', 105, 250), D('ors', 'Rehydration solution (ORS)', 100, 0, 7, 250, 'sport', 170, 78), D('electro', 'Electrolyte tablet in water', 100, 0, 2, 500, 'sport', 100, 40),
  D('lmnt', 'Electrolyte powder in water', 100, 0, 2, 500, 'sport', 200, 40), D('zerosport', 'Zero-sugar sports drink', 100, 0, 2, 500, 'sport', 45, 12), D('isotonic', 'Isotonic gel drink', 95, 0, 40, 500, 'sport', 60, 20), D('recovery', 'Recovery drink', 90, 0, 60, 500, 'sport', 70, 120),
  D('saltwater', 'Water with a pinch of salt', 100, 0, 0, 500, 'sport', 80), D('maple', 'Maple water', 100, 0, 12, 330, 'sport', 2, 40), D('birch', 'Birch water', 100, 0, 3, 330, 'sport', 1, 30), D('cactus', 'Cactus water', 100, 0, 7, 330, 'sport', 5, 20),
  D('pickle', 'Pickle juice', 95, 0, 5, 75, 'sport', 900, 30), D('aminos', 'Amino drink', 95, 0, 5, 500, 'sport', 20, 10), D('caffsport', 'Sports drink with caffeine', 95, 15, 25, 500, 'sport', 45, 12),
  // other drinks
  D('broth', 'Soup or broth', 80, 0, 15, 250, 'other', 340, 100), D('kombucha', 'Kombucha', 90, 6, 17, 330, 'other', 4, 10), D('bone', 'Bone broth', 80, 0, 20, 250, 'other', 250, 100), D('miso', 'Miso soup', 80, 0, 20, 250, 'other', 400, 60),
  D('vegsoup', 'Vegetable soup', 75, 0, 40, 300, 'other', 300, 150), D('gazpacho', 'Gazpacho', 80, 0, 35, 250, 'other', 300, 200), D('horchata', 'Horchata', 85, 0, 60, 300, 'other', 30, 30), D('agua', 'Agua fresca', 90, 0, 30, 400, 'other', 3, 50),
  D('ayran', 'Ayran', 90, 0, 35, 250, 'other', 300, 150), D('kvass', 'Kvass', 90, 0, 27, 330, 'other', 5, 15), D('switchel', 'Switchel', 90, 0, 25, 330, 'other', 5, 60), D('vinegar', 'Apple cider vinegar drink', 95, 0, 3, 250, 'other', 2, 15),
  D('jun', 'Jun', 90, 6, 15, 330, 'other', 4, 10), D('tepache', 'Tepache', 90, 0, 30, 330, 'other', 3, 40), D('aloe', 'Aloe vera drink', 90, 0, 35, 500, 'other', 10, 5), D('sugarcane', 'Sugarcane juice', 85, 0, 70, 250, 'other', 10, 150),
  D('barley', 'Barley water', 95, 0, 20, 250, 'other', 3, 20), D('ginseng', 'Ginseng drink', 95, 5, 20, 250, 'other', 5, 20), D('cocoa', 'Cocoa with water', 95, 5, 30, 250, 'other', 10, 80), D('malt', 'Malted milk drink', 90, 0, 80, 250, 'other', 60, 170),
  D('ginger-shot', 'Ginger shot', 90, 0, 40, 60, 'other', 5, 100), D('nabeer', 'Alcohol-free beer', 95, 0, 22, 330, 'other', 4, 30), D('nawine', 'Alcohol-free wine', 90, 0, 20, 150, 'other', 4, 50), D('mocktail', 'Mocktail', 90, 0, 45, 250, 'other', 5, 40),
  // alcohol (counts for less: alcohol makes the body pass more water)
  D('beer', 'Beer', 50, 0, 43, 330, 'alcohol', 4, 27), D('wine', 'Wine', 20, 0, 83, 150, 'alcohol', 5, 100), D('lager', 'Lager', 50, 0, 41, 500, 'alcohol', 4, 27), D('ale', 'Ale', 45, 0, 50, 500, 'alcohol', 4, 30),
  D('stout', 'Stout', 45, 0, 40, 500, 'alcohol', 4, 30), D('lightbeer', 'Light beer', 60, 0, 29, 330, 'alcohol', 4, 25), D('cider', 'Cider', 40, 0, 50, 500, 'alcohol', 5, 70), D('redwine', 'Red wine', 20, 0, 85, 150, 'alcohol', 4, 127),
  D('whitewine', 'White wine', 20, 0, 82, 150, 'alcohol', 5, 71), D('rose', 'Rosé', 20, 0, 80, 150, 'alcohol', 5, 70), D('sparklingwine', 'Sparkling wine', 20, 0, 80, 125, 'alcohol', 5, 60), D('seltzer', 'Hard seltzer', 60, 0, 30, 330, 'alcohol', 5, 2),
  D('spirit', 'Spirit with mixer', 40, 0, 70, 250, 'alcohol', 5, 2), D('cocktail', 'Cocktail', 30, 0, 120, 200, 'alcohol', 10, 30), D('sake', 'Sake', 10, 0, 134, 100, 'alcohol', 2, 25), D('spritz', 'Spritz', 40, 0, 60, 250, 'alcohol', 5, 20),
]);
export const OWN_MAX = 30;
const num = (v, lo, hi, dflt = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : dflt; };
export const cleanDrink = (d) => { const name = String((d && d.name) || '').trim().slice(0, 30); if (!name) return null; return { id: String(d.id || ''), name, pct: num(d.pct, 0, 100, 100), caf: num(d.caf, 0, 500), kcal: num(d.kcal, 0, 500), ml: num(d.ml, 10, 2000, 250), ...(num(d.na, 0, 2000) ? { na: num(d.na, 0, 2000) } : {}), ...(num(d.k, 0, 2000) ? { k: num(d.k, 0, 2000) } : {}) }; };
export const drinksOf = (w) => [...BUILTIN, ...((w && w.drinks) || [])];
export const drinkById = (w, id) => drinksOf(w).find((d) => d.id === id) || BUILTIN[0];
// what is stored on the sip for `vol` ml of a drink (nothing extra for plain water)
export function sipFields(drink, vol) {
  if (!drink || drink.id === 'water') return {};
  const o = { drink: drink.id, name: drink.name, vol: Math.round(vol) }, caf = Math.round(drink.caf * vol / 100), kcal = Math.round(drink.kcal * vol / 100);
  const na = Math.round((drink.na || 0) * vol / 100), k = Math.round((drink.k || 0) * vol / 100);
  if (caf) o.caf = caf; if (kcal) o.kcal = kcal; if (na) o.na = na; if (k) o.k = k; return o;
}
export const countedMl = (drink, vol) => Math.round(vol * (drink ? drink.pct : 100) / 100);
export { extrasOf } from './totals.js';
// the one-tap drinks: the ones logged most in the last 30 days, then coffee and tea
export function quickDrinks(w, days, n = 3) {
  const count = new Map(); for (const d of days) for (const s of (w.sips && w.sips[d]) || []) if (s.drink) count.set(s.drink, (count.get(s.drink) || 0) + 1);
  const ids = [...[...count].sort((a, b) => b[1] - a[1]).map((x) => x[0]), 'coffee', 'tea'], all = drinksOf(w);
  return [...new Set(ids)].map((id) => all.find((d) => d.id === id)).filter(Boolean).slice(0, n);
}
