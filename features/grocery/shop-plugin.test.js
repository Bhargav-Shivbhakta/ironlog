// Every screen of builder B draws with real dev data, and with an empty list, without "NaN", "undefined" or "[object".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDevGrocery } from './dev.js';
import plugin from './g10-b.js';
import { parseList, planCapture } from '../../engines/grocery/shop-capture.js';

const clean = (name, c) => { const html = c.t + (c.sub || '') + c.b + (c.f || ''); assert.ok(!/NaN|undefined|\[object/.test(html), name + ': ' + (html.match(/.{0,60}(NaN|undefined|\[object).{0,60}/) || [''])[0]); };
test('shop, finish, list, add, paste, photo, check, send and Kroger draw cleanly', async () => {
  const d = await createDevGrocery({ today: () => '2026-12-21', hour: () => 12, flags: { receipts: true } }), m = d.model; await m.load();
  const check = async (label) => {
    const X = { cap: planCapture(parseList('kiwi\npeanut butter\nrice\neggs'), { products: m.D.products, pantry: m.D.pantry, people: m.D.people, lines: m.D.items }), why: true, finwhy: true, kr: {} };
    for (const [name, sheet] of Object.entries(plugin.sheets)) clean(label + ' ' + name, sheet(m, X));
    for (const kr of [{ available: false }, { available: true, connected: false }, { available: true, connected: true, stores: [] }, { available: true, connected: true, added: 1 }, { available: true, connected: true, missed: ['a'], matches: [{ name: 'a', qty: 1, product: 'A', size: '', price: 0, upc: '1', on: true }] }]) { m.D.s.kroger = { on: true }; clean(label + ' kroger', plugin.sheets.kroger(m, { kr })); }
  };
  await check('seeded');
  for (const x of m.D.items) await m.g.tick(x.id);
  await m.load(); await check('all bought');
  for (const x of await m.g.linesOf(m.D.wk)) await m.g.removeLine(x.id);
  await m.load(); await check('empty');
});
