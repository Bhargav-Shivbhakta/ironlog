// A9 (R-9): the partner's own events are offered for change only when the partner gave edit. Found by a deliberate break (2026-12-22): no test bit on mayChange.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCalendar } from '../engine.js';

const make = (edit) => createCalendar({ store: {}, bus: null, today: () => '2026-12-22', me: 'alex', partnerId: 'sam', people: [], mayEditPartner: () => edit });

test('view-only partner: their events cannot be changed, mine and shared ones can', () => {
  const E = make(false);
  assert.equal(E.canEditPartner(), false);
  assert.equal(E.mayChange({ id: 'a', owner: 'sam' }), false);
  assert.equal(E.mayChange({ id: 'b', owner: 'alex' }), true);
  assert.equal(E.mayChange({ id: 'c' }), true);
});

test('partner with edit: their events can be changed', () => {
  const E = make(true);
  assert.equal(E.canEditPartner(), true);
  assert.equal(E.mayChange({ id: 'a', owner: 'sam' }), true);
});
