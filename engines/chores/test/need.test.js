// Due when the room needs it (rating 2026-12-23, Chores gap 4: Tody, Sweepy): a chore set to dueBy 'room' comes due the day its room's meter falls to "Due".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needDates, roomLevel } from '../need.js';
import { stateFrom, rowMaker } from '../board.js';
import { freqLabel, nextDueFor } from '../rules.js';

const T = '2026-12-17';
const ch = (id, o) => ({ id, name: id, room: 'Kitchen', freqType: 'everyNDays', freqDays: 4, estimatedMinutes: 10, assignedTo: ['me'], ...o });
test('the date: the first day the room falls under half; late from the day it fell; never before the day after it was done', () => {
  const k = [ch('wipe', { dueBy: 'room', lastCompleted: '2026-12-16' }), ch('mop', { freqDays: 8, lastCompleted: '2026-12-15' })];
  // wipe: 1 - age/8, mop: 1 - age/16; equal weights -> level(d) = 1 - (a1/8 + a2/16)/2 < 0.5 when a1/8 + a2/16 > 1
  assert.equal(needDates(k, T).get('wipe'), '2026-12-22'); assert.ok(roomLevel(k, '2026-12-22') < 0.5 && roomLevel(k, '2026-12-21') >= 0.5);
  const late = [ch('wipe', { dueBy: 'room', lastCompleted: '2026-12-05' })]; assert.equal(needDates(late, T).get('wipe'), '2026-12-10', 'it fell under half the day after its 4 days were up');
  const fresh = [ch('wipe', { dueBy: 'room', lastCompleted: T }), ch('mop', { lastCompleted: '2026-11-01' })]; assert.equal(needDates(fresh, T).get('wipe'), '2026-12-18', 'done today: not before tomorrow, however dirty the rest of the room is');
  assert.equal(needDates([ch('x', {})], T).size, 0, 'a chore on its schedule is left alone');
});
test('on the board: the status and the label follow the room; the other chores keep their own dates', () => {
  const rows = [ch('wipe', { dueBy: 'room', lastCompleted: '2026-12-05' }), ch('mop', { lastCompleted: '2026-12-15' })];
  const S = stateFrom({ rows, history: [], h: {}, my: {}, syncOf: () => ({}), today: T }), row = rowMaker(S, { today: T, nowHM: '09:00' });
  const w = S.chores.find((c) => c.id === 'wipe'), m = S.chores.find((c) => c.id === 'mop');
  assert.equal(nextDueFor(w, T), '2026-12-16', 'the kitchen fell under half yesterday (the mop was fresh until then)'); assert.equal(row(w).status, 'overdue'); assert.equal(nextDueFor(m, T), '2026-12-19', 'mop keeps every 4 days');
  assert.equal(freqLabel(w), 'Every 4 days · when the room needs it'); assert.equal(freqLabel(m), 'Every 4 days');
  assert.equal(nextDueFor({ ...w }, T), '2026-12-09', 'a copy without the worked-out date falls back to its schedule (4 days after it was done)');
});
