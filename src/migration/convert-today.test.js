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
