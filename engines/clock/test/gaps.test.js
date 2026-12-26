// Rating gaps 2026-12-23: snooze limit and "get louder" per reminder (gap 7), world clock depth (gap 8), the morning briefing (gap 5). Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './wiring.js';
import * as AL from '../alarms.js';
import { nextShift, shiftWords, depth } from '../cities.js';
import { morning, weatherLine } from '../brief.js';

test('snooze limit: 2 snoozes, then only Stop; the count starts again after Stop', async () => {
  const E = await setup();
  await E.saveAlarm({ time: '6:30', label: 'Up', days: [0, 1, 2, 3, 4, 5, 6], snoozeMax: 2, ramp: true, brief: true });
  const a = E.alarms()[0]; assert.equal(a.snoozeMax, 2); assert.equal(a.ramp, true); assert.equal(a.brief, true);
  E.advance(31); await E.tick(); assert.ok(E.ringing());
  assert.equal((await E.snooze(5)).msg, 'Snoozed 5 min'); assert.equal(AL.snoozeLeftText(E.alarms()[0]), '1 snooze left');
  E.advance(6); await E.tick(); assert.ok(E.ringing(), 'rings after the first snooze');
  await E.snooze(5); assert.equal(AL.snoozeLeftText(E.alarms()[0]), 'No snoozes left');
  E.advance(6); await E.tick(); assert.ok(E.ringing());
  const r = await E.snooze(5); assert.equal(r.error, 'limit'); assert.ok(E.ringing(), 'still ringing: a refused snooze does not silence it');
  await E.stopRing(); assert.equal(E.alarms()[0].snoozes, undefined, 'Stop starts the count again');
  assert.equal(AL.canSnooze(E.alarms()[0]), true);
});
test('snooze limit: undo of a snooze puts the count back; no limit stays unlimited', async () => {
  const E = await setup();
  await E.saveAlarm({ time: '6:30', label: 'Up', days: [], snoozeMax: 1 }); E.advance(31); await E.tick();
  const z = await E.snooze(5); assert.equal(E.alarms()[0].snoozes, 1); await z.undo(); assert.equal(E.alarms()[0].snoozes, undefined);
  assert.equal(AL.snoozesLeft({}), Infinity); assert.equal(AL.snoozeLeftText({}), '');
  assert.equal(AL.normalise({ time: '7:00', snoozeMax: 9 }).alarm.snoozeMax, undefined, 'only 1, 2 or 3');
  assert.equal(AL.normalise({ time: '7:00', snoozeMax: null, ramp: false, brief: false }, { time: '07:00', snoozeMax: 2, ramp: true, brief: true }).alarm.snoozeMax, undefined, 'No limit clears it');
});
test('world depth: the next clock change in 3 zones, and none where there is none', () => {
  const sh = nextShift('Europe/London', Date.parse('2027-03-20T12:00:00Z'));
  assert.equal(sh.date, '2027-03-28'); assert.equal(sh.minutes, 60); assert.equal(shiftWords(sh), 'Clocks go forward 1 h on Sun 28 Mar');
  assert.equal(new Date(sh.at).toISOString().slice(0, 16), '2027-03-28T01:00');
  assert.equal(shiftWords(nextShift('America/Los_Angeles', Date.parse('2027-10-30T00:00:00Z'))), 'Clocks go back 1 h on Sun 7 Nov');
  assert.equal(shiftWords(nextShift('Australia/Sydney', Date.parse('2027-03-30T00:00:00Z'))), 'Clocks go back 1 h on Sun 4 Apr');
  assert.equal(nextShift('Asia/Kolkata', Date.parse('2027-03-20T12:00:00Z')), null);
  assert.equal(nextShift('Europe/London', Date.parse('2027-01-10T12:00:00Z')), null, 'more than two weeks away is not shown');
  assert.equal(shiftWords(nextShift('Australia/Lord_Howe', Date.parse('2027-03-30T00:00:00Z'))), 'Clocks go back 30 min on Sun 4 Apr');
});
test('world depth: sunrise and sunset in the city\'s own time, polar days in words', () => {
  const d = depth({ tz: 'Europe/London', lat: 51.5, lon: -0.13 }, Date.parse('2026-12-21T12:00:00Z'));
  assert.match(d.sunText, /^Sunrise 08:0\d, sunset 15:5\d$/);
  assert.equal(depth({ tz: 'Europe/London', lat: 51.5, lon: -0.13 }, Date.parse('2026-12-21T12:00:00Z'), { use24: false }).sunrise.endsWith('AM'), true);
  assert.equal(depth({ tz: 'Arctic/Longyearbyen', lat: 78.2, lon: 15.6 }, Date.parse('2026-12-21T12:00:00Z')).sunText, 'No sunrise today');
  assert.equal(depth({ tz: 'Arctic/Longyearbyen', lat: 78.2, lon: 15.6 }, Date.parse('2026-06-21T12:00:00Z')).sunText, 'Sun up all day');
  assert.equal(depth({ tz: 'Asia/Tokyo' }, Date.parse('2026-12-21T12:00:00Z')).sunText, '', 'no place, no sun line');
});
test('briefing: the day\'s first blocks, sleep and done left out, words to read aloud', async () => {
  const blocks = [{ id: 'b2', start: '09:00', activity: 'Deep work' }, { id: 'b0', start: '06:00', activity: 'Sleep', category: 'sleep' }, { id: 'b1', start: '07:00', activity: 'Breakfast' }, { id: 'b3', start: '07:30', activity: 'Walk', done: true }];
  const b = morning({ blocks, nowMin: 400, dayLong: 'Wednesday 23 December', next: { text: 'Reminder tomorrow 06:30' } });
  assert.equal(b.title, 'Good morning'); assert.deepEqual(b.items.map((i) => i.title), ['Breakfast', 'Deep work']);
  assert.equal(b.speech, 'Good morning. It is Wednesday 23 December. First up: Breakfast at 07:00. Then Deep work at 09:00. Next reminder: Reminder tomorrow 06:30.');
  assert.equal(morning({ blocks: [], nowMin: 800 }).lines[0], 'Nothing is planned yet today.');
  assert.equal(morning({ blocks: [{ start: '13:00', title: 'Lunch' }], nowMin: 400, use24: false }).items[0].time, '1:00 PM');
  const E = await setup({ deps: { schedule: { blocks: async () => blocks, tick: async () => {} } } });
  const r = await E.briefing({ dayLong: 'Monday 14 December' }); assert.deepEqual(r.items.map((i) => i.title), ['Breakfast', 'Deep work']);
  const none = await setup({ deps: {} }); assert.equal((await none.briefing()).items.length, 0, 'no Schedule: still a calm screen');
});
test('wake reminder from the first block shows the day when stopped', async () => {
  const E = await setup({ deps: { schedule: { blocks: async () => [{ id: 'b', start: '08:00', activity: 'Work' }], tick: async () => {} } } });
  await E.wakeAlarm(); const a = E.alarms().find((x) => /^wake:/.test(x.link || '')); assert.ok(a && a.brief && a.ramp);
});
test('early nudge: once per day, "in 10 min", before a reminder that has it', async () => {
  const E = await setup();                                    // starts 06:00 UTC
  await E.saveAlarm({ time: '6:30', label: 'Gym', days: [], pre: 10 });
  E.advance(19); await E.tick(); assert.equal(E.preNudge(), null);
  E.advance(1); await E.tick(); assert.deepEqual([E.preNudge().title, E.preNudge().minutes], ['Gym', 10]); E.clearPre();
  E.advance(1); await E.tick(); assert.equal(E.preNudge(), null, 'not twice');
  assert.equal(AL.normalise({ time: '7:00', pre: 7 }).alarm.pre, undefined, 'only the offered lengths');
});
test('ring again: a missed reminder is set to ring again in 5 min, at most 6 times; Stop ends it', async () => {
  const E = await setup();
  await E.saveAlarm({ time: '6:30', label: 'Pills', days: [], nag: 5 });
  E.advance(31); await E.tick(); assert.ok(E.ringing());
  const a = E.alarms()[0]; assert.equal(a.nags, 1); assert.equal(a.on, true, 'a one-time reminder stays on while it may ring again');
  assert.equal(a.snoozedUntil, Date.UTC(2026, 11, 14, 6, 35), 'if nobody stops it (app closed, phone in a pocket) it comes back');
  await E.stopRing(); const b = E.alarms()[0]; assert.equal(b.snoozedUntil, undefined); assert.equal(b.nags, undefined); assert.equal(b.on, false, 'Stop ends it; once means off');
  let x = { id: 'n', nag: 5 }; let n = 0; while ((x = AL.nagNext(x, 0))) n++; assert.equal(n, 6);
  assert.equal(AL.nagNext({ id: 'n' }, 0), null, 'off by default');
});
test('lock screen: Snooze only while snoozes are left; the nudge goes to the server too', async () => {
  const PU = await import('../push.js');
  const now = Date.UTC(2026, 11, 14, 6, 0), a = { id: 'a1', time: '06:30', days: [], on: true, snoozeMax: 2, snoozes: 2, snoozedUntil: now + 5 * 60000, pre: 10 };
  const plan = PU.planReminders({ alarms: [a], now, zone: 'UTC' });
  assert.deepEqual(plan.find((r) => r.id === 'snz-a1').actions, ['stop']); assert.equal(plan.find((r) => r.id === 'snz-a1').snoozesLeft, 0);
  assert.equal(plan.find((r) => r.id === 'pre-a1').fireAt, Date.UTC(2026, 11, 14, 6, 20)); assert.equal(plan.find((r) => r.id === 'pre-a1').urgent, false);
  assert.equal(plan.find((r) => r.id === 'alm-a1-o').snoozeMax, 2);
  assert.deepEqual(PU.actionFor('alarms', 'a1', 'snooze', now, 9, 0), { type: 'stop', id: 'a1', reason: 'No snoozes left' });
  assert.equal(PU.actionFor('alarms', 'a1', 'snooze', now, 9, 1).type, 'snooze');
  const left = PU.planReminders({ alarms: [{ ...a, snoozes: 1 }], now, zone: 'UTC' }); assert.deepEqual(left.find((r) => r.id === 'snz-a1').actions, ['stop', 'snooze']);
});
test('bedtime mode: the sound stops by itself; "Morning" means the next reminder, at most 10 hours', async () => {
  const S = await import('../sleep.js'), now = Date.UTC(2026, 11, 14, 22, 0);
  const a = S.nightPlan({ sound: 'rain', minutes: 30, now }); assert.equal(a.until, now + 30 * 60000); assert.ok(S.nightOn(a, now)); assert.equal(S.nightLeftMin(a, now + 61000), 29);
  assert.equal(S.nightOn(a, now + 31 * 60000), false, 'off after its time');
  assert.equal(S.nightPlan({ sound: 'brown', minutes: 0, now, nextMs: now + 8 * 3600000 }).until, now + 8 * 3600000);
  assert.equal(S.nightPlan({ sound: 'brown', minutes: 0, now, nextMs: null }).until, now + 10 * 3600000);
  assert.equal(S.nightPlan({ sound: 'brown', minutes: 0, now, nextMs: now + 30 * 3600000 }).until, now + 10 * 3600000);
  assert.deepEqual(S.nightPlan({ sound: '', now }), { sound: '', until: 0 }); assert.equal(S.nightOn(null, now), false);
});
test('wake missions while open: shake 20 times (walking does not count), scan your code (or type it), no code means a sum', async () => {
  const M = await import('../missions.js');
  const sh = M.shakeCounter(); let n = 0, t = 0; for (let i = 0; i < 40; i++) { n = sh(0, 0, i % 2 ? 9.8 : 26, (t += 150)); } assert.equal(n, 20);
  const walk = M.shakeCounter(); let w = 0; for (let i = 0; i < 40; i++) w = walk(0, 0, i % 2 ? 9 : 13, i * 400); assert.equal(w, 0, 'steps are not shakes');
  const m = M.makeMission('shake'); assert.equal(M.solved({ ...m, count: 19 }), false); assert.equal(M.solved({ ...m, count: 20 }), true);
  const s = M.makeMission('scan', 1, { code: '5 012345 678900', where: 'toothpaste' }); assert.equal(s.answer, '5012345678900'); assert.match(s.q, /toothpaste/);
  assert.equal(M.solved(s, '5012345678900'), true); assert.equal(M.solved(s, '5012 3456 78900'), true); assert.equal(M.solved(s, '123'), false);
  assert.equal(M.makeMission('scan', 1, {}).kind, 'puzzle', 'no code saved: a sum instead');
  const AL = await import('../alarms.js'); assert.equal(AL.normalise({ time: '7:00', mission: 'scan', code: ' 50 12 ' }).alarm.code, '5012');
});
test('focus tags: a session keeps its tag; minutes by tag for the week; your own lengths stay within the limits', async () => {
  const FL = await import('../focuslog.js');
  const E = await setup(); await E.setPrefs({ focus: { ...E.C.prefs().focus, tag: 'Study' } });
  await E.startFocus({ work: 25, brk: 5, rounds: 1 }); E.advance(25); await E.tick(); await E.stopRing(); E.advance(5); await E.tick();
  assert.equal(E.sessions()[0].tag, 'Study');
  const list = [{ date: '2026-12-14', minutes: 25, tag: 'Study' }, { date: '2026-12-13', minutes: 50, tag: 'Work' }, { date: '2026-12-12', minutes: 10 }, { date: '2026-11-01', minutes: 99, tag: 'Work' }];
  assert.deepEqual(FL.byTag(list, '2026-12-08', '2026-12-14', 'UTC'), [{ tag: 'Work', minutes: 50 }, { tag: 'Study', minutes: 25 }, { tag: 'No tag', minutes: 10 }]);
  assert.equal(FL.lengthOf('40 min', 1, 180, 25), 40); assert.equal(FL.lengthOf('500', 1, 180, 25), 25); assert.equal(FL.lengthOf('', 1, 180, 25), 25);
});
// a household space shared by everyone in the test (what data/store gives for owner null), so the transport is tested without the platform kind
const sharedStore = (rows = new Map()) => ({ async create(kind, data, o) { rows.set(kind + '/' + o.id, { ...data, id: o.id }); }, async query(kind, where) { return [...rows.entries()].filter(([k]) => k.startsWith(kind + '/')).map(([, r]) => r).filter((r) => where.every(([f, op, v]) => op === '==' && r[f] === v)); } });
test('focus together: Alex starts a room, Sam joins with the code and sees Alex focusing; full at 5; leaving takes you out', async () => {
  const { createRooms } = await import('../rooms.js'), store = sharedStore(), A = await setup({ uid: 'alex' }), S = await setup({ uid: 'sam' });
  const ra = createRooms(store, { me: () => 'alex', who: () => ({ name: 'Alex' }), focus: () => A.focus(), minutes: () => 25, now: () => A.state.ms, rand: () => 0.1 });
  const rs = createRooms(store, { me: () => 'sam', who: () => ({ name: 'Sam' }), focus: () => S.focus(), now: () => S.state.ms });
  await A.startFocus({ work: 25, brk: 5, rounds: 1, label: 'Report' });
  const room = await ra.create(); assert.match(room.id, /^[A-Z2-9]{6}$/); assert.equal(room.members.alex.state, 'work');
  const seen = await rs.join(room.id.toLowerCase()); assert.deepEqual(Object.keys(seen.members).sort(), ['alex', 'sam']); assert.equal(seen.members.alex.label, 'Report');
  await assert.rejects(rs.join('ZZZZZZ'), /No room/);
  await rs.leave(room.id); assert.deepEqual(Object.keys((await ra.room(room.id)).members), ['alex']);
  for (let i = 1; i <= 4; i++) await createRooms(store, { me: () => 'u' + i, now: () => 1 }).join(room.id);
  assert.equal(Object.keys((await ra.room(room.id)).members).length, 5, 'five at most');
  await assert.rejects(createRooms(store, { me: () => 'u9', now: () => 1 }).join(room.id), /full/);
  const off = createRooms({ create: async () => { throw new Error('invalid-argument: unknown kind "focusPresence"'); }, query: async () => [] }, { me: () => 'x' });
  await assert.rejects(off.create(), /^Error: Focus together is not switched on yet\.$/, 'plain words until the platform has the kind');
});
test('focus together on the real store: two members of one household see each other in a room', async () => {
  const { createRooms } = await import('../rooms.js'), { createMemoryServer } = await import('../../../data/store/memory-backend.js');
  const server = createMemoryServer({ clock: () => 1000 }), A = await setup({ uid: 'alex', server }), S = await setup({ uid: 'sam', server });
  const ra = createRooms(A.store, { me: () => 'alex', who: () => ({ name: 'Alex' }), focus: () => A.focus(), now: () => A.state.ms, rand: () => 0.3 });
  const rs = createRooms(S.store, { me: () => 'sam', who: () => ({ name: 'Sam' }), focus: () => S.focus(), now: () => S.state.ms });
  const room = await ra.create(); const r = await rs.join(room.id);
  assert.deepEqual(Object.keys(r.members).sort(), ['alex', 'sam']);
});
test('briefing with Calendar: timed events join the blocks in time order, all-day ones get one line', async () => {
  const b = morning({ blocks: [{ id: 'b1', start: '09:00', activity: 'Deep work' }], events: [{ id: 'e1', title: 'Dentist', t: 600 }, { id: 'e2', title: 'Sam\'s birthday', t: null }], nowMin: 420, dayLong: 'Friday 25 December' });
  assert.deepEqual(b.items.map((i) => [i.title, i.time, !!i.event]), [['Deep work', '09:00', false], ['Dentist', '10:00', true]]);
  assert.match(b.speech, /All day: Sam's birthday\./);
  const E = await setup({ deps: { schedule: { blocks: async () => [], tick: async () => {} }, calendar: { events: async () => [{ id: 'e', title: 'Team call', t: 540 }] } } });
  assert.deepEqual((await E.briefing()).items.map((i) => i.title), ['Team call']);
  const F = await setup({ deps: { calendar: { events: async () => { throw new Error('x'); } } } }); assert.equal((await F.briefing()).items.length, 0, 'a Calendar that fails leaves a calm brief');
});
test('briefing with weather: Today\'s last reading as one line, rain under 30 % left out, nothing known no line', async () => {
  assert.equal(weatherLine({ now: '12°', words: 'Light rain', high: '15°', rain: 60 }), 'Weather: 12° and light rain, high of 15°, 60% chance of rain.');
  assert.equal(weatherLine({ now: '', words: 'Overcast', high: '9°', rain: 10 }), 'Weather: Overcast, high of 9°.');
  assert.equal(weatherLine(null), ''); assert.equal(weatherLine({}), '');
  const b = morning({ blocks: [], nowMin: 420, weather: { now: '3°', words: 'Clear sky' } });
  assert.equal(b.weather, 'Weather: 3° and clear sky.'); assert.match(b.speech, /Weather: 3° and clear sky\./);
  const E = await setup({ deps: { weather: { today: async () => ({ high: '20°' }) } } }); assert.equal((await E.briefing()).weather, 'Weather: High of 20°.');
  const F = await setup({ deps: { weather: { today: async () => { throw new Error('x'); } } } }); assert.equal((await F.briefing()).weather, '', 'weather that fails leaves the brief without it');
});
test('focus together (review L6): the name shown comes from the member list, never from the record; fields are cut to their limits; leaving works on the real store', async () => {
  const { createRooms } = await import('../rooms.js'), { createMemoryServer } = await import('../../../data/store/memory-backend.js');
  const server = createMemoryServer({ clock: () => 1000 }), A = await setup({ uid: 'alex', server }), S = await setup({ uid: 'sam', server });
  const names = { alex: 'Alex', sam: 'Sam' }, nameOf = (u) => names[u] || null;
  const ra = createRooms(A.store, { me: () => 'alex', who: () => ({ name: 'Alex' }), nameOf, focus: () => A.focus(), now: () => A.state.ms, rand: () => 0.3 });
  const rs = createRooms(S.store, { me: () => 'sam', who: () => ({ name: 'Sam' }), nameOf, focus: () => S.focus(), now: () => S.state.ms });
  const room = await ra.create(); await rs.join(room.id);
  // Alex writes a record by hand that claims to be Sam, with a huge label: Sam still sees "Alex", and the label is cut
  await A.store.create('focusPresence', { room: room.id, uid: 'alex', name: 'Sam', state: 'work', at: 1, minutes: 99999, label: 'x'.repeat(500) }, { id: room.id + '_alex', owner: null });
  const seen = await rs.room(room.id); assert.equal(seen.members.alex.name, 'Alex'); assert.equal(seen.members.alex.label.length, 40); assert.equal(seen.members.alex.minutes, 1440);
  names.alex = undefined; assert.equal((await rs.room(room.id)).members.alex.name, 'Someone', 'not in the member list: no name taken from the record');
  await rs.leave(room.id); assert.deepEqual(Object.keys((await ra.room(room.id)).members), ['alex'], 'leaving works on the real store');
});
