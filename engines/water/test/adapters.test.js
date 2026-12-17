// Weather goal, health import and the two adapter clients: values by hand, every error path, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createWater } from '../engine.js';
import { bonusFor, applyImport, createWeatherClient, createHealthClient, MESSAGES, codeOf } from '../index.js';

const DAY = '2026-12-14', PLACE = { lat: 51.51, lon: -0.13, tz: 'Europe/London' };
test('weather bonus: +250 per full 5 C above 24 (30 C = 250, 35 C = 500), +250 when 28 C and 70 % humid, capped at 1000', () => {
  for (const [t, h, want] of [[20, 50, 0], [24, 50, 0], [28.9, 50, 0], [29, 50, 0], [30, 50, 250], [33, 40, 250], [35, 40, 500], [34, 75, 250 + 250], [28, 70, 250], [45, 90, 1000], [-5, 30, 0], [30, null, 250]]) assert.equal(bonusFor({ tempMaxC: t, humidityPct: h }), want, `${t} C ${h} %`);
  assert.equal(bonusFor({ tempMaxC: NaN }), 0);
});
const calls = () => { const log = []; const fn = (script) => (name, payload) => { log.push([name, payload]); const s = typeof script === 'function' ? script(log.length) : script; return s instanceof Error || s?.code && !s.ok ? Promise.reject(s) : Promise.resolve(s); }; return { log, fn }; };
test('weather client: request is rounded to a city, answer validated', async () => {
  const c = calls(), cl = createWeatherClient({ call: c.fn({ date: DAY, tempMaxC: 31, humidityPct: 60, source: 'open-meteo' }) });
  const r = await cl.forecast({ lat: 51.5074, lon: -0.1278, date: DAY, tz: 'Europe/London' });
  assert.deepEqual(r, { ok: true, date: DAY, tempMaxC: 31, humidityPct: 60, source: 'open-meteo' }); assert.deepEqual(c.log[0], ['adapters.weather.forecast', { lat: 51.51, lon: -0.13, date: DAY, tz: 'Europe/London' }]);
});
test('weather client errors: each one has a code and a plain message', async () => {
  const mk = (script, o = {}) => createWeatherClient({ call: calls().fn(script), timeoutMs: 30, retries: 0, ...o });
  const ask = (cl) => cl.forecast({ lat: 1, lon: 1, date: DAY });
  for (const [script, code] of [[{ ok: false, error: { code: 'no-key' } }, 'no-key'], [{ code: 'functions/unauthenticated' }, 'unauthenticated'], [{ code: 'functions/resource-exhausted' }, 'rate-limit'], [{ ok: false, code: 'upstream' }, 'upstream'],
    [{ date: DAY, tempMaxC: 200 }, 'bad-response'], [{ date: '2020-01-01', tempMaxC: 20 }, 'bad-response'], [{ date: DAY, tempMaxC: 20, humidityPct: 150 }, 'bad-response'], [{ code: 'weird' }, 'unknown']]) {
    const r = await ask(mk(script)); assert.deepEqual([r.ok, r.code, r.message], [false, code, MESSAGES[code]], code);
  }
  assert.equal((await ask(createWeatherClient({ call: () => new Promise(() => {}), timeoutMs: 20, retries: 0 }))).code, 'timeout');
  assert.equal((await createWeatherClient({ call: null }).forecast({ lat: 1, lon: 1, date: DAY })).code, 'unavailable');
  assert.equal((await createWeatherClient({ call: calls().fn({}), enabled: () => false }).forecast({ lat: 1, lon: 1, date: DAY })).code, 'off');
  assert.equal((await createWeatherClient({ call: calls().fn({}) }).forecast({ lat: null, lon: null, date: DAY })).code, 'no-place');
});
test('one retry on a timeout or an upstream error, none on a refusal', async () => {
  const c = calls(), cl = createWeatherClient({ call: c.fn((n) => (n === 1 ? { ok: false, code: 'upstream' } : { date: DAY, tempMaxC: 26 })), retries: 1, timeoutMs: 50 });
  assert.equal((await cl.forecast({ lat: 1, lon: 1, date: DAY })).ok, true); assert.equal(c.log.length, 2);
  const d = calls(), cl2 = createWeatherClient({ call: d.fn({ ok: false, code: 'rate-limit' }), retries: 1, timeoutMs: 50 }); await cl2.forecast({ lat: 1, lon: 1, date: DAY }); assert.equal(d.log.length, 1);
});
test('code mapping', () => { for (const [e, c] of [['functions/deadline-exceeded', 'timeout'], [{ code: 'functions/failed-precondition' }, 'no-key'], [{ code: 'functions/permission-denied' }, 'permission'], [{ code: 'functions/internal' }, 'upstream'], [new TypeError('Failed to fetch'), 'unknown'], ['network-offline', 'offline']]) assert.equal(codeOf(e), c, String(e)); });

