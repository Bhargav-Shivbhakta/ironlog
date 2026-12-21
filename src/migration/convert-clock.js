'use strict';
// Clock and Calendar copiers (CEO 2026-12-21). Both are routes of the `today` door. The new apps' own code shapes every record:
//   Clock     clock-profiles/{P}/data/{alarms, timers, stopwatch, focusSessions, focusGoal, history, worldCities} (DATA-MODEL 1.x, per
//             profile) -> U alarms/{old id} (engines/clock/alarms.js normalise), U focusSessions/{id} ({startedAt, date, minutes, task, at,
//             source}, the day in the owners' zone, as the old app counted it: new Date(date) on the owner's device), and U settings/clock
//             {timers (timers.js fromLive, a running one by its end time), stopwatch (stopwatch.js fromLive), worldCities (cities.js make), focusGoal (focuslog.js goalOf),
//             history (as it is, at most 200)}.
//   Calendar  apps/calendar/data/{reminders, reminderCategories, birthdays} (household; birthdays only when the two newer docs are both
//             missing, as the old app reads it) -> H occasions/{old id} (engines/calendar/occasions.js validate; circle C -> close, O -> other)
//             and H occasionCategories/{old id} (icon: cake / heart for the two built-in kinds, bell for the rest). Calendar meetings are
//             Schedule events: the `schedule` copier copies them.
const path = require('path'), { pathToFileURL } = require('url');
const { payload } = require('./util');
const ROOT = path.join(__dirname, '..', '..');
const esm = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const loadClock = async () => ({ AL: await esm('engines/clock/alarms.js'), TM: await esm('engines/clock/timers.js'), SW: await esm('engines/clock/stopwatch.js'),
  CT: await esm('engines/clock/cities.js'), FL: await esm('engines/clock/focuslog.js'), Z: await esm('engines/time/civil.js') });
const loadCalendar = async () => ({ O: await esm('engines/calendar/occasions.js') });
const okId = (id) => typeof id === 'string' && /^[^/]{1,300}$/.test(id) && id !== '.' && id !== '..' && !/^__.*__$/.test(id);
const CLOCK_KEYS = ['alarms', 'timers', 'stopwatch', 'focusSessions', 'focusGoal', 'history', 'worldCities'];
const CAL = 'apps/calendar/data/';

function clockDocs(docs, name) {                                                   // the profile folder as the old app wrote it (any case)
  const out = {};
  for (const p of Object.keys(docs)) { const m = /^clock-profiles\/([^/]+)\/data\/([A-Za-z]+)$/.exec(p); if (m && m[1].toLowerCase() === name && CLOCK_KEYS.includes(m[2])) out[m[2]] = p; }
  return out;
}
// an old focus session's day and local start time in the owners' zone (old: new Date(s.date) on their device)
function sessionTimes(Z, iso, zone) { const at = Date.parse(iso); if (!Number.isFinite(at)) return null; const z = Z.toZone(at, zone); return { at, date: z.date, startedAt: z.date + 'T' + z.time + ':' + String(z.second).padStart(2, '0') }; }

