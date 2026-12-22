import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DOORS, doorPath } from './doors.config.js';
import { ROUTES } from '../core/router/routes.js';
import { devIdentityBackends } from './dev-backends.js';
import { devOwned } from './doors.config.js';
import { createIdentity } from '../core/identity/identity.js';
import { createFakeAuthService } from '../core/identity/fakes.js';
import { createBus } from '../core/bus/bus.js';
import { createTime } from '../engines/time/api.js';

const root = new URL('../', import.meta.url).pathname;
const pageOf = (d) => path.join(root, 'app', DOORS[d].path, 'index.html');

test('twelve doors: Today and the eleven apps, each with an entry page of at most 60 lines', () => {
  assert.deepEqual(Object.keys(DOORS).sort(), ['budget', 'chores', 'clock', 'diet', 'grocery', 'pledge', 'schedule', 'skin', 'today', 'todo', 'training', 'water']);
  for (const d of Object.keys(DOORS)) { const f = pageOf(d); assert.ok(fs.existsSync(f), f); const t = fs.readFileSync(f, 'utf8'); assert.ok(t.split('\n').length <= 60, d);
    assert.ok(t.includes(`data-door="${d}"`), d + ' data-door'); assert.ok(!/\son[a-z]+="/.test(t), d + ' has an inline handler'); assert.equal((t.match(/<script/g) || []).length, 4, d + ' has four scripts: doors/look-boot.js (the saved look before the first paint), config, the snapshot reader, boot');
    assert.match(t, /<script src="[./]*doors\/look-boot\.js"><\/script>/, d + ' uses the shared head snippet'); assert.equal((t.match(/<script type="module"/g) || []).length, 1, d + ' has one module script'); }
});
test('every href and src of a door page resolves to a file (paths are relative, so the site works from any folder)', () => {
  for (const d of Object.keys(DOORS)) { const f = pageOf(d); const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/(?:href|src)="([^"]+)"/g)) { if (/^(https?:|#|data:)/.test(m[1])) continue; assert.ok(!m[1].startsWith('/'), d + ' absolute path ' + m[1]); assert.ok(fs.existsSync(path.resolve(path.dirname(f), m[1])), `${d}: ${m[1]}`); } }
});
test('every route belongs to a door, and the door landing is a route of that door', () => {
  for (const v of Object.values(ROUTES)) assert.ok(DOORS[v.door]);
  for (const d of Object.values(DOORS)) assert.equal(ROUTES[d.landing].door, d.id);
  assert.equal(doorPath('training'), 'training/'); assert.equal(doorPath('calendar'), null); assert.equal(doorPath('clock'), 'clock/'); assert.equal(doorPath('water'), 'water/'); assert.equal(doorPath('today'), null);
});
test('purchases: every released app is open in dev and built pages; ?own=none brings back the locked demo (Budget, Pledge)', () => {
  assert.equal(devOwned('diet'), true); assert.equal(devOwned('budget'), true); assert.equal(devOwned('pledge'), true);
  const none = { location: { search: '?own=none' } }; assert.equal(devOwned('budget', none), false); assert.equal(devOwned('pledge', none), false); assert.equal(devOwned('diet', none), true);
});
test('the real Identity engine runs on the dev backends: me and partner are the made-up Alex and Sam', async () => {
  const bus = createBus({ strict: false }); const id = createIdentity({ ...devIdentityBackends(), bus }); await id.ready; await new Promise((r) => setTimeout(r, 5));
  assert.equal(id.me().displayName, 'Alex'); assert.equal(id.partner().displayName, 'Sam'); assert.equal(id.household().members.length, 2);
});
test('the real Identity engine also runs on the node fake Auth service (the same engine, another backend)', async () => {
  const svc = createFakeAuthService(), auth = svc.client(); const bus = createBus({ strict: false });
  const id = createIdentity({ ...devIdentityBackends(), auth, bus, allowSignUp: true }); await id.ready; assert.equal(id.session(), null);
  await id.signUp({ email: 'a@example.test', password: 'longenough1', birthDate: '1990-03-04', accept: { terms: true, privacy: true, notMedical: true, healthData: true } }); await new Promise((r) => setTimeout(r, 5)); assert.ok(id.session().uid);
});
test('the Time engine gives the banner its hour, minute, date and weekday in the device zone', () => {
  const t = createTime({ clock: () => Date.UTC(2026, 11, 17, 7, 40), zone: 'UTC' }); const p = t.toZone(t.now()); assert.deepEqual([p.hour, p.minute, p.date, p.weekday], [7, 40, '2026-12-17', 4]);
});
test('the door boot module graph loads (every import resolves)', async () => {
  globalThis.document = globalThis.document || undefined; const m = await import('./door.js'); assert.equal(typeof m.boot, 'function');
});
