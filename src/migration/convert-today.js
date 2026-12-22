'use strict';
// Copy-only converter for the old Hub's appearance, layout and weather settings (A13). Old, relative to the old account:
//   hub-profiles/{P}/data/appearance  {json: {mode, wallpaper: {id, css}, glass}}      apps/hub/data/theme (older: {mode, wallpaper, accents})
//   apps/hub/data/theme-accents       {json: {accents: {name: '#rrggbb'}}}
//   hub-profiles/{P}/data/weather     {json: {slots: [{lat, lon, label} | null, …]}}
//   apps/hub/data/icons, hub-profiles/{P}/data/icons   {file.html: {type:'icon', icon} | {type:'image', src}}
//   apps/hub/data/widgets             {json: {P: [{type, colSpan, rowSpan}]}}
// New: users/{uid}/settings/{look, look-photo, look-icons, weather}, households/{hid}/settings/colour-{uid}, users/{uid}/layouts/today.
//   apps/hub/data/{categories, order, hidden}          {json}: {file.html: 'planner'|'health'|'home'}, [file], [file]  (shared by both)
//   hub-profiles/{P}/data/photos      {json: {byWidget: {id: [{id, src, cap, fav, z, fx, fy}]}}} or a flat list (older: apps/hub/data/photos)
//   hub-profiles/{P}/data/insightPrefs  {json: {off: [app]}}
//   hub-profiles/{P}/data/linkState     {json: {enabled, rules: {id: {on}}}}
//   hub-profiles/{P}/data/bannerTheme   {json: {active, rotateMode, rotateMinutes, shufflePool}}
// -> also users/{uid}/settings/{look-apps, look-banner, insights}, users/{uid}/photos/*, users/{uid}/automations/rules; linkSchedule and linkSkin
//    carry the block switches, Focus minutes and Skin reminder times when those two apps are copied.
// Nothing old is changed. What has no new home is reported, never guessed.
const { payload, derivedId } = require('./util');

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

const FILES = { ...APP_OF, 'clock.html': 'clock' };                // checklist.html: its lists are in Notes now
const CAT_NAMES = { planner: 'Plan', health: 'Health', home: 'Home' };
const DEFAULT_CAT = { 'gym.html': 'health', 'schedule.html': 'planner', 'todo.html': 'planner', 'calendar.html': 'planner', 'clock.html': 'planner', 'diet.html': 'health', 'skin.html': 'health', 'grocery.html': 'home', 'chores.html': 'home', 'budget.html': 'home', 'pledge.html': 'planner' };
// apps the old Hub did not have keep the new default group
const NEW_APPS = [['notes', 'Plan'], ['water', 'Health']];
function appGroups(categories, order, hidden) {
  const rank = (f) => { const i = order.indexOf(f); return i < 0 ? order.length : i; };
  const cats = Object.entries(CAT_NAMES).map(([key, name]) => ({ name, apps: Object.keys(FILES).filter((f) => (categories[f] || DEFAULT_CAT[f]) === key).sort((a, b) => rank(a) - rank(b)).map((f) => FILES[f]) }));
  for (const [app, name] of NEW_APPS) cats.find((c) => c.name === name).apps.push(app);
  return { cats, hidden: hidden.map((f) => FILES[f]).filter(Boolean) };
}
const MOD = { schedule: 'schedule', gym: 'training', diet: 'diet', chores: 'chores', todo: 'todo', skin: 'skin', water: 'water', pledge: 'pledge' };
// old link rule -> the new automation that does the same job. The others have no single switch in the new app and are reported.
const RULE = { bills: 'AUT-010', billpay: 'AUT-011', grocery: 'AUT-012', birthdays: 'AUT-013', tripexp: 'AUT-036', restock: 'AUT-032', skinrem: 'AUT-015', skinstock: 'AUT-038', nudges: 'AUT-017' };
// the switches that tick a Schedule block live in Schedule's own settings (autoModes)
const BLOCK_RULE = { gym: 'AUT-001', meals: 'AUT-002', skin: 'AUT-003', chores: 'AUT-004', tasks: 'AUT-005', focus: 'AUT-006' };
// why the rest has no new home (printed in the dry run as the reported keys)
const DROPPED = { mealrem: 'linkDropped.mealReminders_noSuchReminderInTheNewApp' };
const linkStateOf = (docs, ctx, name) => [`hub-profiles/${name}/data/linkState`, `hub-profiles/${name.toLowerCase()}/data/linkState`].map((p) => (docs[p] ? payload(docs[p]) : null)).find(Boolean) || null;
const linkPeople = (docs, ctx) => [...new Set(Object.keys(docs).map((p) => (/^hub-profiles\/([^/]+)\/data\/linkState$/.exec(p) || [])[1]).filter(Boolean).map(cap))].map((name) => ({ name, uid: ctx.uidOf(name), links: linkStateOf(docs, ctx, name) })).filter((p) => p.uid && p.links);