const ctxOf = () => { let k = 0; return { today: DAY, now: 700, id: () => 'i' + ++k }; };
test('import: tops the day up once, never lowers, replaces its own drink, ignores bad rows', () => {
  const w = { sips: { [DAY]: [{ id: 'a', ml: 500, at: 480, src: 'btn' }], '2026-12-13': [] }, log: {}, sync: {} }, c = ctxOf();
  assert.deepEqual(applyImport(w, [{ date: DAY, ml: 1200 }, { date: '2026-12-13', ml: 900 }, { date: '2026-12-12', ml: 0 }, { date: 'x', ml: 5 }, { date: DAY, ml: -3 }, { date: '2026-12-15', ml: 100 }, { date: '2026-01-01', ml: 100 }, { date: DAY, ml: 99999 }], c).sort(), ['2026-12-13', DAY]);
  assert.deepEqual([w.sips[DAY].map((s) => s.ml), w.sips['2026-12-13'].map((s) => s.ml)], [[500, 700], [900]]);
  assert.deepEqual(applyImport(w, [{ date: DAY, ml: 1200 }], c), [], 'second import: no change');
  applyImport(w, [{ date: DAY, ml: 800 }], c); assert.deepEqual(w.sips[DAY].map((s) => s.ml), [500, 300], 'health changed: the import drink follows');
  applyImport(w, [{ date: DAY, ml: 400 }], c); assert.deepEqual(w.sips[DAY].map((s) => s.ml), [500], 'health says less than I logged: nothing added');
});
test('health client: native phone bridge first, then the server adapter; errors are plain', async () => {
  const nat = { waterByDay: async ({ days }) => ({ days: [{ date: DAY, ml: 1000.4 }, { date: 'bad', ml: 5 }] }) };
  assert.deepEqual(await createHealthClient({ native: () => nat }).read(), { ok: true, days: [{ date: DAY, ml: 1000 }], source: 'apple-health' });
  const denied = { waterByDay: async () => { throw new Error('Health authorization denied'); } };
  assert.equal((await createHealthClient({ native: () => denied }).read()).code, 'permission');
  const c = calls(), r = await createHealthClient({ native: () => null, call: c.fn({ ok: true, provider: 'fitbit', days: [{ date: DAY, ml: 700 }] }) }).read({ days: 7 });
  assert.deepEqual([r.ok, r.source, r.days], [true, 'fitbit', [{ date: DAY, ml: 700 }]]); assert.deepEqual(c.log[0], ['adapters.health.water', { days: 7 }]);
  assert.equal((await createHealthClient({ native: () => null, call: c.fn({ ok: false, error: { code: 'not-linked' } }), retries: 0 }).read()).code, 'not-linked');
  assert.equal((await createHealthClient({ native: () => null, call: c.fn({ days: 'x' }), retries: 0 }).read()).code, 'bad-response');
  assert.equal((await createHealthClient({ native: () => null, call: c.fn({ days: [{ date: 'x', ml: 1 }] }), retries: 0 }).read()).code, 'bad-response');
  assert.equal((await createHealthClient({ native: () => null }).read()).code, 'unavailable');
  assert.equal((await createHealthClient({ native: () => nat, enabled: () => false }).read()).code, 'off');
});
function mk(call) { const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 }); let n = 0, k = 0;
  const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }) });
  return createWater({ store, bus, today: () => DAY, nowMin: () => 700, ids: () => 's' + ++k, call, place: () => PLACE }); }
