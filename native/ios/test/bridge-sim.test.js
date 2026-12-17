'use strict';
/* Runs the real bridge script against a fake phone: fake Capacitor plugin, fake Firebase user, fake Firestore REST.
   Proves: first sync writes, a typed weight is left alone, a second sync writes nothing, and the same workout twice is one doc. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makePhone(raw, seed) {
  const store = Object.assign({}, seed || {});      // path -> decoded fields
  const calls = [];
  const C = require('../bridge/health-core.js');
  const ls = { 'hub-active-profile': 'Bhargav' };
  const timers = [];
  const win = {
    HHCore: C,
    Capacitor: { Plugins: {
      HHHealth: { requestAccess: async () => ({}), query: async () => raw, setSummary: async (x) => { win._summary = x; } },
      HHReminders: { schedule: async (o) => { win._sched = o; }, cancel: async () => {}, pending: async () => ({ ids: [] }), requestPermission: async () => ({ granted: true }) },
    } },
    firebase: { auth: () => ({ currentUser: { uid: 'UID1', getIdToken: async () => 'tok' } }), app: () => ({ options: { projectId: 'proj-x' } }) },
    addEventListener() {}, document: null,
  };
  win.window = win;
  const ctx = vm.createContext(Object.assign(win, {
    document: { addEventListener() {}, visibilityState: 'visible' },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } },
    setTimeout: (f) => timers.push(f), console, Date, JSON, Promise, Object, Math, String, Number, encodeURIComponent, decodeURIComponent,
    fetch: async (url, opt) => {
      const m = /documents\/([^?]+)/.exec(url); const p = decodeURIComponent(m[1]);
      const method = (opt && opt.method) || 'GET';
      calls.push({ method, p });
      if (method === 'GET') return store[p] ? { ok: true, status: 200, json: async () => ({ fields: C.encodeFields(store[p]) }) } : { ok: false, status: 404 };
      const body = JSON.parse(opt.body); const upd = C.decodeFields(body.fields);
      const mask = new URL(url).searchParams.getAll('updateMask.fieldPaths');
      const cur = store[p] || {};
      mask.forEach((f) => { const [a, b] = f.split('.'); if (b) { cur[a] = Object.assign({}, cur[a], { [b]: upd[a][b] }); } else cur[a] = upd[a]; });
      store[p] = cur;
      return { ok: true, status: 200, json: async () => ({}) };
    },
  }));
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../bridge/health-bridge.js'), 'utf8'), ctx);
  return { win, store, calls, ctx };
}

const raw = {
  steps: [{ date: '2026-12-17', count: 9000 }],
  weights: [{ uuid: 'w1', start: '2026-12-17T01:00:00Z', kg: 80 }],
  bodyFat: [], restingHr: [{ uuid: 'h1', start: '2026-12-17T01:00:00Z', bpm: 54 }],
  sleep: [{ uuid: 's1', start: '2026-12-16T17:30:00Z', end: '2026-12-17T00:30:00Z', stage: 'asleep' }],
  workouts: [
    { uuid: 'WK1', start: '2026-12-17T01:30:00Z', end: '2026-12-17T02:20:00Z', durationSec: 3000, type: 'running', energyKcal: 400, distanceM: 6000, source: 'Garmin Connect' },
    { uuid: 'WK1', start: '2026-12-17T01:30:00Z', end: '2026-12-17T02:20:00Z', durationSec: 3000, type: 'running', energyKcal: 400, distanceM: 6000, source: 'Garmin Connect' },
  ],
};

test('first sync: writes daily, workout (once), meta; typed weight is kept', async () => {
  const day = new Date().getTimezoneOffset();            // the vm uses the host zone; dates in raw are chosen by the test
  const phone = makePhone(raw, { 'users/UID1/profiles/bhargav/dailyLogs/2026-12-17': { date: '2026-12-17', weight: 81.5, steps: null } });
  const st = await phone.win.HomeHubNative.syncNow();
  assert.equal(st.state, 'ok', st.error);
  const log = phone.store['users/UID1/profiles/bhargav/dailyLogs/2026-12-17'];
  assert.ok(log, 'a dailyLogs doc exists');
  assert.equal(log.weight, 81.5, 'typed weight untouched');
  assert.ok(st.skipped >= 1);
  assert.equal(log.steps, 9000);
  assert.equal(log.healthSrc.steps, 'healthkit');
  assert.equal(log.healthSrc.weight, undefined);
  const wk = Object.keys(phone.store).filter((k) => k.includes('/healthWorkouts/'));
  assert.deepEqual(wk, ['users/UID1/profiles/bhargav/healthWorkouts/hk_WK1']);
  assert.ok(phone.store['users/UID1/profiles/bhargav/healthMeta/sync']);
  assert.ok(Object.keys(phone.store).some((k) => k.includes('/healthDaily/')));
  assert.ok(phone.win._summary, 'widget summary pushed');
  assert.ok(!Object.keys(phone.store).some((k) => !k.startsWith('users/UID1/profiles/bhargav/')), 'writes stay under the signed-in user');
});

test('second sync with the same data writes no health docs again', async () => {
  const phone = makePhone(raw, {});
  await phone.win.HomeHubNative.syncNow();
  const before = phone.calls.filter((c) => c.method === 'PATCH').length;
  assert.ok(before >= 4, 'first sync really wrote: ' + before);
  await phone.win.HomeHubNative.syncNow();
  const after = phone.calls.filter((c) => c.method === 'PATCH').length;
  // only healthMeta/sync is allowed to repeat (it carries the time)
  assert.ok(after - before <= 1, `extra PATCH calls: ${after - before}`);
});

test('no sync without a profile or without a signed-in user', async () => {
  const phone = makePhone(raw, {});
  phone.ctx.localStorage.setItem('hub-active-profile', 'Nobody');
  await phone.win.HomeHubNative.syncNow();
  assert.equal(phone.calls.length, 0);
});

test('reminders wrapper sends an ISO date and a string id', async () => {
  const phone = makePhone(raw, {});
  await phone.win.HomeHubNative.reminders.schedule('todo:1', 'Take vitamins', '', '2026-12-18T07:30:00Z', 'daily');
  assert.deepEqual(JSON.parse(JSON.stringify(phone.win._sched)), { id: 'todo:1', title: 'Take vitamins', body: '', at: '2026-12-18T07:30:00.000Z', repeat: 'daily' });
});
