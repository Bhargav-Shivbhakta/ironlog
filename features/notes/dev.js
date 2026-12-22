// The dev build of the Notes engine: the memory store, made-up people and lists, made-up ports and a pretend server. Real data uses the real store (register.js).
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createNotes } from '../../engines/notes/index.js';
import { addDays } from '../../engines/notes/dates.js';
import { PEOPLE, LISTS, longen, manyItems } from './sample.js';

export async function createDevNotes({ bus, today, nowMin, long = false, many = false, empty = false, keys = null, partnerEdit = false, years = 0 }) {
  const server = createMemoryServer({}), backend = createMemoryBackend({ server }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'dev' + ++n + Math.random().toString(36).slice(2, 5) });
  // Alex sees Sam's lists (view; edit with ?partneredit=1), as a household partner does
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: (action, kind, owner) => owner === 'sam' && (kind === 'lists' || kind === 'listItems') && (action === 'read' || partnerEdit), historyEntry: (e) => ({ ...e }) });
  const k = keys || {}, call = async (name, p) => { await new Promise((r) => setTimeout(r, 30));
    if (name === 'aiRun' && k.ai) return { source: 'ai', result: p.task === 'notes.readImage' ? { kind: 'list', title: 'From a photo', items: [{ t: 'Eggs' }, { t: 'Rice' }, { t: 'Tea' }], confidence: 0.9 } : p.task === 'notes.summarise' ? { summary: 'Two things to do before Friday.', bullets: ['Book the venue', 'Send the invite list'] } : p.task === 'notes.structure' ? { title: 'Friday plan', items: [{ t: 'Book the venue' }, { t: 'Send the invite list' }], tags: ['plans'] } : { assign: [] } };
    if (name === 'adapters.storage.upload' && k.storage) return { path: 'files/' + (p.name || 'f') }; if (name === 'adapters.storage.get' && k.storage) return { url: 'about:blank' }; if (name === 'push.schedule' && k.push) return { scheduled: p.reminders.length };
    const e = new Error('off'); e.code = 'feature.off'; throw e; };
  const ports = { todo: { add: async ({ title }) => ({ id: 'task-' + title, undo: async () => {} }) }, grocery: { stockIn: async (lines) => ({ undo: async () => { void lines; } }) }, schedule: { addBlock: async () => ({ undo: async () => {} }) }, diet: { recipes: async () => [{ id: 'r1', name: 'Lemon rice' }], recipeLines: async () => ['Rice', 'Chicken thighs', 'Spinach'] },
    calendar: { trips: async () => [{ id: 'ev-coast', kind: 'trip', title: 'Trip to the coast', start: { date: addDays(today(), 9) }, end: { date: addDays(today(), 11) } }] } };
  const people = [{ uid: 'alex', name: 'Alex', role: 'owner' }, { uid: 'sam', name: 'Sam', role: 'editor' }], ok = async (x = {}) => ({ ok: true, ...x });
  const log = (x) => (globalThis.__circleCalls ||= []).push(x);      // what the made-up server was asked (the browser Undo test reads it)
  const circleClient = k.circles ? { mine: () => ok({ circles: [{ cid: 'c1', app: 'notes', name: 'Flat mates', role: 'owner' }] }), invite: () => ok({ code: 'ABCDE12345' }), preview: () => ok({ name: 'Flat mates', inviter: 'Sam', role: 'editor' }), accept: () => { log('accept'); return ok({ cid: 'c3' }); }, close: ({ cid }) => { log('close ' + cid); return ok(); }, role: ({ uid, role }) => { people.find((p) => p.uid === uid).role = role; return ok(); }, remove: ({ uid }) => { people.splice(people.findIndex((p) => p.uid === uid), 1); return ok(); }, create: () => { log('create'); return ok({ cid: 'c2' }); }, leave: ({ cid }) => { log('leave ' + cid); return ok(); } } : null;

  const engine = createNotes({ store, bus, today, nowMin, nowMs: (() => { let n = 0; return () => Date.parse(today() + 'T09:40:00Z') + ++n; })(), me: 'alex', people: () => PEOPLE, ports, call, tz: 'UTC', iter: 1000, enabled: {}, circleClient, circleMembers: async () => people.map((p) => ({ ...p })), partnerCanEdit: () => partnerEdit });
  if (years) await seedYears(store, years);
  await engine.load(); engine.store = store;
  if (!empty && !years) {
    for (const [i, [title0, kind, o]] of LISTS.entries()) {
      const title = long ? longen(title0, i) : title0, items = many && i === 0 ? manyItems(many > 1 ? many : 120).map(([t]) => ({ t })) : (o.items || []).map(([t, d, p, a]) => ({ t: long ? longen(t, i) : t, done: !!d, parent: p != null ? p : null, a }));
      const r = await engine.newList({ title, type: kind === 'note' ? 'note' : 'list', html: o.html, space: o.space, shopping: o.shopping, items: items.map((x) => ({ t: x.t })), due: o.due != null ? addDays(today(), o.due) : null, remind: o.remind, color: o.color, tags: o.tags, reset: o.reset }), id = r.ids.find((x) => engine.headOf(x));
      const its = engine.itemsOf(id); for (const [j, x] of items.entries()) { if (x.parent != null && its[x.parent]) await engine.indent(id, its[j].id); if (x.a && o.space !== 'me') await engine.assign(id, its[j].id, x.a); }
      for (const [j, x] of items.entries()) if (x.done) await engine.tick(id, engine.itemsOf(id)[j].id);
      if (o.pin) await engine.setPin(id, true); if (o.archived) await engine.archive(id, true); if (o.deleted) await engine.remove(id);
    }
    const first = engine.ordered('edit')[0]; if (first && !long) void first;
  }
  if (!empty && !years) { // one private list of Sam's, for Switch person
    const theirs = createStore({ backend: createMemoryBackend({ server }), ids: () => 'sam' + ++n }); theirs.plug({ session: () => ({ uid: 'sam', hid: 'home' }), permit: () => false });
    const sam = createNotes({ store: theirs, today, nowMin, me: 'sam', people: () => PEOPLE, tz: 'UTC', iter: 1000, enabled: {} }); await sam.load(); await sam.newList({ title: 'Sam’s errands', items: ['Post the parcel', 'Call the dentist'], space: 'me' });
  }
  return { engine, store, call, server };
}
// Speed test data (?years=5): per year 60 lists of 25 items and 60 notes, written straight to the store (all made up)
async function seedYears(store, years) {
  const words = ['milk', 'rice', 'ticket', 'garden', 'paint', 'battery', 'charger', 'soap', 'lentils', 'oranges', 'parcel', 'ladder'], w = (i) => words[i % words.length];
  for (let n = 0; n < years * 120; n++) {
    const note = n % 2 === 1, id = 'y' + n;
    await store.create('lists', note ? { type: 'note', title: 'Note ' + n + ' about ' + w(n), html: Array.from({ length: 12 }, (_, i) => '<div>Line ' + i + ': ' + w(n + i) + ' and ' + w(n + i + 3) + '</div>').join(''), order: n, tags: [w(n)] } : { type: 'list', title: 'List ' + n + ' ' + w(n), order: n }, { id });
    if (!note) for (let i = 0; i < 25; i++) await store.create('listItems', { type: 'item', listId: id, t: w(n + i) + ' ' + i, done: i % 3 === 0, order: i * 1000 }, { id: id + 'i' + i });
  }
}
