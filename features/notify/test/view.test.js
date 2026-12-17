import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sheet, CAPS, HELP } from '../view.js';
import { createNotify, newState, memoryChannel, createDelivery } from '../../../engines/notify/index.js';

globalThis.document = undefined;
const t0 = Date.UTC(2026, 11, 14, 8, 0);
async function engine() {
  const st = newState(), n = createNotify({ now: () => t0, tz: 'UTC', state: st, delivery: createDelivery([memoryChannel()]) });
  for (const [app, kind, priority, label] of [['todo', 'task', 'due', 'Tasks'], ['water', 'drink', 'nudge', 'Drink reminders'], ['diet', 'medicine', 'safety', 'Medicine']]) await n.submit({ app, kind, priority, title: label, kindLabel: label, at: t0 + 36e5, ref: { id: kind } });
  st.learned['water.drink'] = [420, 425, 418, 430, 422]; return n;
}
const model = (n, o = {}) => ({ settings: n.settings.get(), paused: n.paused(), apps: n.catalog(), open: null, why: false, ...o });
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('settings sheet: every control the brief names is there, each with a data-act the sheet handles', async () => {
  const n = await engine(), v = sheet(model(n)), h = v.b;
  for (const a of ['nt.on', 'nt.pause', 'nt.tone|gentle', 'nt.tone|direct', 'nt.quiet', 'nt.titles', 'nt.why', 'nt.app|todo', 'nt.app|water', 'nt.open|todo']) assert.ok(h.includes(`data-act="${a}"`), a);
  for (const c of CAPS) assert.ok(h.includes(`data-act="nt.cap|${c}"`), 'cap ' + c);
  assert.ok(h.includes('data-bind="nt.from"') && h.includes('data-bind="nt.to"'));
  const handled = fs.readFileSync(new URL('../sheet.js', import.meta.url), 'utf8');
  for (const m of h.matchAll(/data-act="nt\.([a-z]+)/g)) assert.ok(new RegExp(`\\b${m[1]}:`).test(handled), 'unhandled nt.' + m[1]);
});
test('settings sheet: per-app switches show every app; the kinds of one app open on "Choose", with the learned time and a locked safety row', async () => {
  const n = await engine(); const closed = sheet(model(n)).b;
  assert.ok(!closed.includes('Drink reminders')); const open = sheet(model(n, { open: 'water' })).b;
  assert.ok(open.includes('Drink reminders') && open.includes('Usually around 07:02') && open.includes('data-act="nt.kind|water.drink"'));
  const diet = sheet(model(n, { open: 'diet' })).b; assert.match(diet, /data-act="nt\.kind\|diet\.medicine"[^>]*disabled/); assert.ok(diet.includes('Always on'));
  assert.equal((closed.match(/data-act="nt\.app\|/g) || []).length, n.catalog().length);
});
test('settings sheet: states follow the settings (tone, cap, quiet, switches, pause)', async () => {
  const n = await engine(); await n.settings.set({ tone: 'direct', cap: 6, apps: { todo: false }, kinds: { 'water.drink': false }, showTitles: true });
  await n.pauseToday(true); const h = sheet(model(n, { open: 'water' })).b;
  assert.match(h, /data-act="nt\.tone\|direct"/); assert.match(h, /aria-checked="true" data-act="nt\.tone\|direct"/); assert.match(h, /aria-checked="true" data-act="nt\.cap\|6"/);
  assert.doesNotMatch(h, /nt\.app\|todo"[^>]*checked/); assert.match(h, /data-act="nt\.pause" checked/); assert.match(h, /data-act="nt\.titles" checked/); assert.doesNotMatch(h, /data-act="nt\.kind\|water\.drink" checked/);
  await n.settings.set({ quiet: { on: false } }); assert.ok(!sheet(model(n)).b.includes('data-bind="nt.from"'));
  await n.settings.set({ on: false }); assert.match(sheet(model(n)).b, /nt-sheet is-off/); assert.match(sheet(model(n)).b, /data-act="nt\.pause"[^>]*disabled/);
});
test('settings sheet: few words (U-10): one short help line, no hint under each option, the long text only behind "Why?"', async () => {
  const n = await engine(), shut = sheet(model(n)).b, open = sheet(model(n, { why: true })).b;
  assert.ok(HELP.split(' ').length <= 12); assert.equal((shut.match(/row-sub/g) || []).length, 0); assert.ok(!shut.includes('nt-why')); assert.ok(open.includes('nt-why'));
  assert.ok(strip(shut).split(' ').length < 90, 'words on the closed sheet: ' + strip(shut).split(' ').length);
  assert.ok(!/arrow-(up|down)|chevron-(up|down)/.test(shut + open), 'no up or down arrow controls');
});
test('settings sheet: labels are escaped', async () => {
  const n = await engine(); await n.submit({ app: 'todo', kind: 'x', priority: 'nudge', title: 't', kindLabel: '<img src=x onerror=alert(1)>', at: t0 + 1e6, ref: { id: 'z' } });
  const h = sheet(model(n, { open: 'todo' })).b; assert.ok(!h.includes('<img')); assert.ok(h.includes('&lt;img'));
});
test('the files stay under 300 lines and load only the kit and the engine', () => {
  for (const f of ['html.js', 'view.js', 'sheet.js', 'dev.js']) { const s = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'); assert.ok(s.split('\n').length < 300, f); assert.ok(!/from '\.\.\/(todo|water|clock|chores|diet|budget|training|schedule)/.test(s), f); }
});
