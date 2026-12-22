import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, PEOPLE } from './helpers.js';

const idOf = (r, n) => r.ids.find((x) => n.headOf(x));
test('make, add, tick, edit, delete: every write has an Undo that restores it exactly', async () => {
  const { notes: n } = await device(); const r = await n.newList({ title: 'Trip', items: ['socks', 'passport'] }), id = idOf(r, n);
  const snap = () => JSON.stringify(n.itemsOf(id).map((i) => [i.t, i.done, i.parent]));
  const s0 = snap();
  for (const [name, fn] of [['add', () => n.addItems(id, 'charger')], ['tick', () => n.tick(id, n.itemsOf(id)[0].id)], ['edit', () => n.editItem(id, n.itemsOf(id)[1].id, 'passport + visa')], ['delete', () => n.deleteItem(id, n.itemsOf(id)[0].id)], ['indent', () => n.indent(id, n.itemsOf(id)[1].id)], ['move', () => n.moveItem(id, n.itemsOf(id)[1].id, -1)]]) {
    const before = snap(), x = await fn(); assert.ok(x && x.msg, name + ': ' + n.lastWhy()); assert.notEqual(snap(), before, name + ' changed something'); await x.undo(); assert.equal(snap(), before, name + ' undone');
  }
  assert.equal(snap(), s0);
});
test('deleting goes to the Bin for 30 days; Restore brings back the items too; Delete for good removes it', async () => {
  const { notes: n, clock } = await device(); const r = await n.newList({ title: 'Old', items: ['a', 'b', 'c'] }), id = idOf(r, n);
  await n.remove(id); assert.equal(n.heads().length, 0); assert.equal(n.bin().length, 1); assert.equal(n.bin()[0].items, 3); assert.ok(n.bin()[0].left <= 30);
  assert.equal(n.search('a b c').length, 0, 'not searchable while deleted'); assert.ok(await n.restore(id)); assert.equal(n.itemsOf(id).length, 3); assert.equal(n.heads().length, 1);
  await n.remove(id); n.hold([id], true); assert.equal(n.bin().length, 0); assert.equal(n.counts().bin, 0); n.hold([id], false); assert.equal(n.bin().length, 1);
  assert.ok(await n.purge(id)); assert.equal(n.bin().length, 0); void clock;
});
test('a note keeps its text; two lines become two items when it turns into a list and back', async () => {
  const { notes: n } = await device(); const r = await n.newList({ title: 'Ideas', type: 'note', html: '<div>one</div><div>two</div>' }), id = idOf(r, n);
  assert.ok(await n.setHtml(id, '<div>one</div><div>two</div><div>three</div>')); assert.equal(n.noteLines(id).length, 3);
  assert.ok(await n.setKind(id, 'list')); assert.equal(n.itemsOf(id).length, 3); assert.ok(await n.setKind(id, 'note')); assert.match(n.headOf(id).html, /three/);
});
test('limits: 5,000 items in one list is fine and one tick writes one record; 300,000 characters in a note; one more is refused with a plain line', async () => {
  const { notes: n, server } = await device(); const lines = Array.from({ length: 5000 }, (_, i) => 'item ' + i).join('\n'); const r = await n.newList({ title: 'Big' }), id = idOf(r, n);
  const t0 = Date.now(); assert.ok(await n.addItems(id, lines), n.lastWhy()); assert.equal(n.itemsOf(id).length, 5000); const ms = Date.now() - t0;
  assert.equal(await n.addItems(id, 'one more'), null); assert.match(n.lastWhy(), /full/);
  const w0 = server.stats ? 0 : 0; void w0; const x = await n.tick(id, n.itemsOf(id)[2500].id); assert.equal(x.ids.length, 1);
  const nn = await n.newList({ title: 'Long', type: 'note' }), nid = idOf(nn, n); assert.ok(await n.setHtml(nid, 'x'.repeat(300000))); assert.equal(await n.setHtml(nid, 'x'.repeat(300001)), null); assert.match(n.lastWhy(), /too long/);
  console.log('  5,000-item add took ' + ms + ' ms');
});
test('hide ticked / sink / keep; "all ticked" and Untick all; Clear ticked', async () => {
  const { notes: n } = await device(); const r = await n.newList({ title: 'L', items: ['a', 'b'] }), id = idOf(r, n);
  for (const i of n.itemsOf(id).slice()) await n.tick(id, i.id); assert.ok(n.allTicked(id)); assert.equal(n.summaryOf(id), 'All ticked');
  await n.setHide(id, 'hide'); assert.equal(n.rowsOf(id).length, 0); assert.equal(n.hiddenCount(id), 2); await n.untickAll(id); assert.equal(n.rowsOf(id).length, 2);
  await n.tick(id, n.itemsOf(id)[0].id); const c = await n.clearTicked(id); assert.match(c.msg, /Cleared 1/); assert.equal(n.itemsOf(id).length, 1);
});
test('tags, search across lists, notes and tasks, pin, colour, due and reminder rules', async () => {
  const { notes: n } = await device(); const a = idOf(await n.newList({ title: 'Garden plan', type: 'note', html: '<div>plant tomatoes</div>' }), n), b = idOf(await n.newList({ title: 'Hardware', items: ['hammer', 'tomato stakes'] }), n);
  assert.ok(await n.addTag(a, '#Home')); assert.deepEqual(n.headOf(a).tags, ['home']); assert.equal(n.tags()[0].tag, 'home');
  n.taskDocs([{ id: 't1', title: 'Buy tomato feed', notes: '' }]); const hits = n.search('tomat'); assert.deepEqual(hits.map((h) => h.kind).sort(), ['list', 'note', 'task']);
  assert.equal(await n.setRemind(b, 'day'), null); assert.match(n.lastWhy(), /due date/); assert.ok(await n.setDue(b, '2026-12-20')); assert.ok(await n.setRemind(b, 'before'));
  assert.equal(n.reminders().find((r) => r.ref === b).date, '2026-12-19'); await n.setPin(a, true); assert.equal(n.ordered()[0].id, a);
});
test('templates and starters: use makes a new list; the three live starters keep their words', async () => {
  const { notes: n } = await device(); const r = await n.fromStarter(0), id = idOf(r, n); assert.match(n.headOf(id).title, /Packing/); assert.ok(n.itemsOf(id).length > 5);
  assert.ok(await n.saveTemplate(id)); assert.equal(n.templates().length, 1); const u = await n.useTemplate(n.templates()[0].id); assert.equal(n.itemsOf(idOf(u, n)).length, n.itemsOf(id).length); assert.equal(n.heads().length, 2);
});
test('shopping list sorts into sections; a fix is remembered; Sort now fills the rest', async () => {
  const { notes: n } = await device(); const id = idOf(await n.newList({ title: 'Shop', shopping: true, items: ['milk', 'bananas', 'quuxbar kit'] }), n);
  assert.deepEqual(n.itemsOf(id).map((i) => i.section), ['Dairy', 'Produce', null]); await n.setSection(id, n.itemsOf(id)[2].id, 'Pantry'); await n.addItems(id, 'quuxbar kit'); assert.equal(n.itemsOf(id)[3].section, 'Pantry');
  await n.setAutoSort(id, false); await n.addItems(id, 'cheese'); assert.equal(n.itemsOf(id)[4].section, null); await n.setAutoSort(id, true); assert.ok((await n.sortNow(id)).msg); assert.equal(n.itemsOf(id)[4].section, 'Dairy');
  assert.ok(n.rowsOf(id).some((r) => r.kind === 'section' && r.name === 'Dairy'));
});
test('weekly reset: a list unticks on its day, once, and Undo puts the ticks back', async () => {
  const { notes: n, clock } = await device({ today: '2026-12-13' }); const id = idOf(await n.newList({ title: 'Weekly', items: ['a', 'b'] }), n);
  await n.setReset(id, { freq: 'weekly', weekday: 1, time: '07:00' }); for (const i of n.itemsOf(id).slice()) await n.tick(id, i.id); assert.deepEqual(n.resetsDue(), []);
  clock.today = '2026-12-14'; clock.nowMin = 8 * 60; assert.deepEqual(n.resetsDue(), [id]); const r = await n.applyResets(); assert.ok(r); assert.equal(n.itemsOf(id).filter((i) => i.done).length, 0); assert.equal(await n.applyResets(), null, 'only once');
  await r.undo(); assert.equal(n.itemsOf(id).filter((i) => i.done).length, 2);
});
test('activity keeps the change after the toast is gone; undoActivity takes it back', async () => {
  const { notes: n } = await device(); const id = idOf(await n.newList({ title: 'A', items: ['x'] }), n); await n.addItems(id, 'y'); await new Promise((r) => setTimeout(r, 5));
  const act = n.activity(id); assert.ok(act.length >= 1); assert.equal(n.itemsOf(id).length, 2); assert.ok(await n.undoActivity(act[0].id)); assert.equal(n.itemsOf(id).length, 1); assert.equal(await n.undoActivity(act[0].id), null);
});
test('assign: only on a shared list, and cycles through the household people', async () => {
  const { notes: n } = await device(); const id = idOf(await n.newList({ title: 'Chores', items: ['bins'] }), n), it = n.itemsOf(id)[0].id;
  assert.equal(await n.assign(id, it), null); assert.ok(await n.share(id, 'household')); assert.ok(await n.assign(id, it)); assert.equal(n.itemsOf(id)[0].assignee, PEOPLE[0].id); await n.assign(id, it); assert.equal(n.itemsOf(id)[0].assignee, PEOPLE[1].id);
});
test('the Jot field: a note takes the line on top (the message is plain text); "[ ] name" makes a list; a command adds to a named list', async () => {
  const { notes: n } = await device(); const note = idOf(await n.newList({ title: 'Ideas', type: 'note', html: '<div>old</div>' }), n), shop = idOf(await n.newList({ title: 'Shopping', shopping: true }), n);
  const r = await n.jot(note, 'Call the plumber'); assert.equal(typeof r.msg, 'string'); assert.match(n.headOf(note).html, /^<div>Call the plumber<\/div><div>old/);
  const l = await n.jot(note, '[ ] Camping trip'); assert.match(l.msg, /New checklist/);
  const c = await n.jot(note, 'add milk and eggs to the shopping list'); assert.ok(c, n.lastWhy()); assert.deepEqual(n.itemsOf(shop).map((i) => i.t), ['Milk', 'Eggs']);
});
test('ids: 200,000 made in the same millisecond are all different', async () => {
  const { newId } = await import('../model.js'); const s = new Set(); for (let i = 0; i < 200000; i++) s.add(newId('i', 1700000000000)); assert.equal(s.size, 200000);
});
test('the bus hears lists.reset {ref, count} and notes.changed {refs, source}; items are stored as kind listItems', async () => {
  const { notes: n, clock, bus, store } = await device({ today: '2026-12-13' }); const seen = []; bus.on('lists.reset', (e) => seen.push(['reset', e.data])); bus.on('notes.changed', (e) => seen.push(['changed', e.data])); const flush = () => new Promise((r) => setTimeout(r, 20));
  const id = idOf(await n.newList({ title: 'Weekly', items: ['a', 'b', 'c'] }), n); await flush(); assert.ok(seen.some(([t, x]) => t === 'changed' && x.source === 'local' && x.refs.includes(id)));
  await n.setReset(id, { freq: 'weekly', weekday: 1, time: '07:00' }); const [a, b] = n.itemsOf(id); await n.tick(id, a.id); await n.tick(id, b.id);
  clock.today = '2026-12-14'; clock.nowMin = 8 * 60; await n.applyResets(); await flush(); const r = seen.find(([t]) => t === 'reset'); assert.deepEqual(r[1], { ref: id, count: 2 });
  assert.equal((await store.query('listItems', [])).length, 3); assert.equal((await store.query('lists', [])).filter((x) => x.type === 'item').length, 0);
});

