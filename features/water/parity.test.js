// The controls of the original Hub water widget, on the engine and the sheets (made-up data).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createBus } from '../../core/bus/bus.js';
import { createWater, DEFAULTS, RULES } from '../../engines/water/index.js';
import { loadOlder } from '../../engines/water/older.js';
import { stateFrom, windowFrom, readView } from '../../engines/water/read.js';
import { addDays } from '../../engines/time/civil.js';
import * as V from './views.js';
import * as SH from './sheets.js';
import { viewOf } from './model.js';
import { cardHtml, friendly } from './insights.js';
import { askNotify } from './effects.js';
import { withBanner } from './banner.js';
import { timeText } from '../../core/ui/time-text.js';

const DAY = '2026-12-14';
function setup({ server = createMemoryServer({ clock: () => 1000 }), now = { m: 780 }, personalGoal } = {}) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0, k = 0;
  const store = createStore({ backend, bus, ids: () => 'id' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }) });
  const water = createWater({ store, bus, today: () => DAY, nowMin: () => now.m, ids: () => 's' + ++k, personalGoal });
  return { water, store, server, now };
}
const view = (water) => viewOf(water, { off: 0, sel: -1 });
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('a missed drink ticked is logged at its planned time; "Now" logs it now; a due drink is logged now', async () => {
  const { water } = setup(); await water.load();
  const a = await water.addPlan(750, 500), b = await water.addPlan(600, 250), c = await water.addPlan(775, 250);
  assert.equal((await water.drinkPlanned(a.id)).s.at, 750);
  assert.equal((await water.drinkPlanned(b.id, { atPlanned: false })).s.at, 780);
  assert.equal((await water.drinkPlanned(c.id)).s.at, 780);
});
test('skip and un-skip any planned drink; untick removes a part-filled drink; the bell is per drink', async () => {
  const { water } = setup(); await water.load();
  const a = await water.addPlan(600, 500), b = await water.addPlan(660, 500);
  await water.skip(a.id); await water.skip(b.id); assert.deepEqual(water.plan().map((p) => p.s), ['skipped', 'skipped']);
  await water.skip(a.id); assert.equal(water.plan()[0].s, 'missed'); assert.equal(water.total(), 0);
  await water.add(100, { plan: a.id }); await water.untick(a.id); assert.equal(water.plan()[0].fill, 0);
  assert.equal(await water.toggleRemind(a.id), false); assert.equal(water.plan()[0].remind, false); assert.equal(water.state().template[0].remind, false);
  assert.equal(await water.toggleRemind(a.id), true);
});
test('a past day: log, plan, tick, skip and Undo land on that day, not today', async () => {
  const { water, server } = setup(); const d = addDays(DAY, -3);
  await water.load(); await water.setPlan([]);
  water.state().plans[d] = [{ id: 'q1', time: 480, ml: 250, remind: true }];
  await water.add(300, { date: d, at: 600, plan: null }); assert.equal(water.total(d), 300);
  assert.equal((await water.drinkPlanned('q1', { date: d })).s.at, 480); assert.equal(water.total(d), 550);
  await water.untick('q1', d); await water.skip('q1', d); assert.equal(water.plan(d)[0].s, 'skipped');
  await water.undoLast(d); assert.equal(water.total(d), 0); assert.equal(water.total(), 0);
  assert.equal(server.read('users/ann/water/' + d).totalMl, 0);
});
test('typed limits: goal 1 to 20,000, snooze 1 to 120, auto-plan 1 to 12; repeat on remembers today', async () => {
  const { water } = setup(); await water.load();
  for (const [k, v, want] of [['goal', 1, 1], ['goal', 99999, 20000], ['goal', 2700, 2700], ['snooze', 500, 120], ['snooze', 20, 20], ['every', 40, 12], ['every', 7, 7]]) { await water.set({ [k]: v }); assert.equal(water.state()[k], want, k + ' ' + v); }
  await water.set({ repeat: false }); await water.addPlan(900, 450); assert.equal(water.state().template.length, 0);
  await water.set({ repeat: true }); assert.deepEqual(water.state().template.map((t) => t.ml), [450]);
});
test('Reset puts every setting back, keeps drinks and plan, and one Undo restores it', async () => {
  const { water } = setup({ personalGoal: () => 2750 }); await water.load();
  await water.set({ goal: 3000, unit: 'oz', ncup: 'Cup', showChart: false, anim: false, snooze: 45 }); await water.add(250, { plan: null }); await water.addPlan(900, 250);
  const snap = water.snapshot(); await water.reset(); const s = water.state();
  assert.deepEqual([s.goal, s.unit, s.ncup, s.showChart, s.anim, s.snooze], [2750, DEFAULTS.unit, DEFAULTS.ncup, true, true, DEFAULTS.snooze]);
  assert.deepEqual([water.total(), water.plan().length], [250, 1]);
  await water.revert(snap); assert.deepEqual([water.state().goal, water.state().unit, water.state().showChart], [3000, 'oz', false]);
});
async function seedDays(store, n, ml = 2000) { for (let i = 0; i < n; i++) { const d = addDays(DAY, -i); await store.create('water', { date: d, sips: [{ id: 'x' + i, ml, at: 600 }], plan: null, goalMl: 2000, bonusMl: 0, totalMl: ml }, { id: d }); } }
test('the streak does not stop at the 120-day window: five years count, in the engine and in the peek', async () => {
  const { water, store, server } = setup(); await seedDays(store, 1826);
  await water.load(); assert.equal(water.streak(), 1826);
  const days = await store.query('water', [['date', '>=', windowFrom(DAY)]]), w = await loadOlder(store, stateFrom({ set: null, tpl: null, days, today: DAY }), DAY);
  assert.equal(readView(w, { today: DAY, now: 780 }).streak, 1826);
  const snap = water.snapshot(); await water.add(250, { plan: null }); await water.revert(snap); assert.equal(water.streak(), 1826);
  assert.equal(server.read('users/ann/water/' + addDays(DAY, -1000)).totalMl, 2000);
});
test('filling a gap far back extends the streak past the window; Undo does not wipe the older days', async () => {
  const { water, store, server } = setup(); await seedDays(store, 400);
  const gap = addDays(DAY, -100); await store.create('water', { date: gap, sips: [], plan: null, goalMl: 2000, bonusMl: 0, totalMl: 0 }, { id: gap });
  await water.load(); assert.equal(water.streak(), 100);
  const snap = water.snapshot(); await water.add(2000, { date: gap, at: 600, plan: null }); assert.equal(water.streak(), 400);
  await water.revert(snap); assert.equal(water.streak(), 100); assert.equal(server.read('users/ann/water/' + addDays(DAY, -300)).totalMl, 2000);
});
test('plan rows say missed, due now, drank at, reminder on; rows carry their controls', async () => {
  const { water } = setup(); await water.load();
  const a = await water.addPlan(600, 250); await water.addPlan(660, 250); await water.addPlan(778, 250); await water.addPlan(900, 250);
  await water.drinkPlanned(a.id); await water.add(100, { plan: water.plan()[1].id });
  assert.ok(text(SH.plan(view(water), { plan: { t: '', ml: '500' } }).b).includes('100 ml of 250 ml'));
  const h = SH.plan(view(water), { plan: { t: '', ml: '500' } }).b, t = text(h);
  for (const w of ['Drank at 10:00', 'Missed', 'Due now', 'reminder on']) assert.ok(t.includes(w), w);
  for (const c of ['wt.ptnow|', 'wt.skip|', 'wt.premind|', 'wt.rm|']) assert.ok(h.includes(c), c);
  assert.ok(h.includes('data-bind="plan.ml"'));
});
test('the five "Show" switches hide their parts, and the plan and chart being off leaves a way to settings', async () => {
  const { water } = setup(); await water.load(); await water.addPlan(900, 250); await water.add(250, { plan: null });
  const all = () => ['L', 'W', 'T'].map((s) => V.widgetBody(view(water), s, 'precision'));
  for (const h of all()) assert.ok(/streak/.test(h));
  assert.match(all()[0], /bars7btn/); assert.match(all()[0], /Plan · /); assert.match(all()[1], /chart30/);
  await water.set({ showPlan: false, showChart: false, showStreak: false, showPattern: true });
  const [L, W, T] = all();
  for (const h of [L, W, T]) { assert.ok(!/streak|Plan · |bars7btn|chart30|wt\.auto|wsplit/.test(h)); assert.match(h, /wt\.settings/); assert.match(h, /wt\.pattern/); assert.ok(text(h).includes('Next ' + timeText('15:00')), text(h)); }
  await water.set({ showPattern: false }); assert.ok(!V.widgetBody(view(water), 'L', 'precision').includes('wt.pattern')); assert.ok(!SH.days(view(water)).b.includes('wt.pattern'));
});
test('When you drink: the busiest hour of the last 7 days', async () => {
  const { water } = setup(); await water.load(); await water.add(500, { at: 500, plan: null }); await water.add(200, { at: 700, plan: null });
  const c = SH.pattern(view(water), { pattern: water.pattern() });
  assert.match(c.b, /Busiest around 8:00/); assert.equal((c.b.match(/<i /g) || []).length, RULES.hourTo - RULES.hourFrom + 1);
});
test('Your drinks and buttons: what you type or make; every choice is a row of Settings › Water (one home each, A16)', async () => {
  const { water } = setup(); await water.load(); await water.applyWeather(); await water.importHealth();
  const c = SH.settings(view(water), { info: null });
  assert.ok(!/row-sub|Turned off|24-hour time|Saved as/.test(c.b + c.sub));
  for (const k of ['showPlan', 'showChart', 'showPattern', 'showStreak', 'anim', 'notif', 'rem', 'repeat', 'match']) assert.ok(!c.b.includes('wt.set|' + k), k + ' lives in Settings › Water');
  assert.ok(!c.b.includes('wt.reset') && !c.b.includes('data-bind="set.goal"') && !c.b.includes('wt.unit'));
  assert.ok(c.b.includes('data-bind="set.ncup"') && c.b.includes('wt.dnew') && c.b.includes('#settings?p=app%3Awater'));
  const { SETTINGS } = await import('./settings.js'), ids = [...SETTINGS.notifications, ...SETTINGS.groups.flatMap((g) => g.rows), ...SETTINGS.automations].map((r) => r.owner).filter(Boolean);
  for (const k of ['showPlan', 'showChart', 'showPattern', 'showStreak', 'anim', 'notif', 'rem', 'repeat', 'match', 'goal', 'snooze', 'every', 'start', 'end', 'cafLimit', 'challengeDays', 'weatherGoal', 'healthImport', 'auto.follow', 'auto.replan', 'auto.goal']) assert.ok(ids.includes('water.' + k), k);
  assert.match(SH.settings(view(water), { info: 'third' }).b, /Size 0 hides it/);
});
test('insight cards show friendly dates, never 2026-12-07', () => {
  assert.equal(friendly('Week of 2026-12-07'), 'Week of Mon 7 Dec');
  const h = cardHtml({ id: 'D5', question: 'q', headline: 'h', support: 's 2026-12-07', why: { numbers: [{ label: '2026-12-08', value: 1 }], tables: [{ title: 't', cols: ['Day'], rows: [['2026-12-09']] }] } }, true);
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(h)); assert.match(h, /Wed 9 Dec/);
});
test('notification permission is asked through the notifier port; only its "granted" counts', async () => {
  const port = (r) => ({ requestPermission: async () => r });
  for (const r of ['granted', 'denied', 'none']) assert.equal(await askNotify(port(r)), r);
  assert.equal(await askNotify({ requestPermission: async () => { throw new Error('x'); } }), 'denied'); assert.equal(await askNotify(null), 'none');
});
test('snooze quiets the due reminder for the snooze time and keeps the drink where it is; the banner stands in the top row', async () => {
  const { water, now } = setup(); await water.load(); await water.set({ snooze: 5 }); const p = await water.addPlan(778, 250);
  const body = () => withBanner(view(water), V.widgetBody(view(water), 'M', 'precision'));
  assert.equal(water.due().id, p.id); assert.match(body(), /wt\.snooze\|/); assert.match(body(), /wt\.skip\|/);
  water.snoozeReminder(p.id); assert.equal(water.due(), null); assert.ok(!body().includes('wt.snooze|')); assert.equal(water.plan()[0].time, 778);
  now.m = 785; assert.equal(water.due().id, p.id, 'back after 5 minutes, still inside the 15-minute window');
  water.snoozeReminder(p.id); water.unsnooze(p.id); assert.equal(water.due().id, p.id);
});
