// The real-server transport against a fake of functions/ (aiRun, foodSearch, foodBarcode, config/flags): the answers and the server's error codes become what services.js expects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryKv } from '../../data/sync/kv.js';
import { createServices, PATHS } from './services.js';
import { serverTransport, codeOf } from './server-transport.js';
import { createDevDiet } from './dev.js';

const FLAGS = { adapters: { openfoodfacts: { enabled: true }, fatsecret: { enabled: false } }, killSwitch: {} };
const off = { id: 'off_1', source: 'openfoodfacts', barcode: '5012345678900', name: 'Oat drink', brand: 'Acme', per100: { kcal: 46, proteinG: 1, carbG: 6.5, fatG: 1.5, sugarG: 3.5, sodiumMg: 40 }, serving: { g: 250, desc: '1 glass' } };
const err = (code, grpc = 'internal') => Object.assign(new Error(code), { code: 'functions/' + grpc, details: { code } });
function fake(over = {}) {
  const calls = [];
  const call = async (name, payload) => { calls.push([name, payload]); if (over[name]) return over[name](payload);
    if (name === 'foodSearch') return { source: 'openfoodfacts', items: [off] }; if (name === 'foodBarcode') return { source: 'openfoodfacts', item: off };
    if (name === 'aiRun') { if (payload.task === 'diet.estimatePlate') return { ok: true, source: 'ai', proposal: { isFood: true, confidence: 0.6, items: [{ name: 'Wrap', grams: 180, kcal: 300, proteinG: 20, carbG: 30, fatG: 9, allergens: ['wheat'], mayContain: ['sesame'], confidence: 0.6 }, { name: 'Salad', grams: 80, kcal: 40, allergens: [], mayContain: [], confidence: 0.7 }] } }; if (payload.task === 'diet.readLabel') return { ok: true, source: 'ai', proposal: { name: 'Granola bar', kcal: 190, proteinG: 4, carbG: 27, fatG: 7.5, confidence: 0.9 } }; if (payload.task === 'diet.estimateFood') return { ok: true, source: 'ai', proposal: { name: payload.input.description, kcal: 100, proteinG: 5, carbG: 10, fatG: 3, isEstimate: true, confidence: 0.6 } };
      if (payload.task === 'diet.swap') return { ok: true, source: 'ai', proposal: { options: [{ name: 'Eggs on toast', kcal: 324, why: 'Similar energy' }, { name: 'Unknown dish', kcal: 300, why: 'x' }] } };
      if (payload.task === 'diet.mealPlan') return { ok: true, source: 'ai', proposal: { days: [{ day: 1, meals: [{ slot: 'breakfast', recipeId: 'r-eggs', name: 'Eggs on toast', kcal: 324 }] }] } }; }
    throw err('server.error'); };
  return { call, calls };
}
async function svc(over, flags = FLAGS) { const f = fake(over), s = createServices({ transport: serverTransport({ call: f.call, flags: async () => flags }), kv: memoryKv() }); return { ...f, s }; }

