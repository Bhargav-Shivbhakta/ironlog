// A8 for Water's poke: nothing is sent during the 5 s grace, Undo cancels it, hiding or closing the page sends every waiting poke at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPokeQueue, GRACE_MS } from './poke-later.js';

const target = () => { const h = {}; return { addEventListener: (k, f) => { (h[k] = h[k] || []).push(f); }, fire: (k) => (h[k] || []).forEach((f) => f()), visibilityState: 'visible' }; };
test('sent after the grace, not before; Undo in the grace sends nothing', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const sent = [];
  const q = createPokeQueue({ send: async (u) => { sent.push(u); return { ok: true }; }, win: null, doc: null });
  const a = q.poke('sam'); t.mock.timers.tick(GRACE_MS - 1); assert.deepEqual(sent, []); t.mock.timers.tick(1); assert.deepEqual(await a.sent, { ok: true }); assert.deepEqual(sent, ['sam']);
  assert.equal(a.undo(), false);                                                     // too late to take back
  const b = q.poke('kim'); assert.equal(b.undo(), true); t.mock.timers.tick(GRACE_MS * 2); assert.deepEqual(await b.sent, { ok: false, undone: true }); assert.deepEqual(sent, ['sam']);
});
test('closing or hiding the page sends every waiting poke at once; a failed send says so', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const sent = [], win = target(), doc = target();
  const q = createPokeQueue({ send: async (u, c) => { sent.push(u + ':' + c); if (u === 'x') throw new Error('down'); return { ok: true }; }, win, doc });
  const a = q.poke('sam', 'g1'), b = q.poke('kim'); win.fire('pagehide'); assert.deepEqual(sent, ['sam:g1', 'kim:null']); assert.equal(q.waiting(), 0); assert.equal((await a.sent).ok, true); await b.sent;
  const c = q.poke('x'); doc.visibilityState = 'hidden'; doc.fire('visibilitychange'); assert.equal((await c.sent).ok, false);
  t.mock.timers.tick(GRACE_MS); assert.equal(sent.length, 3);                        // never sent twice
});
