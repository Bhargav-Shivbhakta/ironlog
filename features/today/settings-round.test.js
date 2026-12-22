// The settings round: one dedupe (A16), AI consent reaches the server, the date of birth prompt's call, Insights and Photos numbers,
// and what may ring. Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { without, unique, titleKey } from './dedupe.js';
import { model, cardsHTML } from './day-cards.js';
import { setAi, aiAllowed } from './settings-ai.js';
import { view, mods } from './insights-model.js';
import * as Ph from './photos-model.js';
import { mayRing } from './alarm-watch.js';
import { createIdentity } from '../../core/identity/identity.js';

test('a chore and the block linked to it are listed once, never twice and never in two cards', () => {
  const d = { today: '2026-03-04', me: 'a', hour: 8, nowMin: 480, tasks: [], bills: [], chores: [{ id: 'c1', title: 'Clean the fridge', late: 2, who: 'a' }],
    blocks: [{ id: 'b1', title: 'Clean the fridge', link: {}, startHM: '18:00', done: false }], free: [], workouts: [], history: [], samples: [], state: { onboarded: true }, partner: null, partnerName: '' };
  const html = cardsHTML(model(d)).join('');
  assert.equal(html.split('<b>Clean the fridge</b>').length - 1, 1);
  assert.equal(titleKey('Pay  Rent'), titleKey('rent'));
  assert.deepEqual(without([{ kind: 'chore', id: 'c1', title: 'X' }], [{ kind: 'block', id: 'b1', title: 'x ' }]), []);
  assert.deepEqual(without([{ kind: 'chore', id: 'c1', title: 'Old name' }], [{ kind: 'chore', id: 'c1', title: 'New name' }]), []);      // the same item, renamed
  assert.equal(unique([{ kind: 'a', id: 1, title: 'Y' }, { kind: 'b', id: 2, title: 'y' }]).length, 1);
  assert.doesNotMatch(cardsHTML(model({ ...d, state: {} })).join(''), /Skip any of them/);
});

test('turning AI on writes the consent on the server first; a refusal leaves the device off', async () => {
  const calls = []; let device = false;
  const hub = { ai: { set: async (v) => { device = v; }, load: async () => device }, store: { system: { getDoc: async () => ({ ai: calls.at(-1)?.[1].ai === true }) } } };
  const identity = createIdentity({ auth: { onChange: () => () => {}, refresh: async () => {} }, functions: { call: async (n, p) => { calls.push([n, p]); return {}; } }, store: {}, bus: { emit() {} } });
  identity.me = () => ({ uid: 'u1' });
  await setAi(identity, hub, true); assert.deepEqual(calls, [['setConsent', { ai: true }]]); assert.equal(device, true); assert.equal(await aiAllowed(identity, hub), true);
  await setAi(identity, hub, false); assert.deepEqual(calls[1], ['setConsent', { ai: false }]); assert.equal(await aiAllowed(identity, hub), false);
  await assert.rejects(setAi({ setAiConsent: async () => { throw Object.assign(new Error('x'), { code: 'functions/unavailable' }); } }, hub, true), /No connection/);
  assert.equal(device, false);
});

test('an account without an age band needs one; confirming sends the date and the four agreements to completeSignup', async () => {
  const calls = []; let profile = { displayName: 'A' }, tell;
  const identity = createIdentity({ auth: { onChange: (cb) => { queueMicrotask(() => cb({ uid: 'u1' })); return () => {}; }, refresh: async () => {} },
    functions: { call: async (n, p) => { calls.push([n, p]); tell({ ...profile, ageBand: '30-44' }); return {}; } }, store: { system: { watchDoc: (p, cb) => { tell = cb; queueMicrotask(() => cb(profile)); return () => {}; }, watchMembers: () => () => {} } }, bus: { emit() {} } });
  await identity.ready; assert.equal(identity.needsAge(), true);
  await assert.rejects(identity.confirmAge({ birthDate: '1990-01-02', accept: {} }), /consent/); assert.equal(calls.length, 0);
  const accept = { terms: true, privacy: true, notMedical: true, healthData: true };
  await identity.confirmAge({ birthDate: '1990-01-02', accept }); assert.deepEqual(calls, [['completeSignup', { birthDate: '1990-01-02', accept }]]); assert.equal(identity.needsAge(), false);
});

test('Insights: ticks out of what was due, per app; switching an app off leaves it out; no records, no score', () => {
  const rec = { tasks: [{ due: '2026-03-02', done: true, completedOn: '2026-03-02' }, { due: '2026-03-03', done: false }], water: [{ date: '2026-03-03', sips: [{ ml: 1000 }] }],
    chores: [{ id: 'c', freq: { type: 'daily' } }], choreLog: [{ choreId: 'c', date: '2026-03-02' }] };
  const v = view(rec, { today: '2026-03-04', me: 'a', waterGoal: () => 2000 });
  assert.deepEqual(v.apps.map((a) => [a.id, a.rate]), [['chores', 0.5], ['todo', 0.5], ['water', 0.5]]);
  assert.equal(v.overall, 0.5); assert.equal(v.map.length, 84); assert.equal(v.weeks[0].score != null, true);
  assert.deepEqual(view(rec, { today: '2026-03-04', me: 'a', off: ['water', 'chores'] }).apps.map((a) => a.id), ['todo']);
  assert.equal(view({}, { today: '2026-03-04' }).overall, null);
  assert.deepEqual(mods({ pledges: [{ start: '2026-03-01', days: [3], log: { '2026-03-04': true } }] }, {}).pledge.get('2026-03-04'), { done: 1, total: 1 });
});