// called after convertSchedule: adds the block switches and the focus minutes to users/{uid}/settings/schedule
function linkSchedule(docs, ctx, s) {
  for (const { name, uid, links } of linkPeople(docs, ctx)) {
    const rules = links.rules || {}, autoModes = {};
    for (const [old, id] of Object.entries(BLOCK_RULE)) if (links.enabled === false || rules[old]?.on === false) autoModes[id] = 'off';
    const min = +rules.focus?.min, add = { ...(Object.keys(autoModes).length ? { autoModes } : {}), ...(min > 0 ? { focusMin: Math.min(600, Math.round(min)) } : {}) };
    linkGymWords(s, uid, rules.gym?.kw);
    // the new Focus rule looks for the old default words; other words have no setting
    if (words(rules.focus?.kw).some((w) => !/^(focus|deep work|study)$/.test(w))) s.report('linkDropped.ownFocusBlockWords');
    if (!Object.keys(add).length) continue;
    const path = 'users/' + uid + '/settings/schedule';
    if (s.out[path]) Object.assign(s.out[path], add); else s.put(path, uid, uid, add, `hub-profiles/${name}/data/linkState`);
  }
}
const words = (kw) => String(kw || '').toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
// your own words for the Gym block: each block of yours whose name has one is linked to Training, which is what the new workout rule looks for
function linkGymWords(s, uid, kw) {
  const list = words(kw); if (!list.length) return;
  for (const [path, day] of Object.entries(s.out)) {
    if (!path.startsWith(`users/${uid}/routines/`)) continue;
    for (const b of day.blocks || []) { const name = String(b.activity || '').toLowerCase(); if (!b.link && !/travel/.test(name) && list.some((w) => name.includes(w))) b.link = { app: 'training', label: 'Gym' }; }
  }
}
// called after convertNotes: the old list-reminder switch and "days before" become each list's own `remind` (off, or the day before; the hour is 09:00 now)
function linkNotes(docs, ctx, s) {
  const people = linkPeople(docs, ctx), modeOf = ({ links }) => { const r = links.rules?.listrem || {}; return links.enabled === false || r.on === false ? 'off' : +r.lead >= 1 ? 'before' : null; };
  for (const p of people) if (/^\d\d:\d\d$/.test(p.links.rules?.listrem?.time || '') && p.links.rules.listrem.time !== '09:00') s.report('linkDropped.listReminderHour_nowNine');
  const byUid = new Map(people.map((p) => [p.uid, modeOf(p)])), shared = [...new Set(people.map(modeOf))];
  for (const [path, head] of Object.entries(s.out)) {
    const m = /^(?:users\/([^/]+)|households\/[^/]+)\/lists\/[^/]+$/.exec(path); if (!m) continue;
    const mode = m[1] ? byUid.get(m[1]) : shared.length === 1 ? shared[0] : null;      // a shared list changes only when everyone had chosen the same
    if (mode) head.remind = mode;
  }
}
// called after convertSkin: the two reminder times
function linkSkin(docs, ctx, s) {
  for (const { name, uid, links } of linkPeople(docs, ctx)) {
    const r = links.rules?.skinrem || {}, time = (v) => /^\d\d:\d\d$/.test(v || '');
    if (!time(r.am) && !time(r.pm)) continue;
    s.put('users/' + uid + '/skinPlan/settings', uid, uid, { json: JSON.stringify({ reminders: { am: time(r.am) ? r.am : '07:00', pm: time(r.pm) ? r.pm : '21:30' } }) }, `hub-profiles/${name}/data/linkState`);
  }
}
// old banner choices: how often it changes carries over. The old scenes are gone; the ones that show a time of day map to that sky, the rest are reported
const ROTATE = { visit: 'open', daily: 'day', timer: 'minutes' };
const SKY_OF = { 'a-clouds': 'day', 'a-goldenhour': 'evening', 'a-stars': 'night', 'b-speedboat': 'night', 'b-blackout': 'night' };
function bannerChoice(b, report) {
  const pool = Array.isArray(b.shufflePool) ? b.shufflePool : [], ids = [b.active, ...pool].filter(Boolean);
  if (ids.some((i) => String(i).startsWith('c-'))) report('bannerDropped.characterBanners_ownerOnly_uploadAsYourOwnPicture');
  if (ids.some((i) => !String(i).startsWith('c-') && !SKY_OF[i])) report('bannerDropped.scenes_newSkiesReplaceThem');
  const skies = (list) => [...new Set(list.map((i) => SKY_OF[i]).filter(Boolean))], all = ['morning', 'day', 'evening', 'night'];
  const fixed = b.rotateMode === 'off', mode = fixed ? 'open' : ROTATE[b.rotateMode];
  // "off" with one scene chosen = that sky, always
  const set = fixed ? skies([b.active]) : skies(pool.length ? pool : []);
  if (!mode || (fixed && !set.length)) return null;
  return { pool: set.length ? set : all, mode, minutes: Math.max(1, +b.rotateMinutes || 5), pick: null, at: 0, date: '' };
}
const SHOW = { speed: ['Seconds per photo'], auto: ['Start playing on its own'], shuf: ['Shuffle'], only: ['Show', { all: 'All', fav: 'Favourites' }], view: ['Layout', { one: 'Single', grid: 'Grid' }],
  fit: ['Photo fit', { fill: 'Fill', fit: 'Fit', stretch: 'Stretch' }], focus: ['When filling keep the', { top: 'Top', center: 'Centre', bottom: 'Bottom' }], bar: ['Buttons', { always: 'Always', hover: 'On tap', hide: 'Never' }], cap: ['Show captions'], zoom: ['Tap a photo to enlarge'] };
