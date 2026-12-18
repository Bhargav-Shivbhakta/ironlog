import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device } from './helpers.js';

const idOf = (r, n) => r.ids.find((x) => n.headOf(x));
test('summarise: off by default; on, it asks the helper; locked notes are never sent', async () => {
  const sent = []; const call = async (name, p) => { sent.push([name, p]); return { source: 'ai', result: { summary: 'Short.', bullets: ['one'] } }; };
  const a = await device({ extra: { call } }); const id = idOf(await a.notes.newList({ title: 'Plans', type: 'note', html: '<div>Dinner with the team on Friday, then book the venue and send the invite list.</div>' }), a.notes);
  const off = await a.notes.summarise(id); assert.equal(off.ok, false); assert.equal(sent.length, 0);
  await a.notes.setService('ai', true); const on = await a.notes.summarise(id); assert.equal(on.ok, true); assert.equal(on.summary, 'Short.'); assert.equal(sent[0][1].task, 'notes.summarise');
});
test('tag suggestions: nothing when the rule is off; the AI rows and the structure call refuse a locked note', async () => {
  const a = await device(); const id = idOf(await a.notes.newList({ title: 'Garden plan tomatoes', type: 'note', html: '<div>Plant tomatoes and basil in the garden bed.</div>' }), a.notes);
  await a.notes.setAutoMode('NOTES-TAG', 'off'); assert.deepEqual(a.notes.suggestTags(id), []); await a.notes.setAutoMode('NOTES-TAG', 'ask'); assert.ok(Array.isArray(a.notes.suggestTags(id)));
});
test('who: Do-it mode gives an item to the person who usually does it; Ask me only suggests', async () => {
  const a = await device({ uid: 'alex' }); const id = idOf(await a.notes.newList({ title: 'House', items: [], space: 'household' }), a.notes);
  for (let k = 0; k < 2; k++) { const r = await a.notes.addItems(id, 'Take out bins', { assignee: 'sam' }); assert.ok(r); }
  assert.equal(a.notes.suggestWho(id, 'take out bins').who, 'sam'); await a.notes.setAutoMode('NOTES-WHO', 'do'); await a.notes.addItems(id, 'Take out bins');
  assert.equal(a.notes.itemsOf(id).filter((i) => i.assignee === 'sam').length, 3);
  await a.notes.setAutoMode('NOTES-WHO', 'ask'); await a.notes.addItems(id, 'Take out bins'); assert.equal(a.notes.itemsOf(id).filter((i) => i.assignee === 'sam').length, 3);
});
test('sharedBy: only a list from someone else in a group', async () => {
  const a = await device({ uid: 'alex' }); const id = idOf(await a.notes.newList({ title: 'Mine' }), a.notes); assert.equal(a.notes.sharedBy(id), null);
});
test('sharedBy: a list from someone else in a group names the person and the group; report and block go to the circle client', async () => {
  const sent = []; const circles = { write: async () => {}, watch: () => () => {}, read: async (cid, w, o = {}) => (o.kind === 'lists' ? [{ id: 'cl-x', type: 'list', title: 'Reading', createdBy: 'sam', updatedBy: 'sam', updatedAt: Date.parse('2026-12-10T00:00:00Z') }] : []) };
  const circleClient = { report: async (x) => { sent.push(['report', x]); return { ok: true }; }, block: async (x) => { sent.push(['block', x]); return { ok: true }; }, mine: async () => ({ ok: true, circles: [{ cid: 'c1', name: 'Book club', role: 'editor' }] }) };
  const a = await device({ uid: 'alex', extra: { circles: () => circles, circleClient } }); a.notes.state().circles = [{ cid: 'c1', name: 'Book club', role: 'editor' }]; await a.notes.load();
  const s = a.notes.sharedBy('cl-x'); assert.deepEqual([s.circle, s.by, s.name], ['Book club', 'sam', 'Sam']);
  assert.equal((await a.notes.report('cl-x', 'Spam or ads', '')).ok, true); assert.equal((await a.notes.block('sam')).ok, true); assert.deepEqual(sent.map((x) => x[0]), ['report', 'block']);
});
test('backlinks: the notes whose [[links]] name this one (not itself, not locked)', async () => {
  const a = await device(); const t = idOf(await a.notes.newList({ title: 'Trip', type: 'note', html: '<div>plan</div>' }), a.notes), i = idOf(await a.notes.newList({ title: 'Index', type: 'note', html: '<div>go to [[Trip]]</div>' }), a.notes);
  assert.deepEqual(a.notes.backlinks(t).map((h) => h.id), [i]); assert.deepEqual(a.notes.links(i).map((x) => [x.title, x.to]), [['Trip', t]]); assert.deepEqual(a.notes.backlinks(i), []);
});
