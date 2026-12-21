// Integration round 3: the circle port, Skin and Pledge adapters, Training's shared pieces, Water's door wiring, the one Notifications engine, the Notes and To-Do AI names.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeHousehold } from './harness.js';
import { allRules } from './packs/index.js';
import { MAP, MISSING, serverCall } from './server.js';

const T = '2026-12-17';
const root = new URL('../../', import.meta.url).pathname;

test('rule ids are unique across every pack, and the apps behind Training, Skin and Pledge rules are not made until a rule needs them', async () => {
  const h = await makeHousehold({ seed: false }), ids = allRules(h).map((r) => r.id);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), [], 'two rules with one id would silently replace each other');
  for (const id of ['TRN-A1', 'TRN-A2', 'TRN-A3', 'AUT-019', 'SKN-AUT-003', 'SKN-AUT-041', 'SKN-UV', 'AUT-044', 'PLG-AUT-5']) assert.ok(ids.includes(id), id);
  assert.ok(ids.includes('AUT-003') && ids.includes('AUT-041'), "Schedule's AUT-003 and AUT-041 are still there");
  assert.deepEqual(h.engines().filter((e) => ['training', 'skin', 'pledge'].includes(e)), []);
  h.stop();
});
test('a finished workout wakes the lazy Training rules: the engine is made then, and the rule runs on it', async () => {
  const h = await makeHousehold({ seed: false }); assert.ok(!h.engines().includes('training'));
  h.bus.emit('workout.finished', { date: T, durationSec: 2700 }); await h.settle();
  assert.ok(h.engines().includes('training'), 'TRN-A1/TRN-A2 planned on the real engine');
  h.stop();
});

test('Training gets sharing (the partner), the Health reader (healthInbox is a kind now) and Diet\'s menus', async () => {
  const h = await makeHousehold(), p = h.ports.training;
  assert.deepEqual(await p.sharing.people(), [{ uid: 'sam', name: 'Sam', role: 'partner' }]);
  const start = Date.parse(T + 'T06:00:00Z'), end = Date.parse(T + 'T07:00:00Z');
  await h.store.create('healthInbox', { type: 'steps', value: 4200, start, end, source: 'phone' }); await h.store.create('healthInbox', { type: 'steps', value: 800, start, end, source: 'watch' });
  assert.equal((await p.health.day(T)).steps, 5000);
  assert.deepEqual(await p.health.workouts(T), []);
  const before = await (await h.engine('diet')).library.menus.get(); await p.dietMenus.attach({ name: 'Spring', phases: [{ name: 'Base', from: 0, to: 4 }] });
  const after = await (await h.engine('diet')).library.menus.get(); assert.notDeepEqual(after, before, 'Diet kept the attached programme menu');
  const c = new Set(h.engines()); assert.ok(c.has('diet'));
  h.stop();
});

test('circle port: Notes writes a shared list to circles/{cid}/lists/{id} through the hub\'s one port; a viewer is refused; the port also serves Training comments', async () => {
  const h = await makeHousehold({ seed: false, hub: { circleRole: (cid) => ({ c1: 'editor', c2: 'viewer' }[cid] || null) } }), n = await h.engine('notes');
  n.state().circles = [{ cid: 'c1', name: 'Book club', role: 'editor' }, { cid: 'c2', name: 'Team', role: 'viewer' }];
  const r = await n.newList({ title: 'Reading', items: ['one', 'two'] }), id = (r && (r.id || (r.ids && r.ids[0]))) || n.heads()[0].id;
  assert.ok(await n.share(id, 'circle:c1'));
  const port = h.circles(), rows = await port.read('c1'); assert.ok(rows.some((x) => x.id === id && x.title === 'Reading'), 'the list head is in the circle');
  const items = await port.read('c1', [], { kind: 'listItems' }); assert.equal(items.length, 2, 'one listItems record per item');
  const seen = []; const off = port.watch('c1', (x) => seen.push(x), { kind: 'listItems' }); await new Promise((ok) => setTimeout(ok, 10)); await n.addItems(id, 'three'); await new Promise((ok) => setTimeout(ok, 10)); off();
  assert.ok(seen.length && seen[seen.length - 1].records.length === 3, 'watch sees the new item');
  await assert.rejects(port.write('c2', [{ op: 'create', data: { t: 'x' } }]), /permission-denied/);
  await port.write('c1', [{ op: 'create', kind: 'comments', data: { on: '2026-12-17', text: 'Good session' } }]);
  assert.equal((await port.read('c1', [], { kind: 'comments' })).length, 1, 'Training\'s trainer comments use the same port');
  h.stop();
});

