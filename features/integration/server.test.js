import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SERVER_NAMES, MAP, MISSING, serverCall } from './server.js';

test('every server name and every mapped target is exported by functions/index.js', () => {
  const idx = fs.readFileSync(new URL('../../functions/index.js', import.meta.url), 'utf8'), has = (n) => new RegExp(`exports\\.${n}\\s*=`).test(idx);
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
