// routine-acts.js (moved out of widget.js, 2026-12-26): every action reads the open sheet's state through D(), never D itself.
// Regression (verifier 2026-12-26, C-4): "Copy this day" (rt.cpgo) and "Accept suggestions" (rt.sggo) spread D.to and D.pick, which threw
// once D became a getter, and the screen said "Something went wrong". Each action here runs against fakes and must not throw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { acts } from './routine-acts.js';

globalThis.document ??= { querySelector: () => null };          // rt.step.add focuses the new step's field
const block = (id, start, end, activity) => ({ id, start, end, activity });
function setup(state = {}) {
  const calls = [], said = [], shown = [];
  let D = { day: 'Monday', alt: 0, week: Object.fromEntries(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => [d, { blocks: d === 'Monday' ? [block('b1', '09:00', '10:00', 'Run')] : [] }])), ...state };
  const S = new Proxy({}, { get: (_, k) => async (...a) => { calls.push([k, ...a]); return k === 'week' ? JSON.parse(JSON.stringify(D.week || {})) : { msg: k + ' done' }; } });
  const c = {
    m: { b: { today: '2026-12-26' } }, S, say: (r) => said.push(r), show: async (n) => { shown.push(n); }, refresh: async () => {}, redraw: async () => {}, close: () => calls.push(['close']),
    D: () => D, setD: (x) => { D = x; }, setDraft: () => {}, editFields: (e) => JSON.stringify(e), editDirty: () => false, typed: async () => (t) => t,
  };
  return { a: acts(c), calls, said, shown, D: () => D };
}

test('rt.cpgo copies the day to the picked days (regression: [...D.to] threw)', async () => {
  const t = setup({ to: new Set(['Wednesday', 'Friday']) });
  await t.a['rt.cpgo']();
  assert.deepEqual(t.calls.find((x) => x[0] === 'copyDay'), ['copyDay', 'Monday', ['Wednesday', 'Friday']]);
  assert.equal(t.said.at(-1).msg, 'copyDay done');
});

test('rt.sggo accepts the picked suggestions (regression: [...D.pick] threw)', async () => {
  const list = [block('', '07:00', '07:30', 'Stretch'), block('', '12:00', '12:30', 'Walk'), block('', '21:00', '21:30', 'Read')];
  const t = setup({ list, pick: new Set([0, 2]) });
  await t.a['rt.sggo']();
  assert.deepEqual(t.calls.find((x) => x[0] === 'acceptSuggestions'), ['acceptSuggestions', [list[0], list[2]]]);
});

test('rt.copyday replaces the sheet state with the day, and rt.cp toggles a day in it', async () => {
  const t = setup();
  await t.a['rt.copyday'](); assert.deepEqual(t.D(), { day: 'Monday' }); assert.deepEqual(t.shown, ['copyday']);
  t.D().to = new Set(); await t.a['rt.cp']('Tuesday'); assert.deepEqual([...t.D().to], ['Tuesday']); await t.a['rt.cp']('Tuesday'); assert.equal(t.D().to.size, 0);
});

test('every other routine action runs without throwing', async () => {
  const t = setup({ list: [], pick: new Set([]), text: 'Mon 7-8 Run', res: { blocks: [{ day: 'Monday', start: '07:00', end: '08:00', activity: 'Run' }] } });
  const order = ['rt.open', 'rt.day', 'rt.new', 'rt.cat', 'rt.link', 'rt.fixed', 'rt.step.add', 'rt.step.del', 'rt.keep', 'rt.cancel', 'rt.edit', 'rt.save', 'rt.edit', 'rt.discard',
    'rt.edit', 'rt.del', 'rt.alt', 'rt.altsel', 'rt.starter', 'rt.use', 'rt.lastweek', 'rt.suggest', 'rt.sg', 'rt.paste', 'pt.add', 'pt.read', 'rt.cats'];
  const arg = { 'rt.day': 'Monday', 'rt.cat': 'work', 'rt.link': 'todo', 'rt.fixed': '1', 'rt.step.del': '0', 'rt.edit': 'b1', 'rt.alt': '0', 'rt.altsel': '0', 'rt.use': 'x', 'rt.sg': '0' };
  for (const k of order) { assert.equal(typeof t.a[k], 'function', k); await t.a[k](arg[k]).catch?.((e) => { throw new Error(k + ': ' + e.message); }); if (k === 'rt.paste') Object.assign(t.D(), { res: { blocks: [] }, text: '' }); }
  assert.ok(t.calls.some((x) => x[0] === 'saveDay'), 'a save reached the engine');
  assert.ok(Object.keys(t.a).every((k) => /^(rt|pt)\./.test(k)));
});
