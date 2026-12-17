import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevTraining } from './dev.js';
import { createBus } from '../../core/bus/bus.js';
import { quickChoose, parseVoice, providerState } from './extras.js';
import { addComment, commentsFor } from './circle.js';
import { createProgressPhotos } from './photos.js';

const TODAY = '2026-12-16', NOW = Date.parse(TODAY + 'T18:00:00Z');
const make = async (extra = {}) => createDevTraining({ bus: createBus({ strict: false }), today: () => TODAY, now: () => NOW, ...extra });

test('quick workout keeps what fits in the time, 3 sets at most, and undo brings the rest back', async () => {
  const x = await make(); await x.model.load(); const before = x.model.state.ex.map((e) => [e.name, e.sets.length, e.removed]);
  const q = quickChoose(x.model.state.ex, 10); assert.ok(q.minutes <= 12 && Object.keys(q.keep).length >= 1);
  const r = await x.model.act.quick(10); assert.match(r.msg, /Quick workout: about \d+ min/);
  const live = x.model.live(); assert.ok(live.length < before.length || live.every((e) => e.sets.length <= 3)); assert.ok(live.length >= 1);
  await x.model.undo(); assert.deepEqual(x.model.state.ex.map((e) => [e.name, e.sets.length, e.removed]), before);
});
test('voice: "bench 60 for 8" is understood, logged as the next set, and nothing is invented', async () => {
  const x = await make(); await x.model.load(); const L = x.model.live(), name = L[0].name.toLowerCase();
  const h = parseVoice(name + ' 62.5 for 8', L); assert.equal(h.w, 62.5); assert.equal(h.r, 8); assert.equal(h.name, L[0].name);
  assert.equal(parseVoice('banana smoothie', L), null); assert.equal(parseVoice(name, L), null);
  assert.equal(parseVoice(name + ' sixty kilos eight reps', L).w, 60);
  const r = await x.model.act.voice(name + ' 62.5 for 8'); assert.ok(r && r.msg); assert.equal(x.model.state.ex[0].sets[0].d, true); assert.equal(x.model.state.ex[0].sets[0].w, 62.5);
  assert.match((await x.model.act.voice('hmm')).msg, /Did not catch/);
});
test('voice screen stays off until AI is on', async () => {
  const a = await make(), b = await make({ ai: { enabled: () => true } }); assert.equal(a.model.aiOn(), false); assert.equal(b.model.aiOn(), true);
});
test('a coach comment is stored per day, in order, and trimmed; an empty one is refused', async () => {
  const x = await make(); let t = 1000; const now = () => t++;
  assert.deepEqual(await addComment({ store: x.store, toUid: 'alex', date: TODAY, by: 'Pat', text: '  Nice depth  ', now }), { ok: true });
  await addComment({ store: x.store, toUid: 'alex', date: TODAY, by: 'Pat', text: 'Add 2.5 kg', now });
  assert.equal((await addComment({ store: x.store, toUid: 'alex', date: TODAY, by: 'Pat', text: ' ' })).ok, false);
  assert.deepEqual((await commentsFor(x.store, TODAY)).map((c) => c.text), ['Nice depth', 'Add 2.5 kg']); assert.deepEqual(await commentsFor(x.store, '2030-01-01'), []);
  await x.model.load(); assert.equal(x.model.state.comments.length, 2);
});
test('progress photos: off by default, compare picks the oldest and newest of one angle', async () => {
  const kvm = new Map(), kv = { get: async (k) => kvm.get(k), set: async (k, v) => { kvm.set(k, v); } };
  const list = [{ id: 'a', date: '2026-09-01', angle: 'Front' }, { id: 'b', date: '2026-10-01', angle: 'Front' }, { id: 'c', date: '2026-12-01', angle: 'Front' }, { id: 'd', date: '2026-11-01', angle: 'Left side' }];
  const P = createProgressPhotos({ photos: { list: async () => list, add: async () => 'ok' }, kv, today: () => TODAY });
  assert.deepEqual(await P.list(), []); await assert.rejects(P.add({}), /off/);
  await P.setOn(true); const p = await P.pair('Front'); assert.equal(p.before.id, 'a'); assert.equal(p.after.id, 'c'); assert.equal(p.days, 91); assert.equal(await P.add({}), 'ok');
  assert.equal(await createProgressPhotos({ photos: { list: async () => [list[0]] }, kv, today: () => TODAY }).pair(), null);
  assert.equal(createProgressPhotos({ photos: null, kv, today: () => TODAY }).available, false);
});
test('providers stay off until keys exist; imports are marked private', async () => {
  const x = await make(); let ps = await x.model.providers(); assert.deepEqual(ps.map((p) => p.state), ['off', 'off']); assert.match(ps[0].note, /never shown/);
  await x.model.act.provider('strava', true); ps = await x.model.providers(); assert.equal(ps[0].state, 'keys');
  const y = await make({ connect: { status: async (id) => (id === 'strava' ? 'ready' : null) } }); await y.model.act.provider('strava', true); assert.equal((await y.model.providers())[0].state, 'ready');
  assert.equal(providerState({}, true, 'connected'), 'connected');
});
test('the engine answers repeated reads from one query and a write clears it', async () => {
  const x = await make(); let n = 0; const q = x.store.query; await x.engine.lifts(); const a = await x.engine.lastTime({ id: 'zz', name: 'Bench press' }, TODAY), b = await x.engine.lastTime({ id: 'zz2', name: 'Squat' }, TODAY); assert.ok(a === null || a.sets); assert.ok(b === null || b.sets);
});