test('capabilities come from the flags document: nothing without it, food when an adapter is on, AI unless the kill switch is set', async () => {
  assert.deepEqual(await (await svc({}, null)).s.capabilities(), { ai: false, food: false, off: false, fatsecret: false });
  const c = await (await svc()).s.capabilities(); assert.equal(c.food, true); assert.equal(c.off, true); assert.equal(c.fatsecret, false); assert.equal(c.ai, true);
  assert.equal((await (await svc({}, { ...FLAGS, killSwitch: { ai: true } })).s.capabilities()).ai, false);
});
test('search and barcode: per-100 g values become a food; allergens stay unknown unless the server sends them', async () => {
  const { s } = await svc(); await s.setFlag('search', true); await s.setFlag('barcode', true);
  const r = await s.search({ q: 'oat' }); assert.equal(r.via, 'openfoodfacts'); assert.equal(r.items[0].calories, 46); assert.equal(r.items[0].defaultQty, 250); assert.equal(r.items[0].allergens, undefined);
  const b = await s.barcode({ code: '5012345678900' }); assert.equal(b.ok, true); assert.equal(b.item.name, 'Oat drink, Acme'); assert.equal(b.item.barcode, '5012345678900');
});
test('label photo reads through diet.readLabel; a plate photo through diet.estimatePlate warns but never clears an allergen', async () => {
  const { s, calls } = await svc(); await s.setFlag('photo', true);
  const l = await s.photo({ imageBase64: 'AAAA', mime: 'image/jpeg', hint: 'nutrition label' }); assert.equal(l.ok, true); assert.equal(l.items[0].calories, 190); assert.deepEqual(calls.find((c) => c[0] === 'aiRun')[1].input.image, { mediaType: 'image/jpeg', data: 'AAAA' });
  const p = await s.photo({ imageBase64: 'AAAA', hint: 'meal' }); assert.equal(p.ok, true); assert.equal(p.items[0].source, 'photo'); assert.equal(p.items[0].basis, 180); assert.equal(p.items[0].calories, 300);
  assert.equal(p.items[0].allergens, undefined, 'unknown, never "none"'); assert.deepEqual(p.items[0].mayContain, ['wheat', 'sesame']); assert.equal(p.items[1].mayContain, undefined);
  const low = await svc({ aiRun: async () => ({ ok: true, source: 'ai', proposal: { kcal: 0, confidence: 0 } }) }); await low.s.setFlag('photo', true); assert.equal((await low.s.photo({ imageBase64: 'AAAA', hint: 'label' })).code, 'bad_input');
});
test('voice: the text is split into at most four foods, each estimated; a dish stays one item', async () => {
  const { s, calls } = await svc(); await s.setFlag('voice', true);
  const r = await s.voice({ text: 'two eggs, toast and a coffee' }); assert.equal(r.items.length, 3); assert.equal(calls.filter((c) => c[0] === 'aiRun').length, 3); assert.equal(r.items[0].source, 'estimate');
  const d = await s.voice({ text: 'Pad thai at a Thai restaurant (restaurant portion)' }); assert.equal(d.items.length, 1); assert.equal(d.items[0].source, 'restaurant');
});
test('every server error code reaches the person as one plain message with a fallback', async () => {
  const table = [['food.off', 'not_configured'], ['food.notFound', 'not_found'], ['food.rateLimited', 'rate_limited'], ['ai.capped', 'quota'], ['ai.consentRequired', 'consent_required'], ['entitlement.required', 'paid'], ['blocked', 'blocked'], ['food.down', 'upstream'], ['food.badKey', 'key_invalid'], ['auth.required', 'sign_in'], ['input.invalid', 'bad_input']];
  for (const [server, mine] of table) { const { s } = await svc({ foodBarcode: async () => { throw err(server); } }); await s.setFlag('barcode', true); const r = await s.barcode({ code: '5012345678900' }); assert.equal(r.code, mine, server); assert.ok(r.say && r.fallback, server); }
  assert.equal(codeOf({ code: 'functions/resource-exhausted' }), 'rate_limited'); assert.equal(codeOf({ code: 'functions/unavailable' }), 'upstream'); assert.equal(codeOf(null), 'upstream');
  const safe = await svc({ aiRun: async () => ({ ok: true, source: 'rules', reason: 'ai.safePath', fallback: 'rules' }) }); await safe.s.setFlag('voice', true); assert.equal((await safe.s.voice({ text: 'two eggs' })).code, 'safe_path');
});
test('plan: the AI only picks recipes; the engine checks each against the meal and allergies and prices the result; a failure falls back to the rules plan', async () => {
  const dev = await createDevDiet({ today: () => '2026-12-17' }), { S, me } = await dev.engine.diary.state(), { s } = await svc();
  await s.setFlag('plan', true); const o = { pid: me, from: '2026-12-17', days: 7, pantry: {}, budget: null, allergies: await dev.engine.allergies.get() };
  const r = await s.plan({ S, options: o, targets: { kcal: 2100, protein: 110, carbs: 250, fat: 60 } }); assert.equal(r.via, 'ai'); assert.equal(r.plan.days.length, 7); assert.equal(r.plan.days[0].slots.find((x) => x.slot === 'Breakfast').recipeId, 'r-eggs');
  const bad = await svc({ aiRun: async () => { throw err('ai.unavailable', 'unavailable'); } }); await bad.s.setFlag('plan', true); const f = await bad.s.plan({ S, options: o }); assert.equal(f.via, 'rules'); assert.ok(f.notice);
  const sw = await s.swap({ S, date: '2026-12-17', mealId: 'm-bf', options: {}, food: { name: 'Oats', kcal: 437 } }); assert.equal(sw.via, 'ai'); assert.deepEqual(sw.options.map((x) => x.recipeId), ['r-eggs']);
});
test('recipe link: asks aiRun diet.importRecipe over https; AI off reads as not switched on', async () => {
  const sent = []; let answer = { ok: true, source: 'ai', proposal: { name: 'Dal', servings: 4, ingredients: ['200 g red lentils'] } };
  const t = serverTransport({ call: async (name, p) => { sent.push([name, p]); return answer; } });
  assert.deepEqual(await t(PATHS.recipe, { url: 'http://example.com/dal' }), { recipe: answer.proposal });
  assert.deepEqual(sent[0], ['aiRun', { task: 'diet.importRecipe', input: { url: 'https://example.com/dal' } }]);
  answer = { ok: true, source: 'rules', reason: 'feature.off' }; assert.equal((await t(PATHS.recipe, { url: 'https://example.com/dal' })).error.code, 'not_configured');
});
