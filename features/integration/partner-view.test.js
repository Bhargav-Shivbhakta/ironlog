// R-9: the partner is view-only until they give edit. With the share levels the real door uses, no screen offers a change to their records.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createStore } from '../../data/store/store.js';
import { createPermit, createShareLevels } from '../../data/sharing-levels.js';
import { createDevStore } from './dev-store.js';
import { createHubCore } from './hub-core.js';
import { slots } from '../diet/meals-app.js';
import { viewOf } from '../calendar/model.js';
import { item, edit, newDraft } from '../calendar/sheets.js';

const today = '2026-12-22';
const tick = () => new Promise((r) => setTimeout(r, 20));
async function house(level) {
  const bus = createBus({ strict: false }); let store;
  const levelOf = createShareLevels({ watchShares: (uid, cb, onError) => store.system.watchShares(uid, cb, onError), bus });
  const dev = createDevStore({ bus, permit: createPermit({ me: () => 'alex', partnerOf: () => 'sam', levelOf }), historyEntry: (e) => ({ ...e }) }); store = dev.store;
  const sam = createStore({ backend: dev.backend }); sam.plug({ session: () => ({ uid: 'sam', hid: 'home' }), permit: () => false });
  for (const kind of ['events', 'meals']) await sam.create('shares', { level }, { id: kind });
  const theirs = await sam.create('events', { title: 'Sam dentist', kind: 'event', allDay: false, start: { date: today, time: '10:00' }, end: { date: today, time: '11:00' } });
  levelOf('sam', 'events'); await tick();
  const h = createHubCore({ bus, store, kv: memoryKv(), today: () => today, nowMin: () => 480, hhmm: () => '08:00', levelOf });
  const diet = await h.engine('diet'), E = await h.engine('calendar'); await E.load(); await E.ready();
  const V = await viewOf(E, { sel: today });
  const app = { slot: null, who: '', house: [] }; for (const id of diet.household()) app.house.push({ id, name: 'Sam', canEdit: await diet.meals.canEdit(id) });
  const meals = slots({ S: { meals: [], recipes: [] }, slotList: [] }, { app }).b;
  const it = V.all.find((x) => x.ref === theirs.id); assert.ok(it, 'their event is still shown');
  return { h, diet, E, id: theirs.id, meals, sheet: item(V, { id: it.id }), add: edit(V, { draft: newDraft(V) }).b };
}

test('view-only partner: Diet offers no "Whose meals" and Calendar no edit of their events', async () => {
  const x = await house('view');
  assert.equal(await x.diet.meals.canEdit('sam'), false);
  assert.doesNotMatch(x.meals, /Whose meals|a\.who\|sam/);
  assert.equal(x.E.canEditPartner(), false);
  assert.doesNotMatch(x.sheet.f + x.sheet.b, /cal\.(edit|del|move)\||cal\.sheet\|(invite|cancel)\|/);
  assert.doesNotMatch(x.add, /cal\.f\.set\|whose\|partner/);
  assert.equal((await x.E.update(x.id, { title: 'Changed' })).error, 'denied', 'and the store refuses a write anyway');
});
test('edit given per app: the same screens offer it', async () => {
  const x = await house('edit');
  assert.match(x.meals, /Whose meals/);
  assert.match(x.sheet.f, /cal\.edit\|/); assert.match(x.sheet.f, /cal\.del\|/);
  assert.match(x.add, /cal\.f\.set\|whose\|partner/);
  assert.equal((await x.E.update(x.id, { title: 'Changed' })).ok, true);
});
test('the default is view, and the door passes the household levels on', async () => {
  const h = createHubCore({ bus: createBus({ strict: false }), store: {}, kv: memoryKv(), today: () => today });
  assert.equal(h.mayEdit('sam', 'events'), false); assert.equal(h.mayEdit('alex', 'events'), true);
  const fs = await import('node:fs'); assert.match(fs.readFileSync(new URL('../../doors/door.js', import.meta.url), 'utf8'), /levelOf: bk\.levelOf/);
});
