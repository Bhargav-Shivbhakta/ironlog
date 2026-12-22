// Other calendars, the poll, and what was added to an event's page. Made-up data only; the server is a script.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './wiring.js';
import { foldSeries, fromIcsItem, merge, payload } from '../external.js';
import { plan } from '../reminders.js';
import { serverCall } from '../../../features/integration/server.js';

const ev = (externalId, date, x = {}) => ({ externalId, title: externalId, start: { date, time: '09:00' }, end: { date, time: '10:00' }, ...x });
test('single-day changes join their series, or wait for the record we already have', () => {
  const r = foldSeries([ev('s', '2026-12-14', { repeat: { freq: 'weekly', every: 1 } }), ev('s_1', '2026-12-22', { seriesId: 's', originalDate: '2026-12-21' }), { seriesId: 's', originalDate: '2026-12-28', cancelled: true }, { seriesId: 'other', originalDate: '2026-12-28', cancelled: true }]);
  assert.equal(r.events.length, 1); assert.equal(r.events[0].overrides['2026-12-21'].start.date, '2026-12-22'); assert.deepEqual(r.events[0].skip, ['2026-12-28']); assert.equal(r.changes.length, 1);
});
test('iCloud calendar text is read, and written back with its version', () => {
  const [x] = fromIcsItem({ externalId: 'https://p1-caldav.icloud.com/a.ics', calendarId: 'c', etag: '"1"', text: 'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:a\nSUMMARY:Tea\nDTSTART:20261222T150000\nDTEND:20261222T160000\nEND:VEVENT\nEND:VCALENDAR' });
  const rec = foldSeries([x]).events[0]; assert.equal(rec.title, 'Tea'); assert.equal(rec.source.etag, '"1"');
  const p = payload({ id: 'e', op: 'update', externalId: 'x', event: rec }, 'icloud'); assert.equal(p.etag, '"1"'); assert.match(p.ics, /SUMMARY:Tea/);
});
test('after a full read, an event removed there is removed here; other windows, calendars and waiting edits are left alone', () => {
  const have = (id, date, x = {}) => ({ id, title: id, start: { date, time: '09:00' }, source: { externalId: id, calendarId: 'c' }, ...x });
  const local = [have('gone', '2026-12-20'), have('later', '2027-09-01'), have('mine', '2026-12-21', { dirty: true }), have('elsewhere', '2026-12-21', { source: { externalId: 'elsewhere', calendarId: 'z' } })];
  const m = merge(local, [], [], { accountId: 'a', provider: 'google', writeBack: true, full: true, from: '2026-12-01', to: '2027-03-01', calendarIds: ['c'] });
  assert.deepEqual(m.remove, ['gone']);
});
test('messages, links, travel time and templates are saved with Undo; a travel time gives a time-to-leave alert', async () => {
  const E = await setup(); await E.ready();
  const a = await E.add({ title: 'Dentist', date: '2026-12-15', startTime: '18:00', minutes: 30 });
  await E.addMessage(a.id, 'Bring the form'); assert.equal(E.byId(a.id).comments[0].text, 'Bring the form');
  assert.ok((await E.addFile(a.id, 'javascript:alert(1)')).error); const f = await E.addFile(a.id, 'https://example.com/x.pdf'); await f.undo(); assert.deepEqual(E.byId(a.id).files || [], []);
  await E.setTravel(a.id, 30); const items = await E.range('2026-12-15', '2026-12-15');
  const al = plan(items, [], { today: '2026-12-14', nowMin: 0, tz: 'UTC', settings: { on: true } }); assert.equal(al.find((x) => x.kind === 'leave').time, '17:25');
  await E.saveTemplate(a.id); assert.equal(E.settings().templates[0].minutes, 30);
});
test('the app\'s names reach the calendar callables in the server\'s shapes', async () => {
  const seen = []; const call = serverCall(async (n, p) => { seen.push([n, p]); return n === 'aiRun' ? { source: 'ai', result: { events: [{ title: 'Gala' }] } } : n === 'mapsGeocode' ? { lat: 1, lng: 2 } : n === 'weatherForecast' ? { days: [{ date: '2026-12-24', code: 61, maxC: 8, minC: 2, rainPct: 90 }] } : n === 'mapsRoute' ? { durationSec: 601 } : { ok: true }; });
  await call('calendar.sync.pull', { accountId: 'a' }); assert.deepEqual(seen.pop(), ['calendarSync', { accountId: 'a', op: 'pull' }]);
  await call('calendar.poll.create', { title: 't' }); assert.equal(seen.pop()[1].op, 'poll.create');
  assert.deepEqual((await call('adapters.ai.eventFromText', { text: 'x', today: '2026-12-22' })).events, [{ title: 'Gala' }]);
  assert.deepEqual(await call('adapters.weather.day', { place: 'Park', date: '2026-12-24' }), { icon: 'rain', high: 8, low: 2, rain: 90 });
  assert.equal((await call('calendar.route', { from: { q: 'a' }, to: { lat: 3, lon: 4 } })).minutes, 11);
});
test('with the live listener on, an added event is held once', async () => {
  const E = await setup(); await E.ready(); E.watch(() => {});
  const a = await E.add({ title: 'Once', date: '2026-12-15', startTime: '10:00', minutes: 30 });
  assert.equal(E.events().filter((e) => e.id === a.id).length, 1);
});