test('engine: weather goal is off by default; Ask lists it, accept raises today only, Do applies it, errors change nothing, undo reverts', async () => {
  const c = calls(), w = mk(c.fn({ date: DAY, tempMaxC: 31, humidityPct: 50 })); await w.load();
  assert.equal((await w.applyWeather()).code, 'off'); assert.equal(c.log.length, 0);
  await w.set({ weatherGoal: true }); const snap = w.snapshot(); const r = await w.applyWeather();
  assert.deepEqual([r.ok, r.bonus, w.goal()], [true, 250, 2000], 'mode Ask: nothing changes until the person says yes');
  assert.deepEqual(w.proposals(), [{ id: 'goal', text: 'Hot day: +250 ml?' }]); await w.applyWeather(); assert.equal(c.log.length, 1, 'asked once a day');
  assert.equal((await w.accept('goal')).id, 'goal'); assert.deepEqual([w.goal(), w.state().goal, w.proposals().length], [2250, 2000, 0]);
  await w.add(2250, { plan: null }); assert.equal(w.streak(), 1); await w.undoAuto(); assert.equal(w.goal(), 2000, 'one Undo of the automatic change');
  await w.revert(snap); assert.equal(w.goal(), 2000);
  const dis = mk(c.fn({ date: DAY, tempMaxC: 36, humidityPct: 40 })); await dis.load(); await dis.set({ weatherGoal: true }); await dis.applyWeather(); dis.dismiss('goal'); assert.equal(dis.proposals().length, 0);
  const doo = mk(c.fn({ date: DAY, tempMaxC: 36, humidityPct: 40 })); await doo.load(); await doo.set({ weatherGoal: true }); await doo.setMode('goal', 'do'); await doo.applyWeather(); assert.equal(doo.goal(), 2500);
  const off = mk(c.fn({ date: DAY, tempMaxC: 36, humidityPct: 40 })); await off.load(); await off.set({ weatherGoal: true }); await off.setMode('goal', 'off'); await off.applyWeather(); assert.deepEqual([off.goal(), off.proposals().length], [2000, 0]);
  const man = mk(c.fn({ date: DAY, tempMaxC: 36, humidityPct: 40 })); await man.load(); await man.set({ weatherGoal: true }); await man.setMode('goal', 'off'); await man.applyWeather({ force: true }); assert.equal(man.goal(), 2500, 'asked by hand: applied');
  const bad = mk(calls().fn({ ok: false, code: 'upstream' })); await bad.load(); await bad.set({ weatherGoal: true });
  const e = await bad.applyWeather(); assert.deepEqual([e.ok, e.code, bad.goal(), bad.status().weather.code], [false, 'upstream', 2000, 'upstream']);
});
test('engine: health import is off by default, on adds one import drink, twice changes nothing, event emitted', async () => {
  const c = calls(), w = mk(c.fn({ ok: true, provider: 'x', days: [{ date: DAY, ml: 1500 }, { date: '2026-12-13', ml: 2100 }] })); await w.load();
  assert.equal((await w.importHealth()).code, 'off'); await w.set({ healthImport: true }); await w.add(500, { plan: null });
  assert.deepEqual(await w.importHealth().then(({ ok, days }) => [ok, days]), [true, 2]); assert.equal(w.total(), 1500); assert.equal(w.total('2026-12-13'), 2100);
  assert.equal((await w.importHealth()).days, 0); assert.equal(w.total(), 1500);
  const bad = mk(calls().fn({ ok: false, code: 'not-linked' })); await bad.load(); await bad.set({ healthImport: true }); await bad.add(500, { plan: null });
  assert.deepEqual([(await bad.importHealth()).code, bad.total()], ['not-linked', 500]);
});
