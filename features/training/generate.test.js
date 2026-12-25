// A session made for you (rating 2026-12-23, Training gap 3: Fitbod, Apple Gym Strength): time, equipment and recovery choose it; Use sets today's plan aside, one Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import { generateSession, sessionSize, pickGroups } from '../../engines/training/generate.js';
import { openLibrary, loadLibrary, PRESETS } from './library.js';
import { DEMOS } from './demos.js';
import { gen } from './sheets-g.js';

const L = openLibrary(JSON.parse(fs.readFileSync(new URL('./library/exercises.json', import.meta.url), 'utf8'))), known = new Set(Object.keys(DEMOS));
test('the session: as many exercises as fit the time, only owned equipment, rested groups, the big lift of a group first', () => {
  assert.equal(sessionSize(20), 2); assert.equal(sessionSize(30), 4); assert.equal(sessionSize(60), 7);
  const g = generateSession(L.all, { minutes: 30, owned: PRESETS.gym, known }); assert.equal(g.exercises.length, 4); assert.deepEqual(g.groups, ['Legs', 'Back', 'Chest']);
  assert.equal(g.exercises[0].name, 'Barbell Squat'); assert.equal(g.exercises[0].movementType, 'compound'); assert.ok(g.minutes <= 30);
  const home = generateSession(L.all, { minutes: 45, owned: ['body only'], known }); assert.ok(home.exercises.every((x) => x.equipment === 'body only'), 'body weight only');
  const rest = generateSession(L.all, { minutes: 45, owned: PRESETS.gym, recovering: new Set(['Legs', 'Back']), known }); assert.ok(!rest.groups.includes('Legs') && !rest.groups.includes('Back'), 'yesterday\'s legs and back rest');
  assert.deepEqual(generateSession(L.all, { minutes: 30, owned: PRESETS.gym, focus: ['Arms'], known }).exercises.map((x) => x.group), ['Arms', 'Arms', 'Arms', 'Arms']);
  assert.deepEqual(pickGroups({ recovering: new Set(['Legs', 'Back', 'Chest', 'Shoulders', 'Arms']), n: 4 }).length >= 2, true, 'nearly everything recovering: still a session');
  assert.equal(new Set(generateSession(L.all, { minutes: 60, owned: PRESETS.gym, known }).exercises.map((x) => x.libId)).size, 7, 'no exercise twice');
});
test('Use: today\'s plan not started is set aside, the made exercises are added, one Undo brings the plan back', async () => {
  await loadLibrary(async () => JSON.parse(fs.readFileSync(new URL('./library/exercises.json', import.meta.url), 'utf8')));       // the browser fetches it; here it is read once
  const d = await createDevTraining({ bus: createBus({ strict: false }), kv: memoryKv(), today: () => '2026-12-17', now: () => Date.parse('2026-12-17T18:00:00Z') }), m = d.model; await m.load();
  const before = m.live().filter((e) => !e.skip).map((e) => e.name), r = await m.makeSession({ minutes: 30 }); assert.ok(r.exercises.length >= 2);
  const sh = gen(m, { gen: { minutes: 30, focus: [], res: r } }); assert.match(sh.f, /data-act="t\.gen\.use"/); assert.match(sh.b, /aria-checked="true" data-act="t\.gen\.min\|30"/);
  const u = await m.act.useSession(r); assert.match(u.msg, /exercises made for you, about \d+ min · today’s plan is set aside/);
  const now = m.live().filter((e) => !e.skip).map((e) => e.name); assert.deepEqual(now, r.exercises.map((x) => x.name)); assert.equal(m.curEx().name, r.exercises[0].name);
  await m.undo(); assert.deepEqual(m.live().filter((e) => !e.skip).map((e) => e.name), before);
});
