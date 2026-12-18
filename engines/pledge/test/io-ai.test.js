import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, mk } from './helpers.js';
import { calc } from '../core.js';
import * as IO from '../portio.js';
import { MESSAGES, createAiClient, createPhotoStore, ask, fail, codeOf, INLINE_MAX } from '../adapters.js';
import { TEMPLATES, suggestSource, rewriteVague, fromGoals, isMeasurable } from '../templates.js';
import { stats, recap, insightInput, headline } from '../stats.js';

const OLD = { version: 3, pledges: [
  { id: 'a1', owner: 'Ann', title: 'Read 20 minutes', kind: 'own', days: [0, 1, 2, 3, 4, 5, 6], mode: 'days', length: 14, start: '2026-12-01', misses: 2, log: { '2026-12-01': 1, '2026-12-02': 1, '2026-12-04': 1 }, prize: { name: 'Book' } },
  { id: 'b2', owner: 'bo', title: 'Walk 8000 steps', kind: 'linked', src: { type: 'steps', min: 8000 }, days: [1, 2, 3], mode: 'days', length: 21, start: '2026-12-02', misses: 0, log: { '2026-12-02': 1 } },
  { id: 'c3', owner: 'Zed', title: 'Not on this home', kind: 'own', start: '2026-12-02', log: {} }, { id: 'bad' }] };
test('migration: the old whole-state document becomes one record per pledge, same maths, others left alone', async () => {
  const d = device(), e = d.engine; await e.load(); const r = await e.migrateOld(JSON.stringify({ json: JSON.stringify(OLD) }));
  assert.equal(r.moved, 1); assert.equal(r.forOthers, 1); assert.deepEqual(r.unmatched, ['Zed']); assert.equal(r.skipped, 1);
  const p = e.list()[0]; assert.deepEqual(calc(p, '2026-12-14'), calc(IO.toLive(IO.fromLive(OLD.pledges[0]), 'x', 'a1'), '2026-12-14')); assert.equal(Object.keys(p.log).length, 3);
  await r.undo(); assert.equal(e.list().length, 0);
});
test('fromLive/toLive round trip keeps every field the maths reads', () => { for (const p of OLD.pledges.slice(0, 2)) { const q = IO.toLive(IO.fromLive(p), 'o', p.id); for (const k of ['days', 'mode', 'length', 'start', 'misses', 'log']) assert.deepEqual(q[k], p[k] ?? q[k]); assert.deepEqual(calc(q, '2026-12-14'), calc(p, '2026-12-14')); } });
test('export, then restore on a fresh device: same pledges and ticks; restore twice adds nothing; CSV has a row each', async () => {
  const a = device(); await a.engine.load(); const x = await a.engine.add(mk({ title: 'Stretch, "daily"' })); await a.engine.tick(x.id); await a.engine.tick(x.id, '2026-12-13');
  const json = await a.engine.exportJson(), csv = await a.engine.exportCsv(); assert.equal(csv.split('\n').length, 2); assert.match(csv, /"Stretch, ""daily"""/);
  const b = device(); await b.engine.load(); const r = await b.engine.restore(json); assert.equal(r.created, 1); assert.deepEqual(Object.keys(b.engine.list()[0].log).sort(), ['2026-12-13', '2026-12-14']);
  const r2 = await b.engine.restore(json); assert.equal(r2.created, 0); assert.equal(b.engine.list().length, 1); await r.undo?.();
  for (const bad of ['', 'nope', '{"pledges":[{"title":1}]}', '[]']) { const z = await b.engine.restore(bad); assert.equal(z.error, 'empty'); assert.ok(z.message); }
});
test('restore never loses ticks already there', async () => { const d = device(); await d.engine.load(); const x = await d.engine.add(mk()); await d.engine.tick(x.id); const file = JSON.stringify({ app: 'pledge', format: 4, pledges: [{ ...d.engine.raw(x.id), log: { '2026-12-10': 1 } }] }); const r = await d.engine.restore(file); assert.equal(r.merged, 1); assert.equal(Object.keys(d.engine.raw(x.id).log).length, 2); });

