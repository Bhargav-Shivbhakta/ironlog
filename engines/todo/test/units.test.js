// Everything that is not the engine-on-the-store: migration, morning card, reminders, adapters, capture, exchange, repeat, automations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../model.js';
import * as D from '../digest.js';
import * as R from '../reminders.js';
import * as A from '../adapters.js';
import * as C from '../capture.js';
import * as X from '../exchange.js';
import * as AU from '../automations.js';
import * as SH from '../share.js';
import * as F from '../focus.js';
import { parse } from '../parse.js';
import { addMonths } from '../dates.js';

const ctx = { today: '2026-12-14', nowMin: 540, me: 'alex', people: [{ id: 'sam', name: 'Sam' }], lists: [], tasks: [] };
const T = (o) => M.normalize({ id: o.id || 'x' + Math.random().toString(36).slice(2, 7), title: 't', ...o });

test('migration: every old task arrives, counts match, done and repeat survive', () => {
  const old = Array.from({ length: 40 }, (_, i) => ({ id: i, title: 'Task ' + i, due: i % 3 ? '2026-12-' + String(10 + (i % 15)).padStart(2, '0') : '', done: i % 4 === 0, priority: i % 4, repeat: i % 5 === 0 ? 'weekly' : '' }));
  const out = old.map((o) => M.fromLive(o, ctx)), chk = M.migrationCheck(old, out);
  assert.equal(chk.ok, true); assert.equal(chk.oldCount, 40); assert.equal(chk.newCount, 40); assert.equal(out[5].repeat.freq, 'weekly');
  assert.equal(M.migrationCheck(old, out.slice(1)).ok, false);
});
test('morning card: counts, wording, skip, nothing to say', () => {
  const all = [T({ due: '2026-12-10' }), T({ due: '2026-12-12' }), T({ due: '2026-12-14' }), T({ due: '2026-12-14', done: true })];
  const m = D.morning(all, '2026-12-14'); assert.equal(m.text, '3 today. 2 are overdue. Move them to today?'); assert.deepEqual(m.choices, ['today', 'spread', 'pick']);
  assert.equal(D.morning(all, '2026-12-14', { skipped: '2026-12-14' }), null); assert.equal(D.morning([], '2026-12-14'), null);
  assert.equal(D.morning([T({ due: '2026-12-14' })], '2026-12-14').text, '1 task today.');
  const sp = D.spread(D.overdueOf(all, '2026-12-14'), all, '2026-12-14', { perDay: 1 }); assert.equal(sp.length, 2); assert.notEqual(sp[0].due, sp[1].due);
});
test('reminders: lead by priority, quiet hours, snooze, reconcile, hidden title', () => {
  const s = { on: true }, now = { today: '2026-12-14', nowMin: 480 };
  const t = T({ id: 'a', due: '2026-12-14', dueTime: '09:00', priority: 3 }), late = T({ id: 'b', due: '2026-12-14', dueTime: '07:10' });
  const p = R.plan([t, late, T({ id: 'c', due: '2026-12-14' }), T({ id: 'd', due: '2026-12-14', dueTime: '10:00', done: true })], now, s, 'Pacific/Auckland');
  const ids = p.map((r) => r.id); assert.ok(ids.includes('task:a:due') && ids.includes('task:a:overdue')); assert.ok(!ids.some((i) => /:c:|:d:/.test(i)));
  assert.equal(p.find((r) => r.id === 'task:a:due').time, '08:30'); assert.equal(p.find((r) => r.id === 'task:a:due').tz, 'Pacific/Auckland');
  assert.equal(R.plan([t], now, { on: false }, 'UTC').length, 0);
  assert.deepEqual(R.afterQuiet({ date: '2026-12-14', time: '23:00' }, R.cfg().quiet, 1), { date: '2026-12-15', time: '07:00' });
  assert.deepEqual(R.afterQuiet({ date: '2026-12-14', time: '03:00' }, R.cfg().quiet, 1), { date: '2026-12-14', time: '07:00' });
  assert.equal(R.afterQuiet({ date: '2026-12-14', time: '23:00' }, R.cfg().quiet, 3).time, '23:00');
  const rec = R.reconcile([{ id: 'x', date: '2026-12-14', time: '08:00' }, { id: 'task:a:due', date: '2026-12-14', time: '08:30' }], p); assert.deepEqual(rec.cancel, ['x']); assert.ok(!rec.schedule.some((r) => r.id === 'task:a:due'));
  const r1 = p.find((r) => r.id === 'task:a:due'); assert.equal(R.message(r1, { title: 'Blood test result' }, s).body, 'A task is due soon'); assert.equal(R.message(r1, { title: 'Blood test result' }, { on: true, showTitle: true }).body, 'Blood test result');
  assert.deepEqual(R.snoozeTo({ today: '2026-12-14', nowMin: 1410 }, 60), { date: '2026-12-15', time: '00:30' });
});
test('adapters: every error code gives a plain message; off, timeout and retry behave', async () => {
  const mk = (fn, o) => A.createPushClient({ call: fn, opts: { online: () => true, timeoutMs: 20, ...(o || {}) } });
  for (const code of ['unauthenticated', 'rate-limit', 'no-key', 'not-paid', 'invalid', 'permission', 'ai-cap']) { const r = await mk(async () => { throw { code }; }).status(); assert.equal(r.ok, false); assert.ok(r.message.length > 10, code); assert.ok(r.fallback, code); }
  assert.equal((await A.createPushClient({ call: async () => ({}), enabled: () => false }).status()).code, 'off');
  assert.equal((await A.createPushClient({ call: async () => ({}), opts: { online: () => false } }).status()).code, 'offline');
  assert.equal((await A.createPushClient({}).status()).code, 'unavailable');
  let n = 0; const flaky = mk(async () => { if (n++ === 0) throw { code: 'unavailable' }; return { enabled: true, vapidPublicKey: 'k' }; }); assert.equal((await flaky.status()).ok, true); assert.equal(n, 2);
  assert.equal((await mk(() => new Promise(() => {}), { retries: 0 }).status()).code, 'timeout');
  const ai = (resp) => A.createAiClient({ call: async () => resp, opts: { online: () => true } });
  assert.deepEqual((await ai({ steps: ['  a  ', '', 'b'] }).breakDown('Plan a trip')).steps, ['a', 'b']); assert.equal((await ai({ steps: [] }).breakDown('x')).code, 'bad-response'); assert.equal((await ai({}).breakDown('  ')).code, 'invalid');
  const d = await ai({ tasks: [{ title: 'Buy rice', due: '2026-13-99x', time: '25:00', priority: 9 }, { title: '' }] }).splitDump('buy rice'); assert.deepEqual(d.tasks, [{ title: 'Buy rice', due: null, time: null, priority: 3 }]);
  assert.equal((await ai({ freq: 'fortnightly', every: 1 }).parseRepeat('x')).code, 'bad-response');
  assert.equal((await A.createStorageClient({ call: async () => ({ path: 'p' }) }).upload({ file: { size: 6e6 } })).code, 'too-big');
  assert.equal((await A.createMapsClient({ call: async () => ({ minutes: 12.4 }), opts: { online: () => true } }).route({ from: { lat: 1, lon: 2 }, to: { lat: 95, lon: 2 } })).code, 'invalid');
  assert.equal((await A.createMapsClient({ call: async () => ({ minutes: 12.4 }), opts: { online: () => true } }).route({ from: { lat: 1, lon: 2 }, to: { lat: 3, lon: 2 } })).minutes, 12);
  const v = await A.createVoiceClient({ device: async () => { throw { error: 'not-allowed' }; } }).listen(); assert.equal(v.code, 'permission');
  assert.equal((await A.createVoiceClient({ device: async () => '  buy milk ' }).listen()).text, 'buy milk');
  assert.equal((await A.createCircleClient({ call: async () => ({}) }).invite({ circleId: 'c', role: 'owner' })).code, 'invalid');
});
test('capture: a spoken run-on becomes tasks; lists stay together; share, email and command', () => {
  assert.deepEqual(C.splitDump('call the plumber thursday, buy rice and ask sam about the parcel'), ['call the plumber thursday', 'buy rice', 'ask sam about the parcel']);
  assert.deepEqual(C.splitDump('buy milk, eggs and bread'), ['buy milk, eggs, bread']); assert.deepEqual(C.splitDump('- one\n- two\n3) three'), ['one', 'two', 'three']);
  assert.equal(C.splitDump(Array.from({ length: 60 }, (_, i) => 'item ' + i).join('\n')).length, 25); assert.deepEqual(C.splitDump('   \n ;'), []);
  const p = C.preview('Call Sam tomorrow; pay rent friday !3', ctx); assert.equal(p.length, 2); assert.equal(p[1].task.priority, 3);
  assert.equal(C.fromShare({ title: 'Nice article', text: 'read https://example.com/a later' }, ctx).link, 'https://example.com/a');
  const e = C.fromEmail({ subject: 'Fwd: Re: Invoice due friday', body: 'See https://example.com/i' }, ctx); assert.equal(e.title, 'Invoice'); assert.equal(e.link, 'https://example.com/i');
  assert.equal(C.fromCommand('/do?cmd=add%20buy%20milk%20tomorrow'), 'buy milk tomorrow'); assert.equal(C.fromCommand('/do'), null);
});
test('exchange: CSV round trip with commas, quotes and newlines; formulas are defused; importers are recognised', () => {
  const tasks = [T({ title: 'Buy "good" milk, eggs', notes: 'line1\nline2', due: '2026-12-20', priority: 2, tags: ['home', 'food'] }), T({ title: '=HYPERLINK("x")', done: true }), T({ title: '+1 call' })];
  const csv = X.exportCSV(tasks), rows = X.parseCSV(csv); assert.equal(rows.length, 4); assert.equal(rows[1][0], 'Buy "good" milk, eggs'); assert.equal(rows[1][10], 'line1\nline2');
  assert.ok(rows[2][0].startsWith("'=")); assert.ok(rows[3][0].startsWith("'+"));
  const back = X.importCSV(csv, {}); assert.equal(back.tasks.length, 3); assert.equal(X.readJSON('{"app":"todo","version":1,"tasks":[{"title":"x"}]}').tasks.length, 1); assert.equal(X.readJSON('nope').ok, false);
  assert.equal(X.sniff(X.parseCSV('TYPE,CONTENT,PRIORITY\ntask,a,1')), 'todoist'); assert.equal(X.sniff(X.parseCSV('List Name,Title,Content,Due Date\nHome,a,,2026-12-01')), 'ticktick');
});
test('repeat: month ends clamp, leap day, weekday rules', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(addMonths('2028-01-31', 1), '2028-02-29'); assert.equal(addMonths('2026-12-31', 2), '2027-02-28'); assert.equal(addMonths('2026-03-15', -3), '2025-12-15');
  const t = T({ due: '2026-01-31', repeat: { freq: 'monthly', every: 1 }, title: 'rent' }); const c = M.completion(t, { who: 'alex', today: '2026-01-31', nowIso: '2026-01-31T10:00:00Z' }); assert.equal(c.spawn.due, '2026-02-28'); assert.equal(c.patch.done, true);
  assert.equal(M.completion(T({ due: '2026-01-31' }), { who: 'a', today: '2026-01-31', nowIso: 'x' }).spawn, null);
  const pr = parse('water plants every other friday', ctx); assert.deepEqual([pr.repeat, pr.freqDays, pr.repWd], ['everyNDays', 14, 5]);
});
test('automations: modes, daily cap of three, bill and trip tasks, ids stay stable', () => {
  assert.equal(AU.modeOf({}, 'AUT-010'), 'do'); assert.equal(AU.modeOf({ auto: { 'AUT-010': 'off' } }, 'AUT-010'), 'off'); assert.equal(AU.modeOf({ auto: { 'AUT-010': 'zzz' } }, 'AUT-010'), 'do'); assert.deepEqual(AU.MODES, ['do', 'ask', 'off']);
  const existing = [1, 2, 3].map((i) => T({ title: 'x' + i, from: { app: 'budget', ref: 'b' + i }, addedOn: '2026-12-14' })); assert.equal(AU.room(existing, '2026-12-14'), 0); assert.equal(AU.room(existing, '2026-12-15'), 3);
  const bill = { id: 'b9', name: 'Power bill', due: '2026-12-16', amount: 80 }, a = AU.billTask(bill, [], '2026-12-14'); assert.equal(a.task.from.ref, 'b9'); assert.equal(AU.billTask(bill, [a.task], '2026-12-14'), null); assert.equal(AU.billTask({ ...bill, due: '2027-02-01' }, [], '2026-12-14'), null); assert.equal(AU.billTask({ ...bill, paid: true }, [], '2026-12-14'), null);
  assert.ok(AU.IDS.length >= 12); for (const id of AU.IDS) assert.ok(AU.AUTOMATIONS[id].name && AU.AUTOMATIONS[id].does, id);
});
test('share: roles limit what a person can do; invite preview says what the other person sees', () => {
  assert.equal(SH.can('viewer', 'edit'), false); assert.equal(SH.can('editor', 'edit'), true); assert.equal(SH.can('owner', 'invite'), true); assert.equal(SH.can('editor', 'invite'), false);
  assert.match(SH.invitePreview('viewer', 'Home'), /cannot change anything/); assert.match(SH.invitePreview('editor', 'Home'), /"Home"/); assert.equal(SH.invitePreview('owner', 'x'), null);
});
test('focus: 25 minutes, pause keeps time, finished only after the time', () => {
  const s = F.start('t1', 0); assert.equal(F.finished(s, 24 * 60000), false); assert.equal(F.finished(s, 25 * 60000), true);
  const p = F.pause(s, 10 * 60000); assert.equal(F.left(p, 99 * 60000), F.left(p, 10 * 60000)); assert.equal(F.elapsedMin(F.resume(p, 50 * 60000), 65 * 60000), 25);
});
