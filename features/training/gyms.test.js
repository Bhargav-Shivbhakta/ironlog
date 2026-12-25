// Gyms (gyms.js): each gym keeps its own equipment, bar and plates; the one in use sits in the keys the rest of Training reads (swaps, the made session, the plate
// calculator, Settings). Switching, adding, renaming and removing each come back exactly with Undo, and the sheet draws every gym with the one in use ticked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryKv } from '../../data/sync/kv.js';
import { readGyms, gymOp, GYMS_KEY } from './gyms.js';
import { PRESETS } from './library.js';
import { readPrefs, plateOpts } from './prefs.js';
import { equipment } from './sheets-e.js';
import { createBus } from '../../core/bus/bus.js';
import { createDevTraining } from './dev.js';

const keys = async (kv) => ({ g: await kv.get(GYMS_KEY), eq: await kv.get('training.equipment'), bar: await kv.get('training.bar'), plates: await kv.get('training.plates') });

test('one gym to start; a second keeps its own equipment, bar and plates, and switching swaps them', async () => {
  const kv = memoryKv(); await kv.set('training.equipment', PRESETS.gym); await kv.set('training.bar', 'std');
  assert.deepEqual(await readGyms(kv), { on: 'g1', list: [{ id: 'g1', name: 'My gym' }] });
  const before = await keys(kv), a = await gymOp(kv, 'add', 'home');
  assert.equal(a.msg, 'Gym 2 added'); assert.deepEqual(await kv.get('training.equipment'), PRESETS.home); assert.equal((await readPrefs(kv)).bar, 'std', 'a new gym has the standard bar');
  await kv.set('training.bar', 'tech'); await kv.set('training.plates', { kg: [10, 5, 2.5] });          // changed in Settings: belongs to the gym in use
  assert.deepEqual(plateOpts(await readPrefs(kv), 'kg'), { bar: 10, plates: [10, 5, 2.5] });
  const s = await gymOp(kv, 'on', 'g1'); assert.equal(s.msg, 'Using My gym');
  assert.deepEqual(await kv.get('training.equipment'), PRESETS.gym); assert.equal(await kv.get('training.bar'), 'std'); assert.equal(await kv.get('training.plates'), undefined);
  await gymOp(kv, 'on', 'g2'); assert.equal(await kv.get('training.bar'), 'tech'); assert.deepEqual(await kv.get('training.plates'), { kg: [10, 5, 2.5] }); assert.deepEqual(await kv.get('training.equipment'), PRESETS.home);
  assert.equal(await gymOp(kv, 'on', 'g2'), null, 'the gym in use: nothing changes'); assert.equal(await gymOp(kv, 'on', 'nope'), null);
  await a.undo(); assert.deepEqual(await keys(kv), before, 'Undo of the add puts every key back');
});
test('rename and remove, each with Undo; the last gym cannot be removed', async () => {
  const kv = memoryKv(); await gymOp(kv, 'add', 'none');
  const r = await gymOp(kv, 'name', '  Hotel  '); assert.equal(r.msg, 'Gym renamed'); assert.equal((await readGyms(kv)).list[1].name, 'Hotel');
  assert.equal(await gymOp(kv, 'name', ''), null); assert.equal(await gymOp(kv, 'name', 'Hotel'), null);
  const was = await keys(kv), x = await gymOp(kv, 'rm', 'g2'); assert.equal(x.msg, 'Hotel removed');
  const G = await readGyms(kv); assert.deepEqual(G.list.map((g) => g.id), ['g1']); assert.equal(G.on, 'g1');
  assert.equal(await gymOp(kv, 'rm', 'g1'), null, 'the last gym stays'); await x.undo(); assert.deepEqual(await keys(kv), was);
  await r.undo(); assert.equal((await readGyms(kv)).list[1].name, 'Gym 2');
});
test('the sheet: every gym, the one in use ticked, add, name, bar and plates, remove; the model act has Undo', async () => {
  const kv = memoryKv(), d = await createDevTraining({ bus: createBus({ strict: false }), kv, today: () => '2026-12-17', now: () => Date.parse('2026-12-17T18:00:00Z') }); await d.model.load();
  let r = await d.model.act.gym('add', 'home'); assert.equal(r.msg, 'Gym 2 added'); assert.ok(d.model.canUndo());
  const D = { eq: await d.model.equipment(), gyms: await d.model.gyms() }, c = equipment(d.model, D);
  assert.match(c.b, /role="radiogroup" aria-label="Gym"/); assert.match(c.b, /aria-checked="true" data-act="t\.gym\|on\|g2"/); assert.match(c.b, /aria-checked="false" data-act="t\.gym\|on\|g1"/);
  for (const a of ['t.gym|add|gym', 't.gym|add|home', 't.gym|rm|g2', 'data-chg="gym.name"', 'row=bar', 't.eq.p|gym', 't.eq.t|dumbbell', 'row=media']) assert.ok(c.b.includes(a), a);
  assert.equal(c.sub, 'Gym 2 · ' + PRESETS.home.length + ' kinds');
  r = await d.model.undo(); assert.equal(r.msg, 'Undone'); assert.equal((await d.model.gyms()).list.length, 1); assert.deepEqual(await d.model.equipment(), PRESETS.gym);
  const one = equipment(d.model, { eq: PRESETS.gym, gyms: await d.model.gyms() }); assert.doesNotMatch(one.b, /t\.gym\|rm/); assert.equal(one.sub, PRESETS.gym.length + ' kinds');
});
test('the swap sheet: with two gyms, a Gym switch on top; the swaps follow the gym in use', async () => {
  const { pick } = await import('./sheets-e.js'), { loadLibrary } = await import('./library.js'), lib = await loadLibrary().catch(() => null);
  if (!lib) return;          // the library file is fetched in the browser; the tap job (tools/test/jobs/training-gyms.json) covers it there
  const kv = memoryKv(), d = await createDevTraining({ bus: createBus({ strict: false }), kv, today: () => '2026-12-17', now: () => Date.parse('2026-12-17T18:00:00Z') }); await d.model.load();
  assert.doesNotMatch(pick(d.model, { lib, eq: PRESETS.gym, gyms: await d.model.gyms() }).b, /aria-label="Gym"/, 'one gym: no switch');
  await d.model.act.gym('add', 'none'); const b = pick(d.model, { lib, eq: await d.model.equipment(), gyms: await d.model.gyms() }).b;
  assert.match(b, /role="radiogroup" aria-label="Gym"/); assert.match(b, /aria-checked="true" data-act="t\.gym\|on\|g2"/);
});
