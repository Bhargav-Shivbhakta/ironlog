'use strict';
// Household and shared stores: Chores, Schedule events, To-Do (personal + shared).
const { payload, derivedId, bestTime } = require('./util');

function convertChores(docs, ctx, s) {
  const H = 'households/' + ctx.hid, rd = n => payload(docs['apps/chores/data/' + n]);
  const chores = rd('chores') || [], history = rd('history') || [];
  const who = name => ctx.uidOf(name) || ctx.personOf(name);
  chores.forEach(c => {
    const body = Object.assign({}, c); ['id', 'freqType', 'freqDays', 'days', 'startDate', 'dueTime', 'assignedTo', 'rotationEnabled', 'rotationMembers', 'rotationIndex', 'links', 'scheduleSync', 'lastCompleted'].forEach(k => delete body[k]);
    body.freq = { type: c.freqType, every: c.freqDays, days: c.days || [], startDate: c.startDate, dueTime: c.dueTime };
    body.assignedTo = (c.assignedTo || []).map(n => { const w = who(n); if (!w) s.report('unknownChoreName'); return w; }).filter(Boolean);
    body.rotation = { on: !!c.rotationEnabled, members: (c.rotationMembers || []).map(who).filter(Boolean), index: c.rotationIndex || 0 };
    body.lastDoneAt = c.lastCompleted || null;
    s.put(H + '/chores/' + c.id, null, ctx.pivot, body, 'apps/chores/data/chores#' + c.id);
  });
  const byName = {}; chores.forEach(c => { byName[String(c.name).toLowerCase()] = c.id; });
  history.forEach((h, i) => {
    let choreId = h.choreId || byName[String(h.task || '').toLowerCase()] || null;
    if (!h.choreId) s.report(choreId ? 'choreLogMatchedByName' : 'choreLogUnmatched');
    const by = String(h.by || '').split('&').map(x => x.trim()).filter(Boolean).map(n => { const w = who(n); if (!w) s.report('unknownChoreName'); return w; }).filter(Boolean);
    const id = h.id || derivedId('apps/chores/data/history', i);
    s.put(H + '/choreLog/' + id, null, ctx.uidOf(h.recordedBy) || ctx.pivot,
      { choreId, date: h.date, kind: h.kind || 'done', by, rating: h.rating || null, notes: h.notes || '', to: h.to || null, reason: h.reason || null },
      'apps/chores/data/history#' + (h.id || i), bestTime(h, ctx.time));
  });
}

// Events: mirrored copies in both people's arrays are one record (by id); `shared` -> household, others -> the owner's space.
// shape = engines/calendar/model.js copiedShape: the record carries the new shape too, or the new Calendar never loads it.
function convertEvents(docs, ctx, s, shape) {
  const seen = {};
  Object.keys(docs).forEach(path => {
    const m = path.match(/^schedule-profiles\/([^/]+)\/data\/events$/); if (!m) return;
    (payload(docs[path]) || []).forEach(e => {
      const mine = ctx.uidOf(m[1]), prev = seen[e.id];
      if (prev) { if (JSON.stringify(prev.e) !== JSON.stringify(e)) s.report('mirroredEventDiffers'); if (ctx.uidOf(e.ownerProfile) === mine) prev.e = e; return; }
      seen[e.id] = { e, path, mine };
    });
  });
  Object.keys(seen).forEach(id => {
    const { e, path, mine } = seen[id], old = Object.assign({}, e); delete old.id; delete old.shared; delete old.ownerProfile;
    const made = shape && shape(old, !!e.shared), body = made || old; if (shape && !made) s.report('eventWithoutADay');
    const ref = path + '#' + id;
    if (e.shared) s.put('households/' + ctx.hid + '/events/' + id, null, ctx.pivot, Object.assign(body, { attendees: ctx.uids.slice() }), ref);
    else { const uid = ctx.uidOf(e.ownerProfile) || mine; s.put('users/' + uid + '/events/' + id, uid, uid, body, ref); }
  });
}

function convertTasks(docs, ctx, s) {
  Object.keys(docs).forEach(path => {
    const personal = path.match(/^todo-profiles\/([^/]+)\/data\/tasks$/), shared = path === 'todo-shared/tasks';
    if (!personal && !shared) return;
    (payload(docs[path]) || []).forEach((t, i) => {
      const id = t.id || derivedId(path, i), body = Object.assign({}, t); delete body.id;
      const ref = path + '#' + id;
      if (shared) { if (t.misplaced) s.report('sharedTaskFlaggedMisplaced'); s.put('households/' + ctx.hid + '/tasks/' + id, null, ctx.pivot, body, ref); }
      else { const uid = ctx.uidOf(personal[1]); if (!uid) { s.report('unknownProfile'); return; } s.put('users/' + uid + '/tasks/' + id, uid, uid, body, ref); }
    });
  });
}
module.exports = { convertChores, convertEvents, convertTasks };
