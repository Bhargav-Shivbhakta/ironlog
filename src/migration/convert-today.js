'use strict';
// Copy-only converter for the old Hub's appearance, layout and weather settings (A13). Old, relative to the old account:
//   hub-profiles/{P}/data/appearance  {json: {mode, wallpaper: {id, css}, glass}}      apps/hub/data/theme (older: {mode, wallpaper, accents})
//   apps/hub/data/theme-accents       {json: {accents: {name: '#rrggbb'}}}
//   hub-profiles/{P}/data/weather     {json: {slots: [{lat, lon, label} | null, …]}}
//   apps/hub/data/icons, hub-profiles/{P}/data/icons   {file.html: {type:'icon', icon} | {type:'image', src}}
//   apps/hub/data/widgets             {json: {P: [{type, colSpan, rowSpan}]}}
// New: users/{uid}/settings/{look, look-photo, look-icons, weather}, households/{hid}/settings/colour-{uid}, users/{uid}/layouts/today.
// Nothing old is changed. What has no new home is reported, never guessed.
const { payload } = require('./util');

const APP_OF = { 'gym.html': 'training', 'grocery.html': 'grocery', 'schedule.html': 'schedule', 'todo.html': 'todo', 'skin.html': 'skin', 'chores.html': 'chores', 'diet.html': 'diet', 'calendar.html': 'calendar', 'budget.html': 'budget', 'pledge.html': 'pledge' };
const KIND_OF = { agenda: 'calendar', activity: 'ticks', gym: 'training' };
const cap = (n) => n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');

function look(a, L, report) {
  const out = {}, mode = String(a.mode || 'light');
  const pal = /^palette-(.+)-(light|dark)$/.exec(mode);
  if (pal) { const hue = L.HUES.find((h) => h.toLowerCase() === pal[1]); if (hue) Object.assign(out, { tint: `p-${hue}-${pal[2]}`, theme: pal[2] }); else report('lookUnknownTheme'); }
  else if (mode === 'light' || mode === 'dark') out.theme = mode;
  else if (['midnight', 'sepia', 'glass'].includes(mode)) Object.assign(out, { tint: mode, theme: L.tintMode(mode) });
  else report('lookUnknownTheme');
  if (a.glass && typeof a.glass === 'object') out.glass = JSON.stringify(a.glass);
  const w = a.wallpaper || {};
  if (w.id === 'custom') { const m = /url\(["']?(data:image\/[^"')]+)/.exec(w.css || ''); if (m) { out.wallpaper = 'custom'; out.photo = m[1]; } else report('lookPhotoUnreadable'); }
  else if (w.id && w.id !== 'none') { if (L.WALLPAPERS.some((x) => x[0] === w.id)) out.wallpaper = w.id; else report('lookUnknownWallpaper'); }
  return out;
}
const sizeOf = (w) => (w.colSpan <= 3 ? 'S' : (w.rowSpan || 0) <= 16 ? 'M' : 'L');

// L: features/today/settings-look.js; kinds: the widget kinds of features/today/catalog.js
function convertToday(docs, ctx, s, { look: L, kinds }) {
  const doc = (p) => (docs[p] ? payload(docs[p]) : null);
  const names = [...new Set(Object.keys(docs).map((p) => (/^hub-profiles\/([^/]+)\//.exec(p) || [])[1]).filter(Boolean))];
  const older = doc('apps/hub/data/theme'), widgets = doc('apps/hub/data/widgets') || {}, shared = doc('apps/hub/data/icons') || {};
  const people = [...new Set([...names, ...Object.keys(widgets)].map(cap))];
  for (const name of people) {
    const uid = ctx.uidOf(name); if (!uid) { s.report('unknownProfile'); continue; }
    const mine = (key) => doc(`hub-profiles/${name}/data/${key}`) || doc(`hub-profiles/${name.toLowerCase()}/data/${key}`);
    const put = (path, data, from) => s.put('users/' + uid + '/' + path, uid, uid, data, from);
    const a = mine('appearance') || older;
    if (a) { const { photo, ...rest } = look(a, L, (r) => s.report(r)); put('settings/look', rest, `hub-profiles/${name}/data/appearance`); if (photo) put('settings/look-photo', { photo }, `hub-profiles/${name}/data/appearance#photo`); }
    const icons = {};
    for (const [file, v] of Object.entries({ ...shared, ...(mine('icons') || {}) })) {
      const app = APP_OF[file]; if (!app || !v) continue;
      if (v.type === 'image' && /^data:image\//.test(v.src || '')) icons[app] = { img: v.src }; else if (v.type === 'icon' && v.icon) icons[app] = { icon: v.icon };
    }
    if (Object.keys(icons).length) put('settings/look-icons', { icons: JSON.stringify(icons) }, `hub-profiles/${name}/data/icons`);
    const wx = mine('weather');
    if (wx && Array.isArray(wx.slots)) {
      const places = [0, 1].map((i) => { const p = wx.slots[i]; return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { lat: p.lat, lon: p.lon, label: String(p.label || 'Chosen place').slice(0, 60) } : null; });
      put('settings/weather', { on: true, unit: 'F', places }, `hub-profiles/${name}/data/weather`);       // the old Hub showed °F and mph
    }
    const list = widgets[name] || widgets[name.toLowerCase()];
    if (Array.isArray(list)) {
      const seen = {}, layout = [];
      for (const w of list) {
        const type = w && (KIND_OF[w.type] || w.type); if (!kinds.includes(type)) { s.report('widgetWithoutNewKind'); continue; }
        seen[type] = (seen[type] || 0) + 1; layout.push({ id: `${type}-${seen[type]}`, type, size: sizeOf(w) });
      }
      if (layout.length) put('layouts/today', { layout }, 'apps/hub/data/widgets');
    }
  }
  const accents = (doc('apps/hub/data/theme-accents') || {}).accents || (older || {}).accents || {};
  for (const [name, color] of Object.entries(accents)) {
    const uid = ctx.uidOf(cap(name)); if (!uid || !isHex(color)) { s.report('accentNotCopied'); continue; }
    s.put('households/' + ctx.hid + '/settings/colour-' + uid, null, uid, { color: color.toLowerCase() }, 'apps/hub/data/theme-accents#' + name);
  }
}
const oldDocs = (names) => [...['theme', 'theme-accents', 'widgets', 'icons'].map((k) => ({ doc: `apps/hub/data/${k}` })),
  ...names.flatMap((n) => [...new Set([cap(n), n.toLowerCase()])].flatMap((v) => ['appearance', 'weather', 'icons'].map((k) => ({ doc: `hub-profiles/${v}/data/${k}` }))))];

module.exports = { convertToday, oldDocs };
