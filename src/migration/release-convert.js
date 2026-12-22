'use strict';
// The per-app copiers of the release kit (tools/release/apps.js) for Training, Water (Today), Diet, Chores and To-Do: each writes
// EXACTLY what its new engine writes (copiers review 2026-12-21), through the engine's own import code where one exists:
//   Training  engines/training/backup.js toRecords (the app's own restore): workouts as they are (exercises list, id date:mode:day),
//             check-ins with the old field names (weight, waist…), one cardio record per entry, meta -> trainingPlan; body -> body/stats
//   Water     the old Hub water document IS the engine's state (engines/water/engine.js): day records as its dayRecord, waterPlan/settings
//             (every SETTING_KEY), waterPlan/template {items}; Training-only days get one sip, as before (Hub drinks win)
//   Diet      convertDiet, then targets -> goals/targets {kcal, protein, carbs, fat} (read.js goalsFromTargets) and profileId = the uid
//             (diary-day.js and plan-rows.js filter by it)
//   Chores    the old shape as the engine keeps it (freqType…lastCompleted, assignedTo/rotationMembers/by as NAMES); a completion has no
//             `kind` (rules.js isCompletion), `doers` from `by` (history.js)
//   To-Do     lists -> taskLists {name, color} (personal, or household when shared), then tasks as they are
// The older prototype converters (convert-training.js, convert-home.js chores, convert.js) stay for src/migration/dryrun.js only.
const path = require('path');
const { pathToFileURL } = require('url');
const { payload, derivedId, bestTime } = require('./util');
const { convertDiet } = require('./convert-diet');
const { convertTasks } = require('./convert-home');
const ROOT = path.join(__dirname, '..', '..');
const esm = (p) => import(pathToFileURL(path.join(ROOT, p)).href);

// ---------- Training ----------
const loadTraining = async () => ({ backup: await esm('engines/training/backup.js') });
function convertTrainingApp(docs, ctx, s, M) {
  for (const p of Object.keys(docs)) {
    const m = /^profiles\/([^/]+)\/(dailyLogs|workoutLogs|cardioLogs|meta)\/([^/]+)$/.exec(p), root = /^profiles\/([^/]+)$/.exec(p);
    const uid = ctx.uidOf((m || root || [])[1]); if (!m && !root) continue; if (!uid) { s.report('unknownProfile'); continue; }
    if (root) { s.put('users/' + uid + '/body/stats', uid, uid, Object.assign({}, docs[p]), p); continue; }
    if (!M.backup.isSafeDocId(m[3])) { s.report('trainingBadId'); continue; }
    for (const r of M.backup.toRecords({ col: m[2], id: m[3], data: docs[p] })) {
      if (!M.backup.isSafeDocId(r.id)) { s.report('trainingBadId'); continue; }
      s.put('users/' + uid + '/' + r.kind + '/' + r.id, uid, uid, Object.assign({}, r.data), p + (r.kind === 'cardio' ? '#' + r.id : ''), bestTime(r.data, ctx.time));
    }
  }
}

