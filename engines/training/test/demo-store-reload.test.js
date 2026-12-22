// The cause of "a set logged offline is gone after a reload" (training-launch.js offline, LAUNCH A11): every door is the dev demo until it is released
// (app/config.js RELEASED = []), and the demo's store is features/integration/dev-store.js, a memory server per page. A reload is a new page, so a new,
// empty memory server: the set is gone whether the device was online or offline. The release store keeps it (IndexedDB cache): proved in a browser
// against the Firestore emulator by tools/test/training-offline-real.js, and in node by offline-sync.emulator.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDevStore } from '../../../features/integration/dev-store.js';
import { createTraining } from '../engine.js';

const T = '2026-12-22', bus = { on: () => () => {}, emit: () => {}, idle: async () => {} };
const page = () => createTraining({ store: createDevStore({ bus, permit: () => true, historyEntry: (e) => ({ ...e }) }).store, bus, today: () => T });
const sets = (w) => (w && w.exercises && w.exercises[0] ? w.exercises[0].sets.length : 0);
const SET = { date: T, day: 'Tuesday', exercises: [{ id: 'bp', name: 'Bench press', sets: [{ weight: 62.5, reps: 7, type: 'working' }] }] };

test('the dev demo store: a set is there on the same page, and gone on the next page (any reload, online or offline)', async () => {
  const first = page(); await first.saveWorkout(SET);
  assert.equal(sets(await first.workout(T, 'regular', 'Tuesday')), 1, 'same page: the set reads back');
  assert.equal(sets(await page().workout(T, 'regular', 'Tuesday')), 0, 'after a reload: a new memory store, no set (the demo is not the release store)');
});
