'use strict';
// Calendar sync and sharing on scripted provider answers (made-up data). No live account has been used.
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req } = require('./support/ctx');
const sync = require('../calendar/sync'); const share = require('../calendar/share'); const P = require('../calendar/providers');

const KEY = Buffer.alloc(32, 7).toString('base64');
const secrets = { ENC_KEY_1: KEY, ENC_CURRENT_KID: '1', GOOGLE_CAL_CLIENT_ID: 'gid', GOOGLE_CAL_CLIENT_SECRET: 'gs', MS_CAL_CLIENT_ID: 'mid', MS_CAL_CLIENT_SECRET: 'ms', CALENDAR_REDIRECT_URI: 'https://fn.example/cb' };
const flags = { adapters: { calendarGoogle: { enabled: true }, calendarMicrosoft: { enabled: true }, calendarICloud: { enabled: true }, calendarShare: { enabled: true } }, publicBaseUrl: 'https://app.example', calendarPublicUrl: 'https://fn.example/public' };
const make = (responses, o = {}) => testCtx({ secrets, flags: o.flags || flags, responses });
const run = (ctx, op, d = {}) => sync.run(ctx, req('ua', { op, ...d }));
const calList = { json: { items: [{ id: 'jo@example.com', summary: 'Jo', primary: true, timeZone: 'Europe/London' }] } };
async function connectGoogle(ctx) {
  const r = await run(ctx, 'connect', { provider: 'google', redirect: 'https://app.example/app/calendar/' }); const u = new URL(r.authUrl);
  assert.equal(u.searchParams.get('scope'), 'https://www.googleapis.com/auth/calendar.readonly'); assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  const back = await sync.callback(ctx, { state: u.searchParams.get('state'), code: 'abc' }); assert.equal(back.redirect, 'https://app.example/app/calendar/');
  return { state: u.searchParams.get('state'), id: (await run(ctx, 'accounts')).accounts[0].id };
}
const tok = { json: { access_token: 'AT-secret', refresh_token: 'RT-secret', expires_in: 3600 } };

