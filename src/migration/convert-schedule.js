'use strict';
// Schedule: schedule-profiles/{P}/data/{dayTemplates, templateLog, autoConfig} -> U routines/{weekday}, U blockDone/{date}_{blockId},
// U settings/schedule {auto}. Uses the NEW Schedule engine's own pure functions (engines/schedule/blocks.js: migrateOld, withIds,
// sorted, legacyTicks, dayName), the same steps as its one-time importLegacy (engines/schedule/engine-more.js), so a migrated
// routine is exactly what the app would write. Events go through convertEvents (mirrored copies are one record, shared ones
// are household records); To-Do items mirrored into the events array (kind 'task') are left to the To-Do migration, as importLegacy does.
// B = the blocks module (ESM), passed in: `await loadBlocks()`. Output depends on the old data only (never on the run's time), so a later
// --verify compares equal. The old log has no tick time: `at` is the tick's day.
const path = require('path');
const { pathToFileURL } = require('url');
const { payload } = require('./util');
const { convertEvents } = require('./convert-home');

const engine = (f) => import(pathToFileURL(path.join(__dirname, '..', '..', 'engines', ...f.split('/'))).href);
// the blocks module, plus the Calendar's own reading of an old event (both ESM)
const loadBlocks = async () => ({ ...(await engine('schedule/blocks.js')), copiedShape: (await engine('calendar/model.js')).copiedShape });
const ofPerson = (docs, key) => Object.keys(docs).map((p) => [p, new RegExp('^schedule-profiles/([^/]+)/data/' + key + '$').exec(p)]).filter((x) => x[1]);

// the week as importLegacy builds it: old saved shapes -> weekday names, ids added in the old order (ticks refer to that order)
function weekOf(B, tplRaw) {
  const tpl = B.migrateOld(tplRaw || {}) || {}, week = {};
  for (const d of B.WEEK_ORDER) week[d] = { blocks: B.withIds((tpl[d] || []).map((b) => ({ start: b.start, end: b.end, activity: b.activity, category: b.category || null, link: b.link && b.link.url ? { app: 'url', url: b.link.url, label: b.link.label } : null }))) };
  return week;
}

function convertSchedule(docs, ctx, s, B) {
  for (const [p, m] of ofPerson(docs, 'dayTemplates')) {
    const uid = ctx.uidOf(m[1]); if (!uid) { s.report('unknownProfile'); continue; }
    const week = weekOf(B, payload(docs[p]));
    for (const d of B.WEEK_ORDER) s.put('users/' + uid + '/routines/' + d, uid, uid, { weekday: d, set: 'main', blocks: B.withIds(B.sorted(week[d].blocks)), variants: null }, p + '#' + d);
    const logPath = 'schedule-profiles/' + m[1] + '/data/templateLog', log = payload(docs[logPath]);
    if (log) {
      const lt = B.legacyTicks(log, (date) => week[B.dayName(date)].blocks);
      for (const t of lt.ticks) s.put('users/' + uid + '/blockDone/' + t.date + '_' + t.blockId, uid, uid, { date: t.date, blockId: t.blockId, done: true, source: 'manual', at: t.date + 'T00:00:00.000Z' }, logPath + '#' + t.date + ':' + t.blockId, t.date + 'T00:00:00.000Z');
      if (lt.unmapped.length) s.report('tickPastTheDay', lt.unmapped.length);         // 4.4: old position past the end of today's template
    }
  }
  for (const [p, m] of ofPerson(docs, 'autoConfig')) {
    const uid = ctx.uidOf(m[1]), a = payload(docs[p]); if (!uid || !a || typeof a !== 'object') continue;
    s.put('users/' + uid + '/settings/schedule', uid, uid, { auto: { workoutsOn: !!a.workoutsOn, groceryOn: !!a.groceryOn, groceryWeekday: a.groceryWeekday == null ? 6 : a.groceryWeekday } }, p);
  }
  // events without the mirrored To-Do items
  const evDocs = {};
  for (const [p] of ofPerson(docs, 'events')) {
    const list = payload(docs[p]); if (!Array.isArray(list)) continue;
    const keep = list.filter((e) => e && e.kind !== 'task'); if (keep.length < list.length) s.report('eventsThatAreTasks', list.length - keep.length);
    evDocs[p] = { json: JSON.stringify(keep) };
  }
  convertEvents(evDocs, ctx, s, B.copiedShape);
}

// Old-side numbers for the verify step, computed from the old documents (not from the converter output).
function scheduleOldCounts(docs, ctx, B) {
  let blocks = 0, trueTicks = 0, unmapped = 0; const ev = new Set();
  for (const [p, m] of ofPerson(docs, 'dayTemplates')) {
    if (!ctx.uidOf(m[1])) continue; const week = weekOf(B, payload(docs[p]));
    for (const d of B.WEEK_ORDER) blocks += week[d].blocks.length;
    const log = payload(docs['schedule-profiles/' + m[1] + '/data/templateLog']) || {};
    // independent of the engine: every ticked "date:index" key; the engine's unmapped ones (past the end of the template) are reported, not copied
    trueTicks += Object.keys(log).filter((k) => log[k] && /^\d{4}-\d{2}-\d{2}:\d+$/.test(k)).length;
    unmapped += B.legacyTicks(log, (date) => week[B.dayName(date)].blocks).unmapped.filter((k) => log[k] && /^\d{4}-\d{2}-\d{2}:\d+$/.test(k)).length;
  }
  for (const [p] of ofPerson(docs, 'events')) (payload(docs[p]) || []).forEach((e) => { if (e && e.kind !== 'task') ev.add(e.id); });
  return { blocks, trueTicks, unmapped, events: ev.size };
}
module.exports = { convertSchedule, scheduleOldCounts, loadBlocks, weekOf };