// ---------- Water ----------
const loadWater = async () => ({ read: await esm('engines/water/read.js'), totals: await esm('engines/water/totals.js') });
function convertWater(docs, ctx, s, W) {
  const hubDays = {};
  for (const p of Object.keys(docs)) {
    const m = /^hub-profiles\/([^/]+)\/(?:data\/)?water$/.exec(p); if (!m) continue;
    const uid = ctx.uidOf(m[1]); if (!uid) continue; const n = payload(docs[p]); if (!n || typeof n !== 'object') continue;
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    n.sips = Object.assign({}, obj(n.sips)); n.plans = obj(n.plans); n.goals = obj(n.goals); const log = obj(n.log);
    // the old Hub's own load (assets/app.js ensureWater): a day with only the plain `log` list, or whose sips add up to something else,
    // becomes untimed drinks from `log`
    for (const d of Object.keys(log)) {
      const a = Array.isArray(log[d]) ? log[d] : [], have = Array.isArray(n.sips[d]) ? n.sips[d] : null;
      const sum = a.reduce((x, v) => x + (Number(v) || 0), 0), hs = have ? have.reduce((x, v) => x + (Number(v.ml) || 0), 0) : -1;
      if (!have || hs !== sum) { n.sips[d] = a.map((ml, i) => ({ id: 'o' + d + '-' + i, ml: Number(ml) || 0, at: null, src: 'old' })); s.report('waterDayFromOldLog'); }
    }
    const dates = new Set([...Object.keys(n.sips), ...Object.keys(n.plans), ...Object.keys(n.goals)].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
    for (const d of dates) {                                                                // engine.js dayRecord
      hubDays[uid + '|' + d] = true;
      s.put('users/' + uid + '/water/' + d, uid, uid, { date: d, sips: n.sips[d] || [], plan: Array.isArray(n.plans[d]) ? n.plans[d] : null, goalMl: n.goals[d] || null, bonusMl: n.bonusDate === d ? (n.bonus || 0) : 0, totalMl: W.totals.total(n, d) }, p + '#' + d, d + 'T00:00:00.000Z');
    }
    const set = {}; for (const k of W.read.SETTING_KEYS) if (n[k] !== undefined) set[k] = n[k];
    if (Object.keys(set).length) s.put('users/' + uid + '/waterPlan/settings', uid, uid, set, p + '#settings');
    if (Array.isArray(n.template)) s.put('users/' + uid + '/waterPlan/template', uid, uid, { items: n.template }, p + '#template');
    if (n.sync && Object.keys(n.sync).length) s.report('waterSyncMarksNotNeeded', Object.keys(n.sync).length);   // bookkeeping of the old Hub<->Training copy
  }
  for (const p of Object.keys(docs)) {                                                      // Training-only days: the Hub has no drinks that day
    const m = /^profiles\/([^/]+)\/dailyLogs\/(.+)$/.exec(p); if (!m) continue;
    const uid = ctx.uidOf(m[1]), d = docs[p].date || m[2], litres = Number(docs[p].water) || 0;
    if (!uid || !litres || hubDays[uid + '|' + d] || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const ml = Math.round(litres * 1000);
    s.put('users/' + uid + '/water/' + d, uid, uid, { date: d, sips: [{ id: derivedId(uid + '|' + d, 0), ml, at: null, src: 'training' }], plan: null, goalMl: null, bonusMl: 0, totalMl: ml }, 'dailyLogs#' + uid + '|' + d, d + 'T00:00:00.000Z');
  }
}

// ---------- Diet ----------
function convertDietApp(docs, ctx, s) {
  const PL = require('./convert-plans');
  docs = PL.withPersonalGoals(docs);                                                    // waiting profiles take their private goals, as the old app does
  convertDiet(docs, ctx, s);
  for (const p of Object.keys(s.out)) {
    const m = /^users\/([^/]+)\/(diary|meals|recipes|goals)\/([^/]+)$/.exec(p); if (!m) continue;
    if (m[2] === 'goals' && m[3] === 'nutrition') {
      const g = s.out[p]; delete s.out[p];
      s.put('users/' + m[1] + '/goals/targets', m[1], m[1], { kcal: g.calories, protein: g.protein, carbs: g.carbs, fat: g.fat, source: 'migrated' }, g.migratedFrom);
    } else if (m[2] !== 'goals') s.out[p].profileId = m[1];                                // the app filters a person's diary and meals by profileId = uid
  }  PL.convertDietPlan(docs, ctx, s);                                                     // the private plan: programme phases + weight goal
}

// ---------- Chores ----------
function convertChoresApp(docs, ctx, s) {
  const H = 'households/' + ctx.hid, rd = (n) => payload(docs['apps/chores/data/' + n]);
  // the new app keys people by uid (logins) or person id (no login): doors/door.js passes `me: uid, people: member ids`
  const who = (n) => { const w = ctx.uidOf(n) || ctx.personOf(n); if (!w && n) s.report('choreUnknownName'); return w || null; };
  const ids = (a) => (Array.isArray(a) ? a.map(who).filter(Boolean) : a);
  (rd('chores') || []).forEach((c, i) => {
    if (!c || typeof c !== 'object') return; const id = c.id || derivedId('apps/chores/data/chores', i); if (!c.id) s.report('choreWithoutId');
    const body = Object.assign({}, c); delete body.id;
    if (body.links || body.scheduleSync) s.report('choreLinkedFromSchedule');               // copied as they are; the Schedule side is a gap
    if ('assignedTo' in body) body.assignedTo = ids(body.assignedTo); if ('rotationMembers' in body) body.rotationMembers = ids(body.rotationMembers);
    if (body.passedBy) body.passedBy = who(body.passedBy);
    s.put(H + '/chores/' + id, null, ctx.pivot, body, 'apps/chores/data/chores#' + id);
  });
  (rd('history') || []).forEach((h, i) => {
    if (!h || typeof h !== 'object') return; const id = h.id || derivedId('apps/chores/data/history', i);
    const body = Object.assign({}, h); delete body.id;
    const names = Array.isArray(body.doers) ? body.doers : String(body.by || '').split('&').map((x) => x.trim()).filter(Boolean);
    if (!body.kind && names.length) { body.doers = names.map(who).filter(Boolean); body.by = body.doers.join(' & '); }          // as history.js editEntry writes them
    if (body.to) body.to = who(body.to) || body.to;
    s.put(H + '/choreLog/' + id, null, ctx.uidOf(h.recordedBy) || ctx.pivot, body, 'apps/chores/data/history#' + (h.id || i), bestTime(h, ctx.time));
  });
}

// ---------- To-Do ----------
function convertTodoApp(docs, ctx, s) {
  for (const p of Object.keys(docs)) {
    const m = /^todo-profiles\/([^/]+)\/data\/lists$/.exec(p); if (!m) continue; const uid = ctx.uidOf(m[1]); if (!uid) continue;
    (payload(docs[p]) || []).forEach((l, i) => {
      if (!l || !l.name) return; const id = l.id || derivedId(p, i);
      const base = l.shared ? 'households/' + ctx.hid : 'users/' + uid;
      s.put(base + '/taskLists/' + id, l.shared ? null : uid, uid, { name: String(l.name).slice(0, 40), color: l.color || null }, p + '#' + id);
    });
  }
  convertTasks(docs, ctx, s);
  const uidOrNull = (n) => { if (!n) return null; const u = ctx.uidOf(n); if (!u) s.report('taskUnknownName'); return u || null; };
  for (const p of Object.keys(s.out)) {
    if (!/^(users|households)\/[^/]+\/tasks\//.test(p)) continue; const t = s.out[p];
    if (Array.isArray(t.subtasks)) t.subtasks = t.subtasks.map((x) => { if (!x || typeof x !== 'object') return x; const { text, ...rest } = x; return { ...rest, title: rest.title != null ? rest.title : String(text || '') }; });   // the app shows s.title
    if ('a' in t) { const a = uidOrNull(t.a); delete t.a; t.assignees = a ? [a] : []; }                                   // logic.js owner(): ids
    if (typeof t.by === 'string') { t.givenBy = uidOrNull(t.by); delete t.by; }
    if (typeof t.doneBy === 'string') t.doneBy = uidOrNull(t.doneBy);
    // the new To-Do lists finished tasks by `completedOn`: without it a finished task would never show. The old day of completion, else the
    // nearest date the task has (reported), else a fixed old day (so a later verify works out the same).
    if (t.done && !t.completedOn) {
      const day = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : null), when = day(t.completedAt) || day(t.doneAt);
      if (!when) s.report('taskDoneDateGuessed');
      t.completedOn = when || day(t.createdAt) || day(t.addedOn) || day(t.due) || '2000-01-01';
    }
  }
}
module.exports = { convertTrainingApp, loadTraining, convertWater, loadWater, convertDietApp, convertChoresApp, convertTodoApp };
