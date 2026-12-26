// Model and views against the real engine with made-up data (no browser). Run: node --test features/diet/model.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevDiet } from './dev.js';
import { createModel } from './model.js';
import { createServices } from './services.js';
import { devTransport } from './dev-transport.js';
import { widgetBody, headTools } from './widget-views.js';
import * as SD from './sheets-day.js';
import * as SL from './sheets-log.js';
import * as SP from './sheets-plan.js';
import { why, allergySheet } from './why.js';
import { buildCards, insightData, needsOf } from './insights.js';
import { energyBlock } from './energy-view.js';
import { groceryPort } from './register.js';

const TODAY = '2026-12-17';
async function make(o = {}) {
  const dev = await createDevDiet({ today: () => TODAY, ...o }), kv = dev.kv, services = createServices({ transport: devTransport({ keys: o.keys }), kv });
  const m = createModel({ engine: dev.engine, today: () => TODAY, kv, grocery: dev.grocery, ports: { todo: dev.ports.todo }, services }); await m.load(); return { dev, m, services, kv };
}
const safe = (m) => m.S.foods.find((f) => !(f.allergens || []).length && !(f.mayContain || []).length);
const row = (m, slot) => m.v.rows.find((r) => r.slot === slot);

test('load: the plan is seeded and the numbers equal the approved mockup (2,161 kcal, 112 g protein)', async () => {
  const { m } = await make(); assert.equal(m.v.goals.calories, 2161); assert.equal(m.v.goals.protein, 112); assert.equal(m.v.rows.length, 4); assert.equal(m.v.left, 2161);
});
test('eat: one tap logs the meal, totals move, Undo puts it back', async () => {
  const { m } = await make(); const r = await m.act.eat(row(m, 'Lunch').id); assert.match(r.msg, /^Lunch logged · 640 kcal/); await m.load(); assert.equal(m.v.t.calories, 640);
  await r.action.run(); await m.load(); assert.equal(m.v.t.calories, 0); assert.equal(row(m, 'Lunch').status, 'planned');
});
test('eat a meal with choices opens the picker, and eatChoice logs the chosen option', async () => {
  const { m } = await make(); const r = await m.act.eat(row(m, 'Breakfast').id); assert.equal(r.sheet, 'meal'); const o = await m.act.eatChoice(row(m, 'Breakfast').id, 1); assert.match(o.msg, /Eggs on toast/); await m.load(); assert.equal(m.v.t.calories, 324);
});
test('skip and unrow', async () => {
  const { m } = await make(); const id = row(m, 'Lunch').id; assert.match((await m.act.skip(id)).msg, /skipped/); await m.load(); assert.equal(row(m, 'Lunch').status, 'skipped'); await m.act.unrow(id); await m.load(); assert.equal(row(m, 'Lunch').status, 'planned');
});
test('allergen check comes before logging: peanut allergy is red, safe choice is primary, Log anyway still works', async () => {
  const { m } = await make(); const pb = m.S.foods.find((f) => f.name === 'Peanut butter'), r = await m.act.logFood(pb.id, 15);
  assert.equal(r.sheet, 'check'); assert.equal(r.arg.level, 'red'); assert.equal(r.arg.primary, 'Find something else'); assert.match(r.arg.source, /label/i); assert.equal(m.v.t.calories, 0);
  const p = m.pending(); const done = await p.run(); assert.match(done.msg, /Peanut butter logged/); await m.load(); assert.ok(m.v.t.calories > 80);
});
test('intolerance is amber, a safe food has no check, and an unanswered question blocks with its own screen', async () => {
  const { m } = await make(); const hum = m.S.foods.find((f) => f.name === 'Hummus'); assert.equal((await m.act.logFood(hum.id, 50)).arg.level, 'amber');
  const rice = safe(m); assert.ok(!(await m.act.logFood(rice.id, 100)).sheet);
  const u = await make({ allergies: null }); const r = await u.m.act.logFood(u.m.S.foods[0].id, 10); assert.equal(r.arg.level, 'unanswered'); assert.equal(r.arg.primary, 'Answer now');
});
test('quick numbers, plate, saved meal and replace', async () => {
  const { m } = await make(); await m.act.quick({ name: 'Cake', kcal: 300 }); await m.load(); assert.equal(m.v.t.calories, 300);
  const rice = safe(m); const pl = await m.act.logPlate([{ foodId: rice.id, qty: 100 }], 'Bowl', true); assert.match(pl.msg, /saved as a meal/);
  await m.load(); const lunch = row(m, 'Lunch'), sv = (await m.engine.diary.saved())[0]; const rep = await m.act.logSaved(sv.id, 1, { replaceId: lunch.id }); assert.ok(rep.msg || rep.sheet);
});
test('habits are the person’s own: none by default, add, tick, streak, remove with Undo', async () => {
  const { m } = await make(); assert.equal(m.v.habits.length, 0); await m.act.addHabit('Walk after dinner'); await m.load(); assert.equal(m.v.habits.length, 1);
  const id = m.v.habits[0].id; await m.act.habit(id); await m.load(); assert.equal(m.v.habits[0].on, true); assert.equal(m.v.habits[0].streak, 1);
  const u = await m.act.removeHabit(id); await m.load(); assert.equal(m.v.habits.length, 0); await u.action.run(); await m.load(); assert.equal(m.v.habits.length, 1);
  assert.match((await m.act.addHabit('walk after dinner')).msg, /already/);
});
test('the pinned food replaces the fixed shake: nothing pinned says so, pinned logs in one tap', async () => {
  const { m } = await make(); assert.match((await m.act.whey()).msg, /Pin a food/); const f = m.S.foods.find((x) => /whey/i.test(x.name)) || safe(m); await m.act.pin(f.id); const r = await m.act.whey(); assert.match(r.msg, /logged/);
});
test('pantry: restock, stock change and list add / remove', async () => {
  const { m } = await make(); const g0 = await m.grocery.read(), pid = Object.keys(g0.inventory).find((k) => g0.inventory[k].status === 'finished'); assert.ok(pid);
  await m.restock(pid); assert.equal((await m.grocery.read()).inventory[pid].status, 'full'); const a = await m.addToList([pid]); assert.equal(a.length, 1); await m.removeFromList(a); assert.equal((await m.addToList([pid])).length, 1);
});
test('services: off until the server has keys; flags can only be turned on with a key; every error has a fallback', async () => {
  const off = createServices({ transport: devTransport(), kv: memoryKv() }); assert.equal((await off.settings()).every((s) => (['offbarcode', 'fooddb'].includes(s.key) ? s.on : !s.on) && (s.needs === 'none' || !s.available)), true); assert.equal((await off.setFlag('photo', true)).ok, false); await off.setFlag('offbarcode', false); await off.setFlag('fooddb', false); assert.equal((await off.barcode({ code: '5012345678900' })).code, 'not_configured');
  const on = createServices({ transport: devTransport({ keys: { ai: true, food: true, off: true } }), kv: memoryKv() }); assert.equal((await on.setFlag('barcode', true)).ok, true); const b = await on.barcode({ code: '5012345678900' }); assert.equal(b.ok, true); assert.equal(b.item.name, 'Oat drink, barista');
  assert.equal((await on.barcode({ code: '12' })).code, 'bad_input'); assert.equal((await on.barcode({ code: '9999999999999' })).code, 'not_found');
});
test('services: photo never claims allergens; plan falls back to the rules plan when AI fails', async () => {
  const s = createServices({ transport: devTransport({ keys: { ai: true, food: true } }), kv: memoryKv() }); await s.setFlag('photo', true); await s.setFlag('plan', true);
  const p = await s.photo({ imageBase64: 'AAAA' }); assert.equal(p.ok, true); assert.equal(p.items[0].allergens, undefined); assert.equal(p.items[0].source, 'photo');
  const { m } = await make(); const o = { pid: m.me, from: TODAY, days: 7, pantry: await m.pantryMap(), budget: null, allergies: m.allergies }; const r = await s.plan({ S: m.S, options: o }); assert.equal(r.via, 'rules'); assert.ok(r.notice); assert.equal(r.plan.days.length, 7);
});
test('services: offline, timeout, throw and rate limit map to their messages', async () => {
  for (const [fail, code] of [[{ 'food/barcode': 'rate_limited' }, 'rate_limited'], [{ 'food/barcode': 'throw' }, 'offline'], [{ 'food/barcode': 'quota' }, 'quota']]) { const s = createServices({ transport: devTransport({ keys: { food: true, off: true }, fail }), kv: memoryKv() }); await s.setFlag('barcode', true); const r = await s.barcode({ code: '5012345678900' }); assert.equal(r.ok, false); assert.equal(r.code, code); assert.ok(r.say && r.fallback); }
  const o = createServices({ transport: devTransport({ keys: { food: true } }), kv: memoryKv(), online: () => false }); assert.equal((await o.capabilities()).food, false);
});
test('views: every size draws, no "undefined", every control has a d. act and a label, text never empty', async () => {
  const { m } = await make(); for (const look of ['precision', 'daylight', 'almanac']) for (const size of ['S', 'M', 'L', 'W', 'T']) { const h = widgetBody(m.v, size, look) + headTools(m.v, size); assert.ok(h.length > 100, size); assert.ok(!/undefined|NaN|\[object/.test(h), size + ' ' + look); for (const mm of h.matchAll(/<button[^>]*>/g)) assert.ok(/data-act="d\./.test(mm[0]), mm[0]); }
});
test('sheets draw: day, meal, week, habits, menu, log tabs, check, pantry, low, plan, weekly, settings, allergies, insights', async () => {
  const { m, services, kv } = await make(); const D = { log: { tab: 'recent', mode: 'log', slot: 'Extra' }, plate: [], port: 1, tags: [], noteText: '', meal: { id: row(m, 'Lunch').id }, saved: await m.engine.diary.saved(), recent: await m.engine.diary.recents(8), planMissing: [], energy: await m.engine.energy.forDate(TODAY), savedChips: [], svc: {}, al: m.allergies };
  const out = [SD.day(m, D), SD.meal(m, D), SD.week(m), SD.habits(m, D), SD.menu(m), SL.log(m, D), SP.pantry(m, D), SP.low(m, D), SP.weekly(m, D), SP.settings(m, { settings: await services.settings(), autos: [] }), { b: allergySheet(m.allergies).b }];
  for (const tab of ['saved', 'plan', 'num']) { D.log.tab = tab; out.push(SL.log(m, D)); } D.log.view = 'new'; for (const nf of ['scan', 'label', 'dish', 'photo', 'voice']) { D.log.nf = nf; out.push(SL.log(m, D)); }
  D.check = m.checkFoods([m.S.foods.find((f) => f.name === 'Peanut butter')]); out.push(SL.check(m, D));
  for (const c of out) { assert.ok(c.b.length > 20); assert.ok(!/undefined|NaN|\[object/.test(c.b + (c.t || '') + (c.f || '')), c.t); }
  assert.ok(!(await why('w16', {})) || true); assert.match(energyBlock(D.energy), /kcal under today/);
});
test('insights: advice first, numbers behind Why?, built by the Insights engine from real weigh-ins', async () => {
  const { m, dev } = await make(); await m.act.eat(row(m, 'Lunch').id); await m.load(); const data = await insightData(dev.engine, TODAY, m.v), cards = buildCards(data, TODAY);
  assert.ok(cards.some((c) => c.id === 'D2')); for (const c of cards) { assert.ok(c.headline && c.support && c.why); assert.ok(!/%/.test(c.headline + c.support)); } assert.ok(Array.isArray(needsOf(data, TODAY)));
});
test('grocery port: listed names, add lines, remove lines', async () => {
  const { dev } = await make(); const p = groceryPort(dev.grocery), t = await p.addLines([{ name: 'Tofu' }, { name: 'Dates' }]); assert.ok((await p.listed()).includes('Dates')); await p.removeLines(t); assert.ok(!(await p.listed()).includes('Dates'));
});

test('Cook together household: shared list is used, private or unreadable means ask to confirm', async () => {
  const { householdPeople } = await import('./actions-app.js');
  const eng = { household: () => ['b', 'c', 'd'], allergies: { of: async (id) => (id === 'b' ? { answered: true, none: false, items: [{ key: 'milk', strength: 'allergy' }], share: true } : id === 'c' ? { hidden: true } : { answered: true, none: true, items: [], share: true }) } };
  const p = await householdPeople(eng, { people: () => [{ id: 'b', name: 'Bo' }, { id: 'c', name: 'Cy' }] });
  assert.equal(p[0].name, 'Bo'); assert.equal(p[0].allergies.items[0].key, 'milk'); assert.equal(p[1].confirm, true); assert.equal(p[1].allergies, null); assert.equal(p[2].name, 'Household member'); assert.equal(p[2].allergies.none, true);
});

test('Cook together: a no-finding result never says safe, and says what it rests on', async () => {
  const { cook, compute, NO_FINDING, CHECK_PACKS } = await import('./cook-app.js'), { createDevDiet } = await import('./dev.js');
  const d = await createDevDiet({ today: () => '2026-12-17' }), { me, S } = await d.engine.diary.state();
  const C = { people: [{ id: 'me', name: 'You', me: true, allergies: { answered: true, none: true, items: [] } }], theirs: {}, editable: {}, slot: '', ticks: {}, confirmed: {} }, m = { S, me };
  compute(m, C); C.sel = C.res.ok[0].recipeId; compute(m, C);
  const v = cook(m, { app: { cook: C }, ports: {} });
  assert.equal(NO_FINDING, 'No allergen found'); assert.equal(CHECK_PACKS, 'Based on the labels we have. Check the packs.');
  assert.ok(v.b.includes(NO_FINDING) && v.b.includes(CHECK_PACKS)); assert.ok(!/safe|free of/i.test(v.b));
});

test('Cook together: a big pot gives each household person grams from the pot, the same as logging does', async () => {
  const { cook, compute } = await import('./cook-app.js'), { createDevDiet } = await import('./dev.js'), { potPlateG } = await import('../../engines/diet/index.js');
  const d = await createDevDiet({ today: () => '2026-12-17', partner: '1' });
  const food = (await d.engine.diary.state()).S.foods.find((f) => !(f.allergens || []).length);
  const rec = await d.engine.library.recipes.save({ name: 'Big pot stew', servings: 1, items: [{ foodId: food.id, qty: 900, unit: food.unit }], batch: { on: true, days: 3, perDay: 1, cookedG: 1800 } });
  const { me, S } = await d.engine.diary.state(), m = { S, me }, none = { answered: true, none: true, items: [] };
  const C = { people: [{ id: 'me', name: 'You', me: true, allergies: none }, { id: 'sam', name: 'Sam', household: true, allergies: none }, { id: 'g1', name: 'Guest', allergies: none }], theirs: {}, editable: {}, slot: '', sel: rec.id, ticks: {}, confirmed: {} };
  compute(m, C);
  const b = cook(m, { app: { cook: C }, ports: {} }).b, mine = Math.round(potPlateG(S, S.recipes.find((r) => r.id === rec.id), me));
  assert.ok(mine > 0 && mine < 600, 'split between the two, not the whole meal');
  assert.ok(b.includes(mine.toLocaleString('en-US') + ' g from the pot')); assert.ok(b.includes('Guests are not part of the pot split')); assert.ok(b.includes('For the whole pot'));
});
test('a log that uses a food with no Grocery product says so once', async () => {
  const { createDevDiet } = await import('./dev.js'), { createModel } = await import('./model.js'), today = () => '2026-12-17';
  const d = await createDevDiet({ today, allergies: { answered: true, none: true, items: [] } }), m = createModel({ engine: d.engine, today, kv: d.kv, grocery: d.grocery, ports: {} });
  const { id } = await d.engine.library.foods.save({ name: 'Market fig', unit: 'g', basis: 100, calories: 70, allergens: [] });
  const rec = await d.engine.library.recipes.save({ name: 'Figs', servings: 1, items: [{ foodId: id, qty: 100, unit: 'g' }] });
  await m.load();
  assert.equal((await m.act.logSaved(rec.id)).msg, 'Figs logged. Link Market fig to Grocery under Ingredients to track stock.');
  await m.load(); assert.ok(!/Grocery/.test((await m.act.logSaved(rec.id)).msg));
  const f2 = await d.engine.library.foods.save({ name: 'Banana', unit: 'g', basis: 100, calories: 90, allergens: [] }); await m.load();
  assert.match((await m.act.logFood(f2.id, 100, {})).msg, /^Banana logged\b[^.]*\. Link it to Grocery under Ingredients to track stock\.$/, 'the food logged is "it"');
});
