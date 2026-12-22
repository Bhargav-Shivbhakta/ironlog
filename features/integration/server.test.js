import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SERVER_NAMES, MAP, MISSING, serverCall } from './server.js';

test('every server name and every mapped target is exported by functions/index.js', () => {
  const idx = fs.readFileSync(new URL('../../functions/index.js', import.meta.url), 'utf8'), has = (n) => new RegExp(`exports\\.${n}\\s*=|\\['${n}', '`).test(idx);
  for (const n of SERVER_NAMES) assert.ok(has(n), n);
  for (const [k, v] of Object.entries(MAP)) if (typeof v === 'string') assert.ok(has(v), `${k} -> ${v}`);
});
test('serverCall renames, shapes, and refuses what the server does not have', async () => {
  const seen = []; const call = serverCall(async (n, p) => (seen.push([n, p]), { ok: true }));
  await call('bank.exchange', { publicToken: 't' }); await call('receiptRead', { a: 1 }); await call('adapters.weather.forecast', { lat: 1 });
  await call('push.subscribe', { endpoint: 'https://x.test/e', keys: { p256dh: 'a', auth: 'b' } });
  assert.deepEqual(seen.map((x) => x[0]), ['bankExchange', 'receiptRead', 'weatherForecast', 'registerPush']); assert.equal(seen[3][1].subscription.endpoint, 'https://x.test/e');
  await assert.rejects(call('push.schedule', {}), { code: 'unavailable' }); await assert.rejects(call('nope', {}), { code: 'invalid-argument' });
  assert.ok(MISSING.includes('adapters.status'));
});

const wrap = (rules, extra = {}) => ({ ok: true, source: 'ai', result: { rules }, ...extra });
test('parseRepeat: rules[0] is unwrapped to To-Do {freq,every,weekday} and Calendar {freq,every,days}', async () => {
  const run = async (shape, reply, text = 'x') => { const seen = []; const r = await serverCall(async (n, p) => (seen.push([n, p]), reply))('adapters.ai.parseRepeat', { text, ...(shape ? { shape } : {}) }); return [r, seen[0]]; };
  let [r, s] = await run(null, wrap([{ freq: 'weekly', interval: 2, byDay: ['tu'] }]), 'every other Tuesday'); assert.deepEqual([s[0], s[1].task, s[1].input], ['aiRun', 'schedule.parseRepeat', { text: 'every other Tuesday' }]);
  assert.deepEqual(r, { ok: true, source: 'ai', freq: 'weekly', every: 2, weekday: 2 });
  [r] = await run(null, wrap([{ freq: 'daily', interval: 3 }])); assert.deepEqual([r.freq, r.every], ['days', 3]);
  [r] = await run(null, wrap([{ freq: 'daily', interval: 1 }])); assert.deepEqual([r.freq, r.every], ['daily', 1]);
  [r] = await run(null, wrap([{ freq: 'weekly', interval: 1, byDay: ['mo', 'tu', 'we', 'th', 'fr'] }])); assert.deepEqual([r.freq, r.every, r.weekday], ['weekdays', 1, undefined]);
  [r] = await run(null, wrap([{ freq: 'monthly', interval: 1, dayOfMonth: 5 }])); assert.deepEqual([r.freq, r.every], ['monthly', 1]);
  [r] = await run(null, wrap([{ freq: 'yearly', interval: 1 }])); assert.equal(r.none, true, 'To-Do has no yearly');
  [r] = await run('calendar', wrap([{ freq: 'weekly', interval: 1, byDay: ['mo', 'we', 'su'] }, { freq: 'daily', interval: 1 }])); assert.deepEqual(r, { ok: true, source: 'ai', freq: 'weekly', every: 1, days: [1, 3, 0] });
  [r] = await run('calendar', wrap([{ freq: 'weekly', interval: 1, byDay: ['mo', 'tu', 'we', 'th', 'fr'] }])); assert.deepEqual([r.freq, r.days], ['weekdays', undefined]);
  [r] = await run('calendar', wrap([{ freq: 'yearly', interval: 1 }])); assert.deepEqual([r.freq, r.every], ['yearly', 1]);
  [r] = await run('calendar', wrap([])); assert.equal(r.none, true); assert.equal(r.freq, undefined);
  [r] = await run(null, { ok: false, code: 'limit.daily' }); assert.equal(r.ok, false); assert.equal(r.code, 'limit.daily');
});
test('new server names are mapped and exist in functions/index.js', async () => {
  const seen = []; const call = serverCall(async (n, p) => (seen.push(n), {}));
  for (const [k, n] of [['adapters.storage.upload', 'storagePut'], ['adapters.storage.get', 'storageGet'], ['adapters.storage.remove', 'storageDrop'], ['adapters.voice.transcribe', 'voiceTranscribe'], ['skin/share/opens', 'skinShareOpens'], ['skin/share/revoke', 'skinShareRevoke'], ['helperLink.create', 'choreHelperCreate'], ['maps.geocode', 'mapsGeocode'], ['choreHelperRevoke', 'choreHelperRevoke'], ['choreProofPut', 'choreProofPut']]) { await call(k, {}); assert.equal(seen.pop(), n, k); }
});
