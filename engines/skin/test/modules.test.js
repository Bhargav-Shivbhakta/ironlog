// Unit tests for the smaller Skin modules: routine rules, adaptive proposals, expiry, services (every error state and the consent gate), insights, sharing allow-list,
// starters, backup, tips, cycle. No product names from the live app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../routine.js';
import * as A from '../adapt.js';
import * as X from '../expiry.js';
import * as Sv from '../services.js';
import * as I from '../insights.js';
import * as Sh from '../share.js';
import * as St from '../starters.js';
import * as B from '../backup.js';
import * as Cy from '../cycle.js';
import { TIPS, tipsFor } from '../tips.js';
import { whatsMissing } from '../missing.js';
import { tableFrom, classesOf } from '../clash.js';
import { readFileSync } from 'node:fs';
import { addDays } from '../civil.js';

const T = tableFrom(JSON.parse(readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url))));
const plan = St.build('clear', { start: '2026-09-01' });

test('routine: every frequency kind, and moving the start shifts the dates', () => {
  const p = { start: '2026-09-01', templateStart: '2026-09-01' };
  assert.equal(R.isDue({ freq: { t: 'alt' } }, '2026-09-01', p), true); assert.equal(R.isDue({ freq: { t: 'alt' } }, '2026-09-02', p), false);
  assert.equal(R.isDue({ freq: { t: 'every', n: 3 } }, '2026-09-04', p), true); assert.equal(R.isDue({ freq: { t: 'weekdays', days: [1] } }, '2026-09-07', p), true);
  assert.equal(R.isDue({ freq: { t: 'cycle', len: 4, on: [3] } }, '2026-09-04', p), true); assert.equal(R.isDue({ freq: { t: 'dates', dates: ['2026-09-10'] } }, '2026-09-10', p), true);
  const moved = { start: '2026-09-04', templateStart: '2026-09-01' }; assert.equal(R.isDue({ freq: { t: 'dates', dates: ['2026-09-10'] } }, '2026-09-13', moved), true);
  assert.equal(R.nextDue({ freq: { t: 'every', n: 5 } }, '2026-09-02', p), '2026-09-06'); assert.match(R.freqLabel({ freq: { t: 'alt' } }), /alternate/i);
});
test('routine: phases, off routines, optional steps are not required', () => {
  const pl = { ...plan, phases: [{ key: 'one', from: '2026-09-01', to: '2026-09-10' }], routines: [{ id: 'x', name: 'X', slot: 'am', steps: [{ id: 'x-a', name: 'A', phases: ['one'] }, { id: 'x-b', name: 'B', optional: true }] }, { id: 'y', name: 'Y', off: true, steps: [{ id: 'y-a', name: 'A' }] }] };
  assert.equal(R.sectionsFor(pl, '2026-09-05')[0].steps.length, 2); assert.equal(R.sectionsFor(pl, '2026-09-20')[0].steps.length, 1); assert.equal(R.sectionsFor(pl, '2026-09-05').length, 1);
  assert.deepEqual(R.keysOf('2026-09-05', R.sectionsFor(pl, '2026-09-05')), ['2026-09-05:x:x-a']);
});
test('adapt: UV, dry air, hard day; thresholds; declined and accepted are not offered again; no data, no proposal', () => {
  const secs = R.sectionsFor(plan, '2026-09-29'), base = { sections: secs, table: T, classesOf };
  assert.equal(A.propose({ ...base, weather: null, training: null }).length, 0);
  assert.ok(A.propose({ ...base, weather: { uvMax: 6 } }).some((p) => p.id === 'uv-noon')); assert.ok(!A.propose({ ...base, weather: { uvMax: 5.9 } }).some((p) => p.id === 'uv-noon'));
  assert.ok(A.propose({ ...base, weather: { humidityPct: 35, uvMax: 1 } }).some((p) => p.id === 'dry-moisturiser')); assert.ok(!A.propose({ ...base, weather: { humidityPct: 36, tempMinC: 10 } }).length);
  const hard = A.propose({ ...base, training: { state: 'hard', minutes: 70 } }); assert.ok(hard.some((p) => p.kind === 'skip')); assert.equal(A.propose({ ...base, training: { state: 'normal', minutes: 40 } }).length, 0);
  assert.equal(A.propose({ ...base, training: { state: 'hard', minutes: 70 }, declined: hard.map((p) => p.id) }).length, 0);
  assert.deepEqual(A.trainingState({ sessions: [{ durationSec: 3600 }] }).state, 'hard'); assert.equal(A.trainingState({ sessions: [{ durationSec: 1800 }] }).state, 'normal'); assert.equal(A.trainingState({}).state, 'none');
  const o1 = A.apply({}, hard[0]); assert.deepEqual(A.apply(o1, hard[0]), o1); const back = A.undo(o1, hard[0], hard); assert.equal((back.skip || []).length, 0);
  assert.deepEqual(A.followDay({ wake: '06:00', sleep: '23:00' }), { am: '06:30', pm: '22:00' });
});
test('expiry: months clamp, earlier date wins, reminders 30 days ahead, shelf order', () => {
  assert.equal(X.addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(X.endDate({ opened: '2026-01-10', paoMonths: 6, bestBefore: '2026-06-01' }), '2026-06-01'); assert.equal(X.endDate({}), null);
  assert.equal(X.status({ opened: '2026-04-05', paoMonths: 6 }, '2026-09-30').state, 'soon'); assert.equal(X.status({ bestBefore: '2026-09-29' }, '2026-09-30').state, 'expired'); assert.equal(X.status({ bestBefore: '2027-09-29' }, '2026-09-30').state, 'ok');
  assert.equal(X.remindOn({ bestBefore: '2026-10-30' }), '2026-09-30');
  const list = [{ name: 'b' }, { name: 'a', bestBefore: '2026-09-01' }, { name: 'c', bestBefore: '2026-10-10' }]; assert.deepEqual(X.shelfOrder(list, '2026-09-30').map((p) => p.name), ['a', 'c', 'b']);
  assert.equal(X.dueReminders([{ name: 'a', bestBefore: '2026-10-10', expiryDismissed: '2026-10-10' }], '2026-09-30').length, 0);
});
const svc = (res, flags = { weather: true, barcode: true, label: true, compare: true, clinician: true }) => { const kv = new Map(), calls = []; const s = Sv.createServices({ transport: async (p, b) => { calls.push([p, b]); if (p === Sv.PATHS.capabilities) return { ai: true, weather: true, beauty: true, share: true }; if (res instanceof Error) throw res; return typeof res === 'function' ? res(p, b) : res; }, kv: { get: async (k) => kv.get(k), set: async (k, v) => kv.set(k, v) }, online: () => !svc.offline }); return { s, calls, on: async () => { for (const k of Object.keys(flags)) await s.setFlag(k, true); } }; };
test('services: everything is off until switched on, and off means no request', async () => {
  const { s, calls } = svc({}); for (const r of [await s.weather({ lat: 1, lon: 1 }, '2026-09-30'), await s.barcode('12345678'), await s.label({ image: 'x' }), await s.compare({ before: {}, after: {}, confirmed: true })]) { assert.equal(r.ok, false); assert.equal(r.code, 'not_configured'); }
  assert.equal(calls.filter(([p]) => p !== Sv.PATHS.capabilities).length, 0);
});
test('services: the compare asks first, every time; notes describe change only', async () => {
  const { s, calls, on } = svc({ result: { notes: ['Less redness on the left cheek.', 'Acne severity is 40%.', 'You have eczema.', 'Skin looks smoother.'] } }); await on();
  const a = { image: 'aaa', date: '2026-08-01' }, b = { image: 'bbb', date: '2026-09-01' };
  const no = await s.compare({ before: a, after: b }); assert.equal(no.code, 'consent_required'); assert.ok(no.consent.lines.join(' ').includes('does not diagnose')); assert.equal(calls.filter(([p]) => p === Sv.PATHS.compare).length, 0);
  assert.equal((await s.compare({ before: a, after: b, confirmed: 'yes' })).code, 'consent_required');
  const ok = await s.compare({ before: a, after: b, confirmed: true }); assert.equal(ok.ok, true); assert.deepEqual(ok.notes, ['Less redness on the left cheek.', 'Skin looks smoother.']); assert.match(ok.label, /AI estimate/);
  assert.equal((await s.compare({ before: a, after: b })).code, 'consent_required');
});
test('services: every error is a plain message with a manual fallback', async () => {
  for (const code of Object.keys(Sv.ERRORS)) { const { s, on } = svc({ error: { code } }); await on(); const r = await s.barcode('12345678'); assert.equal(r.ok, false); assert.ok(r.say && r.say.length > 5); assert.ok(r.fallback); }
  const t = svc(new Error('network down')); await t.on(); assert.equal((await t.s.barcode('12345678')).ok, false); assert.equal((await t.s.barcode('abc')).code, 'bad_input');
  const w = svc({ days: [{ date: '2026-09-30', uvIndexMax: 9, maxC: 20, minC: 8 }] }); await w.on(); const r = await w.s.weather({ lat: 10.123, lon: 20.456 }, '2026-09-30'); assert.equal(r.weather.uvMax, 9);
  assert.deepEqual(w.calls.at(-1)[1], { lat: 10.12, lon: 20.46, date: '2026-09-30', tz: null }); assert.equal((await w.s.weather(null, '2026-09-30')).code, 'no_place');
  const bad = svc({ days: [{ date: '2026-01-01' }] }); await bad.on(); assert.equal((await bad.s.weather({ lat: 1, lon: 1 }, '2026-09-30')).code, 'bad_response');
});
test('services: a switch cannot be turned on without a server key', async () => {
  const s = Sv.createServices({ transport: async () => ({ ai: false, weather: false, beauty: false, share: false }) }); const r = await s.setFlag('weather', true); assert.equal(r.ok, false); assert.equal(r.reason, 'no_key'); assert.equal(await s.isOn('weather'), false);
});
test('insights: nothing is claimed without enough days; the card says what is missing', () => {
  const r = I.run({ skinCheckins: [], skinProducts: [], skinDone: [] }, {}, '2026-09-30'); assert.ok(r.length >= 6); assert.ok(r.every((x) => x.needs || x.headline)); assert.equal(I.trigger(r).card, null);
  const rec = { skinCheckins: [], skinProducts: [], skinDone: [] }; const nights = []; for (let i = 0; i < 40; i++) { const d = addDays('2026-09-30', -i - 1); nights.push({ date: d, hours: i % 3 === 0 ? 5 : 8 }); rec.skinCheckins.push({ date: d, kind: 'pimples', value: i % 3 === 0 ? 8 : 1 }); }
  const out = I.run(rec, { sleep: { nights } }, '2026-09-30'); assert.ok(out.find((x) => x.id === 'X4'));
});
test('share: allow-list views, partner level none sees nothing, photos and notes are never in any view', () => {
  assert.equal(Sh.partnerView('none', { streak: 3 }), null); assert.deepEqual(Sh.partnerView('streak', { streak: 3, doneToday: true, photos: ['x'], notes: 'secret' }), { streak: 3, doneToday: true });
  const v = Sh.partnerView('routine', { streak: 1, doneToday: false, sections: [{ name: 'Night', steps: [{ name: 'Cleanser', due: true }, { name: 'Rx', due: true, medicated: true }] }], products: [{ name: 'Own', shared: true, remainingPct: 40, notes: 'private' }, { name: 'Med', shared: true, medicated: true }] });
  assert.deepEqual(v.routine[0].steps, ['Cleanser']); assert.deepEqual(v.sharedProducts, [{ name: 'Own', remainingPct: 40 }]); assert.ok(!JSON.stringify(v).includes('private'));
  for (const k of Sh.PRIVATE_KINDS) assert.ok(Sh.isPrivateKind(k)); assert.deepEqual(Object.keys(Sh.buddyView({ streak: 2, doneToday: true, photo: 1 })), ['streak', 'doneToday']);
});
test('share: the clinician bundle is sealed; the key is only in the # part; the wrong key opens nothing', async () => {
  const b = Sh.bundleOf({ routine: [{ name: 'Night', steps: [{ name: 'Cleanser', secret: 1 }] }], products: [{ name: 'A' }, { name: 'Rx', prescription: true }], trend: [{ week: 'w', spots: 2, other: 1 }], photos: [], generatedOn: '2026-09-30' });
  assert.equal(b.products.length, 1); assert.ok(!JSON.stringify(b).includes('secret')); const s = await Sh.sealBundle(b); assert.ok(!s.ciphertext.includes('Cleanser')); assert.deepEqual(await Sh.openBundle(s, s.key), b);
  const other = await Sh.sealBundle(b); assert.equal(await Sh.openBundle(s, other.key), null);
  const link = await Sh.createClinicianLink({ services: { shareCreate: async (x) => { assert.ok(!JSON.stringify(x).includes('#k=')); return { ok: true, id: 'i1', expiresAt: 1 }; }, shareRevoke: async () => ({ ok: true }), shareOpens: async () => ({ ok: true, opens: [] }) }, bundle: b }); assert.match(link.url, /#k=/);
});
test('starters carry no brand, ids are safe for the database, and each goal builds two routines', () => {
  for (const g of St.GOALS) { const p = St.build(g.id, { start: '2026-09-01' }); assert.equal(p.routines.length, 2); for (const r of p.routines) for (const s of r.steps) assert.match(s.id, /^[a-z0-9_-]+$/); assert.equal(whatsMissing(R.sectionsFor(p, '2026-09-02'), T).filter((m) => m.id === 'cleanser').length, 0); }
  assert.equal(whatsMissing([], T)[0].id, 'cleanser'); assert.equal(St.blank().routines.length, 0);
});
test('backup: new format round trips, old format is read once without ticks, nonsense is refused', () => {
  const j = B.exportBackup({ plan: {}, products: [], now: 'x' }); assert.equal(B.parseBackup(JSON.stringify(j)).kind, 'new'); assert.equal(B.parseBackup(JSON.stringify({ ...j, version: 99 })).ok, false);
  const old = { stepLog: { a: true, b: true }, productState: { p1: { capacity: 30, remaining: 12, refills: 1 }, bad: { capacity: 0 } }, trackingLog: { '2026-09-01': { overall: 'better', redness: 2, reactions: ['Stinging'] } }, checkins: { pimples: [{ date: '2026-09-01', value: 4 }] }, programStartDate: '2026-08-01' };
  assert.equal(B.parseBackup(JSON.stringify(old)).kind, 'old'); const o = B.fromOld(old); assert.equal(o.products.length, 1); assert.equal(o.tracking[0].feel, 'better'); assert.equal(o.skipped.ticks, 2); assert.equal(B.parseBackup('{bad').ok, false);
});
test('cycle: off unless consent; luteal days only before a start we saw twice', () => {
  assert.equal(Cy.enabled({ cycle: true }), false); assert.equal(Cy.enabled({ cycle: true, cycleConsentAt: 'x' }), true);
  const s = Cy.lutealSeries(['2026-08-01', '2026-08-02', '2026-08-29', '2026-08-30'], '2026-09-30'); assert.equal(s.length, 7); assert.equal(Cy.lutealSeries(['2026-08-01'], '2026-09-30').length, 0);
});
test('tips: ours, short, and the doctor line is always there', () => { assert.ok(tipsFor('always').some((t) => t.id === 'doctor')); for (const t of TIPS) assert.ok(t.body.length < 200); });
