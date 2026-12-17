import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTOMATIONS, IDS, modeOf, stockPlan, tripsToPack, suggestAssignee, upNextItems, newLines } from '../automations.js';

test('every automation has a plain name, what it does, a default mode, and one Undo (or says none is needed)', () => { assert.equal(IDS.length, 8); for (const id of IDS) { const a = AUTOMATIONS[id]; assert.ok(a.name && a.does && ['do', 'ask', 'show'].includes(a.mode) && a.app); assert.ok(a.undo === null || a.undo.length > 3); } });
test('mode: the person\'s choice wins, a wrong value falls back to the default, "show" rules only switch on and off', () => { assert.equal(modeOf({}, 'NOTES-TAG'), 'ask'); assert.equal(modeOf({ auto: { 'NOTES-TAG': 'do' } }, 'NOTES-TAG'), 'do'); assert.equal(modeOf({ auto: { 'NOTES-TAG': 'zzz' } }, 'NOTES-TAG'), 'ask'); assert.equal(modeOf({ auto: { 'NOTES-UPNEXT': 'off' } }, 'NOTES-UPNEXT'), 'off'); assert.equal(modeOf({ auto: { 'NOTES-UPNEXT': 'do' } }, 'NOTES-UPNEXT'), 'show'); });
test('stock: only ticked leaf items of a shopping list that are not in stock yet; not for locked, archived or other lists', () => {
  const items = [{ id: 'a', t: 'Milk', done: true }, { id: 'b', t: 'Eggs', done: true, stocked: true }, { id: 'c', t: 'Rice', done: false }, { id: 'd', t: 'Fruit', done: true }, { id: 'e', t: 'Apple', done: true, parent: 'd' }];
  assert.deepEqual(stockPlan({ shopping: true }, items).lines.map((l) => l.name), ['Milk', 'Apple']); assert.equal(stockPlan({ shopping: true }, items).text, 'Put away 2 items'); assert.equal(stockPlan({ shopping: false }, items), null); assert.equal(stockPlan({ shopping: true, locked: true }, items), null); assert.equal(stockPlan({ shopping: true }, items.map((i) => ({ ...i, stocked: true }))), null);
});
test('trip: a packing list is proposed 3 days before, once, with the Calendar\'s own starter items; reminder day before', () => {
  const ev = { id: 'e1', title: 'Beach trip', kind: 'trip', start: { date: '2026-12-19' }, end: { date: '2026-12-23' } }, other = { id: 'e2', title: 'Dentist', start: { date: '2026-12-19' } };
  const r = tripsToPack([ev, other], [], '2026-12-17'); assert.equal(r.length, 1); assert.equal(r[0].title, 'Pack for Beach trip'); assert.ok(r[0].items.includes('Swimwear')); assert.equal(r[0].due, '2026-12-18'); assert.equal(tripsToPack([ev], [{ from: { app: 'calendar', ref: 'e1' } }], '2026-12-17').length, 0); assert.equal(tripsToPack([ev], [], '2026-12-10').length, 0); assert.equal(tripsToPack([ev], [], '2026-12-20').length, 0);
});
test('who usually does it: two or more times, a clear winner, only known people', () => {
  const its = [{ t: 'Take out bins', assignee: 'sam' }, { t: 'take out bins', assignee: 'sam' }, { t: 'Take out bins', assignee: 'alex' }, { t: 'Water plants', assignee: 'alex' }];
  assert.deepEqual(suggestAssignee('Take out bins', its, { people: ['alex', 'sam'], me: 'alex' }), { who: 'sam', n: 2, isMe: false }); assert.equal(suggestAssignee('Water plants', its, { people: ['alex', 'sam'], me: 'alex' }), null); assert.equal(suggestAssignee('Take out bins', its, { people: ['alex'], me: 'alex' }), null); assert.equal(suggestAssignee('', its, { people: ['sam'], me: 'x' }), null);
});
test('Up next: my open assigned items in lists due by tomorrow or undated, soonest first, capped', () => {
  const heads = [{ id: 'l1', type: 'list', title: 'Packing', due: '2026-12-18' }, { id: 'l2', type: 'list', title: 'Later', due: '2027-01-30' }, { id: 'l3', type: 'list', title: 'House' }, { id: 'l4', type: 'note', title: 'N' }, { id: 'l5', type: 'list', title: 'Gone', archived: true }], by = { l1: [{ id: 'a', t: 'Charger', assignee: 'alex' }, { id: 'b', t: 'Book', assignee: 'sam' }, { id: 'c', t: 'Done', assignee: 'alex', done: true }], l2: [{ id: 'd', t: 'Far', assignee: 'alex' }], l3: [{ id: 'e', t: 'Bins', assignee: 'alex' }], l5: [{ id: 'f', t: 'x', assignee: 'alex' }] };
  const r = upNextItems(heads, (id) => by[id] || [], { me: 'alex', today: '2026-12-17' }); assert.deepEqual(r.map((x) => x.title), ['Charger', 'Bins']); assert.equal(r[0].sub, 'Packing · due 2026-12-18'); assert.equal(upNextItems(heads, (id) => by[id] || [], { me: 'alex', today: '2026-12-17', cap: 1 }).length, 1);
});
test('lines from a recipe or a chore list: new ones only, no repeats, case-blind', () => { assert.deepEqual(newLines(['Rice', 'rice', 'Onions ', 'MILK', ''], [{ t: 'milk' }]), ['Rice', 'Onions']); });
