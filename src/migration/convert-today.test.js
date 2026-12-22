'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const { convertToday, oldDocs } = require('./convert-today');
const { sink } = require('./util');

const esm = (p) => import(pathToFileURL(path.join(__dirname, '..', '..', p)).href);
const J = (v) => ({ json: JSON.stringify(v) });
const OLD = {
  'hub-profiles/Alex/data/appearance': J({ mode: 'palette-teal-dark', wallpaper: { id: 'custom', css: 'url("data:image/jpeg;base64,AAAA") center/cover no-repeat' }, glass: null }),
  'hub-profiles/Sam/data/appearance': J({ mode: 'sepia', wallpaper: { id: 'meadow' } }),
  'hub-profiles/Alex/data/weather': J({ slots: [{ lat: 10, lon: 20, label: 'Testville' }, null] }),
  'hub-profiles/Alex/data/icons': J({ 'gym.html': { type: 'icon', icon: 'trophy' } }),
  'apps/hub/data/theme-accents': J({ accents: { Alex: '#2A78D6', Sam: '#eb6834' } }),
  'apps/hub/data/widgets': J({ Alex: [{ type: 'agenda', colSpan: 6, rowSpan: 15 }, { type: 'todo', colSpan: 6, rowSpan: 24 }, { type: 'gone', colSpan: 3 }] }),
};

test('old appearance, weather, icons, colours and layout are copied to the new records; the old documents are untouched', async () => {
  const look = await esm('features/today/settings-look.js'), { KINDS } = await esm('features/today/catalog.js');
  const before = JSON.stringify(OLD), s = sink(new Date('2026-01-01T00:00:00Z').getTime());
  convertToday(OLD, { hid: 'hh1', uidOf: (n) => ({ Alex: 'a', Sam: 'b' })[n] || null }, s, { look, kinds: Object.keys(KINDS) });
  const out = s.out || s.docs, get = (p) => { const d = out[p]; assert.ok(d, p); return d.data || d; };
  assert.deepEqual([get('users/a/settings/look').tint, get('users/a/settings/look').theme, get('users/a/settings/look').wallpaper], ['p-Teal-dark', 'dark', 'custom']);
  assert.equal(get('users/a/settings/look-photo').photo, 'data:image/jpeg;base64,AAAA');
  assert.deepEqual([get('users/b/settings/look').tint, get('users/b/settings/look').wallpaper], ['sepia', 'meadow']);
  assert.equal(get('users/a/settings/weather').places[0].label, 'Testville');
  assert.deepEqual(JSON.parse(get('users/a/settings/look-icons').icons), { training: { icon: 'trophy' } });
  assert.equal(get('households/hh1/settings/colour-a').color, '#2a78d6');
  assert.deepEqual(get('users/a/layouts/today').layout.map((w) => [w.type, w.size]), [['calendar', 'M'], ['todo', 'L']]);
  assert.equal(JSON.stringify(OLD), before);
  assert.ok(oldDocs(['alex']).some((d) => d.doc === 'hub-profiles/Alex/data/weather'));
});

