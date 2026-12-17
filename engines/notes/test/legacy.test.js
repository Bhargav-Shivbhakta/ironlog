import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device } from './helpers.js';

test('the one-time move of the old data keeps every note, list and item; deleted ones land in the Bin; a shared list goes to the household', async () => {
  const { notes: n } = await device(); const stickies = [{ id: 's1', text: 'Buy <b>paint</b>', color: '#D9E8D3', pin: true, u: 5 }, { id: 's2', text: 'old & gone', color: '#F6E7A6', u: 4, del: true }, { id: 's3', text: 'line one\nline two', color: '#F1D7DE', u: 3 }];
  const checklists = { lists: [{ id: 'a', title: 'Trip', owner: 'shared', items: [{ id: 'x1', t: 'Passport', done: true }, { id: 'x2', t: 'Socks' }, { id: 'x3', t: 'Rolled', parent: 'x2' }], due: '2026-12-20', hist: [] }, { id: 'b', title: 'Private', owner: 'me', items: [{ id: 'y1', t: 'one' }] }, { id: 'c', title: 'Removed', owner: 'me', deleted: true, items: [{ id: 'z1', t: 'zed' }] }, { id: 'd', title: 'Tpl', owner: 'me', template: true, items: [{ id: 't1', t: 'a' }] }] };
  const r = await n.migrateLegacy({ stickies, checklists }); assert.ok(r.check.ok, JSON.stringify(r)); assert.deepEqual(r.made, { notes: 2, lists: 2, items: 4 });
  const trip = n.heads().find((h) => h.title === 'Trip'); assert.equal(trip.space, 'household'); assert.equal(n.itemsOf(trip.id).length, 3); assert.equal(n.itemsOf(trip.id).find((i) => i.t === 'Rolled').parent, n.itemsOf(trip.id).find((i) => i.t === 'Socks').id);
  assert.equal(n.bin().length, 2); assert.equal(n.templates().length, 1); assert.ok(n.heads().find((h) => h.type === 'note' && h.pin)); assert.equal(n.search('paint').length, 1);
});
