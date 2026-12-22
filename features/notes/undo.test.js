// Launch line A8: every change to a list or note hands back an Undo that puts it back, and nothing is lost when two changes land in the same millisecond or a button is tapped twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createNotes } from '../../engines/notes/index.js';
import { createDevStore } from '../integration/dev-store.js';

const T = Date.parse('2026-12-22T09:00:00Z');   // the clock stands still: everything happens in one millisecond
async function make() {
  const bus = createBus({ strict: false }), { store } = createDevStore({ bus, now: () => T });
  const E = createNotes({ store, bus, today: () => '2026-12-22', nowMin: () => 540, nowMs: () => T, me: 'alex', people: () => [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }], tz: 'UTC', enabled: {} });
  await E.load(); const idOf = (r) => r.ids.find((x) => E.headOf(x));
  const id = idOf(await E.newList({ title: 'Packing', items: ['One', 'Two', 'Three'] }));
  return { E, id, idOf };
}
const snap = (E, id) => { const h = E.headOf(id); return JSON.stringify({ h: h && !h.deleted ? [h.title, h.type, h.color || '', !!h.pin, h.due || '', h.remind || '', h.hide || '', !!h.shopping, !!h.autoSort, !!h.reset, h.tags || [], !!h.archived, h.space, h.html || ''] : null, i: E.itemsOf(id).map((x) => [x.t, !!x.done, x.parent ? E.itemsOf(id).findIndex((y) => y.id === x.parent) : -1, x.assignee || '']) }); };

test('every change has an Undo that restores what was there', async () => {
  const { E, id } = await make(), it = (n) => E.itemsOf(id)[n].id;
  const changes = [
    ['add', () => E.addItems(id, 'Four')], ['paste', () => E.addItems(id, 'Five\nSix')], ['tick', () => E.tick(id, it(0))], ['edit', () => E.editItem(id, it(1), 'Two and a half')],
    ['delete item', () => E.deleteItem(id, it(2))], ['indent', () => E.indent(id, it(1))], ['move', () => E.moveItem(id, it(0), 1)], ['drag', () => E.dropOn(id, it(0), it(2))],
    ['rename', () => E.rename(id, 'Trip')], ['colour', () => E.setColor(id, 'diet')], ['pin', () => E.setPin(id, true)], ['due', () => E.setDue(id, '2026-12-30')], ['ticked mode', () => E.setHide(id, 'hide')], ['tag', () => E.addTag(id, 'travel')],
    ['note', () => E.setKind(id, 'note')], ['list', () => E.setKind(id, 'list')], ['archive', () => E.archive(id, true)], ['delete list', () => E.remove(id)], ['share', () => E.share(id, 'household')], ['assign', () => E.assign(id, it(0), 'sam')],
  ];
  for (const [name, change] of changes) {
    if (name === 'assign') await E.share(id, 'household'); if (name === 'list') await E.setKind(id, 'note'); const before = snap(E, id), r = await change();
    assert.ok(r && typeof r.undo === 'function', name + ': has no Undo (' + E.lastWhy() + ')');
    const after = snap(E, id); if (name !== 'drag') assert.notEqual(after, before, name + ': changed nothing');
    await r.undo(); assert.equal(snap(E, id), before, name + ': Undo did not restore'); if (name === 'list') await E.setKind(id, 'list');
  }
  await E.tick(id, it(0)); await E.tick(id, it(1));
  for (const [name, change] of [['untick all', () => E.untickAll(id)], ['clear ticked', () => E.clearTicked(id)]]) { const before = snap(E, id), r = await change(); assert.ok(r && r.undo, name); await r.undo(); assert.equal(snap(E, id), before, name); }
});

test('two changes in the same millisecond both stay; a double tap ticks and unticks, nothing else', async () => {
  const { E, id, idOf } = await make(), it = (n) => E.itemsOf(id)[n].id;
  await Promise.all([E.addItems(id, 'Left'), E.addItems(id, 'Right')]);
  assert.deepEqual(E.itemsOf(id).map((x) => x.t).sort(), ['Left', 'One', 'Right', 'Three', 'Two']);
  const a = it(0), b = it(1); await Promise.all([E.tick(id, a), E.tick(id, b)]);
  assert.deepEqual(E.itemsOf(id).filter((x) => x.done).map((x) => x.id).sort(), [a, b].sort());
  await Promise.all([E.tick(id, a), E.tick(id, a)]); assert.equal(E.itemsOf(id).length, 5);
  const two = await Promise.all([E.newList({ title: 'A' }), E.newList({ title: 'B' })]); assert.notEqual(idOf(two[0]), idOf(two[1]));
});