test('old app groups, photos (per widget, with their options), insight switches and link rules are copied; no switch is invented', async () => {
  const look = await esm('features/today/settings-look.js'), { KINDS } = await esm('features/today/catalog.js'), { options } = await esm('features/today/photos-model.js');
  const old = {
    'apps/hub/data/categories': J({ 'gym.html': 'planner' }), 'apps/hub/data/order': J(['todo.html', 'gym.html']), 'apps/hub/data/hidden': J(['pledge.html']),
    'apps/hub/data/widgets': J({ Alex: [{ id: 'w9', type: 'photos', colSpan: 3 }, { id: 'w7', type: 'photos', colSpan: 6, settings: { speed: '8', fit: 'fit', shuf: true } }] }),
    'hub-profiles/Alex/data/photos': J({ byWidget: { w7: [{ id: 'p1', src: 'data:image/jpeg;base64,AAAA', cap: 'Sample', fav: true, z: 2, fx: 20, fy: 70 }, { id: 'p2', src: 'https://example.invalid/x.jpg' }] } }),
    'hub-profiles/Alex/data/insightPrefs': J({ off: ['gym', 'water'] }),
    'hub-profiles/Alex/data/linkState': J({ enabled: true, rules: { bills: { on: false }, meals: { on: true }, listrem: { on: false } } }),
  };
  const before = JSON.stringify(old), s = sink(0);
  convertToday(old, { hid: 'hh1', uidOf: (n) => (n === 'Alex' ? 'a' : null) }, s, { look, kinds: Object.keys(KINDS) });
  const groups = JSON.parse(s.out['users/a/settings/look-apps'].apps);
  assert.deepEqual(groups.cats[0].apps.slice(0, 2), ['todo', 'training']); assert.deepEqual(groups.hidden, ['pledge']); assert.ok(groups.cats[1].apps.includes('water'));
  const photos = Object.entries(s.out).filter(([k]) => k.startsWith('users/a/photos/')).map(([, v]) => v);
  assert.equal(photos.length, 1); assert.deepEqual([photos[0].album, photos[0].caption, photos[0].fav, photos[0].zoom, photos[0].x, photos[0].y], ['photos-2', 'Sample', true, 2, 20, 70]);
  assert.equal(s.reported.photoUnreadable, 1);
  const o = options(s.out['users/a/layouts/today'].layout[1].settings); assert.deepEqual([o.seconds, o.fit, o.shuffle, o.autoplay], [8, 'contain', true, false]);
  assert.deepEqual(s.out['users/a/settings/insights'].off, ['training', 'water']);
  assert.deepEqual(s.out['users/a/automations/rules'].rules, { 'AUT-010': { mode: 'off' } }); assert.equal(s.reported.linkRuleWithoutNewSwitch, undefined);      // listrem off goes to the lists (linkNotes, tested below)
  assert.equal(JSON.stringify(old), before);
});

test('block switches, Focus minutes and Skin times go to their apps; banner timing is kept; the release copier may write every path', async () => {
  const { linkSchedule, linkSkin, linkDocs, oldDocs } = require('./convert-today');
  const look = await esm('features/today/settings-look.js'), { KINDS } = await esm('features/today/catalog.js');
  const old = {
    'hub-profiles/Alex/data/linkState': J({ rules: { gym: { on: false, kw: 'gym' }, meals: { on: false }, focus: { min: 40 }, bills: { on: false, lead: 5 }, skinrem: { am: '06:30' }, mealrem: { on: false, lead: 10 } } }),
    'hub-profiles/Alex/data/bannerTheme': J({ active: 'c-sample', rotateMode: 'timer', rotateMinutes: 9, shufflePool: ['b-sample'] }),
    'hub-profiles/Alex/data/insightPrefs': J({ off: ['water'] }), 'apps/hub/data/hidden': J([]),
    'hub-profiles/Alex/data/photos': J({ byWidget: { w: [{ id: 'p', src: 'data:image/png;base64,AAAA' }] } }),
  };
  const ctx = { hid: 'hh1', uidOf: (n) => (n === 'Alex' ? 'a' : null) }, s = sink(0);
  convertToday(old, ctx, s, { look, kinds: Object.keys(KINDS) });
  assert.deepEqual(s.out['users/a/automations/rules'].rules, { 'AUT-010': { mode: 'off' } });
  assert.deepEqual(JSON.parse(s.out['users/a/settings/look-banner'].banner).mode, 'minutes');
  for (const k of ['linkDropped.mealReminders_noSuchReminderInTheNewApp', 'linkDropped.ruleTimesAndDays', 'bannerDropped.characterBanners_ownerOnly_uploadAsYourOwnPicture', 'bannerDropped.scenes_newSkiesReplaceThem']) assert.ok(s.reported[k], k);
  const sched = sink(0); sched.put('users/a/settings/schedule', 'a', 'a', { auto: { workoutsOn: true } }, 'x');
  linkSchedule(old, ctx, sched);
  assert.deepEqual([sched.out['users/a/settings/schedule'].autoModes, sched.out['users/a/settings/schedule'].focusMin, sched.out['users/a/settings/schedule'].auto.workoutsOn], [{ 'AUT-001': 'off', 'AUT-002': 'off' }, 40, true]);
  const skin = sink(0); linkSkin(old, ctx, skin);
  assert.deepEqual(JSON.parse(skin.out['users/a/skinPlan/settings'].json).reminders, { am: '06:30', pm: '21:30' });
  const APPS = require('../../tools/release/apps.js'), reg = APPS.APPS || APPS;
  for (const [app, sink_] of [['today', s], ['schedule', sched], ['skin', skin]]) for (const p of Object.keys(sink_.out)) assert.match(p, reg[app].writes, `${app} may not write ${p}`);
  for (const d of linkDocs(['alex'])) assert.ok(oldDocs(['alex']).some((o) => o.doc === d.doc));
});

