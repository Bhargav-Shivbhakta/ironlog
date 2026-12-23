import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../../core/bus/bus.js';
import { createAutomations } from '../engine.js';

const tick = () => new Promise((r) => setTimeout(r, 5));
function setup({ owned = ['a', 'b', 'c', 'd', 'e'], level = 'edit' } = {}) {
  const bus = createBus({ strict: false }), log = [];
  const A = createAutomations({ bus, today: () => '2026-12-17', owns: (x) => owned.includes(x), levelOf: () => level });
  const mk = (id, when, over = {}) => ({ id, app: 'a', kind: 'do', title: id, when, default: 'do', plan: (i) => ({ ref: i.ref || id, text: id + ' ran', data: i }), apply: async (d) => { log.push(id); if (over.emit) bus.emit(over.emit, over.emitData || {}); return { id }; }, undo: async () => { log.push('undo ' + id); }, ...over });
  return { bus, A, log, mk };
}

test('a rule runs on its event in Do mode and leaves one run', async () => {
  const { A, bus, log, mk } = setup(); A.register(mk('R1', ['x.happened'])); A.start();
  bus.emit('x.happened', {}); await tick(); await A.idle();
  assert.deepEqual(log, ['R1']); assert.equal((await A.recent()).length, 1);
});
test('Ask me keeps a proposal; accept runs it once; Off does nothing', async () => {
  const { A, bus, log, mk } = setup(); A.register(mk('R1', ['x.happened'], { default: 'ask' })); A.start();
  bus.emit('x.happened', {}); await tick(); await A.idle(); assert.deepEqual(log, []);
  const p = await A.proposals(); assert.equal(p.length, 1);
  bus.emit('x.happened', {}); await tick(); await A.idle(); assert.equal((await A.proposals()).length, 1, 'same item, same day: one proposal');
  await A.accept(p[0].id); assert.deepEqual(log, ['R1']); assert.equal((await A.proposals()).length, 0);
  await A.setMode('R1', 'off'); const r = await A.handle('x.happened', {}); assert.equal(r[0].why, 'off');
});
test('master switch and pause stop everything', async () => {
  const { A, mk } = setup(); A.register(mk('R1', ['x.happened']));
  await A.setMaster(false); assert.equal((await A.handle('x.happened'))[0].why, 'master-off');
  await A.setMaster(true); await A.pauseToday(); assert.equal((await A.handle('x.happened'))[0].why, 'paused');
});
test('an app that is not owned, or a share level too low, blocks the rule', async () => {
  const s = setup({ owned: ['a'] }); s.A.register(s.mk('R1', ['x'], { needs: ['b'] }));
  assert.equal((await s.A.handle('x'))[0].why, 'needs:b'); assert.equal(s.A.rules()[0].locked, 'Needs b');
  const t = setup({ level: 'none' }); t.A.register(t.mk('R2', ['x'], { needsShare: [{ kind: 'chores', level: 'view' }] }));
  assert.equal((await t.A.handle('x'))[0].why, 'needs-sharing:chores');
});
test('events from another device never make a second run', async () => {
  const { A, mk, log } = setup(); A.register(mk('R1', ['x'])); const r = await A.handle('x', {}, { source: 'remote' });
  assert.equal(r[0].why, 'not-local'); assert.deepEqual(log, []);
});
test('chain: at most 3 rules in a row, the 4th is refused and reported; one Undo reverses all', async () => {
  const { A, bus, log, mk } = setup(); const loops = []; bus.on('bus.loop', (e) => loops.push(e.data));
  A.register([mk('R1', ['e1'], { emit: 'e2' }), mk('R2', ['e2'], { emit: 'e3' }), mk('R3', ['e3'], { emit: 'e4' }), mk('R4', ['e4'])]); A.start();
  bus.emit('e1', {}); await tick(); await A.idle(); await tick(); await A.idle();
  assert.deepEqual(log, ['R1', 'R2', 'R3']); assert.equal(loops.length, 1);
  const runs = await A.recent(); assert.ok(runs.some((x) => x.status === 'stopped'));
  const chainId = runs.find((x) => x.status === 'done').chainId; assert.equal(runs.filter((x) => x.status === 'done' && x.chainId === chainId).length, 3);
  const u = await A.undo(chainId); assert.equal(u.undone.length, 3); assert.deepEqual(log.slice(3), ['undo R3', 'undo R2', 'undo R1']);
});
test('a rule never handles its own chain (G-3)', async () => {
  const { A, bus, log, mk } = setup(); A.register([mk('R1', ['e1', 'e2'], { emit: 'e2', plan: (i) => ({ ref: Math.random() + '', text: 't', data: i }) })]); A.start();
  bus.emit('e1', {}); await tick(); await A.idle(); await tick(); await A.idle(); assert.deepEqual(log, ['R1']);
});
test('what you undid is not redone today (AU-5)', async () => {
  const { A, log, mk } = setup(); A.register(mk('R1', ['x']));
  const r = await A.handle('x'); await A.undo(r[0].runId); const again = await A.handle('x');
  assert.equal(again[0].why, 'undone-today'); assert.deepEqual(log, ['R1', 'undo R1']);
});
test('an undo that finds the record changed stops and says so', async () => {
  const { A, mk } = setup(); A.register(mk('R1', ['x'], { undo: async () => { throw new Error('Rice was changed since; open it'); } }));
  const r = await A.handle('x'); const u = await A.undo(r[0].runId); assert.equal(u.error, 'changed'); assert.match(u.text, /Rice was changed/);
});
test('time rules run on checkNow; the 50-a-day cap pauses a rule', async () => {
  const { A, mk, log } = setup(); A.register(mk('T1', { time: true }, { plan: (i) => ({ ref: 'n' + Math.random(), text: 'tick', data: i }) }));
  for (let i = 0; i < 52; i++) await A.checkNow(); assert.equal(log.length, 50);
});
test('modes: the app\'s own setting wins, setMode writes both', async () => {
  const { A, mk } = setup(); let legacy = 'ask'; A.register(mk('R1', ['x'], { legacyMode: () => legacy, legacySet: (m) => { legacy = m; } }));
  assert.equal(A.mode('R1'), 'ask'); await A.setMode('R1', 'off'); assert.equal(legacy, 'off'); assert.equal(A.mode('R1'), 'off');
  assert.equal((await A.setMode('R1', 'bogus')).error, 'unknown-mode');
});

