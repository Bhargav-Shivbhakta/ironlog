// Photo proof (rating gap 6): kept on the pledge with Undo; in the partner's record only for an agreed referee who was allowed to see it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareRecord, proofFor } from '../share.js';
import { device, mk } from './helpers.js';

const IMG = 'data:image/jpeg;base64,AAAA';
test('the engine keeps one photo a day, refuses big or other kinds, removes it, and Undo brings it back', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } }), e = d.engine; await e.load(); const a = await e.add(mk());
  const r = await e.proof(a.id, '2026-12-14', IMG); assert.equal(e.raw(a.id).proofs['2026-12-14'], IMG);
  assert.equal((await e.proof(a.id, '2026-12-14', 'data:image/png;base64,AA')).error, 'too-big'); assert.equal((await e.proof(a.id, '2026-12-14', 'data:image/jpeg;base64,' + 'A'.repeat(70000))).error, 'too-big');
  const rm = await e.proof(a.id, '2026-12-14', null); assert.equal((e.raw(a.id).proofs || {})['2026-12-14'], undefined); await rm.undo(); assert.equal(e.raw(a.id).proofs['2026-12-14'], IMG); await r.undo();
});
test('the partner record carries the newest photo of the last 7 days only for an agreed referee with proofShare on', () => {
  const base = { id: 'p', title: 'Run', kind: 'own', days: [0, 1, 2, 3, 4, 5, 6], start: '2026-12-01', length: 30, misses: 2, log: {}, proofs: { '2026-12-05': IMG, '2026-12-12': IMG + 'B', '2026-12-13': IMG + 'C' } };
  const ref = { uid: 'bo', role: 'referee', state: 'agreed' };
  assert.deepEqual(shareRecord({ ...base, supporter: ref, proofShare: true }, '2026-12-14').proof, { date: '2026-12-13', img: IMG + 'C' });
  assert.equal(shareRecord({ ...base, supporter: ref }, '2026-12-14').proof, null);                                   // off by default
  assert.equal(shareRecord({ ...base, supporter: { ...ref, role: 'supporter' }, proofShare: true }, '2026-12-14').proof, null);
  assert.equal(shareRecord({ ...base, supporter: { ...ref, state: 'asked' }, proofShare: true }, '2026-12-14').proof, null);
  assert.equal(proofFor({ ...base, supporter: ref, proofShare: true, proofs: { '2026-12-01': IMG } }, '2026-12-14'), null);   // older than 7 days
  assert.ok(!('proofs' in shareRecord({ ...base, supporter: ref, proofShare: true }, '2026-12-14')));
});
