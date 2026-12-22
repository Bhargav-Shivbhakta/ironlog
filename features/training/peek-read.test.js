// The Training peek reads the same first screen as the full model, from reads only: the state built with the read engine (engines/training/read.js) must match the full model's
// state (same exercises, sets, last time, progression, check-in, warm-up, rest), the markup drawn from both must be the same, and nothing is written to the store or the device.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import { createRead } from '../../engines/training/read.js';
import { trainingReaders, viewOf } from './model-read.js';
import { widgetBody as core, headTools } from './widget-views-core.js';
import * as wide from './widget-views-wide.js';
import { widgetBody } from './widget-views.js';
import { baseProfile } from './profile.js';

const TODAY = '2026-12-17';
async function make(day = TODAY) {
  let t = Date.parse(TODAY + 'T18:00:00Z'), cur = TODAY; const kvw = [], storew = [], real = memoryKv();
  const kv = new Proxy(real, { get: (o, k) => (/^(set|del|delete|clear)/.test(String(k)) ? (...a) => { kvw.push(k); return o[k](...a); } : o[k]) });
  const d = await createDevTraining({ bus: createBus({ strict: false }), kv, today: () => cur, now: () => t }); cur = day; await d.model.load();
  const store = new Proxy(d.store, { get: (o, k) => (/^(create|update|softDelete|hardDelete|restore)/.test(String(k)) ? (...a) => { storew.push(k); return o[k](...a); } : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) });
  return { ...d, kv, kvw, storew, store, now: () => t, today: () => cur };
}
const peekState = async (x, withExtras = false) => trainingReaders({ engine: createRead({ store: x.store, today: x.today, kv: x.kv }), deps: { store: x.store, profileId: 'alex', partnerStreak: async () => null }, kv: x.kv, today: x.today, now: x.now, profile: baseProfile(x.today()), units: {}, light: true }).readState({});
// what the first screen draws; the full model has more (the best, the streak, the goals, the devices, the profile's habits)
const drawn = (S) => ({ ...S, ex: S.ex.map(({ best, ...e }) => e), streak: undefined, partner: undefined, streaks: undefined, goals: undefined, rings: undefined, comments: undefined, devices: undefined });
const bodies = (S, now) => { const m = { get state() { return S; }, ...viewOf(() => S, { now }) }; return ['S', 'M', 'L'].flatMap((s) => ['precision', 'almanac', 'daylight'].map((l) => core(m, s, l, null))).concat(headTools(m, 'L'), headTools(m, 'S')); };

test('the peek state is the full model state for the first screen, and nothing is written', async () => {
  const x = await make(), p = await peekState(x), f = x.model.state;
  assert.equal(p.planName, 'Push day'); assert.ok(p.ex.length === 5 && p.ex[0].sets[0].w > 0);
  assert.deepEqual(p.ex.map(({ best, ...e }) => e), f.ex.map(({ best, ...e }) => e)); assert.deepEqual(p.warm, f.warm); assert.deepEqual([p.day, p.date, p.mode, p.restDay, p.saved, p.checkin, p.readiness, p.cardio], [f.day, f.date, f.mode, f.restDay, f.saved, f.checkin, f.readiness, f.cardio]);
  assert.deepEqual(bodies(p, x.now), bodies(f, x.now), 'S, M and L markup is the same in three looks'); assert.deepEqual(x.storew, []); assert.deepEqual(x.kvw, []);
});
test('mid-session: logged sets, a running rest and a check-in draw the same', async () => {
  const x = await make(); await x.model.act.tick('0|0'); await x.model.act.tick('0|1');
  await x.engine.saveCheckin(TODAY, { weight: 80, sleep: 7.5, energy: 7, knee: 2, hunger: 4, period: false, steps: 5000 }, x.profile); await x.model.load();
  x.storew.length = 0; x.kvw.length = 0; const p = await peekState(x), f = x.model.state;
  assert.ok(p.rest.on && f.rest.on, 'the rest timer comes back'); assert.deepEqual(p.rest, f.rest); assert.ok(p.checkin);
  assert.deepEqual(bodies(p, x.now), bodies(f, x.now)); assert.deepEqual(x.storew, []); assert.deepEqual(x.kvw, [], 'a finished rest timer is not dropped from the device by the peek');
});
test('a rest day and a saved workout draw the same', async () => {
  const x = await make(); await x.model.act.swap('__rest'); const p = await peekState(x); assert.equal(p.restDay, true); assert.equal(x.model.state.restDay, true); assert.deepEqual(bodies(p, x.now), bodies(x.model.state, x.now));
  const y = await make(); await y.model.act.tick('0|0'); await y.model.act.save(true); await y.model.load(); const q = await peekState(y); assert.equal(q.saved, true); assert.deepEqual(bodies(q, y.now), bodies(y.model.state, y.now));
});
test('Wide and Tall: the extras (streak, goals) come from the same reads', async () => {
  const x = await make(); const R = createRead({ store: x.store, today: x.today, kv: x.kv }), G = await import('../../engines/training/read-goals.js'), E = await import('./model-extras.js');
  Object.assign(R, G.goalReads({ store: x.store, today: x.today }), (await import('../../engines/training/read-more.js')).moreReads({ store: x.store, today: x.today, lifts: R.lifts })); const deps = { store: x.store, profileId: 'alex', partnerStreak: async () => ({ name: 'Sam', days: 6 }), diet: async () => ({ kcal: [1240, 2300], protein: [96, 150] }) };
  const prof = x.profile, S = await trainingReaders({ engine: R, deps, kv: x.kv, today: x.today, now: x.now, profile: prof, units: {}, light: true }).readState({ withExtras: E.extrasOf({ engine: R, deps, today: x.today, profile: prof }).all }), f = x.model.state;
  assert.deepEqual(S.goals, f.goals); assert.deepEqual(S.streak, f.streak); assert.equal(S.partner, f.partner);
  const mk = (s) => ({ get state() { return s; }, ...viewOf(() => s, { now: x.now }) }); assert.equal(wide.bodyWT(mk(S), 'W'), wide.bodyWT(mk(f), 'W')); assert.equal(wide.bodyWT(mk(S), 'T'), wide.bodyWT(mk(f), 'T'));
  assert.equal(widgetBody(mk(S), 'L', 'precision'), core(mk(S), 'L', 'precision', null));
});
test('one file per size: each size file draws what the full widget draws, and the peek loads only that file', async () => {
  const x = await make(), S = x.model.state, m = { get state() { return S; }, ...viewOf(() => S, { now: x.now }) };
  const [s, md, l] = await Promise.all([import('./widget-views-s.js'), import('./widget-views-m.js'), import('./widget-views-l.js')]);
  for (const look of ['precision', 'almanac', 'daylight']) assert.equal(s.bodyS(m, look), widgetBody(m, 'S', look));
  assert.match(s.bodyS(m, 'almanac'), /exercises today/); assert.doesNotMatch(s.bodyS(m, 'precision'), /exercises today/);
  assert.equal(md.bodyM(m), widgetBody(m, 'M', 'precision')); assert.equal(l.bodyL(m), widgetBody(m, 'L', 'precision'));
  for (const sz of ['S', 'M', 'L', 'W', 'T']) assert.equal(s.headTools(m, sz), headTools(m, sz)); assert.equal(typeof l.fit, 'function'); assert.equal(s.fit, undefined);
  const src = (await import('node:fs')).readFileSync(new URL('./peek.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /^import .*widget-views-(core|s|m|l|wide)|^import .*plan\.js|^import .*progression\.js/m, 'the peek imports no view file and no full maths at once');
});
