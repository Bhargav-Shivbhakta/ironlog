// Launch A7 (2026-12-26): "Reminder set 07:00" while the screen said 7:00 AM. The engine's words follow the Hub's one Time setting (d.use24, which
// the door passes from core/ui/time-text.js hour24, Auto = the locale); the Clock pref only when nothing is passed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createClock } from '../index.js';

async function clock(use24) {
  const bus = createBus({ now: () => 1, strict: false }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'id' + ++n }); store.plug({ session: () => ({ uid: 'alex', hid: 'h1' }), permit: () => false });
  const E = createClock({ store, bus, kv: memoryKv(), now: () => Date.UTC(2026, 11, 14, 6, 0), zone: () => 'UTC', deps: {}, ...(use24 === undefined ? {} : { use24: () => use24 }) }); await E.load(); return E;
}
test('12-hour setting: the toast says 7:00 AM; 24-hour: 07:00; world clock rows follow the same setting', async () => {
  assert.match((await (await clock(false)).saveAlarm({ time: '07:00', days: [1] })).msg, /set 7:00\sAM$/);
  assert.match((await (await clock(true)).saveAlarm({ time: '07:00', days: [1] })).msg, /set 07:00$/);
  const E = await clock(false); assert.equal(E.C.use24(), false);
});
test('the door passes the Hub setting (hub-core and the dev page)', () => {
  const hc = readFileSync(new URL('../../../features/integration/hub-core.js', import.meta.url), 'utf8'), dev = readFileSync(new URL('../../../features/clock/dev.js', import.meta.url), 'utf8');
  assert.match(hc, /createClock\(\{[^}]*use24: hour24/); assert.match(dev, /use24: hour24/);
});
