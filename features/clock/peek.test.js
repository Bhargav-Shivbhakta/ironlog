globalThis.requestAnimationFrame ??= () => 0;
import test from 'node:test';
import assert from 'node:assert/strict';
import { peek, PEEK_KEY } from './peek.js';
import { memoryKv } from '../../data/sync/kv.js';

const NOW = Date.UTC(2026, 11, 17, 9, 5), body = (t) => `<div class="ck"><b data-live="clock">${t}</b><small>Thu 17 Dec</small></div>`;
const run = async (snap, { today = '2026-12-17' } = {}) => {
  const kv = memoryKv(); if (snap) await kv.set(PEEK_KEY, snap); const defs = []; await peek({ kv, today: () => today, now: () => NOW }, { register: (d) => defs.push(d) }, {});
  return defs[0] || null;
};
const ok = { date: '2026-12-17', zone: 'UTC', use24: true, sizes: { S: { body: body('8:00'), live: false }, M: { body: body('8:00') + '<i data-live="focus">9:00</i>', live: true } } };
test('clock peek: the kept drawing comes back as it was, with only the time made fresh', async () => {
  const d = await run(ok); assert.ok(d); assert.equal(d.type, 'clock'); const r = await d.load('S');
  assert.equal(r.body, body('9:05')); assert.equal(PEEK_KEY.includes('.peek.'), true, 'cleared at sign-out with every peek (core/kv/snapshot.js clearPeeks)');
});
test('clock peek: a drawing with a running timer or focus, another day, a 12-hour clock, a bad zone or nothing kept is left to the full widget', async () => {
  assert.equal((await (await run(ok)).load('M')).body.includes('Opening'), true, 'a size that ticks shows a short wait, then the full widget replaces it');
  assert.equal(await run({ ...ok, date: '2026-12-16' }), null); assert.equal(await run({ ...ok, use24: false }), null); assert.equal(await run({ ...ok, zone: 'Nowhere/Land' }), null); assert.equal(await run(null), null);
  assert.equal(await run(ok, { today: '2026-12-18' }), null);
});