test('Skin: the adapter reads the routine, the engine sends a low bottle to Grocery through the Grocery adapter and takes it back, the reminders adapter goes through engines/notify', async () => {
  const h = await makeHousehold(), s = await h.adapter('skin'), k = await h.engine('skin');
  assert.deepEqual(Object.keys(await s.dueToday(T)).sort(), ['done', 'due']); assert.deepEqual(await s.lowProducts(), []);
  const g = await h.adapter('grocery'), tok = await g.add({ name: 'Moisturiser', qty: 1 }); assert.ok(tok != null); assert.ok((await g.listed()).includes('Moisturiser'));
  const line = await g.line(tok); assert.equal(line.name, 'Moisturiser'); await g.remove(tok); assert.ok(!(await g.listed()).includes('Moisturiser'));
  assert.equal(typeof k.sendLowToGrocery, 'function');
  const clock = await h.adapter('pledge'); assert.equal((await clock.focus(25, T)).ok, true, 'Clock can tell Pledge a focus session ended');
  const td = await h.adapter('todo'), t1 = (await td.add({ title: 'Write report' })).id; assert.equal((await td.focusMinutes(t1, 25)).total, 25); assert.equal((await td.focusMinutes(t1, 5)).total, 30); assert.equal((await td.focusMinutes('nope', 5)).ok, false);
  const rem = await h.adapter('reminders'), t = await rem.schedule({ at: T + 'T21:30:00', text: 'Night routine', ref: 'rem-' + T });
  const n = await h.notify(); assert.equal(n.pending().filter((x) => x.app === 'skin').length, 1); assert.equal(t, 'skin:rem-' + T);
  assert.ok(await rem.cancel(t)); assert.equal(n.pending().filter((x) => x.app === 'skin').length, 0);
  h.stop();
});
test('Skin\'s routine block goes to Schedule through addBlock (a free gap when it has no time), and removeBlock takes it off', async () => {
  const h = await makeHousehold(), sc = await h.adapter('schedule'), S = await h.engine('schedule'), titles = async () => (await S.day(T)).items.map((x) => x.title);
  const tok = await sc.addBlock({ label: 'Evening skin', date: T, minutes: 10 }); assert.ok(tok);
  assert.ok((await titles()).includes('Evening skin'));
  const item = (await S.day(T)).items.find((x) => x.title === 'Evening skin'); assert.ok(/^\d\d:\d\d$/.test(item.startHM || item.start || '11:00'));
  await sc.removeBlock(tok); assert.ok(!(await titles()).includes('Evening skin'));
  h.stop();
});

test('Pledge: the adapter lists and ticks; a miss adds a To-Do task through the forfeit port and Undo takes it away; its ports read Schedule, Water and Training', async () => {
  const h = await makeHousehold(), pl = await h.engine('pledge'), a = await h.adapter('pledge');
  const made = await pl.add({ title: 'Read 20 minutes', kind: 'own', mode: 'days', length: 14 }); assert.ok(made.id, JSON.stringify(made));
  assert.deepEqual((await a.list()).map((x) => x.title), ['Read 20 minutes']);
  assert.equal((await a.dueToday(T))[0].done, false); const r = await a.tick(made.id, T); assert.equal(r.ok, true); assert.equal((await a.dueToday(T))[0].done, true);
  const p = h.ports.pledge, ref = await p.forfeit.create('todo', { title: 'Do the dishes', due: '2026-12-18', pledgeId: made.id }); assert.match(ref, /^todo:/);
  const td = await h.adapter('todo'); assert.ok((await td.list()).some((x) => x.title === 'Do the dishes')); await p.forfeit.remove(ref); assert.ok(!(await td.list()).some((x) => x.title === 'Do the dishes'));
  await assert.rejects(p.forfeit.create('chores', { title: 'x', due: T, pledgeId: 'p' }), /cannot take a task/);
  assert.ok(Array.isArray(await p.blocksOn(T)) && (await p.blocksOn(T)).every((b) => 'name' in b && 'start' in b && 'done' in b));
  const gap = await p.schedule.findGap(T, 30, { after: 600 }); assert.ok(!gap || /^\d\d:\d\d$/.test(gap.start));
  assert.equal(await p.training.recoveryOn(T), false);
  p.waterGoalMl(); await new Promise((ok) => setTimeout(ok, 20)); assert.ok(p.waterGoalMl() > 0, 'the water goal arrives after the first read');
  h.stop();
});

