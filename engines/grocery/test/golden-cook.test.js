// Golden: Cook together's slots, default slot, quantities and "you need in total" line equal the live apps/diet.html. Made-up meals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, fakeDate, haveLive, DIET_FILE } from './live.js';
import { rng, ZONES } from './fixtures.js';
import * as K from '../cook.js';

const opt = { skip: !haveLive };
let checks = 0; const same = (a, b, m) => { checks++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const SLOTS = ['Breakfast', 'Lunch', 'Snack', 'Dinner', 'After gym', 'Brunch'];
function sample(r) {
  const foods = [['rice', 'Rice', 'g'], ['dal', 'Dal', 'g'], ['egg', 'Egg', 'piece'], ['oil', 'Oil', 'ml'], ['milk', 'Milk', 'ml']].map(([id, name, unit]) => ({ id, name, unit, basis: 100, calories: 100, protein: 5, carbs: 10, fat: 1 }));
  const recipes = Array.from({ length: 6 }, (_, i) => ({ id: 'r' + i, name: 'Dish ' + i, servings: [1, 2, 3, 4][Math.floor(r() * 4)], method: r() < 0.5 ? 'Cook it.' : '', batch: r() < 0.25 ? { on: true, cookedG: 900, days: 2, perDay: 1 } : undefined, items: Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ foodId: foods[Math.floor(r() * foods.length)].id, qty: Math.round(r() * 300) / 4, unit: r() < 0.5 ? 'g' : 'cup' })) }));
  const profiles = { a: { name: 'Alex', goals: { calories: 2400 } }, s: { name: 'Sam', goals: { calories: 1800 } } };
  const meals = []; for (const pid of Object.keys(profiles)) for (const slot of SLOTS) if (r() < 0.6) meals.push({ id: 'm' + meals.length, profileId: pid, slot, time: '12:00', rule: ['', 'Under 500 kcal', 'Protein 30 g+', 'Eat well'][Math.floor(r() * 4)], recipeIds: recipes.filter(() => r() < 0.4).map((x) => x.id).concat(r() < 0.1 ? ['gone'] : []) });
  return { foods, recipes, profiles, meals };
}
test('golden cook: slot order, default slot by hour (3 zones), amounts, totals line', opt, () => {
  const before = process.env.TZ;
  try {
    for (const tz of ZONES) {
      process.env.TZ = tz; const r = rng(17);
      for (let run = 0; run < 60; run++) {
        const S = sample(r), inst = new Date(Date.UTC(2026, 11, 1) + Math.floor(r() * 30 * 86400000)).toISOString(), box = { slot: null };
        const els = {}; const $ = (id) => (els[id] = els[id] || { innerHTML: '', set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h || ''; } });
        const L = loadLive(['cookSlots', 'cookDefaultSlot', 'cookQty', 'cookRecipeHtml', 'renderCook'], { Date: fakeDate(inst), state: S, $, esc: (s) => String(s), food: (id) => S.foods.find((f) => f.id === id), recipeServingN: () => ({ calories: 1, protein: 1, carbs: 1, fat: 1 }), dvMine: () => true, round: (n) => n, cookDone: {}, recipeServingN: () => ({ calories: 1, protein: 1, carbs: 1, fat: 1 }), window: {}, cookRemove() {}, cookAdd() {}, cookMake() {}, cookPick() {}, cookTick() {} }, DIET_FILE);
        L.run('var cookSlot=null');
        same(K.cookSlots(S.meals), L.cookSlots(), 'slots');
        const hour = new Date(inst).toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: tz }), h = +hour % 24, slots = K.cookSlots(S.meals);
        same(K.cookDefaultSlot(slots, h), L.cookDefaultSlot(), tz + ' hour ' + h);
        for (const q of [0, 0.04, 0.05, 1.25, 12.349, 100, 1 / 3]) same(K.cookQty(q), L.cookQty(q));
        if (slots.length) {
          L.run('cookSlot=' + JSON.stringify(slots[Math.floor(r() * slots.length)])); const slot = L.run('cookSlot'); L.renderCook();
          const html = els.cookBoth.innerHTML, text = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/^ | $/g, '');
          same(K.totalsText(K.cookTotals(S, slot)).replace(/ +$/, '').replace(/: $/, ':'), text, 'totals ' + slot);
        }
      }
    }
  } finally { process.env.TZ = before; }
  console.log('cook checks', checks);
});
test('cook rule text and cooked weight', () => {
  assert.deepEqual(K.parseRule('Under 500 kcal'), { text: 'Under 500 kcal', key: 'kcal', limit: 500, atLeast: false }); assert.equal(K.parseRule('Protein 45 g+').atLeast, true); assert.equal(K.parseRule('Eat well').key, null); assert.equal(K.parseRule(''), null);
  assert.equal(K.ruleOk(K.parseRule('Under 500 kcal'), { kcal: 480 }), true); assert.equal(K.ruleOk(K.parseRule('Protein 45 g+'), { protein: 30 }), false); assert.equal(K.ruleOk(K.parseRule('Eat well'), {}), null);
  assert.deepEqual(K.cookedWeight('1,350', false, 800), { grams: 1350 }); assert.deepEqual(K.cookedWeight('1,350', true, 800), { grams: 550 }); assert.match(K.cookedWeight('500', true, 800).error, /less than/); assert.match(K.cookedWeight('', false).error, /Enter/);
});