test('AI client: every state has a plain message and the rules answer still works', async () => {
  const codes = { 'unauthenticated': 'unauthenticated', 'functions/unavailable': 'upstream', 'resource-exhausted': 'rate-limit', 'failed-precondition': 'no-key', 'network-request-failed': 'offline', 'deadline-exceeded': 'timeout', 'weird': 'unknown' };
  for (const [c, want] of Object.entries(codes)) { assert.equal(codeOf({ code: c }), want); const f = fail(want); assert.ok(f.message && f.message.length < 90 && MESSAGES[want]); }
  const off = createAiClient({ call: async () => { throw new Error('must not be called'); }, enabled: () => false });
  assert.equal((await off.suggestSource('Floss teeth')).src, null); assert.equal((await off.suggestSource('Floss teeth')).code, 'off'); assert.equal((await off.suggestSource('Walk 8000 steps')).src.type, 'steps', 'the keyword table needs no AI');
  for (const [code, want] of [['unauthenticated', 'unauthenticated'], ['failed-precondition', 'no-key'], ['resource-exhausted', 'rate-limit']]) { const c = createAiClient({ call: async () => { throw { code }; }, retries: 0 }); const r = await c.rewrite('Be healthier'); assert.equal(r.ok, true, 'rules rewrite first'); const s = await c.suggestSource('Zorb the fleem'); assert.equal(s.code, want); assert.ok(s.message); }
  const slow = createAiClient({ call: () => new Promise(() => {}), timeoutMs: 20, retries: 0 }); assert.equal((await slow.recap({ kept: 5 })).code, 'timeout');
  let n = 0; const flaky = createAiClient({ call: async () => { if (++n === 1) throw { code: 'internal' }; return { source: 'ai', result: { text: 'You kept most days.' } }; }, retries: 1 }); assert.equal((await flaky.recap({ kept: 5 })).text, 'You kept most days.');
  const junk = createAiClient({ call: async () => ({ source: 'ai', result: { text: 'x'.repeat(500) } }) }); assert.equal((await junk.recap({})).text, null, 'a bad answer is ignored');
  const good = createAiClient({ call: async () => ({ source: 'ai', result: { src: { type: 'sleep', hours: 7 } } }) }); assert.equal((await good.suggestSource('Zorb the fleem')).src.type, 'sleep');
  assert.equal((await createAiClient({}).suggestSource('Zorb the fleem')).code, 'unavailable');
});
test('photo store: Storage when there is a key, small inline when not, too-big refused plainly, bad file refused', async () => {
  const put = [], st = { put: async (p, d) => { put.push(p); return 'https://files.example/' + p; }, remove: async (p) => put.push('rm:' + p) };
  const s1 = createPhotoStore({ storage: st }); const ok = await s1.save({ uid: 'ann', id: 'p1', dataUrl: 'data:image/jpeg;base64,AAAA' }); assert.equal(ok.image.startsWith('https://'), true); assert.ok(ok.imageRef); await s1.remove(ok.imageRef); assert.match(put.at(-1), /^rm:/);
  const s2 = createPhotoStore({}); assert.equal((await s2.save({ uid: 'a', id: 'p', dataUrl: 'data:image/png;base64,AAAA' })).ok, true); assert.equal((await s2.save({ uid: 'a', id: 'p', dataUrl: 'data:image/png;base64,' + 'A'.repeat(INLINE_MAX) })).code, 'too-big');
  assert.equal((await s2.save({ uid: 'a', id: 'p', dataUrl: 'javascript:1' })).ok, false); const dead = createPhotoStore({ storage: { put: async () => { throw { code: 'unavailable' }; } } }); assert.equal((await dead.save({ uid: 'a', id: 'p', dataUrl: 'data:image/jpeg;base64,AA' })).imageRef, null, 'small: kept inline'); assert.equal((await dead.save({ uid: 'a', id: 'p', dataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(INLINE_MAX) })).code, 'upstream');
});
test('templates: exactly 40, each valid; keyword sources; vague words made measurable; goals become proposals', () => {
  assert.equal(TEMPLATES.length, 40); assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, 40); for (const t of TEMPLATES) assert.ok(t.title && t.title.length <= 60 && t.goal);
  assert.equal(suggestSource('Drink water every day').type, 'water'); assert.ok(rewriteVague('Be healthier')); assert.equal(rewriteVague('Walk 8000 steps'), null);
  assert.equal(isMeasurable({ title: 'Be better' }), false); assert.equal(isMeasurable({ title: 'Read 20 pages' }), true); assert.ok(Array.isArray(fromGoals({ weight: { target: 70 } }, [])));
});
test('stats and the Insights input: facts only, no titles needed', async () => {
  const d = device(); await d.engine.load(); const a = await d.engine.add(mk({ start: '2026-12-01', length: 30, misses: 20 })); for (const day of ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-08', '2026-12-09']) await d.engine.tick(a.id, day);
  const s = stats(d.engine.raw(a.id), '2026-12-14'); assert.ok(s && typeof s === 'object'); const i = insightInput(d.engine.list(), '2026-12-14'); assert.ok(Array.isArray(i.days) && i.days.every((x) => typeof x.kept === 'boolean') && 'byWeekday' in i);
  assert.match(headline(0, 0), /No pledges/); const r = recap(d.engine.list(), '2026-12-14'); assert.ok(r); assert.ok(!/%/.test(JSON.stringify(r.headline || '')));
});