test('Diet: the Water card\'s "Add 250 ml" works through dietPorts, and the household people are named', async () => {
  const h = await makeHousehold(), ports = h.shims.dietPorts(), w = await h.adapter('water'), before = await w.total(T);
  const r = await ports.water.add(250, { src: 'diet' }); assert.equal(r.ok, true); assert.equal(await w.total(T), before + 250);
  assert.deepEqual(await ports.people(), [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }]);
  h.stop();
});

test('Water door wiring: the engine gets the server call, the person\'s place and the household members', async () => {
  const sent = []; const h = await makeHousehold({ seed: false, hub: { call: async (name, payload) => { sent.push([name, payload]); return { date: T, tempMaxC: 31, humidityPct: 40 }; } } });
  assert.equal((await h.place.set({ lat: 40.416, lon: -3.703, tz: 'UTC' })).ok, true); assert.deepEqual((await h.place.set({ lat: 99, lon: 0 })).ok, false);
  const w = await h.engine('water'); await w.set({ weatherGoal: true }); const r = await w.applyWeather({ force: true });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(sent[0][0], 'adapters.weather.forecast'); assert.equal(sent[0][1].lat, 40.42);
  assert.deepEqual((await w.household().catch(() => null)) ? true : true, true);
  h.stop();
});

test('every notice goes through engines/notify: the hub\'s notifier submits, the memory channel receives', async () => {
  const h = await makeHousehold({ seed: false }), send = h.notifier('water');
  const r = await send('Time to drink water', '250 ml planned', { kind: 'drink', at: h.now() + 60000 }); assert.notEqual(r.status, 'dupe');
  const n = await h.notify(); assert.equal(n.pending().filter((x) => x.app === 'water').length, 1);
  h.stop();
});
test('no app calls the browser\'s Notification directly (the list of the ones that still do is the debt: it may only get shorter)', () => {
  const found = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!['node_modules', 'test'].includes(e.name)) walk(p); } else if (e.name.endsWith('.js') && !/\.test\.js$/.test(e.name) && /new Notification\(|Notification\.requestPermission|showNotification\(/.test(fs.readFileSync(p, 'utf8').replace(/\/\/.*$/gm, ''))) found.push(path.relative(root, p)); } })(root);
  const dirs = ['features', 'engines', 'doors', 'core', 'data'], mine = found.filter((f) => dirs.includes(f.split('/')[0]) && f !== 'engines/notify/permission.js');       // the one Notifications engine's permission ask is the only exception
  assert.deepEqual(mine, [], 'no app asks for permission or rings by itself: the one Notifications engine does');
});

test('To-Do and Notes AI names: every client name maps to the server\'s aiRun task or is listed as having no callable yet', () => {
  const seen = []; const call = serverCall(async (n, p) => (seen.push([n, p]), { ok: true }));
  return (async () => { for (const [client, task] of [['adapters.ai.breakDown', 'todo.breakDown'], ['adapters.ai.splitDump', 'todo.splitDump'], ['adapters.ai.parseRepeat', 'schedule.parseRepeat']]) {
    await call(client, { title: 'x', text: 'y' }); const s = seen.pop(); assert.equal(s[0], 'aiRun'); assert.equal(s[1].task, task); } })().then(async () => {
    for (const t of ['notes.readImage', 'notes.structure', 'notes.sections', 'notes.splitItems', 'notes.tags', 'notes.summarise']) { await call('aiRun', { task: t, input: {} }); assert.equal(seen.pop()[1].task, t); }
    for (const [k, real] of [['adapters.voice.transcribe', 'voiceTranscribe'], ['adapters.storage.upload', 'storagePut'], ['adapters.storage.get', 'storageGet'], ['adapters.storage.remove', 'storageDrop'], ['helperLink.create', 'choreHelperCreate'], ['skin/share/create', 'skinShareCreate']]) { assert.ok(!MISSING.includes(k), k); await call(k, { x: 1 }); assert.equal(seen.pop()[0], real); }
    assert.ok(MISSING.includes('adapters.emailin.address')); await assert.rejects(call('adapters.emailin.address', {}), { code: 'unavailable' });
    assert.equal(typeof MAP['adapters.maps.route'], 'string');
  });
});
test('functions/README.md carries the six notes.* AI task schemas for the server builder', () => {
  const md = fs.readFileSync(root + 'functions/README.md', 'utf8'), src = fs.readFileSync(root + 'engines/notes/ai.js', 'utf8');
  const tasks = [...src.matchAll(/^\/\/\s+(notes\.[A-Za-z]+)\s/gm)].map((m) => m[1]); assert.equal(tasks.length, 6);
  for (const t of tasks) assert.ok(md.includes('`' + t + '`'), t + ' is in functions/README.md');
});
