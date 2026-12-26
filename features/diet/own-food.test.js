// Launch check 2026-12-26 (first-time user): a food search with no match never ends in a dead end. With Wren on, "Ask Wren" comes first: Wren's
// estimate (diet.estimateFood) fills the form to check and edit, then it is saved to your foods. "Add it yourself" (name, calories and macros) is always
// there, and is the only one when Wren is off, there is no plan or the allowance is used up, with one plain line saying why. Recent offers the same rows.
// A double tap on Save saves once. Undo removes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevDiet } from './dev.js';
import { createModel } from './model.js';
import * as SL from './sheets-log.js';
import { logActions, WREN_WHY } from './actions-log.js';
import { createServices, PATHS } from './services.js';
import { devTransport } from './dev-transport.js';
import { codeOf } from './server-transport.js';

const TODAY = '2026-12-17', OFF = { barcode: false, photo: false, voice: false, fooddb: false, offbarcode: false };
async function make(o = {}) {
  const dev = await createDevDiet({ today: () => TODAY, allergies: { answered: true, none: true, items: [] } }), m = createModel({ engine: dev.engine, today: () => TODAY, kv: dev.kv, grocery: dev.grocery, ports: {} }); await m.load();
  const tr = devTransport({ keys: { ai: !!o.ai }, fail: o.fail || null }), services = createServices({ transport: tr, kv: dev.kv });
  const D = { log: { tab: 'recent', q: '', mode: 'log', slot: 'Extra' }, saved: [], recent: [], plate: [], planMissing: [], svc: { ...OFF, estimate: !!o.ai } }, toasts = [];
  const c = { m, D, services, engine: dev.engine, redraw() {}, region() {}, close() {}, done: async (r) => { if (r && r.msg) toasts.push(r); }, reload: async () => m.load(), say: (r) => toasts.push(r) };
  return { m, D, A: logActions(c), toasts, dev, tr };
}
test('no match with every service off: "Add it yourself" is offered, and the Recent tab offers it too', async () => {
  const { m, D } = await make(); D.log.q = 'zzbanana';
  const h = SL.logList(m, D); assert.match(h, /Nothing called/); assert.match(h, /data-act="d\.l\.new\|own"/); assert.doesNotMatch(h, /d\.l\.new\|wren/, 'no Ask Wren with Wren off'); assert.match(h, /Wren is off, so add it yourself\./); assert.doesNotMatch(h, /d\.l\.new\|scan/, 'switched-off services stay hidden');
  D.log.q = ''; D.log.tab = 'recent'; const r = SL.logList(m, D); assert.match(r, /d\.l\.new\|own/); assert.doesNotMatch(r, /d\.l\.new\|(photo|voice|dish)/, 'Recent follows the same services as search');
});
test('Add it yourself: the name starts as what was typed; it is saved to your foods and logged; a double tap saves once', async () => {
  const { m, D, A, toasts } = await make(); D.log.q = 'Banana bread'; A.A['l.new']('own');
  assert.equal(D.log.view, 'new'); assert.equal(D.log.own.n, 'Banana bread'); const sh = SL.log(m, D); assert.equal(sh.t, 'Add it yourself'); assert.match(sh.b, /data-own="k"/); assert.match(sh.f, /d\.l\.osave\|1/);
  await A.A['l.osave'](1); assert.equal(D.log.notice, 'Add the calories', 'nothing saved without calories'); assert.equal(toasts.length, 0);
  for (const [k, v] of [['k', '330'], ['p', '5'], ['c', '55'], ['f', '10']]) A.input.own({ dataset: { own: k }, value: v });
  const n0 = m.S.foods.length; await Promise.all([A.A['l.osave'](1), A.A['l.osave'](1)]);
  const mine = m.S.foods.filter((f) => f.name === 'Banana bread'); assert.equal(mine.length, 1, 'one food, not two'); assert.equal(m.S.foods.length, n0 + 1);
  assert.deepEqual([mine[0].calories, mine[0].protein, mine[0].carbs, mine[0].fat, mine[0].basis, mine[0].unit], [330, 5, 55, 10, 100, 'g']);
  assert.ok(toasts.some((t) => /logged/.test(t.msg)), 'logged'); assert.equal(D.log.view, null);
});
test('Save only, per serving, has Undo that removes the food', async () => {
  const { m, D, A, toasts } = await make(); A.A['l.new']('own'); A.A['l.oper']('serving');
  for (const [k, v] of [['n', 'Office cake'], ['k', '250']]) A.input.own({ dataset: { own: k }, value: v });
  await A.A['l.osave'](0); const f = m.S.foods.find((x) => x.name === 'Office cake'); assert.ok(f); assert.equal(f.unit, 'serving'); assert.equal(f.basis, 1);
  const t = toasts.find((x) => /saved to your foods/.test(x.msg)); assert.ok(t && t.action, 'Undo offered'); await t.action.run(); await m.load();
  assert.equal(m.S.foods.some((x) => x.name === 'Office cake'), false);
});
test('ownOf: a name and calories are needed; numbers are never negative', () => {
  assert.equal(SL.ownOf({ k: '100' }).error, 'Add a name'); assert.equal(SL.ownOf({ n: 'x' }).error, 'Add the calories');
  assert.equal(SL.ownOf({ n: 'x', k: '0' }).food.calories, 0); assert.equal(SL.ownOf({ n: 'x', k: '90', p: '-3' }).food.protein, 0);
});

