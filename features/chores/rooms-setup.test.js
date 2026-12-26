// Launch A7 (2026-12-26): "Set up your rooms" on first use said "Nothing new" on every room, showed "Whole home" ticked with nothing in it, and the
// button said "Nothing to add". Now: no line under an unticked room, Whole home only when it brings chores (or a room is ticked), and the button
// says the one next step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './sheets2.js';

const lib = { rooms: [{ id: 'kitchen', label: 'Kitchen' }, { id: 'bathroom', label: 'Bathroom' }, { id: 'home', label: 'Whole home', always: true }], flags: [], levels: [['normal', 'Normal']] };
const m = { people: () => ['me'], me: () => 'me', name: () => 'You', real: () => 'me', idx: () => 0 };
const D = (rooms, groups) => ({ lib, setup: { rooms: new Set(rooms), flags: new Set(), level: 'normal', pv: { groups, count: groups.reduce((n, g) => n + g.chores.length, 0), minutes: 30, perPerson: {} } } });
const ch = (n) => Array.from({ length: n }, (_, i) => ({ name: 'C' + i, assignedTo: ['me'], estimatedMinutes: 5, frequency: 'weekly', freq: 'weekly' }));
test('nothing ticked, nothing to add: no "Nothing new" lines, no lone Whole home, and the button says Tick a room first', () => {
  const s = setup(m, D([], [])); assert.doesNotMatch(s.b, /Nothing new/); assert.doesNotMatch(s.b, /Whole home/); assert.match(s.f, />Tick a room first</); assert.match(s.f, /disabled/);
});
test('Whole home with chores of its own shows them; a ticked room shows its count', () => {
  const s = setup(m, D(['kitchen'], [{ room: 'kitchen', label: 'Kitchen', chores: ch(11) }, { room: 'home', label: 'Whole home', chores: ch(3) }]));
  assert.match(s.b, /Kitchen<\/span><small>11 chores/); assert.match(s.b, /Whole home<\/span><small>3 chores/); assert.match(s.b, /Bathroom<\/span><\/span>/, 'no line under an unticked room'); assert.match(s.f, /Add 14 chores/);
  const t = setup(m, D(['kitchen'], [])); assert.match(t.b, /Kitchen<\/span><small>Nothing new/); assert.match(t.f, />Nothing to add</);
});
