'use strict';
// Skin: skin-profiles/{P}/data/{productState, checkins, trackingLog, weeklyReviews, programStart} -> U skinProducts, skinCheckins,
// skinTracking/{date}, skinReviews/weekly and /monthly of that person (milestone ticks travel with the plan: convert-plans.js), in the shapes the NEW Skin engine writes (engines/skin/engine-more.js
// importBackup / saveTracking / addCheckin / saveWeekly) and through its own reader of the old data (engines/skin/backup.js fromOld).
// Copy only: nothing is encrypted, decrypted or uploaded. The old app had no photos to copy (its check-ins hold photo DATES only) and no
// vault; skinPhotos and skinVault are never written. Product names come from the old app's code (apps/skin.html SKIN_PRODUCTS_<PROFILE>).
// B = { backup, tracking } (ESM modules).
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { payload } = require('./util');
const { literal } = require('./grocery-code');
const ROOT = path.join(__dirname, '..', '..');
const KEYS = ['productState', 'checkins', 'trackingLog', 'weeklyReviews', 'programStart', 'stepLog', 'monthReviews', 'blockLinks', 'usageLedger', 'shoppingLog', 'milestoneLog'];
const loadSkin = async () => ({ backup: await import(pathToFileURL(path.join(ROOT, 'engines/skin/backup.js')).href), tracking: await import(pathToFileURL(path.join(ROOT, 'engines/skin/tracking.js')).href) });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// the old app's product list of one profile (id -> name), read from its code as plain data; none = "Imported product"
function productNames(profile, file) {
  file = file || path.join(ROOT, 'apps/skin.html');
  try { const list = literal(fs.readFileSync(file, 'utf8'), 'SKIN_PRODUCTS_' + String(profile).toUpperCase().replace(/[^A-Z0-9_]/g, '')); const m = {}; for (const p of list || []) if (p && p.id) m[p.id] = String(p.name || ''); return m; } catch { return {}; }
}
function profilesOf(docs) {
  const out = {}; for (const p of Object.keys(docs)) { const m = /^skin-profiles\/([^/]+)\/data\/([A-Za-z]+)$/.exec(p); if (m) (out[m[1]] = out[m[1]] || {})[m[2]] = payload(docs[p]); } return out;
}
// the old documents of one profile as the old backup file named them (backup.js fromOld)
const asOldBackup = (d) => ({ productState: d.productState || {}, checkins: d.checkins || {}, trackingLog: d.trackingLog || {}, weeklyReviews: d.weeklyReviews || {}, monthReviews: d.monthReviews || {}, stepLog: d.stepLog || {}, skinBlockLinks: d.blockLinks || {},
  programStartDate: d.programStart && typeof d.programStart === 'object' ? d.programStart.startDate : d.programStart });