test('Wren on: Ask Wren comes first; the estimate fills the form, marked as Wren\'s; checked, edited and saved to your foods', async () => {
  const { m, D, A, toasts, tr } = await make({ ai: true }); D.log.q = 'Masala dosa';
  const h = SL.logList(m, D); assert.ok(h.indexOf('d.l.new|wren') > -1 && h.indexOf('d.l.new|wren') < h.indexOf('d.l.new|own'), 'Ask Wren first, Add it yourself second'); assert.doesNotMatch(h, /data-wren-why/);
  await A.A['l.new']('wren'); assert.ok(tr.calls.some((x) => x.path === PATHS.estimate && x.body.text === 'Masala dosa'), 'one estimate call (a Wren action)');
  assert.equal(D.log.nf, 'own'); assert.equal(D.log.own.wren, true); assert.equal(D.log.own.k, '650'); const sh = SL.log(m, D); assert.equal(sh.t, 'Ask Wren'); assert.match(sh.b, /Wren’s estimate/);
  A.input.own({ dataset: { own: 'k' }, value: '600' });
  await A.A['l.osave'](0); const f = m.S.foods.find((x) => x.name === 'Masala dosa'); assert.ok(f); assert.equal(f.calories, 600, 'the edit is kept'); assert.equal(f.source, 'estimate'); assert.equal(f.unit, 'serving');
  const t = toasts.find((x) => /saved to your foods/.test(x.msg)); await t.action.run(); await m.load(); assert.equal(m.S.foods.some((x) => x.name === 'Masala dosa'), false, 'Undo');
});
for (const [code, why] of [['quota', /Wren actions are used up/], ['paid', /comes with a plan/]]) test('Wren refuses (' + code + '): Add it yourself opens with the name, says why, and Ask Wren goes away', async () => {
  const { m, D, A } = await make({ ai: true, fail: { [PATHS.estimate]: code } }); D.log.q = 'Masala dosa'; await A.A['l.wren']();
  assert.equal(D.log.nf, 'own'); assert.equal(D.log.own.n, 'Masala dosa'); assert.match(D.log.notice, why); assert.equal(D.log.own.wren, undefined);
  D.log.view = null; const h = SL.logList(m, D); assert.doesNotMatch(h, /d\.l\.new\|wren/); assert.match(h, why); assert.match(h, /d\.l\.new\|own/);
  assert.equal(WREN_WHY[code].length < 70, true, 'one short line');
});
test('the server\'s refusals reach the screen as those reasons', () => {
  assert.equal(codeOf({ details: { code: 'ai.capped' } }), 'quota'); assert.equal(codeOf({ details: { code: 'ai.outOfCredit' } }), 'quota'); assert.equal(codeOf({ details: { code: 'entitlement.required' } }), 'paid'); assert.equal(codeOf({ details: { code: 'ai.off' } }), 'not_configured');
});
test('on the real server, Ask Wren is one aiRun call of diet.estimateFood (so it counts as a Wren action)', async () => {
  const { serverTransport } = await import('./server-transport.js'), seen = [];
  const t = serverTransport({ call: async (name, payload) => { seen.push([name, payload.task, payload.input]); return { ok: true, source: 'ai', proposal: { name: 'Masala dosa', servingDescription: '1 dosa', kcal: 390, proteinG: 8, carbG: 52, fatG: 16, isEstimate: true, confidence: 0.6 } }; } });
  const r = await t(PATHS.estimate, { text: 'masala dosa' });
  assert.deepEqual(seen, [['aiRun', 'diet.estimateFood', { description: 'masala dosa' }]]); assert.equal(r.item.calories, 390); assert.equal(r.item.unit, 'serving'); assert.equal(r.item.via, '1 dosa');
  const capped = serverTransport({ call: async () => { throw Object.assign(new Error('x'), { details: { code: 'ai.capped' } }); } });
  assert.equal((await capped(PATHS.estimate, { text: 'x y' })).error.code, 'quota');
});
// verifier 2026-12-26: a double tap on Ask Wren costs one Wren action, not two; the "Wren is off" line shows only when nothing matched
test('a double tap on Ask Wren makes one estimate call', async () => {
  const { D, A, tr } = await make({ ai: true }); D.log.q = 'Masala dosa';
  await Promise.all([A.A['l.new']('wren'), A.A['l.new']('wren'), A.A['l.wren']()]);
  assert.equal(tr.calls.filter((x) => x.path === PATHS.estimate).length, 1);
});
test('Wren off and the search finds a food: no "Wren is off" line', async () => {
  const { m, D } = await make(); const f = m.S.foods[0]; D.log.q = f.name.slice(0, 4);
  const h = SL.logList(m, D); assert.doesNotMatch(h, /Nothing called/); assert.doesNotMatch(h, /Wren is off/);
});
