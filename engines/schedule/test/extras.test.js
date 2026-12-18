import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './wiring.js';
import * as X from '../extras.js';
import { createNotify, memoryChannel, createDelivery } from '../../notify/index.js';

const fakeClock = () => { const c = { f: { phase: 'idle' }, started: [], focus: () => c.f, startFocus: async (o) => { c.started.push(o); c.f = { phase: 'work', paused: false, endAt: 5000 + o.work * 60000, label: o.label, left: 0 }; return { msg: 'Focus started', undo: async () => { c.f = { phase: 'idle' }; } }; },
  pauseFocus: async () => { c.f = { ...c.f, paused: true, left: 600 }; }, resumeFocus: async () => { c.f = { ...c.f, paused: false, endAt: 99999999 }; }, endFocus: async () => { c.f = { phase: 'idle' }; return { msg: '12 min of focus saved' }; } }; return c; };

test('focus: starts from a block through the Clock, shows the time left, pauses, resumes, ends; no Clock or a second start gives a plain message', async () => {
  const none = setup(); assert.equal(none.focusState(), null); assert.equal((await none.focusStart({ label: 'x' })).error, 'no-clock');
  const clock = fakeClock(), S = setup({ deps: { clock } }); await S.useRoutine();
  const r = await S.focusStart({ blockId: 'b1', date: '2026-12-14', label: 'Work', minutes: 40 }); assert.match(r.msg, /40 min on Work/); assert.equal(clock.started[0].work, 40);
  const f = S.focusState(); assert.equal(f.label, 'Work'); assert.ok(f.left > 2000 && f.left <= 2400);
  assert.equal((await S.focusStart({ label: 'again' })).error, 'busy');
  await S.focusPause(); assert.equal(S.focusState().paused, true); await S.focusPause(); assert.equal(S.focusState().paused, false);
  assert.match((await S.focusEnd()).msg, /saved/); assert.equal(S.focusState(), null);
  assert.equal((await S.focusStart({ minutes: 1 })).msg.startsWith('Focus started: 5 min'), true);      // at least 5
  assert.equal(S.focusMinutesFor({ start: 600, end: 610 }, 605), 5); assert.equal(S.focusMinutesFor({ start: 600, end: 900 }, 0), 90);
});
test('any day: a real day within two years; a bad or far one says why', async () => {
  const S = setup(); await S.useRoutine();
  const a = await S.dayOn('2027-03-01'); assert.ok(a.ok); assert.equal(a.day.date, '2027-03-01'); assert.ok(a.day.blocks.length > 0);
  assert.equal((await S.dayOn('2027-13-40')).error, 'bad-date'); assert.equal((await S.dayOn('2031-01-01')).error, 'far'); assert.equal((await S.dayOn('hello')).error, 'bad-date');
  const t = await S.tick('2027-03-01', a.day.blocks[0].id, true); assert.ok(t.undo);                    // a day far ahead can be ticked
});
test('category editor: add, edit, duplicate name, colour check, limit, remove, reset a built-in, pin; each has an Undo', async () => {
  const S = setup(); await S.useRoutine();
  const a = await S.catSave({ label: 'Reading', color: '#7C3AED', words: 'book, novel,=bedtime story, book' }); assert.ok(a.ok); assert.match(a.key, /^c-reading/);
  let c = await S.categories(); const one = c.cats.find((x) => x.key === a.key); assert.deepEqual(one.words, ['book', 'novel', '=bedtime story']); assert.equal(one.builtin, false);
  assert.equal(X.parseWords('a,\n b ,A').length, 2);
  const day = await S.day('2026-12-14'); assert.ok(day.cats.some((x) => x.key === a.key));
  assert.equal((await S.catSave({ label: 'reading', color: '#7C3AED', words: '' })).error, 'dup'); assert.equal((await S.catSave({ label: '', color: '#7C3AED' })).error, 'label'); assert.equal((await S.catSave({ label: 'Z', color: 'red; x' })).error, 'color');
  const e = await S.catSave({ key: a.key, label: 'Books', color: '#16A34A', words: 'book' }); assert.equal((await S.categories()).cats.find((x) => x.key === a.key).label, 'Books'); await e.undo(); assert.equal((await S.categories()).cats.find((x) => x.key === a.key).label, 'Reading');
  const w = await S.catSave({ key: 'work', label: 'Job', color: '#2563EB', words: 'job' }); assert.equal((await S.categories()).cats.find((x) => x.key === 'work').label, 'Job'); const rs = await S.catRemove('work'); assert.match(rs.msg, /back to how it was/); assert.equal((await S.categories()).cats.find((x) => x.key === 'work').label, 'Work'); void w;
  const pn = await S.catPin('Quiet hour', a.key); assert.ok(pn.ok); assert.equal((await S.categories()).pins['quiet hour'], a.key); await pn.undo(); assert.ok(!(await S.categories()).pins['quiet hour']);
  const rm = await S.catRemove(a.key); assert.equal((await S.categories()).cats.some((x) => x.key === a.key), false); await rm.undo(); assert.equal((await S.categories()).cats.some((x) => x.key === a.key), true);
  for (let i = 0; i < 11; i++) assert.ok((await S.catSave({ label: 'Own ' + i, color: '#16A34A' })).ok); assert.equal((await S.catSave({ label: 'One too many', color: '#16A34A' })).error, 'many');
});
test('a link on a block: https only; scripts and spaces are refused', () => {
  assert.deepEqual(X.urlOk(''), { ok: true, url: '' }); assert.equal(X.urlOk('meet.example.com/room').url, 'https://meet.example.com/room'); assert.equal(X.urlOk('http://a.example.org/x').url, 'http://a.example.org/x');
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://a.example.com', 'two words.com', 'nodot', 'https://']) assert.equal(X.urlOk(bad).error, 'url', bad);
});
test('banner: the notification engine gets the coming blocks, the banner shows the newest one, Done ticks it, Snooze brings it back, a tick elsewhere clears it', async () => {
  const sent = [], delivery = createDelivery([memoryChannel(sent)]); let now = Date.parse('2026-12-14T09:00:00Z');
  const notify = createNotify({ now: () => now, tz: 'UTC', delivery });
  const S = setup({ deps: { notify, tz: 'UTC' }, hhmm: '09:00' }); await S.useRoutine(); S.state.ms = now;
  const r = await S.noticeSync('2026-12-14'); assert.ok(r.sent >= 1);
  assert.equal(await S.banner(), null);                                                // nothing has rung yet
  now = Date.parse('2026-12-14T12:20:00Z'); await notify.tick();
  const b = await S.banner(); assert.ok(b, 'a banner after the notice rang'); assert.equal(b.canDone, true);
  const s = await S.bannerAct(b, 'snooze'); assert.match(s.msg, /10 minutes/);
  const d = await S.bannerAct(b, 'done'); assert.equal(d.msg, 'Done'); assert.equal((await S.day('2026-12-14')).blocks.find((x) => x.id === b.ref.id).done, true); await d.undo();
  assert.equal(await S.banner(), null);                                                // answered once: gone
});

test('banner stays until it is dismissed or the block ends (no 90-minute limit)', async () => {
  const sent = [], delivery = createDelivery([memoryChannel(sent)]); let now = Date.parse('2026-12-14T09:00:00Z');
  const notify = createNotify({ now: () => now, tz: 'UTC', delivery });
  const S = setup({ deps: { notify, tz: 'UTC' }, hhmm: '09:00' }); await S.useRoutine(); S.state.ms = now;
  await S.noticeSync('2026-12-14'); now = Date.parse('2026-12-14T12:20:00Z'); S.state.hhmm = '12:20'; await notify.tick();
  const b = await S.banner(); assert.ok(b, 'rings');
  S.state.hhmm = '13:10'; assert.ok(await S.banner(), 'still there 50 minutes later, while the block runs');
  const end = (await S.day('2026-12-14')).items.find((i) => i.id === b.ref.id).end;
  S.state.hhmm = String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0'); assert.equal(await S.banner(), null, 'gone when the block ends');
  S.state.hhmm = '12:30'; assert.ok(await S.banner(), 'back while it runs'); await S.bannerAct(b, 'dismiss'); assert.equal(await S.banner(), null, 'dismissed stays dismissed');
});