function convertSkin(docs, ctx, s, B) {
  for (const [P, d] of Object.entries(profilesOf(docs))) {
    const uid = ctx.uidOf(P); if (!uid) { s.report('unknownProfile'); continue; }
    const U = 'users/' + uid, src = 'skin-profiles/' + P + '/data/', names = productNames(P, ctx.skinAppFile);
    const o = B.backup.fromOld(asOldBackup(d), { nameFor: (id) => names[id] || 'Imported product' });
    const ps = Object.values(d.productState || {}), noCap = ps.filter((x) => !(Number(x && x.capacity) > 0)).length, over = ps.filter((x) => x && Number(x.capacity) > 0 && Number(x.remaining) > Number(x.capacity)).length;
    if (noCap) s.report('skinProductNoCapacity', noCap); if (over) s.report('skinStockCutToCapacity', over);                 // fromOld's and importBackup's own rules
    for (const pr of o.products) s.put(U + '/skinProducts/old-' + pr.importId.replace(/[^\w-]/g, '_').slice(0, 60), uid, uid,
      { name: pr.name, capacity: pr.capacity, remaining: Math.min(pr.capacity, pr.remaining), refills: pr.refills, classes: [], ingredients: [], startDate: o.start || null, importId: pr.importId }, src + 'productState#' + pr.importId);
    const ck = {}; for (const c of o.checkins) { const id = c.date + '_' + c.kind; if (ck[id]) s.report('skinCheckinSameDayTwice'); ck[id] = c; }       // one per day and kind (addCheckin's rule): the last wins
    for (const [id, c] of Object.entries(ck)) s.put(U + '/skinCheckins/' + id, uid, uid, { date: c.date, kind: c.kind, value: c.value }, src + 'checkins#' + id, c.date + 'T00:00:00.000Z');
    for (const [date, rec] of Object.entries(d.trackingLog || {})) {
      if (!DATE.test(date) || !rec || typeof rec !== 'object') continue;
      s.put(U + '/skinTracking/' + date, uid, uid, { date, fields: JSON.stringify(rec) }, src + 'trackingLog#' + date, date + 'T00:00:00.000Z');   // the record as the app saves it (saveTracking)
    }
    const weekly = {}; for (const w of o.reviews.weekly) if (DATE.test(w.week)) B.tracking.saveWeekly(weekly, w.week, { improved: w.improved, unc: '', spots: 0, savedAt: null });
    if (Object.keys(weekly).length) s.put(U + '/skinReviews/weekly', uid, uid, { json: JSON.stringify(weekly) }, src + 'weeklyReviews');
    // month-end reviews as the engine saves them (engine-progress.js saveMonth), under the same month keys as the copied programme's phases
    const monthly = {}; for (const r of o.reviews.month) B.tracking.saveReview(monthly, r.key, r.results, r.score, r.note);
    if (Object.keys(monthly).length) s.put(U + '/skinReviews/monthly', uid, uid, { json: JSON.stringify(monthly) }, src + 'monthReviews');
    if (o.skipped.ticks) s.report('skinTicksByPosition', o.skipped.ticks);
    if (((d.checkins || {}).photos || []).length) s.report('skinPhotoDatesOnly', d.checkins.photos.length);
  }
}
// Old-side numbers straight from the old documents
function skinOld(docs, ctx) {
  const r = {}; for (const [P, d] of Object.entries(profilesOf(docs))) {
    const uid = ctx.uidOf(P); if (!uid) continue; const o = r[uid] = r[uid] || { products: 0, remaining: 0, refills: 0, checkins: 0, values: 0, tracking: 0, weeks: 0, months: 0 };
    o.months += Object.keys(d.monthReviews || {}).length;
    for (const p of Object.values(d.productState || {})) { const cap = Number(p && p.capacity); if (!(cap > 0)) continue; o.products++; o.remaining += Math.round(Math.min(cap, Math.max(0, Number(p.remaining) || 0)) * 100); o.refills += Number(p.refills) || 0; }
    const seen = new Map(); for (const k of ['pimples', 'weight', 'waist']) for (const e of (d.checkins || {})[k] || []) if (e && DATE.test(e.date) && Number.isFinite(+e.value) && e.value !== null && e.value !== '') seen.set(e.date + '_' + k, Math.round(+e.value * 100));
    o.checkins += seen.size; for (const v of seen.values()) o.values += v;
    o.tracking += Object.keys(d.trackingLog || {}).filter((k) => DATE.test(k) && d.trackingLog[k] && typeof d.trackingLog[k] === 'object').length;
    o.weeks += Object.entries(d.weeklyReviews || {}).filter(([k, t]) => DATE.test(k) && typeof t === 'string' && t).length;
  }
  return r;
}
function skinNew(out) {
  const r = {}; for (const k of Object.keys(out)) {
    const m = /^users\/([^/]+)\/(skinProducts|skinCheckins|skinTracking|skinReviews)\/(.+)$/.exec(k); if (!m) continue; const x = out[k], o = r[m[1]] = r[m[1]] || { products: 0, remaining: 0, refills: 0, checkins: 0, values: 0, tracking: 0, weeks: 0, months: 0 };
    if (m[2] === 'skinProducts') { o.products++; o.remaining += Math.round((Number(x.remaining) || 0) * 100); o.refills += Number(x.refills) || 0; }
    else if (m[2] === 'skinCheckins') { o.checkins++; o.values += Math.round((Number(x.value) || 0) * 100); }
    else if (m[2] === 'skinTracking') o.tracking++;
    else if (m[3] === 'weekly') o.weeks += Object.keys(JSON.parse(x.json || '{}')).length;
    else if (m[3] === 'monthly') o.months += Object.keys(JSON.parse(x.json || '{}')).length;
  }
  return r;
}
module.exports = { convertSkin, skinOld, skinNew, loadSkin, productNames, KEYS };
