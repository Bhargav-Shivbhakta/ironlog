// The other person's lists (Switch person) as the real door builds Notes: createHubCore passes partnerCanEdit from the share level (levelOf).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createStore } from '../../data/store/store.js';
import { createPermit, createShareLevels } from '../../data/sharing-levels.js';
import { createNotes } from '../../engines/notes/index.js';
import { createDevStore } from '../integration/dev-store.js';
import { createHubCore } from '../integration/hub-core.js';
import { allowed } from '../view-only.js';

const today = '2026-12-22';
const wait = () => new Promise((r) => setTimeout(r, 20));
async function house(level) {
  const bus = createBus({ strict: false }); let store;
  const levelOf = createShareLevels({ watchShares: (uid, cb, onError) => store.system.watchShares(uid, cb, onError), bus });
  const dev = createDevStore({ bus, permit: createPermit({ me: () => 'alex', partnerOf: () => 'sam', levelOf }), historyEntry: (e) => ({ ...e }) }); store = dev.store;
  const sam = createStore({ backend: dev.backend }); sam.plug({ session: () => ({ uid: 'sam', hid: 'home' }), permit: () => false });
  for (const kind of ['notes', 'lists', 'listItems']) await sam.create('shares', { level }, { id: kind });
  const theirs = createNotes({ store: sam, today: () => today, nowMin: () => 480, me: 'sam', people: () => [{ id: 'sam', name: 'Sam' }, { id: 'alex', name: 'Alex' }], tz: 'UTC', enabled: {} });
  await theirs.load(); await theirs.newList({ title: 'Errands', items: ['Post the parcel'], space: 'me' });
  levelOf('sam', 'lists'); levelOf('sam', 'listItems'); await wait();
  const h = createHubCore({ bus, store, kv: memoryKv(), today: () => today, nowMin: () => 480, hhmm: () => '08:00', levelOf });
  const E = await h.engine('notes'); await E.setSwitchPerson(true);
  const list = (await E.theirLists('sam')).find((x) => x.title === 'Errands');
  return { E, list, item: list.items[0], stored: async () => (await sam.query('listItems')).find((x) => x.id === list.items[0].id) };
}

test('view-only partner (levelOf says view): their list opens, a tick is refused and nothing is written', async () => {
  const x = await house('view');
  assert.equal(x.list.canEdit, false);
  assert.equal(await x.E.theirTick('sam', x.list.id, x.item.id), null);
  assert.match(x.E.lastWhy(), /not change it/);
  assert.equal(!!(await x.stored()).done, false);
});

test('partner who gave edit (levelOf says edit): the tick is saved, and Undo takes it back', async () => {
  const x = await house('edit');
  assert.equal(x.list.canEdit, true);
  const r = await x.E.theirTick('sam', x.list.id, x.item.id);
  assert.equal((await x.stored()).done, true);
  await r.undo(); assert.equal(!!(await x.stored()).done, false);
});

test('on their screen (view only) none of the Notes changes is offered, including giving an item to someone', () => {
  for (const a of ['nt.who|l|i', 'nt.whoset|l|i|sam', 'nt.tick|l|i', 'nt.add|l', 'nt.edit|l|i', 'nt.del|l', 'nt.sheet|x']) assert.equal(allowed('notes', a), a.startsWith('nt.sheet'), a);
});
