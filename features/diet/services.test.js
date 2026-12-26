// The service layer against a faked server: success, each error, the switch rule, the fallbacks, and the rule that a photo never claims to know allergens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServices, normalizeFood, ERRORS, FEATURES, PATHS } from './services.js';
import { memoryKv } from '../../data/sync/kv.js';

const food = { name: 'Oat drink', unit: 'ml', basis: 100, calories: 59, protein: 1, allergens: ['wheat'], mayContain: ['soy'] };
const make = (handler, o = {}) => { const calls = []; const s = createServices({ transport: async (p, b) => { calls.push([p, b]); return handler(p, b); }, kv: memoryKv(), ...o }); return { s, calls }; };
const caps = (c) => (p) => (p === PATHS.capabilities ? c : null);
const on = async (s, ...ks) => { for (const k of ks) assert.equal((await s.setFlag(k, true)).ok, true); };

test('switches are off until the server says the key exists, and cannot be turned on without it', async () => {
  const { s } = make(caps({ ai: false, food: false })); assert.ok((await s.settings()).every((x) => (['offbarcode', 'fooddb'].includes(x.key) ? x.on : !x.on) && (x.needs === 'none' ? x.available : !x.available)), 'the free databases need no key and start on; the rest start off');
  const r = await s.setFlag('photo', true); assert.equal(r.ok, false); assert.equal(r.reason, 'no_key');
  assert.equal((await s.photo({ imageBase64: 'abc' })).code, 'not_configured', 'off means nothing is sent');
  const { s: s2, calls } = make(caps({ ai: true, food: true })); await on(s2, 'photo', 'barcode'); assert.equal((await s2.settings()).filter((x) => x.on).length, 5, 'photo, barcode, the Open Food Facts barcode lookup, the free databases and Ask Wren (on by default where the server has AI, 2026-12-26)'); assert.equal(calls.every(([p]) => p === PATHS.capabilities), true);
  assert.equal(FEATURES.length, 9); assert.match(FEATURES.find((f) => f.key === 'offbarcode').line, /Only the barcode number is sent to Open Food Facts/);
});
test('Open Food Facts alone (no FatSecret key) is enough for barcode and search', async () => {
  const { s } = make(caps({ ai: false, food: false, off: true })); assert.equal((await s.setFlag('barcode', true)).ok, true);
});
test('barcode: found, not found, bad digits, offline, and the label allergens come through', async () => {
  const h = (p, b) => (p === PATHS.capabilities ? { food: true } : b.code === '5012345678900' ? { provider: 'off', item: food } : { error: { code: 'not_found' } });
  const { s } = make(h); await on(s, 'barcode');
  const r = await s.barcode({ code: '5 012345 678900' }); assert.equal(r.ok, true); assert.deepEqual(r.item.allergens, ['wheat']); assert.equal(r.item.source, 'label'); assert.equal(r.item.barcode, '5012345678900');
  assert.equal((await s.barcode({ code: '1234567890123' })).code, 'not_found'); assert.equal((await s.barcode({ code: '12ab' })).code, 'bad_input');
  const off = createServices({ transport: h, kv: memoryKv(), online: () => false }); assert.equal((await off.barcode({ code: '5012345678900' })).code, 'offline', 'the barcode lookup is on by default: offline says so, sends nothing'); await off.setFlag('offbarcode', false); await off.setFlag('fooddb', false); assert.equal((await off.barcode({ code: '5012345678900' })).code, 'not_configured');
});
test('every error code has a plain message and a fallback; unknown codes become "unknown"', async () => {
  for (const [k, v] of Object.entries(ERRORS)) { assert.ok(v.say.length > 10 && !/error|exception|undefined/i.test(v.say), k); assert.ok(['manual', 'rules'].includes(v.fallback), k); }
  for (const code of ['rate_limited', 'timeout', 'upstream', 'key_invalid', 'quota', 'weird']) {
    const { s } = make((p) => (p === PATHS.capabilities ? { food: true } : { error: { code, message: 'x', retryAfterSec: 30 } })); await on(s, 'barcode');
    const r = await s.barcode({ code: '5012345678900' }); assert.equal(r.ok, false); assert.equal(r.code, ERRORS[code] ? code : 'unknown'); assert.ok(r.say);
  }
});
test('network failure, a hang and garbage are mapped, never thrown', async () => {
  const mk = (fn) => { const s = createServices({ transport: async (p) => (p === PATHS.capabilities ? { food: true } : fn()), kv: memoryKv(), timeoutMs: 30 }); return s; };
  let s = mk(() => { throw new Error('Failed to fetch'); }); await s.setFlag('barcode', true); assert.equal((await s.barcode({ code: '5012345678900' })).code, 'offline');
  s = mk(() => new Promise(() => {})); await s.setFlag('barcode', true); assert.equal((await s.barcode({ code: '5012345678900' })).code, 'timeout');
  s = mk(() => 'nonsense'); await s.setFlag('barcode', true); assert.equal((await s.barcode({ code: '5012345678900' })).code, 'upstream');
  s = mk(() => ({ item: { name: '', calories: 'x' } })); await s.setFlag('barcode', true); assert.equal((await s.barcode({ code: '5012345678900' })).code, 'not_found');
});
test('photo: items are estimates and the photo never claims allergens; empty or huge input is refused', async () => {
  const h = (p) => (p === PATHS.capabilities ? { ai: true } : { confidence: 'high', items: [{ name: 'Rice', unit: 'g', basis: 100, calories: 130, allergens: [] }, { name: 'bad' }] });
  const { s, calls } = make(h); await on(s, 'photo');
  const r = await s.photo({ imageBase64: 'abc' }); assert.equal(r.items.length, 1); assert.equal(r.items[0].source, 'photo'); assert.equal(r.items[0].allergens, undefined, 'unknown, never "none"'); assert.equal(r.confidence, 'high');
  assert.equal((await s.photo({ imageBase64: '' })).code, 'bad_input'); assert.equal((await s.photo({ imageBase64: 'x'.repeat(7e6) })).code, 'bad_input'); assert.equal(calls.filter(([p]) => p === PATHS.photo).length, 1);
});
test('voice: text is checked, parsed items come back, "heard" is shown for confirmation', async () => {
  const { s } = make((p, b) => (p === PATHS.capabilities ? { ai: true } : { items: [{ name: 'Banana', unit: 'piece', basis: 1, calories: 105 }], echo: b.text })); await on(s, 'voice');
  const r = await s.voice({ text: ' a banana ' }); assert.equal(r.heard, 'a banana'); assert.equal(r.items[0].source, 'estimate'); assert.equal((await s.voice({ text: ' ' })).code, 'bad_input');
});
test('AI plan: falls back to the rules plan when off, over quota, failing or malformed; a server swap with an unsafe or unknown recipe is dropped', async () => {
  const S = { foods: [{ id: 'r', name: 'Rice', unit: 'g', basis: 100, calories: 130, price: 0.1, allergens: [] }], recipes: [{ id: 'a', name: 'A', servings: 1, items: [{ foodId: 'r', qty: 100, unit: 'g' }] }, { id: 'b', name: 'B', servings: 1, items: [{ foodId: 'r', qty: 50, unit: 'g' }] }], meals: [{ id: 'm', profileId: 'p', slot: 'Lunch', recipeIds: ['a', 'b'] }], profiles: { p: {} } };
  const options = { pid: 'p', from: '2026-12-17', days: 1, allergies: { answered: true, none: true, items: [] } };
  let { s } = make(caps({ ai: true })); let r = await s.plan({ S, options }); assert.equal(r.via, 'rules'); assert.equal(r.plan.days.length, 1, 'off: no call, rules plan');
  for (const err of [{ error: { code: 'quota' } }, { error: { code: 'timeout' } }, { plan: 'junk' }]) {
    ({ s } = make((p) => (p === PATHS.capabilities ? { ai: true } : err))); await on(s, 'plan'); r = await s.plan({ S, options }); assert.equal(r.via, 'rules'); assert.ok(r.notice, JSON.stringify(err)); assert.equal(r.plan.days.length, 1);
  }
  ({ s } = make((p) => (p === PATHS.capabilities ? { ai: true } : { plan: { days: [{ date: '2026-12-17', slots: [] }] } }))); await on(s, 'plan'); assert.equal((await s.plan({ S, options })).via, 'ai');
  ({ s } = make((p) => (p === PATHS.capabilities ? { ai: true } : { options: [{ recipeId: 'zzz' }, { recipeId: 'b' }, { recipeId: 'a' }] }))); await on(s, 'plan');
  const sw = await s.swap({ S, mealId: 'm', date: '2026-12-17', options: {}, isSafe: (x) => x.id !== 'a' }); assert.deepEqual(sw.options.map((o) => o.recipeId), ['b']); assert.equal(sw.via, 'ai');
});
test('food search: local foods when off or failing, the service first when on, no duplicates', async () => {
  const local = [{ name: 'Oat drink', calories: 50 }, { name: 'Oats', calories: 380 }];
  let { s } = make(caps({ food: true })); assert.equal((await s.search({ q: 'oat', local })).via, 'local');
  ({ s } = make((p) => (p === PATHS.capabilities ? { food: true } : { provider: 'fatsecret', items: [food, { name: 'junk' }] }))); await on(s, 'search');
  const r = await s.search({ q: 'oat', local }); assert.equal(r.via, 'fatsecret'); assert.deepEqual(r.items.map((x) => x.name), ['Oat drink', 'Oats']);
  ({ s } = make((p) => (p === PATHS.capabilities ? { food: true } : { error: { code: 'rate_limited' } }))); await on(s, 'search'); const f = await s.search({ q: 'oat', local }); assert.equal(f.via, 'local'); assert.ok(f.notice);
});
test('normalizeFood keeps unknown allergens unknown and rejects rows without a name or calories', () => {
  assert.equal(normalizeFood({ name: 'x', calories: 10 }).allergens, undefined); assert.equal(normalizeFood({ name: '', calories: 10 }), null); assert.equal(normalizeFood({ name: 'x', calories: -1 }), null);
  assert.deepEqual(normalizeFood({ name: 'x', calories: 10, allergens: [] }).allergens, []);
});