test('make a task carries what the person chose to To-Do; a second one for the same list says so', async () => {
  const sent = [], seen = new Set(); const d = await device({ ports: { todo: { add: async (x) => { sent.push(x); const k = x.from.ref, existed = seen.has(k); seen.add(k); return { id: 't' + sent.length, existed, undo: async () => {} }; } } } });
  const r = await d.notes.newList({ title: 'Trip', items: ['Tent', 'Torch'] }), id = r.ids.find((x) => d.notes.headOf(x));
  assert.deepEqual(d.notes.taskDraft(id), { title: 'Trip', notes: 'Tent\nTorch' });
  await d.notes.makeTask(id, { title: 'Pack', notes: 'n', due: '2026-12-15', priority: 2, who: 'sam', household: true });
  assert.deepEqual(sent[0], { title: 'Pack', notes: 'n', due: '2026-12-15', priority: 2, who: 'sam', household: true, from: { app: 'notes', ref: id } });
  const item = d.notes.itemsOf(id)[0].id; await d.notes.makeTaskFrom(id, item); assert.equal(sent[1].from.ref, id + ':' + item); assert.equal(sent[1].title, 'Tent');
  assert.equal(await d.notes.makeTask(id), null); assert.match(d.notes.lastWhy(), /already a task/);
});