test('off until the keys and the switch exist', async () => {
  const c = make([], { flags: {} }); const s = await run(c, 'status');
  assert.equal(s.google, false); assert.equal(s.icloud, false); await assert.rejects(run(c, 'connect', { provider: 'google' }), { code: 'calendar.off' });
});
test('Google: sign in once, tokens sealed, the state works one time, never redirects to another site', async () => {
  const c = make([tok, calList]); const { state, id } = await connectGoogle(c);
  const stored = JSON.stringify((await c.db.doc('userSecrets/ua').get()).data()); assert.ok(!stored.includes('AT-secret') && !stored.includes('RT-secret'));
  assert.ok(id); assert.equal((await sync.callback(c, { state, code: 'abc' })).status, 400);
  const r = await run(c, 'connect', { provider: 'google', redirect: 'https://evil.example/x' }); const s2 = new URL(r.authUrl).searchParams.get('state');
  c._.queue.push(tok, calList); assert.equal((await sync.callback(c, { state: s2, code: 'z' })).redirect, null);
  assert.equal((await run(c, 'accounts')).accounts.length, 1, 'signing in again keeps one account');
});
test('Google: pull reads all-day, zones, repeats, one-off changes and deletions; the token comes back for next time', async () => {
  const c = make([tok, calList]); const { id } = await connectGoogle(c);
  c._.queue.push({ json: { items: [
    { id: 'a', etag: '"1"', status: 'confirmed', summary: 'Flight', start: { dateTime: '2026-12-20T04:30:00Z', timeZone: 'Asia/Kolkata' }, end: { dateTime: '2026-12-20T06:30:00Z', timeZone: 'Asia/Kolkata' } },
    { id: 'b', summary: 'Trip', start: { date: '2026-12-24' }, end: { date: '2026-12-27' } },
    { id: 'r', summary: 'Gym', start: { dateTime: '2026-12-21T09:00:00Z' }, end: { dateTime: '2026-12-21T10:00:00Z' }, recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO', 'EXDATE:20261228T090000Z'] },
    { id: 'r_1', status: 'cancelled', recurringEventId: 'r', originalStartTime: { dateTime: '2027-01-04T09:00:00Z' } },
    { id: 'gone', status: 'cancelled' }], nextSyncToken: 'tok-2' } });
  const r = await run(c, 'pull', { accountId: id, from: '2026-12-01', to: '2027-03-01' });
  assert.deepEqual(r.events[0].start, { date: '2026-12-20', time: '10:00', tz: 'Asia/Kolkata' });
  assert.equal(r.events[1].end.date, '2026-12-26'); assert.equal(r.events[2].rrule, 'RRULE:FREQ=WEEKLY;BYDAY=MO'); assert.deepEqual(r.events[2].skip, ['2026-12-28']);
  assert.equal(r.events[3].seriesId, 'jo@example.com|r'); assert.equal(r.events[3].cancelled, true); assert.deepEqual(r.deleted, ['jo@example.com|gone']); assert.equal(r.full, true);
  c._.queue.push({ status: 410, json: {} }, { json: { items: [], nextSyncToken: 'tok-3' } });
  const again = await run(c, 'pull', { accountId: id, from: '2026-12-01', to: '2027-03-01', syncToken: r.nextSyncToken });
  assert.equal(again.full, true); assert.match(c._.calls.at(-2).url, /syncToken=tok-2/); assert.match(c._.calls.at(-1).url, /timeMin/);
});
test('Google: an old token is refreshed; a withdrawn one says sign in again; push creates, changes with If-Match, and reports a clash', async () => {
  const c = make([tok, calList]); const { id } = await connectGoogle(c); c._.clock.t += 2 * 3600e3;
  c._.queue.push({ json: { access_token: 'AT2', expires_in: 3600 } }, { json: { id: 'n1', etag: '"5"' } }, { status: 412, json: {} }, { status: 204 });
  const event = { title: 'Swim', start: { date: '2026-12-22', time: '18:00', tz: 'Europe/London' }, end: { date: '2026-12-22', time: '19:00' }, repeat: { freq: 'weekly', every: 1 }, skip: [] };
  const r = await run(c, 'push', { accountId: id, changes: [{ id: 'e1', op: 'create', event }, { id: 'e2', op: 'update', externalId: 'jo@example.com|x', etag: '"1"', event }, { id: 'e3', op: 'delete', externalId: 'jo@example.com|y' }] });
  assert.deepEqual(r.results.map((x) => x.ok), [true, false, true]); assert.equal(r.results[0].externalId, 'jo@example.com|n1');
  assert.equal(c._.calls.at(-2).init.headers['if-match'], '"1"'); assert.deepEqual(JSON.parse(c._.calls.at(-3).init.body).recurrence, ['RRULE:FREQ=WEEKLY']);
  c._.clock.t += 2 * 3600e3; c._.queue.push({ status: 400, json: { error: 'invalid_grant' } });
  await assert.rejects(run(c, 'pull', { accountId: id, from: '2026-12-01', to: '2026-12-31' }), { code: 'calendar.reauth' });
});
test('Microsoft: a full read of the window, and the event body it writes', async () => {
  const c = make([{ json: { access_token: 'M', refresh_token: 'R', expires_in: 3600 } }, { json: { value: [{ id: 'cal', name: 'Calendar', isDefaultCalendar: true, owner: { address: 'jo@example.org' } }] } }]);
  const r = await run(c, 'connect', { provider: 'microsoft' }); await sync.callback(c, { state: new URL(r.authUrl).searchParams.get('state'), code: 'q' });
  const id = (await run(c, 'accounts')).accounts[0].id;
  c._.queue.push({ json: { value: [{ id: 'm1', '@odata.etag': 'W/"1"', subject: 'Standup', isAllDay: false, start: { dateTime: '2026-12-22T09:00:00.0000000' }, end: { dateTime: '2026-12-22T09:15:00.0000000' } }] } });
  const got = await run(c, 'pull', { accountId: id, from: '2026-12-01', to: '2026-12-31' });
  assert.equal(got.full, true); assert.deepEqual(got.events[0].start, { date: '2026-12-22', time: '09:00', tz: 'UTC' });
  const body = P.microsoft.body({ title: 'Trip', allDay: true, start: { date: '2026-12-24' }, end: { date: '2026-12-26' }, repeat: { freq: 'yearly' } });
  assert.equal(body.end.dateTime, '2026-12-27T00:00:00'); assert.equal(body.recurrence.pattern.type, 'absoluteYearly');
});
const xml = (s) => ({ status: 207, text: `<d:multistatus xmlns:d="DAV:">${s}</d:multistatus>` });
const dav = [
  xml('<d:response><d:propstat><d:prop><d:current-user-principal><d:href>/1/principal/</d:href></d:current-user-principal></d:prop></d:propstat></d:response>'),
  xml('<d:response><d:propstat><d:prop><c:calendar-home-set><d:href>https://p01-caldav.icloud.com/1/calendars/</d:href></c:calendar-home-set></d:prop></d:propstat></d:response>'),
  xml('<d:response><d:href>/1/calendars/home/</d:href><d:propstat><d:prop><d:displayname>Home &amp; away</d:displayname><d:resourcetype><d:collection/><c:calendar/></d:resourcetype></d:prop></d:propstat></d:response><d:response><d:href>/1/calendars/</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>')];
test('iCloud: app password sealed, calendars found, events come back as .ics, writes go only to Apple', async () => {
  const c = make([...dav]); const r = await run(c, 'connect', { provider: 'icloud', username: 'jo@example.com', appPassword: 'abcd-efgh-ijkl-mnop' });
  assert.ok(!JSON.stringify((await c.db.doc('userSecrets/ua').get()).data()).includes('abcd-efgh'));
  assert.equal((await run(c, 'accounts')).accounts[0].calendars[0].name, 'Home & away');
  c._.queue.push(xml('<d:response><d:href>/1/calendars/home/a.ics</d:href><d:propstat><d:prop><d:getetag>"9"</d:getetag><c:calendar-data>BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:a\nSUMMARY:Tea &amp; cake\nDTSTART:20261222T150000Z\nEND:VEVENT\nEND:VCALENDAR</c:calendar-data></d:prop></d:propstat></d:response>'));
  const got = await run(c, 'pull', { accountId: r.accountId, from: '2026-12-01', to: '2026-12-31' });
  assert.equal(got.ics[0].externalId, 'https://p01-caldav.icloud.com/1/calendars/home/a.ics'); assert.match(got.ics[0].text, /Tea & cake/);
  c._.queue.push({ status: 201, headers: { etag: '"10"' } });
  const w = await run(c, 'push', { accountId: r.accountId, changes: [{ id: 'e1', op: 'create', ics: 'BEGIN:VCALENDAR\nEND:VCALENDAR' }, { id: 'e2', op: 'delete', externalId: 'https://evil.example/a.ics' }] });
  assert.deepEqual(w.results.map((x) => x.ok), [true, false]); assert.equal(c._.calls.at(-1).init.headers['if-none-match'], '*');
  assert.equal(P.okDav('https://caldav.icloud.com.evil.example/'), false);
});
test('a subscribed link may only point at the public internet, even through a redirect', async () => {
  const c = make([{ status: 302, headers: { location: 'https://inside.example/x' } }]);
  c.lookup = async (h) => [{ address: h === 'inside.example' ? '169.254.169.254' : '93.184.216.34' }];
  await assert.rejects(run(c, 'feed', { url: 'https://cal.example/a.ics' }), { code: 'input.invalid' });
  for (const u of ['http://cal.example/a', 'https://127.0.0.1/a', 'https://localhost/a']) await assert.rejects(run(c, 'feed', { url: u }), { code: 'input.invalid' });
});
const sh = (c, op, d = {}) => share.run(c, req('ua', { op, ...d }));
test('booking and poll pages: only the offered times, escaped, answered without an account, taken back at once', async () => {
  const c = make([]); const s = [{ date: '2026-12-23', time: '10:00' }, { date: '2026-12-23', time: '11:00' }];
  const { url } = await sh(c, 'book.publish', { title: '<b>Chat</b>', minutes: 30, slots: s }); const p = new URL(url).searchParams.get('p');
  const page = await share.serve(c, { method: 'GET', query: { p } }); assert.match(page.body, /&lt;b&gt;Chat/); assert.match(page.headers['content-security-policy'], /default-src 'none'/);
  assert.equal((await share.serve(c, { method: 'POST', query: { p }, body: { t: '1', name: 'Lee', email: 'nope' } })).status, 400);
  assert.equal((await share.serve(c, { method: 'POST', query: { p }, body: { t: '1', name: 'Lee', email: 'lee@example.com' } })).status, 200);
  const q = (await sh(c, 'book.requests')).requests; assert.deepEqual([q[0].name, q[0].time, q[0].minutes], ['Lee', '11:00', 30]);
  await sh(c, 'book.decide', { id: q[0].id, accept: true }); assert.equal((await sh(c, 'book.requests')).requests.length, 0);
  assert.ok(!(await share.serve(c, { method: 'GET', query: { p } })).body.includes('11:00'));
  await sh(c, 'book.unpublish'); assert.equal((await share.serve(c, { method: 'GET', query: { p } })).status, 404);
  const poll = await sh(c, 'poll.create', { title: 'Dinner', options: s }); const pp = new URL(poll.url).searchParams.get('p');
  await share.serve(c, { method: 'POST', query: { p: pp }, body: { t: ['0', '1'], name: 'Ana' } }); await share.serve(c, { method: 'POST', query: { p: pp }, body: { t: '1', name: 'Ben' } });
  assert.deepEqual((await sh(c, 'poll.results')).options.map((o) => o.names), [['Ana'], ['Ana', 'Ben']]);
});
test('private link: serves the .ics it was given, updates it, stops when revoked', async () => {
  const c = make([]); const r = await sh(c, 'feed.create', { ics: 'BEGIN:VCALENDAR\nEND:VCALENDAR' }); const f = new URL(r.url).searchParams.get('f');
  assert.equal((await share.serve(c, { method: 'GET', query: { f } })).type, 'text/calendar; charset=utf-8');
  await sh(c, 'feed.update', { ics: 'BEGIN:VCALENDAR\nX-NEW:1\nEND:VCALENDAR' }); assert.match((await share.serve(c, { method: 'GET', query: { f } })).body, /X-NEW/);
  await sh(c, 'feed.revoke'); assert.equal((await share.serve(c, { method: 'GET', query: { f } })).status, 404);
});
test('calendarPublic is rate limited (launch audit B8): per caller IP (a daily hash, never the IP) and per link; 429 with Retry-After', async () => {
  const c = make([]); const s = [{ date: '2026-12-23', time: '10:00' }];
  const p = new URL((await sh(c, 'book.publish', { title: 'Chat', minutes: 30, slots: s })).url).searchParams.get('p');
  const L = c.plans.LIMITS; assert.ok(L.calendarPublicIp && L.calendarPublicLink, 'both limits are in config/plans.js LIMITS');
  // one caller: allowed up to the IP limit in a minute, then 429 with Retry-After
  let last; for (let i = 0; i < L.calendarPublicIp.limit; i++) { last = await share.serve(c, { method: 'GET', query: { p: 'x'.repeat(24) + i }, ip: '203.0.113.7' }); assert.equal(last.status, 404, 'unknown links still answer 404 until the limit'); }
  const over = await share.serve(c, { method: 'GET', query: { p }, ip: '203.0.113.7' });
  assert.equal(over.status, 429); assert.ok(Number(over.headers['retry-after']) > 0); assert.equal(over.headers['cache-control'], 'no-store');
  const ipDocs = c._.db.paths('ipLimits/'); assert.ok(ipDocs.length >= 1 && !ipDocs.some((d) => d.includes('203.0.113.7')), 'the IP is never stored, only a hash');
  assert.ok(!JSON.stringify(ipDocs.map((d) => c._.db.read(d))).includes('203.0.113'), 'nor in the counter');
  assert.ok(ipDocs.every((d) => c._.db.read(d).expireAt), 'the counter carries expireAt (TTL)');
  // a real link: many callers together stop at the per-link limit
  for (let i = 0; i < L.calendarPublicLink.limit; i++) assert.equal((await share.serve(c, { method: 'GET', query: { p }, ip: `198.51.100.${i + 1}` })).status, 200);
  assert.equal((await share.serve(c, { method: 'GET', query: { p }, ip: '192.0.2.200' })).status, 429, 'the link is limited across callers');
  assert.equal((await share.serve(c, { method: 'POST', query: { p }, body: { t: '0', name: 'Lee', email: 'lee@example.com' }, ip: '192.0.2.201' })).status, 429, 'answers too');
  // a minute later it opens again
  c._.clock.t += 61 * 1000; assert.equal((await share.serve(c, { method: 'GET', query: { p }, ip: '203.0.113.7' })).status, 200);
});
test('calendarPublic: index.js passes the caller IP to serve and sends Retry-After', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.js'), 'utf8');
  assert.match(src, /calShare\.serve\(calendarCtx\(\), \{ method: req\.method, query: req\.query \|\| \{\}, body: req\.body, ip: limit\.ipOf\(\{ rawRequest: req \}\) \}\)/);
});
