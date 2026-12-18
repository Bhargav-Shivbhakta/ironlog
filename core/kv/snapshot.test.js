import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryKv } from '../../data/sync/kv.js';
import { snapshotKey, saveSnapshot, clearSnapshots, clearPeeks, snapshotWriter, scrub, SKELETON, accountKv, accountPeekKey } from './snapshot.js';
import { frameHTML, PRIVATE_TYPES } from '../widgets/frame.js';

const root = (html) => ({ innerHTML: html, querySelector: (s) => (s === '.shell' && /class="shell/.test(html) ? {} : null), cloneNode() { return { innerHTML: html, querySelectorAll: () => [] }; } });
test('the key names the door, the size class and the look', () => {
  assert.equal(snapshotKey({ door: 'diet', width: 390, look: 'almanac' }), 'snap.diet.compact.almanac');
  assert.equal(snapshotKey({ door: 'today', width: 1440 }), 'snap.today.large.precision'); assert.equal(snapshotKey({ door: 'today', width: 1023 }), 'snap.today.medium.precision');
});
test('save stores the screen with the build version; an empty page or a huge one is not saved', async () => {
  const kv = memoryKv(); assert.equal(await saveSnapshot({ kv, root: root('<div></div>'), door: 'today', width: 390, look: 'precision', version: 'v1' }), false);
  assert.equal(await saveSnapshot({ kv, root: root('<div class="shell">x</div>'), door: 'today', width: 390, look: 'precision', version: 'v1', now: () => 5 }), true);
  assert.deepEqual(await kv.get('snap.today.compact.precision'), { v: 'v1', u: null, html: '<div class="shell">x</div>', t: 5 });
  assert.equal(await saveSnapshot({ kv, root: root('<div class="shell">' + 'x'.repeat(400001) + '</div>'), door: 'diet', width: 390, look: 'precision', version: 'v1' }), false);
});
test('clearSnapshots removes every snapshot and nothing else', async () => {
  const kv = memoryKv(); await kv.set('snap.a', 1); await kv.set('snap.b', 2); await kv.set('today.layout.compact', { layout: [] });
  await clearSnapshots(kv); assert.deepEqual(await kv.keys(''), ['today.layout.compact']);
});
test('the writer saves once after a quiet period, and at once when the page hides', async () => {
  const timers = []; let saved = 0; const listeners = {}, doc = { hidden: false, addEventListener: (n, f) => { listeners[n] = f; }, removeEventListener() {} };
  const w = snapshotWriter({ save: async () => { saved++; }, win: { document: doc }, setT: (f) => timers.push(f) - 1, clearT: (i) => { timers[i] = null; } });
  w.touch(); w.touch(); w.touch(); timers.filter(Boolean).forEach((f) => f()); assert.equal(saved, 1);
  w.touch(); doc.hidden = true; listeners.visibilitychange(); assert.equal(saved, 2); w.flush(); assert.equal(saved, 2, 'nothing dirty, nothing saved');
});

// a tiny DOM: widgets are {private, bodyText}; innerHTML of the clone is rebuilt from them
function dom(widgets) {
  const made = widgets.map((w) => ({ w, attrs: {}, body: { innerHTML: w.body }, querySelector: (q) => (q === '.widget-body' ? { set innerHTML(v) { this._v = v; w.body = v; }, get innerHTML() { return w.body; } } : null), setAttribute(k, v) { w.attrs = { ...(w.attrs || {}), [k]: v }; } }));
  return { querySelectorAll: (q) => (q === '[data-private]' ? made.filter((m) => m.w.private) : []), get innerHTML() { return widgets.map((w) => `<w ${w.private ? 'data-private ' : ''}${(w.attrs && w.attrs['data-state']) ? 'data-state=' + w.attrs['data-state'] : ''}>${w.body}</w>`).join(''); } };
}
test('scrub: a private widget loses its body and is drawn as loading; others are untouched', () => {
  const d = scrub(dom([{ private: true, body: 'LOCKED NOTE: the safe code is 1234' }, { private: false, body: 'Water 1.2 L' }, { private: true, body: 'SKIN VAULT 9' }])); const html = d.innerHTML;
  assert.ok(!/LOCKED NOTE|1234|SKIN VAULT/.test(html)); assert.ok(html.includes('Water 1.2 L')); assert.equal((html.match(/wsk/g) || []).length, 2); assert.equal((html.match(/data-state=loading/g) || []).length, 2);
});
test('the frame marks Notes and Skin (and any widget that says private) as data-private, and nothing else', () => {
  assert.ok(PRIVATE_TYPES.has('notes') && PRIVATE_TYPES.has('skin')); for (const t of ['budget', 'pledge', 'pledge-one']) assert.ok(PRIVATE_TYPES.has(t), t);
  const f = (type, extra = {}) => frameHTML({ type, app: type, title: type, icon: 'x', size: 'M', ...extra });
  assert.match(f('notes'), /data-private="1"/); assert.match(f('skin'), /data-private="1"/); assert.match(f('water', { private: true }), /data-private="1"/); assert.ok(!/data-private/.test(f('water')));
});
test('a saved snapshot carries the owner, so another account never sees it', async () => {
  const kv = memoryKv(); await saveSnapshot({ kv, root: root('<div class="shell">x</div>'), door: 'today', width: 390, look: 'precision', version: 'v', owner: 'u1' }); assert.equal((await kv.get('snap.today.compact.precision')).u, 'u1');
});

test('the writer also saves a screen that never goes quiet, after maxWait', () => {
  const timers = []; let saved = 0; const w = snapshotWriter({ save: async () => { saved++; }, win: {}, setT: (f, ms) => timers.push({ f, ms }) - 1, clearT: (i) => { if (timers[i]) timers[i].f = null; }, wait: 1500, maxWait: 6000 });
  for (let i = 0; i < 5; i++) w.touch(); const cap = timers.find((x) => x.ms === 6000); assert.ok(cap, 'a max-wait timer was set once'); assert.equal(timers.filter((x) => x.ms === 6000).length, 1);
  cap.f(); assert.equal(saved, 1);
});
test('clearPeeks removes every *.peek.* key (device store and localStorage) and nothing else', async () => {
  const kv = memoryKv(); for (const k of ['sch.peek.v1', 'notes.peek.v1', 'cal.peek.v1', 'plg.peek.v1', 'today.layout.compact', 'snap.a']) await kv.set(k, 1);
  const m = new Map([['budget.peek.u1.M.precision', '<p>x</p>'], ['grocery.peek.u1.S.precision', '<p>y</p>'], ['hub.owner', 'u1']]);
  const ls = { get length() { return m.size; }, key: (i) => [...m.keys()][i], removeItem: (k) => m.delete(k) };
  await clearPeeks(kv, ls); assert.deepEqual((await kv.keys('')).sort(), ['snap.a', 'today.layout.compact']); assert.deepEqual([...m.keys()], ['hub.owner']);
  await clearPeeks(kv, null);
});

test('review M4: kv peeks are keyed by account; one person never reads another\'s; keys that already carry a uid pass through; the clear still finds them', async () => {
  const kv = memoryKv(), a = accountKv(kv, 'uidA'), b = accountKv(kv, () => 'uidB');
  for (const k of ['cal.peek.v1', 'plg.peek.v1', 'sch.peek.v1', 'notes.peek.v1']) { await a.set(k, { body: 'A-' + k }); assert.equal(await b.get(k), undefined, k); assert.deepEqual(await a.get(k), { body: 'A-' + k }); }
  assert.equal(accountPeekKey('cal.peek.v1', 'uidA'), 'cal.peek.uidA.v1'); assert.equal(accountPeekKey('budget.peek.uidA.M.precision', 'uidB'), 'budget.peek.uidA.M.precision'); assert.equal(accountPeekKey('water.lastCustom', 'u'), 'water.lastCustom');
  await a.set('water.lastCustom', 250); assert.equal(await b.get('water.lastCustom'), 250, 'other keys are not touched');
  await clearPeeks(kv); assert.equal((await kv.keys()).filter((k) => k.includes('.peek.')).length, 0);
});
