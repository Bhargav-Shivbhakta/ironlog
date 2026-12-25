// LAUNCH A8 (2026-12-25): a reminder record is written only when it changed. Every app syncs its whole day again after each change; an unchanged
// reminder written again made one Chores tap 24 writes. The last written record is kept on the device, so a reload does not write again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { channelsFor } from './notify-host.js';
import * as N from '../../engines/notify/index.js';
import { memoryKv } from '../../data/sync/kv.js';

const hub = (kv = memoryKv()) => { const w = []; return { w, kv, me: () => 'u1', tz: 'UTC', store: { create: async (k, r, o) => { w.push(['create', o.id, r.title]); return { id: o.id }; }, update: async (ref, f) => { w.push(['update', ref.id, f.state]); } } }; };
const msg = (id, title, at = 1e12) => ({ id, fireAt: at, title, body: '', actions: [], items: [], bundle: false, urgent: false, tag: 'x' });
test('the same reminder twice is one write; a change, a cancel and a new time each write once', async () => {
  const h = hub(), d = N.createDelivery(channelsFor(h, N));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 24; k++) await d.schedule(msg('r' + k, 'Chore ' + k));
  assert.equal(h.w.length, 24, '24 reminders, three syncs: 24 writes');
  await d.schedule(msg('r1', 'Chore 1, later', 2e12)); await d.cancel('r2'); await d.cancel('r2'); await d.schedule(msg('r2', 'Chore 2'));
  assert.deepEqual(h.w.slice(24), [['create', 'r1', 'Chore 1, later'], ['update', 'r2', 'cancelled'], ['create', 'r2', 'Chore 2']]);
});
test('after a reload on the same device nothing unchanged is written again', async () => {
  const kv = memoryKv(), a = hub(kv), d1 = N.createDelivery(channelsFor(a, N)); await d1.schedule(msg('r1', 'Bins'));
  await new Promise((r) => setTimeout(r, 400));                                            // kept (debounced)
  const b = hub(kv), d2 = N.createDelivery(channelsFor(b, N)); await d2.schedule(msg('r1', 'Bins')); await d2.schedule(msg('r9', 'New'));
  assert.deepEqual(b.w, [['create', 'r9', 'New']]);
});