test('send a copy: a separate household copy with ticks and sub-items; the original stays private; Undo removes it', async () => {
  const d = await device(); const r = await d.notes.newList({ title: 'Trip', items: ['Bag', 'Shoes'], color: 'diet' }), id = r.ids.find((x) => d.notes.headOf(x));
  const [a, b] = d.notes.itemsOf(id); await d.notes.indent(id, b.id); await d.notes.tick(id, b.id);
  const s = await d.notes.sendCopy(id); assert.match(s.msg, /Sent a copy/);
  const copy = d.notes.heads().find((h) => h.title === 'Trip' && h.id !== id); assert.equal(copy.space, 'household'); assert.equal(copy.color, 'diet'); assert.equal(d.notes.headOf(id).space, 'me');
  const its = d.notes.itemsOf(copy.id); assert.deepEqual(its.map((x) => [x.t, x.done]), [['Bag', true], ['Shoes', true]]); assert.equal(its[1].parent, its[0].id); assert.notEqual(its[0].id, a.id);
  await s.undo(); assert.equal(d.notes.heads().filter((h) => h.title === 'Trip').length, 1);
  assert.equal(await d.notes.sendCopy(copy.id), null);
});

test('Order and Pinned first decide the order of the widget', async () => {
  const d = await device(); for (const t of ['A', 'B', 'C']) { d.clock.ms += 60000; await d.notes.newList({ title: t }); }
  const a = d.notes.heads().find((h) => h.title === 'A'); await d.notes.setPin(a.id, true);
  const names = (how, pin) => d.notes.ordered(how, pin).map((h) => h.title).join('');
  assert.equal(names('new', true)[0], 'A'); assert.equal(names('new', false), 'CBA'); assert.equal(names('old', false), 'ABC');
});
