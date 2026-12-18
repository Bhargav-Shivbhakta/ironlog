'use strict';
// Training and Hub water: profiles/{p}/{workoutLogs,cardioLogs,dailyLogs}, profiles/{p} root, hub-profiles/{P}/data/water (the real path; the bare /water of the first sample is also read).
const { derivedId, bestTime, payload } = require('./util');

function convertTraining(docs, ctx, s) {
  for (const path of Object.keys(docs)) {
    const m = path.match(/^profiles\/([^/]+)\/(workoutLogs|cardioLogs|dailyLogs)\/(.+)$/);
    if (m) {
      const uid = ctx.uidOf(m[1]); if (!uid) { s.report('unknownProfile'); continue; }
      const d = docs[path], t = bestTime(d, ctx.time), ref = path;
      if (m[2] === 'workoutLogs') {
        const ex = {};
        (d.exercises || []).forEach((e, i) => { ex[e.id] = { name: e.name, unit: e.unit || 'kg', order: i, sets: e.sets || [] }; });
        s.put('users/' + uid + '/workouts/' + m[3].replace(/:/g, '_'), uid, uid,
          { date: d.date, mode: d.mode, dayKey: d.day, exercises: ex, sessions: d.sessions || [], durationSec: d.sessionDurationSec || 0 }, ref, t);
      } else if (m[2] === 'cardioLogs') {
        (d.entries || []).forEach((e, i) => s.put('users/' + uid + '/cardio/' + derivedId(path, i), uid, uid,
          Object.assign({ date: d.date || m[3] }, e, { durationMin: e.duration }), ref + '#' + i, t));
      } else {
        const rest = Object.assign({}, d); delete rest.adherence; delete rest.water; delete rest.day;
        const c = Object.assign({}, rest, { date: d.date || m[3], weightKg: d.weight, waistCm: d.waist });
        delete c.weight; delete c.waist;
        s.put('users/' + uid + '/checkins/' + (d.date || m[3]), uid, uid, c, ref, t);
        ctx.trainingWater[uid + '|' + (d.date || m[3])] = d.water;           // litres; used only where the Hub has no drinks
      }
      continue;
    }
    const root = path.match(/^profiles\/([^/]+)$/);
    if (root && ctx.uidOf(root[1])) { const uid = ctx.uidOf(root[1]); s.put('users/' + uid + '/body/main', uid, uid, Object.assign({}, docs[path]), path, ctx.time); }
  }
  // Hub water wins; Training's day total fills days the Hub has none (4.4, "Water mismatch").
  const hubDays = {};
  for (const path of Object.keys(docs)) {
    const m = path.match(/^hub-profiles\/([^/]+)\/(?:data\/)?water$/); if (!m) continue;
    const uid = ctx.uidOf(m[1].toLowerCase()); if (!uid) continue;
    const p = payload(docs[path]) || {}, sips = p.sips || {}, plans = p.plans || {};
    Object.keys(sips).forEach(date => {
      hubDays[uid + '|' + date] = true;
      s.put('users/' + uid + '/water/' + date, uid, uid, { date, sips: sips[date], plan: plans[date] || [] }, path + '#' + date, date + 'T00:00:00.000Z');
    });
    s.put('users/' + uid + '/waterPlan/main', uid, uid, { unit: p.unit || 'ml', defaultGoal: p.goal || null, template: p.template || [], repeat: p.repeat || null }, path, ctx.time);
  }
  Object.keys(ctx.trainingWater).forEach(k => {
    const [uid, date] = k.split('|'), litres = ctx.trainingWater[k];
    if (hubDays[k] || !litres) return;
    s.put('users/' + uid + '/water/' + date, uid, uid, { date, sips: [{ id: derivedId(k, 0), ml: Math.round(litres * 1000), at: null, src: 'training' }], plan: [] }, 'dailyLogs#' + k, date + 'T00:00:00.000Z');
  });
}
module.exports = { convertTraining };
