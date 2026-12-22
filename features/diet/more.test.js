import test from 'node:test';
import assert from 'node:assert/strict';
import { reportHTML, moreActions, moreViews } from './more.js';

const report = { from: '2026-01-01', to: '2026-01-07', days: 7, logged: 1, targets: null, average: { kcal: 100, protein: 1, carbs: 2, fat: 3, fiber: 4 }, rows: [{ date: '2026-01-01', kcal: 100, protein: 1, carbs: 2, fat: 3 }], nutrients: [], weights: [], allergies: [], medicines: [{ name: '<img src=x>', dose: '', days: 1 }] };

function ctx() {
  const store = {}, said = [], D = {}, engine = { prefs: { get: async () => ({ ...store }), set: async (p) => { Object.assign(store, p); return { ok: true }; } } };
  let name = 'fasting';
  const c = { m: { me: 'alex', v: { date: '2026-01-07' }, S: { foods: [], recipes: [], meals: [] } }, D, engine, services: {}, ports: {}, today: () => '2026-01-07', show: async (n) => { name = n; }, reload: async () => {}, redraw: () => {}, say: (t) => said.push(t), root: () => null, name: () => name };
  return { c, store, said, D, set: (n) => { name = n; } };
}

test('report: names typed by a person are escaped, and empty tables are left out', () => {
  const h = reportHTML(report);
  assert.ok(!h.includes('<img'), 'no raw markup'); assert.ok(h.includes('&lt;img'));
  assert.ok(!h.includes('<caption>Weight')); assert.ok(h.includes('<caption>Daily average'));
});
test('fasting: start, then Undo puts the old state back', async () => {
  const { c, store, said, D } = ctx(), a = moreActions(c); await a.prep('fasting');
  await a.A['x.fstart'](); assert.ok(store.fasting.start, 'running');
  assert.match(moreViews.fasting(c.m, D).f, /End the fast/);
  await said.at(-1).action.run(); assert.equal(store.fasting, null);
  assert.match(moreViews.fasting(c.m, D).f, /Start fasting/);
});
test('medicines: add, tick and remove each save to the owner record', async () => {
  const { c, store, said, D, set } = ctx(), a = moreActions(c); set('meds'); await a.prep('meds');
  await a.A['x.madd'](); assert.equal(store.meds, undefined, 'no name, nothing saved'); assert.equal(said.at(-1).msg, 'Add its name.');
  D.med = { name: 'Vitamin D' }; await a.A['x.madd'](); assert.equal(store.meds.list.length, 1);
  await a.A['x.mtake'](store.meds.list[0].id); assert.equal(store.meds.log.length, 1);
  await a.A['x.mrm'](store.meds.list[0].id); assert.equal(store.meds.list.length, 0);
});
test('import: a web link with the server off says to paste the list; pasted lines go to the check screen', async () => {
  const { c, D } = ctx(); c.services.recipeFromLink = async () => ({ ok: false, code: 'not_configured', say: 'x' });
  const a = moreActions(c); await a.prep('importer');
  D.imp.text = 'https://example.org/soup'; await a.A['x.iread']();
  assert.match(D.imp.err, /paste/i); assert.ok(!D.imp.res);
  D.imp.text = '200 g red lentils'; await a.A['x.iread']();
  assert.equal(D.imp.res.lines.length, 1); assert.match(moreViews.importer(c.m, D).b, /Add ingredient/);
});
