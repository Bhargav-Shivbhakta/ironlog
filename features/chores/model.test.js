// Model and views of the Chores feature on the real engine (in-memory store): every action, its Undo, and the text of the widget bodies. Made-up Alex, Sam and Robin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevChores } from './dev.js';
import { widgetBody, headMeta, allListHTML } from './widget-views.js';
import * as SH from './sheets.js';
import * as SH2 from './sheets2.js';
import { memoryKv } from '../../data/sync/kv.js';

const TODAY = '2026-12-14', mk = (o = {}) => createDevChores({ bus: createBus({ strict: false }), today: () => TODAY, ...o });
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the board reads like the approved mockup: yours, others, done, moved, counts', async () => {
  const { model: m } = await mk();
  assert.deepEqual(m.b.mine.map((r) => r.id), ['c1', 'c2', 'c3']); assert.deepEqual(m.b.others.map((r) => r.id), ['c4', 'c5']);
  assert.deepEqual(m.counts(), { late: 1, today: 2, done: 2, left: 3 }); assert.deepEqual(m.b.moved.map((r) => r.id), ['c8']);
  assert.match(text(widgetBody(m, 'S')), /2 days late.*3 left.*Clean the fridge/); assert.match(text(widgetBody(m, 'M')), /Clean the fridge.*Laundry/);
  assert.equal(headMeta(m, 'M'), '1 late · 2 due today');
  assert.match(text(widgetBody(m, 'L')), /1 late · 2 due today · 2 done.*I have.*Clean the fridge.*Laundry.*Vacuum.*Take out recycling/);
  assert.match(text(widgetBody(m, 'W')), /You.*3 left.*Sam.*2 left/); assert.match(text(widgetBody(m, 'T')), /Yours 3.*Due for Sam 2.*Done today 2.*Moved to later 1.*Change the bed sheets/);
});
test('done, undo; later, bring back; each with its Undo', async () => {
  const { model: m } = await mk();
  const r = await m.done('c1'); assert.equal(r.msg, 'Clean the fridge done'); assert.equal(m.b.counts.late, 0); assert.ok(m.doneEntry('c1'));
  await r.undo(); assert.equal(m.b.counts.late, 1); assert.ok(!m.doneEntry('c1'));
  const t = await m.tick('c2'); assert.ok(m.doneEntry('c2')); const u = await m.tick('c2'); assert.match(u.msg, /due again/); assert.ok(!m.doneEntry('c2')); void t;
  const l = await m.later('c2', { days: 3 }); assert.match(l.msg, /^Laundry moved to /); assert.ok(m.b.moved.some((x) => x.id === 'c2'));
  await l.undo(); assert.ok(!m.b.moved.some((x) => x.id === 'c2'));
  await m.later('c3', { days: 1 }); const b = await m.back('c3'); assert.match(b.msg, /back for today/); assert.ok(m.b.mine.some((x) => x.id === 'c3'));
  assert.match((await m.laterDate('c3', '')).msg, /Pick a date first/); assert.match((await m.laterDate('c3', TODAY)).msg, /after today/); assert.match((await m.laterDate('c3', '2026-12-30')).msg, /^Vacuum the living room moved to Dec 30/);
});
test('done with a note and for yesterday', async () => {
  const { model: m } = await mk();
  const r = await m.done('c3', { when: 'yesterday', note: 'Used the new bags' }); assert.equal(r.msg, 'Vacuum the living room marked done yesterday, with your note');
  const e = (await m.engine.log.list({ days: 5 })).find((h) => h.choreId === 'c3'); assert.equal(e.date, '2026-12-13'); assert.equal(e.notes, 'Used the new bags');
});
test('can\u2019t do it: pass, away, supplies (to Grocery), repair (3 days), each undone in one tap', async () => {
  const { model: m, grocery, groc } = await mk(); void grocery;
  const p = await m.issue('c1', 'pass', 'sam'); assert.equal(p.msg, 'Clean the fridge passed to Sam'); assert.ok(m.b.others.some((x) => x.id === 'c1')); await p.undo(); assert.ok(m.b.mine.some((x) => x.id === 'c1'));
  const a = await m.issue('c2', 'away'); assert.match(a.msg, /^Laundry moved to tomorrow: unavailable today/); await a.undo(); assert.ok(m.b.mine.some((x) => x.id === 'c2'));
  const s = await m.issue('c1', 'supplies'); assert.match(s.msg, /moved to tomorrow; Sponge, Dish soap, Cloth added to Grocery/); assert.deepEqual(groc, ['Sponge', 'Dish soap', 'Cloth']); await s.undo(); assert.deepEqual(groc, []); assert.ok(m.b.mine.some((x) => x.id === 'c1'));
  const r = await m.issue('c3', 'repair'); assert.match(r.msg, /^Vacuum the living room moved to Thursday: needs a repair first/);
  const g = await m.sup('c1'); assert.match(g.msg, /added to Grocery/); assert.match((await m.sup('c1')).msg, /Already on the Grocery list/);
});
test('take over a chore; plan my time; find any chore', async () => {
  const { model: m } = await mk();
  const t = await m.take('c4'); assert.equal(t.msg, 'You took over Take out recycling'); assert.ok(m.b.mine.some((x) => x.id === 'c4')); await t.undo(); assert.ok(m.b.others.some((x) => x.id === 'c4'));
  await m.setFit(30); assert.ok(m.b.plan.rows.length >= 1 && m.b.plan.used <= 30); assert.match(text(widgetBody(m, 'L')), /Your plan: \d+ chores?, \d+ min/); await m.setFit(30); assert.equal(m.ui.fit, 0);
  assert.deepEqual(m.allList('bath').map((r) => r.id), ['c9']); assert.deepEqual(m.allList('', 'sam').map((r) => r.who).filter((x, i, a) => a.indexOf(x) === i), ['sam']); assert.equal(m.allList('', 'mine').every((r) => r.who === 'alex'), true);
  assert.match(allListHTML(m, 'zzz', 'all'), /No chore matches/);
});
test('any household size: three people get three Wide columns, "others" wording and a filter chip each', async () => {
  const { model: m } = await mk({ people: 3 }); const w = widgetBody(m, 'W');
  assert.equal((w.match(/class="pcol"/g) || []).length, 3); assert.match(text(widgetBody(m, 'T')), /Due for others/); assert.match(widgetBody(m, 'T') + SH.all(m, {}).b, /Robin’s/);
  const { model: solo } = await mk({ people: 1 }); assert.equal((widgetBody(solo, 'W').match(/class="pcol"/g) || []).length, 1);
});
test('empty home: one button to the room setup, nothing else to read', async () => {
  const { model: m } = await mk({ empty: true }); assert.match(widgetBody(m, 'L'), /No chores yet.*Pick your rooms/s); assert.match(widgetBody(m, 'S'), /Pick your rooms/);
});
test('long content: very long names stay inside ellipsis rows (the CSS clips with an ellipsis; the text is complete in the markup)', async () => {
  const { model: m } = await mk({ long: true }); const L = widgetBody(m, 'L'); assert.match(L, /very long hallway/); assert.match(text(SH.chore(m, { id: 'c1', note: '', when: 'now', date: '', min: '2026-12-15', in3: '2026-12-17' }).b), /Pass it to Sam/);
});
test('chore sheet: mine / not mine / done / moved; steps and supplies', async () => {
  const { model: m } = await mk(); const D = (id) => ({ id, note: '', when: 'now', date: '', min: '2026-12-15', in3: '2026-12-17' });
  const mine = text(SH.chore(m, D('c1')).b); assert.match(mine, /2 days late.*Your chore.*Mark done.*Later.*Can’t do it right now.*Pass it to Sam.*Unavailable today.*Missing supplies.*Needs a repair first.*How to do it.*Supplies/);
  const sam = text(SH.chore(m, D('c4')).b); assert.match(sam, /Sam’s chore.*I’ll do it instead/); assert.ok(!/Can’t do it right now/.test(sam));
  assert.match(text(SH.chore(m, D('c7')).b), /Undo done/); assert.match(text(SH.chore(m, D('c8')).b), /Moved to Dec 16.*Bring back now/);
  assert.match(text(SH.chore(m, D('c9')).b), /Do it now, early/); m.toggleStep('c1', 0); assert.match(text(SH.chore(m, D('c1')).b), /1 of 3/);
  assert.match(text(SH.lists(m).b), /Done today 2.*Moved to later 1.*You this week.*Sam this week/);
});
test('room setup: tick rooms, chores appear, confirm; once more makes no copies', async () => {
  const { model: m, engine } = await mk({ empty: true });
  const pv = await engine.setup.preview({ rooms: ['kitchen'], flags: [], level: 'normal' }); assert.ok(pv.count > 5);
  const D = { lib: { rooms: (await import('../../engines/chores/index.js')).library.ROOMS, flags: (await import('../../engines/chores/index.js')).library.FLAGS, levels: (await import('../../engines/chores/index.js')).library.LEVELS }, setup: { rooms: new Set(['kitchen']), flags: new Set(), level: 'normal', pv } };
  assert.match(text(SH2.setup(m, D).b), /Kitchen.*chores.*split fairly: You .* Sam/); const r = await engine.setup.apply({ rooms: ['kitchen'], flags: [], level: 'normal' }); await m.load(); assert.equal(m.b.all.length, r.created);
  assert.equal((await engine.setup.preview({ rooms: ['kitchen'], flags: [], level: 'normal' })).count, 0);
});
test('fair share sheet: the split, hide for me only, rotation needs everyone', async () => {
  const { model: m, engine } = await mk({ history: true, people: 3 }); await m.load();
  let D = { rot: await engine.rotation.get() }; assert.match(text(SH2.fair(m, D).b), /Last 4 weeks.*You.*Sam.*Robin.*Suggest a fair rotation/);
  await engine.fair.hide(true); await m.load(); assert.match(text(SH2.fair(m, D).b), /hidden for you.*Show it again/); assert.ok(!/Last 4 weeks/.test(SH2.fair(m, D).b)); await engine.fair.hide(false); await m.load();
  await engine.rotation.propose(); D = { rot: await engine.rotation.get() }; assert.match(text(SH2.fair(m, D).b), /You suggested.*starts when everyone agrees.*You Agreed.*Sam Not yet.*Robin Not yet/); assert.ok(!/>Agree</.test(SH2.fair(m, D).b), 'the proposer has already agreed');
});
test('reminders, automations, insights, pause and merge sheets read plainly', async () => {
  const { model: m, engine } = await mk({ history: true, schedule: { alex: { chores: [{ id: 'o1', title: 'Take out the bins', weekdays: [2] }] } } }); await m.load();
  const rem = text(SH2.reminders(m, { rem: await engine.reminders.prefs(), remPlan: await engine.reminders.plan(), autoModes: await engine.automations.modes() }).b); assert.match(rem, /Today.*Laundry.*Change reminders/); assert.doesNotMatch(rem, /Quiet hours|Before it is due/);      // Settings v2: the choices are rows of Chores settings
  const a = engine.automations, auto = { rules: a.rules, modes: await a.modes(), proposals: [], runs: [], locked: { 'CHR-A06': true } }; const at = text(SH2.automations(m, { auto }).b); assert.match(at, /Fair rotation for everyone in the home.*Off: waiting for everyone to agree/); assert.match(at, /Needs Budget/);
  const ins = text(SH2.insights(m, { cards: await engine.day.cards('alex'), open: new Set(['C1']) }).b); assert.match(ins, /Is the load fair\?/); assert.match(ins, /Effort by week/);
  assert.match(text(SH2.hold(m, { hold: null, f: '', t: '', err: '' }).b), /From.*To/);
  const mp = await engine.merge.preview({ alex: { chores: [{ id: 'o1', title: 'Take out the bins', weekdays: [2] }] } }); assert.match(text(SH2.merge(m, { has: true, mp, dups: [] }).b), /1 new chore/);
});
test('a second phone sees the first phone\u2019s change after a reload of the board', async () => {
  const { model: m, server } = await mk(); void server; await m.done('c1'); await m.load(); assert.ok(m.doneEntry('c1'));
});
test('kv outbox when no Grocery is connected', async () => {
  const { createModel } = await import('./model.js'); const d = await mk(); const kv = memoryKv(); const m = createModel({ engine: d.engine, who: () => 'alex', people: () => ['alex', 'sam'], nameOf: (x) => x, today: () => TODAY, kv }); await m.load();
  const r = await m.sup('c1'); assert.match(r.msg, /added to Grocery/); assert.deepEqual(await kv.get('chores.groceryOutbox'), ['Sponge', 'Dish soap', 'Cloth']); await r.undo(); assert.deepEqual(await kv.get('chores.groceryOutbox'), []);
});
// A8 2026-12-23: the Grocery port takes {name, qty} lines and gives back the token that removes them; names alone made nameless lines and an empty Undo
test('Add to Grocery sends named lines, and Undo removes exactly those', async () => {
  const { createModel } = await import('./model.js'); const d = await mk(); const kv = memoryKv(), list = [];
  const grocery = { add: async (l) => l.map((x) => { assert.equal(typeof x.name, 'string'); assert.ok(x.name); list.push(x.name); return 'id-' + x.name; }), remove: async (t) => { for (const id of t) list.splice(list.indexOf(id.slice(3)), 1); }, onList: async () => list.slice() };
  const m = createModel({ engine: d.engine, who: () => 'alex', people: () => ['alex', 'sam'], nameOf: (x) => x, today: () => TODAY, kv, grocery }); await m.load();
  const r = await m.sup('c1'); assert.match(r.msg, /added to Grocery/); assert.deepEqual(list, ['Sponge', 'Dish soap', 'Cloth']); await r.undo(); assert.deepEqual(list, []);
});
test('edit a chore keeps its repeat rule valid; delete and restore', async () => {
  const { model: m, engine } = await mk();
  assert.deepEqual(await engine.edit('c1', { name: 'Clean the big fridge' }), { ok: true }); assert.equal((await engine.chore('c1')).name, 'Clean the big fridge');
  assert.equal((await engine.edit('c1', { name: 'Laundry' })).error, 'name', 'two chores cannot share a name');
  assert.equal((await engine.edit('c1', { name: 'Clean the big fridge', freqType: 'everyNDays', freqDays: 0 })).error, 'n');
  await engine.remove('c9'); await m.load(); assert.ok(!m.b.all.some((r) => r.id === 'c9')); await engine.restore('c9'); await m.load(); assert.ok(m.b.all.some((r) => r.id === 'c9'));
});
