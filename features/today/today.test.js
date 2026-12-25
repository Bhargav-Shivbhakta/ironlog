// The edit actions of the Today controller without a page: every change is one undo step, saved per size class, toasted with Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createToday } from './today.js';
import { createTodayStore } from './store.js';
import { memoryKv } from '../../data/sync/kv.js';
import { placeholderRegistry } from './catalog.js';

async function make(width = 390) {
  globalThis.window = { innerWidth: width };
  const kv = memoryKv(), store = createTodayStore(kv), toasts = []; let renders = 0;
  const today = createToday({ store, registry: placeholderRegistry(), owned: () => true, time: { toZone: () => ({ hour: 8, minute: 0, date: '2026-12-17', weekday: 4 }), now: () => 0 }, identity: { me: () => ({ displayName: 'Alex' }), partner: () => null },
    notify: (m, o) => toasts.push([m, !!(o && o.undo)]), render: () => { renders++; } });
  await today.load(); return { today, kv, store, toasts, renders: () => renders, S: today.state, api: today.api };
}
const ids = (S) => S.layout.map((w) => w.id);

test('load: the phone gets the Balanced default (17 widgets); nothing is saved yet', async () => {
  const { S, kv } = await make(); assert.equal(S.layout.length, 17); assert.equal(S.key, 'compact'); assert.deepEqual(await kv.keys('today.layout'), []);
});
test('remove: saved, toast with Undo, redrawn; Undo and Redo walk the history and save each state', async () => {
  const { today, S, api, kv, toasts, renders } = await make(); const n = renders();
  api.remove('diet-1'); await today.saved(); assert.ok(!ids(S).includes('diet-1')); assert.deepEqual(toasts.at(-1), ['Widget removed', true]); assert.ok(renders() > n);
  assert.ok(!(await kv.get('today.layout.compact')).layout.some((w) => w.id === 'diet-1'));
  today.acts['lay.undo'](); await today.saved(); assert.ok(ids(S).includes('diet-1')); assert.ok((await kv.get('today.layout.compact')).layout.some((w) => w.id === 'diet-1'));
  today.acts['lay.redo'](); assert.ok(!ids(S).includes('diet-1'));
});
test('add, resize, move, move onto, settings each make one undo step', async () => {
  const { today, S, api } = await make(); const start = JSON.stringify(S.layout);
  api.add('photos', 'L'); assert.equal(S.layout[0].id, 'photos-2'); api.resize('todo-1', 'L'); api.move('water-1', 1); api.setting('todo-1', 'Hide bought', false);
  assert.equal(S.layout.find((w) => w.id === 'todo-1').settings['Hide bought'], false);
  for (let i = 0; i < 4; i++) today.acts['lay.undo'](); assert.equal(JSON.stringify(S.layout), start);
});
test('a preset is one undo step, clears added pages, and tells how many pages', async () => {
  const { today, S, api, toasts } = await make(); S.xpages = 2; api.preset('compact'); assert.equal(S.xpages, 0); assert.ok(S.layout.every((w) => w.size === 'S'));
  await new Promise((r) => setTimeout(r, 120)); assert.match(toasts.at(-1)[0], /^Compact/); today.acts['lay.undo'](); assert.equal(S.xpages, 2); assert.equal(S.layout.find((w) => w.id === 'todo-1').size, 'M');
});
test('add a page and remove an empty page', async () => {
  const { today, S } = await make(); today.acts['lay.addpage'](); assert.equal(S.xpages, 1); assert.equal(S.page, 'new'); S.page = 6; today.acts['lay.rmpage'](); assert.equal(S.xpages, 0); assert.equal(S.page, 5);
});
test('toPage moves a widget to a page; a new page that was added empty is used up', async () => {
  const { S, api } = await make(); S.map = [['diet-1', 'water-1'], ['todo-1'], ['training-1']]; S.auto = 3; S.xpages = 1;
  api.toPage('diet-1', 3); assert.equal(S.xpages, 0); assert.equal(S.layout.find((w) => w.id === 'diet-1').br, true); assert.equal(S.page, 3);
});
test('edit mode on and off; Done closes nothing else; the panel and pages preferences are kept on the device', async () => {
  const { today, S, store } = await make(); today.acts['lay.edit'](); assert.equal(S.edit, true); today.acts['lay.done'](); assert.equal(S.edit, false);
  today.acts['panel.toggle'](); await new Promise((r) => setTimeout(r, 5)); assert.equal(await store.pref('panel', false), true);      // closed until asked for (the laptop board mockup)
  today.api.setPages(false); await new Promise((r) => setTimeout(r, 5)); assert.equal(await store.pref('pages', true), false);
});
test('each size class has its own saved layout; Large shares Expanded', async () => {
  const phone = await make(390); phone.api.remove('diet-1'); await phone.today.saved();
  globalThis.window = { innerWidth: 820 }; const tab = await make(820); assert.equal(tab.S.key, 'medium'); assert.ok(ids(tab.S).includes('diet-1'));
  const lap = await make(1440); assert.equal(lap.S.key, 'expanded');
});
test('on a phone the edit toolbar takes the tab bar place only with pages', async () => {
  const { today, S } = await make(390); assert.equal(today.phoneBar(), false); S.edit = true; assert.equal(today.phoneBar(), true); S.pages = false; assert.equal(today.phoneBar(), false);
  globalThis.window = { innerWidth: 820 }; S.pages = true; assert.equal(today.phoneBar(), false);
});
test('Day / Week: the switch changes the view, kept on the device; the Week page is drawn, Edit shows the Day board', async () => {
  globalThis.document = globalThis.document || { documentElement: { dataset: {} } };
  const { today, S, store, renders } = await make(); assert.equal(S.view, 'day'); const n = renders();
  today.acts['today.view']('week'); assert.equal(S.view, 'week'); assert.ok(renders() > n); assert.equal(await store.pref('view', 'day'), 'week');
  const v = await today.view(); assert.match(v.main, /aria-label="This week"/); assert.equal(v.paged, false); assert.equal(v.ctx.week, true);
  const again = await make(); globalThis.window = { innerWidth: 390 }; await again.store.setPref('view', 'week'); await again.today.load(); assert.equal(again.S.view, 'week');
  today.acts['lay.edit'](); assert.doesNotMatch((await today.view()).main, /aria-label="This week"/, 'Edit: the Day board');
  today.acts['lay.done'](); today.acts['today.view']('day'); assert.equal(S.view, 'day'); assert.match((await today.view()).main, /data-act="today.view\|week"/, 'the Day view has the switch');
});