test('with a store, proposals and runs are records of the kinds proposals and automationRuns (one per item), and survive a restart', async () => {
  const { createDevStore } = await import('../../../features/integration/dev-store.js');
  const bus = createBus({ strict: false }), { store } = createDevStore({ bus }), mk = () => createAutomations({ bus, store, today: () => '2026-12-17', now: () => 1e12, newId: (() => { let n = 0; return (p) => p + (++n); })() });
  const rule = { id: 'T-1', app: 'x', kind: 'ask', title: 'T', when: ['workout.finished'], default: 'ask', input: () => ({}), plan: () => ({ ref: 'r1', text: 'Do it?', data: { a: 1 } }), apply: () => 'tok', undo: () => {} }, a = mk(); a.register([rule]); a.start();
  bus.emit('workout.finished', { date: '2026-12-17', durationSec: 60 }); await a.idle(); await new Promise((r) => setTimeout(r, 20)); await a.idle();
  const docs = await store.query('proposals', []); assert.equal(docs.length, 1); assert.equal(docs[0].ruleId, 'T-1');
  const b = mk(); b.register([rule]); assert.equal((await b.proposals()).length, 1, 'a new engine on the same store sees the open proposal');
  await b.accept((await b.proposals())[0].id); assert.equal((await store.query('automationRuns', [])).filter((r) => !r.deleted).length >= 1, true, 'the run is a record');
  assert.equal((await b.proposals()).length, 0); a.stop();
});
// LAUNCH A16 (Settings v2): an app's rule that only the app runs keeps its mode here (holdOnly); an old app value is copied in once (copyMode)
test('holdOnly rules never run here; copyMode copies the app value once, then this engine owns it', async () => {
  const { A, bus, log } = setup(); let old = 'off'; const mirror = [];
  A.register({ id: 'H1', app: 'a', title: 'Only the app runs me', holdOnly: true, default: 'do', loadMode: async () => old, legacySet: async (m) => { mirror.push(m); old = m; }, copyMode: true });
  A.start(); bus.emit('x.happened', {}); await tick(); await A.idle(); assert.deepEqual(log, []);
  assert.equal(A.rules().find((r) => r.id === 'H1').holdOnly, true);
  await A.refresh(); assert.equal(A.mode('H1'), 'off', 'the old value is copied');
  await A.setMode('H1', 'ask'); assert.deepEqual(mirror, ['ask'], 'the app copy is kept as a mirror');
  old = 'do'; await A.refresh(); assert.equal(A.mode('H1'), 'ask', 'after the copy, a stray app value never wins');
});