test('own Gym words link blocks, list reminders move to each list, scenes with a time of day become that sky', () => {
  const { linkSchedule, linkNotes } = require('./convert-today');
  const who = (rules) => J({ rules }), ctx = { hid: 'hh1', uidOf: (n) => ({ Alex: 'a', Sam: 'b' })[n] || null };
  const old = { 'hub-profiles/Alex/data/linkState': who({ gym: { kw: 'gym,boxing' }, focus: { kw: 'reading' }, listrem: { on: false } }), 'hub-profiles/Sam/data/linkState': who({ listrem: { lead: 1, time: '18:00' } }) };
  const s = sink(0);
  s.put('users/a/routines/Monday', 'a', 'a', { blocks: [{ activity: 'Boxing class', link: null }, { activity: 'Travel to boxing', link: null }, { activity: 'Lunch', link: null }] }, 'x');
  s.put('users/a/lists/l1', 'a', 'a', { title: 'Mine' }, 'x'); s.put('users/b/lists/l2', 'b', 'b', { title: 'Theirs' }, 'x'); s.put('households/hh1/lists/l3', null, 'a', { title: 'Shared' }, 'x');
  linkSchedule(old, ctx, s); linkNotes(old, ctx, s);
  assert.deepEqual(s.out['users/a/routines/Monday'].blocks.map((b) => b.link?.app || null), ['training', null, null]);
  assert.deepEqual(['users/a/lists/l1', 'users/b/lists/l2', 'households/hh1/lists/l3'].map((p) => s.out[p].remind), ['off', 'before', undefined]);
  for (const k of ['linkDropped.ownFocusBlockWords', 'linkDropped.listReminderHour_nowNine']) assert.ok(s.reported[k], k);
});

test('old banner scenes: a fixed one with a time of day stays fixed on that sky', async () => {
  const look = await esm('features/today/settings-look.js'), { KINDS } = await esm('features/today/catalog.js'), ctx = { hid: 'hh1', uidOf: () => 'a' };
  const banner = (b) => { const s = sink(0); convertToday({ 'hub-profiles/Alex/data/bannerTheme': J(b) }, ctx, s, { look, kinds: Object.keys(KINDS) }); const r = s.out['users/a/settings/look-banner']; return r && JSON.parse(r.banner); };
  assert.deepEqual([banner({ rotateMode: 'off', active: 'a-stars' }).pool, banner({ rotateMode: 'off', active: 'a-stars' }).mode], [['night'], 'open']);
  assert.deepEqual(banner({ rotateMode: 'daily', shufflePool: ['a-clouds', 'a-goldenhour', 'b-chess'] }).pool, ['day', 'evening']);
  assert.equal(banner({ rotateMode: 'off', active: 'b-chess' }), undefined);
});
