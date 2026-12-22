// Ways in from outside (URL, Siri Shortcut, Share), the share worker, the REST shape of the links and the split into Budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readIncoming } from './family-url.js';
import { fields, obj, createRestLinks } from './family-rest.js';
import { budgetSplitFor } from './family-wire.js';
import { cents } from '../../engines/grocery/family.js';
import { ROUTES } from '../../core/router/routes.js';
import { parseHash } from '../../core/router/router.js';

test('?add= and Share become names to check; web addresses are dropped; the address is cleaned', () => {
  const a = readIncoming('https://s/app/grocery/?add=add%20milk,%20eggs%202%20to%20my%20grocery%20list&x=1');
  assert.deepEqual(a.items, [{ name: 'Milk', qty: 1 }, { name: 'Eggs', qty: 2 }]); assert.equal(a.clean, '/app/grocery/?x=1');
  assert.deepEqual(readIncoming('https://s/app/grocery/#grocery?shared=1&title=Page&url=https%3A%2F%2Fexample.org').items, [{ name: 'Page', qty: 1 }]);
  assert.deepEqual(readIncoming('https://s/app/grocery/?text=https%3A%2F%2Fexample.org%2Fa%2Cb').items.map((x) => x.name).filter((n) => /http/i.test(n)), []);
  assert.equal(readIncoming('https://s/app/grocery/?view=family').view, 'family'); assert.equal(readIncoming('https://s/app/grocery/?view=nope').view, null);
  assert.equal(readIncoming('https://s/app/grocery/#grocery-list'), null);
});
test('the share worker takes only the share POST and keeps the words after the #', async () => {
  const self = {}; new Function('self', fs.readFileSync(new URL('./family-share-sw.js', import.meta.url), 'utf8'))(self);
  assert.equal(self.hhShare({ method: 'GET', url: 'https://s/app/grocery/share-target' }), null);
  assert.equal(self.hhShare({ method: 'POST', url: 'https://s/app/other' }), null);
  const f = new FormData(); f.set('text', 'milk, eggs');
  const res = await self.hhShare({ method: 'POST', url: 'https://s/app/grocery/share-target', formData: async () => f });
  assert.equal(res.status, 303); const to = new URL(res.headers.get('location')); assert.equal(to.search, ''); assert.ok(ROUTES[parseHash(to.hash).name], 'a known route, so the router keeps the words'); assert.deepEqual(readIncoming(to.href).items.map((x) => x.name), ['Milk', 'Eggs']);
});
test('links over REST: typed fields, create-only with the server’s time, no token for a guest, slots walked', async () => {
  const at = Date.parse('2026-12-17T10:00:00Z'), doc = { hid: 'h', kind: 'kid', week: 0, revoked: false, ids: [], items: [{ id: 'a', qty: 1.5 }], expiresAt: at };
  assert.deepEqual(obj(fields(doc)), doc);
  const calls = []; let taken = 2;
  const f = async (url, init = {}) => { calls.push({ url, init }); if (url.endsWith(':commit') && taken-- > 0) return { ok: false, status: 409 }; return { ok: true, json: async () => ({ fields: fields(doc) }) }; };
  const L = createRestLinks({ projectId: 'demo', fetch: f });
  assert.deepEqual(await L.send('abc', { type: 'ask', text: 'Gum', qty: 1 }, 0), { ok: true });
  const w = JSON.parse(calls.at(-1).init.body).writes[0]; assert.ok(w.update.name.endsWith('groceryLinks/abc/inbox/s02')); assert.equal(w.currentDocument.exists, false); assert.equal(w.updateTransforms[0].setToServerValue, 'REQUEST_TIME');
  assert.ok(calls.every((c) => !c.init.headers.Authorization));
});
test('split: the logged trip is taken out, each payer’s money is shared equally to the cent, one Undo puts it back', async () => {
  const book = { personal: { transactions: [{ id: 'old', date: '2026-12-17', amount: 10.01, note: 'Grocery trip' }], categories: [] }, shared: { transactions: [], categories: [] } }, added = [], gone = [];
  const engine = { book: async () => book, put: async (k, scope, c) => { book[scope].categories.push({ id: 'c', ...c }); }, deleteTxn: async (s, id) => { gone.push(id); return { undo: async () => gone.splice(gone.indexOf(id), 1) }; },
    addTxn: async (f) => { added.push(f); return { ok: true, undo: async () => added.splice(added.indexOf(f), 1) }; } };
  const r = await budgetSplitFor(async () => engine)({ total: 10.01, people: [{ id: 'a', paid: 10.01 }, { id: 'b', paid: 0 }] }, { date: '2026-12-17' });
  assert.deepEqual(gone, ['old']); assert.equal(added.length, 1); assert.equal(added[0].who, 'a'); assert.equal(Math.round((added[0].shares.a + added[0].shares.b) * 100), 1001);
  await r.undo(); assert.equal(added.length, 0); assert.equal(gone.length, 0);
});

test('five people, uneven percentages: the parts add up to the cent and Budget gets all five', async () => {
  assert.deepEqual(cents(1001, [1, 1, 1, 1, 1]), [201, 200, 200, 200, 200]);
  assert.deepEqual(cents(10000, [40, 25, 15, 10, 10]), [4000, 2500, 1500, 1000, 1000]);
  const added = [], engine = { book: async () => ({ personal: {}, shared: { categories: [{ id: 'c', name: 'Groceries' }] } }), put: async () => {}, addTxn: async (t) => { added.push(t); return { ok: true, undo: async () => {} }; } };
  const people = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, paid: i === 0 ? 99.99 : 0, pct: [40, 25, 15, 10, 10][i] }));
  await budgetSplitFor(async () => engine)({ total: 99.99, people }, { date: '2026-12-17' });
  assert.equal(added.length, 1); assert.deepEqual(Object.keys(added[0].shares), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(Math.round(Object.values(added[0].shares).reduce((s, v) => s + v * 100, 0)), 9999); assert.ok(Math.abs(added[0].shares.a - 40) <= 0.01);
});