function photoSettings(s) {
  const out = {};
  for (const [k, v] of Object.entries(s || {})) { const m = SHOW[k]; if (m) out[m[0]] = m[1] ? m[1][v] : v; }
  return out;
}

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
    const choice = [doc('apps/hub/data/categories'), doc('apps/hub/data/order'), doc('apps/hub/data/hidden')];
    if (choice.some(Boolean)) put('settings/look-apps', { apps: JSON.stringify(appGroups(choice[0] || {}, Array.isArray(choice[1]) ? choice[1] : [], Array.isArray(choice[2]) ? choice[2] : [])) }, 'apps/hub/data/categories');
    const banner = mine('bannerTheme'), bc = banner && bannerChoice(banner, (r) => s.report(r));
    if (bc) put('settings/look-banner', { banner: JSON.stringify(bc) }, `hub-profiles/${name}/data/bannerTheme`);
    const prefs = mine('insightPrefs');
    if (prefs && Array.isArray(prefs.off) && prefs.off.length) put('settings/insights', { off: prefs.off.map((x) => MOD[x]).filter(Boolean) }, `hub-profiles/${name}/data/insightPrefs`);
    const links = mine('linkState');
    if (links) {
      const rules = {};
      for (const [id, v] of Object.entries(links.rules || {})) {
        if (!v) continue;
        if (v.on === false) { if (RULE[id]) rules[RULE[id]] = { mode: 'off' }; else if (!BLOCK_RULE[id] && id !== 'listrem') s.report(DROPPED[id] || 'linkRuleWithoutNewSwitch'); }      // listrem: linkNotes
        // rule times and lead days: only Skin's two times and Focus minutes have a new setting (linkSkin, linkSchedule)
        if (['bills', 'grocery', 'birthdays', 'nudges', 'skinstock', 'tripexp', 'mealrem', 'listrem'].includes(id) && Object.keys(v).some((k) => k !== 'on')) s.report('linkDropped.ruleTimesAndDays');
      }
      if (links.enabled === false || Object.keys(rules).length) put('automations/rules', { master: links.enabled !== false, pausedOn: null, rules, ledger: {} }, `hub-profiles/${name}/data/linkState`);
    }
    const list = widgets[name] || widgets[name.toLowerCase()], albums = {};
    if (Array.isArray(list)) {
      const seen = {}, layout = [];
      for (const w of list) {
        const type = w && (KIND_OF[w.type] || w.type); if (!kinds.includes(type)) { s.report('widgetWithoutNewKind'); continue; }
        seen[type] = (seen[type] || 0) + 1;
        const item = { id: `${type}-${seen[type]}`, type, size: sizeOf(w) };
        if (type === 'photos') { if (w.id) albums[w.id] = item.id; const st = photoSettings(w.settings); if (Object.keys(st).length) item.settings = st; }
        layout.push(item);
      }
      if (layout.length) put('layouts/today', { layout }, 'apps/hub/data/widgets');
    }
    // pictures: each old widget keeps its own set; a flat list (the older shape) goes to the first Photos widget
    const kept = mine('photos') || doc('apps/hub/data/photos');
    const sets = Array.isArray(kept) ? [['', kept]] : Object.entries((kept && kept.byWidget) || {});
    for (const [old, pics] of sets) (Array.isArray(pics) ? pics : []).forEach((p, i) => {
      if (!p || !/^data:image\//.test(p.src || '')) return s.report('photoUnreadable');
      const oldRef = `hub-profiles/${name}/data/photos#${old}/${p.id || i}`, at = i + 1;
      put('photos/' + derivedId(oldRef, ''), { album: albums[old] || 'photos-1', src: p.src, caption: String(p.cap || '').slice(0, 120), fav: !!p.fav, zoom: Math.max(1, Math.min(4, +p.z || 1)), x: p.fx == null ? null : +p.fx, y: p.fy == null ? null : +p.fy, at }, oldRef);
    });
  }
  const accents = (doc('apps/hub/data/theme-accents') || {}).accents || (older || {}).accents || {};
  for (const [name, color] of Object.entries(accents)) {
    const uid = ctx.uidOf(cap(name)); if (!uid || !isHex(color)) { s.report('accentNotCopied'); continue; }
    s.put('households/' + ctx.hid + '/settings/colour-' + uid, null, uid, { color: color.toLowerCase() }, 'apps/hub/data/theme-accents#' + name);
  }
}
const oldDocs = (names) => [...['theme', 'theme-accents', 'widgets', 'icons', 'categories', 'order', 'hidden', 'photos'].map((k) => ({ doc: `apps/hub/data/${k}` })),
  ...names.flatMap((n) => [...new Set([cap(n), n.toLowerCase()])].flatMap((v) => ['appearance', 'weather', 'icons', 'photos', 'insightPrefs', 'linkState', 'bannerTheme'].map((k) => ({ doc: `hub-profiles/${v}/data/${k}` }))))];

const linkDocs = (names) => names.flatMap((n) => [...new Set([cap(n), n.toLowerCase()])].map((v) => ({ doc: `hub-profiles/${v}/data/linkState` })));
module.exports = { convertToday, linkNotes, linkSchedule, linkSkin, linkDocs, oldDocs };