test('Photos: a widget shows its own pictures; favourites, order and position follow its settings', () => {
  const all = [{ id: '1', src: 's', at: 2 }, { id: '2', src: 's', at: 1, album: 'photos-1', fav: true }, { id: '3', src: 's', album: 'photos-2' }, { id: '4', src: 's', deleted: true }];
  assert.deepEqual(Ph.albumOf(all, 'photos-1').map((p) => p.id), ['2', '1']);
  assert.deepEqual(Ph.sequence(all.slice(0, 2), Ph.options({ Show: 'Favourites' })).map((p) => p.id), ['2']);
  assert.equal(Ph.sequence([all[0]], Ph.options({ Show: 'Favourites' })).length, 1);
  assert.equal(Ph.position({}, Ph.options({ 'When filling keep the': 'Top' })), '50% 0%');
  assert.equal(Ph.step(0, -1, 3), 2);
});

test('the Clock is loaded for ringing only when something could ring', () => {
  assert.equal(mayRing([], null), false); assert.equal(mayRing([{ on: false }], { timers: [{ run: false }] }), false);
  assert.equal(mayRing([{ on: true }]), true); assert.equal(mayRing([{ id: 'a' }]), true); assert.equal(mayRing([{ deleted: true }]), false); assert.equal(mayRing([], { timers: [{ run: true }] }), true); assert.equal(mayRing([], { focusLive: { phase: 'work' } }), true);
});

test('Insights charts: the plan line comes from the person\'s own goal; no goal, no chart; the radar needs three apps', async () => {
  const { planPath, mission, missionText, weightSVG, radarSVG } = await import('./insights-mission.js');
  const weighIns = [{ date: '2026-01-01', weight: 80 }, { date: '2026-01-08', weight: 79 }, { date: '2026-01-15', weight: 78 }];
  const targets = { goalWeightKg: 70, dateFrom: '2026-01-01', dateTo: '2026-03-02' };
  assert.equal(planPath({ targets: {}, weighIns }), null); assert.equal(planPath({ targets: { ...targets, goal: 'maintain' }, weighIns }), null);
  const m = mission(planPath({ targets, weighIns }), weighIns, '2026-01-16');
  assert.equal(m.status, 'behind'); assert.equal(Math.round(m.pace * 10) / 10, -1); assert.equal(m.pctDone, 20); assert.match(missionText(m)[1], /plan says 77\.5 kg today. Your 7-day average is 78 kg/);
  assert.match(weightSVG(m, '2026-01-16'), /class="cj"/);
  const gain = mission(planPath({ targets: { goalWeightKg: 90, dateFrom: '2026-01-01', dateTo: '2026-03-02' }, weighIns }), weighIns, '2026-01-16'); assert.equal(gain.status, 'behind');
  assert.equal(radarSVG([{ name: 'A', rate: 1 }, { name: 'B', rate: 0.5 }, { name: 'C', rate: null }]), '');
  assert.match(radarSVG([{ name: 'A', rate: 1 }, { name: 'B', rate: 0.5, prev: 1 }, { name: 'C', rate: 0 }]), /A 100%/);
});

test('Insights extras: 14 days of rings, training lines with tonnes, diet averages, and the days-on-plan streak', async () => {
  const { extras, planStreak } = await import('./insights-model.js');
  const rec = { trainingPlan: [{ week: { Monday: { status: 'Train' }, Tuesday: { status: 'Train' } } }], checkins: [{ date: '2026-03-02', weight: 80 }],
    workouts: [{ date: '2026-03-02', exercises: { a: { sets: [{ weight: 100, reps: 5 }, { weight: 40, reps: 10, type: 'warmup' }] } } }] };     // 2026-03-02 is a Monday
  const diet = new Map([['2026-03-01', { kcal: 2000, protein: 150, goalK: 2000, goalP: 150 }], ['2026-03-02', { kcal: 2000, protein: 90, goalK: 2000, goalP: 150 }], ['2026-03-03', { kcal: 2000, protein: 150, goalK: 2000, goalP: 150 }]]);
  const e = extras(rec, { today: '2026-03-04', diet });
  assert.deepEqual(e.training, ['Sessions 1 of 2 · weigh-ins 1 of 7', 'Lifted 0.5 t in 7 days']);
  assert.deepEqual(e.diet, ['Calories on target 3 of 3 · protein goal 2 of 3', `Average ${(2000).toLocaleString()} kcal · 130 g protein`]);
  assert.deepEqual(planStreak(rec, { today: '2026-03-04', start: '2026-03-01', diet }), { cur: 0, best: 2 });      // Tuesday's session was missed
  assert.equal(planStreak(rec, { today: '2026-03-04', diet: new Map() }), null);
  assert.deepEqual(extras({}, { today: '2026-03-04' }), {});
  const v = view({ water: [{ date: '2026-03-03', sips: [{ ml: 1000 }] }] }, { today: '2026-03-04', waterGoal: () => 2000 });
  assert.equal(v.apps[0].strip.length, 14); assert.equal(v.apps[0].strip[13], 0.5); assert.equal(v.apps[0].strip[0], null);
});
