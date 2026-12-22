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
  assert.deepEqual(s.out['users/a/automations/rules'].rules, { 'AUT-010': { mode: 'off' } }); assert.equal(s.reported.linkRuleWithoutNewSwitch, 1);
  assert.equal(JSON.stringify(old), before);
});