function convertClock(docs, ctx, s, M) {
  const now = Date.parse(ctx.time), zone = ctx.zone;
  for (const name of Object.keys(ctx.people || {})) {
    const uid = ctx.people[name], P = clockDocs(docs, name), get = (k) => (P[k] ? payload(docs[P[k]]) : undefined); if (!Object.keys(P).length) continue;
    for (const a of Array.isArray(get('alarms')) ? get('alarms') : []) {
      const r = M.AL.normalise(a, {}); if (r.error || !okId(String(a.id || ''))) { s.report('alarmUnusable'); continue; }
      s.put('users/' + uid + '/alarms/' + a.id, uid, uid, r.alarm, P.alarms + '#' + a.id);
    }
    (Array.isArray(get('focusSessions')) ? get('focusSessions') : []).forEach((f, i) => {
      const t = f && sessionTimes(M.Z, f.date, zone); if (!t || !(+f.minutes > 0)) { s.report('focusSessionUnusable'); return; }
      const rec = { startedAt: t.startedAt, date: t.date, minutes: +f.minutes, task: String(f.task || ''), at: t.at, source: f.source || 'clock' };
      for (const k of ['blockId', 'taskId', 'eventId']) if (f[k]) rec[k] = f[k];
      s.put('users/' + uid + '/focusSessions/old-' + t.at.toString(36) + '-' + i, uid, uid, rec, P.focusSessions + '#' + i);
    });
    const set = {}, from = [];
    // a running timer keeps its END time (startedAt + remainingAtStart): the copy is the same whenever it is made or verified
    const timers = get('timers'); if (Array.isArray(timers)) { set.timers = timers.filter((x) => x && x.id).map((x) => M.TM.fromLive(x, x.running && x.startedAt ? x.startedAt : now)); from.push('timers'); }
    const sw = get('stopwatch'); if (sw && typeof sw === 'object') { set.stopwatch = M.SW.fromLive(sw, now); from.push('stopwatch'); }
    const wc = get('worldCities'); if (Array.isArray(wc)) { const ok = wc.filter((c) => c && c.tz && M.CT.validZone(c.tz)); if (ok.length < wc.length) s.report('worldCityUnknownZone', wc.length - ok.length); set.worldCities = ok.map((c) => M.CT.make(c.tz, c.label, c.id, c)); from.push('worldCities'); }
    const g = P.focusGoal ? docs[P.focusGoal] : null; if (g && g.value != null) { set.focusGoal = M.FL.goalOf(g.value); from.push('focusGoal'); }
    const h = get('history'); if (Array.isArray(h)) { set.history = h.slice(0, 200); from.push('history'); }
    if (from.length) s.put('users/' + uid + '/settings/clock', uid, uid, set, 'clock-profiles/' + P[from[0]].split('/')[1] + '/data#' + from.join(','));
  }
}

function convertCalendar(docs, ctx, s, M) {
  const H = 'households/' + ctx.hid, rem = docs[CAL + 'reminders'], cat = docs[CAL + 'reminderCategories'];
  let cats = cat ? payload(cat) : null, list = rem ? payload(rem) : null, src = CAL + 'reminders';
  if (!rem && !cat) {                                                                // the old app's first-run path: birthdays, tagged Birthday
    const b = payload(docs[CAL + 'birthdays']); src = CAL + 'birthdays';
    list = Array.isArray(b) ? b.map((x) => ({ id: x.id, name: x.name, month: x.month, day: x.day, categoryId: 'cat-birthday' })) : [];
    cats = list.length ? M.O.DEFAULT_CATEGORIES.map((c) => ({ id: c.id, name: c.name })) : [];
  }
  if (Array.isArray(list) && list.length && (!Array.isArray(cats) || !cats.length)) cats = M.O.DEFAULT_CATEGORIES.map((c) => ({ id: c.id, name: c.name }));   // old: empty kinds -> the two built-in ones
  const icon = (id) => (M.O.DEFAULT_CATEGORIES.find((c) => c.id === id) || { icon: 'bell' }).icon;
  for (const c of Array.isArray(cats) ? cats : []) {
    if (!c || !okId(String(c.id || '')) || !String(c.name || '').trim()) { s.report('occasionCategoryUnusable'); continue; }
    s.put(H + '/occasionCategories/' + c.id, null, ctx.pivot, { name: String(c.name).trim().slice(0, 40), icon: icon(c.id) }, (cat ? CAL + 'reminderCategories' : 'default') + '#' + c.id);
  }
  for (const r of Array.isArray(list) ? list : []) {
    const v = r && M.O.validate({ ...r, circle: r.circle === 'C' ? 'close' : 'other' });
    if (!v || !v.ok || !okId(String(r.id || ''))) { s.report('occasionUnusable'); continue; }
    s.put(H + '/occasions/' + r.id, null, ctx.pivot, v.value, src + '#' + r.id);
  }
}
module.exports = { loadClock, loadCalendar, convertClock, convertCalendar, CLOCK_KEYS, CAL };
