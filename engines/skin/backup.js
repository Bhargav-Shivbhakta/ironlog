// Backup: the new export (one JSON file: records and settings, photos stay encrypted and are not in it unless asked: `photos: true` adds the sealed files) and the ONE-TIME read of
// the old app's backup file (backupSnapshot: stepLog, shoppingLog, milestoneLog, checkins, trackingLog, skinBlockLinks, productState, usageLedger, monthReviews, weeklyReviews, programStartDate).
// The old file's ticks name steps by position in a fixed plan that no longer exists, so ticks are not carried over; products' stock, nightly tracking, check-ins and reviews are.
export const FORMAT = 'home-hub-skin-backup', VERSION = 2;
export function exportBackup({ plan, settings, products, ledger, tracking, checkins, reviews, monthly = {}, done, photosIndex = null, now }) {
  return { format: FORMAT, version: VERSION, at: now, plan, settings, products, ledger, tracking, checkins, reviews, monthly, done, photos: photosIndex };
}
export function parseBackup(text) {
  let j; try { j = typeof text === 'string' ? JSON.parse(text) : text; } catch { return { ok: false, say: 'That file is not a backup.' }; }
  if (!j || typeof j !== 'object') return { ok: false, say: 'That file is not a backup.' };
  if (j.format === FORMAT) return j.version > VERSION ? { ok: false, say: 'This backup is from a newer version of the app.' } : { ok: true, kind: 'new', data: j };
  if ('stepLog' in j || 'productState' in j || 'trackingLog' in j) return { ok: true, kind: 'old', data: j };
  return { ok: false, say: 'That file is not a backup.' };
}
const num = (x) => (Number.isFinite(+x) ? +x : null);
// old backup -> records for the new store. products are matched by the caller (names are the person's own); unknown ids are kept as "Imported product".
export function fromOld(old, { nameFor = (id) => 'Imported product' } = {}) {
  const products = Object.entries(old.productState || {}).filter(([, p]) => p && num(p.capacity) > 0).map(([id, p]) => ({ importId: id, name: nameFor(id), capacity: num(p.capacity), remaining: Math.max(0, num(p.remaining) || 0), refills: num(p.refills) || 0 }));
  const tracking = Object.entries(old.trackingLog || {}).filter(([d, r]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && r).map(([date, r]) => {
    const { overall, observation, reactions, savedAt, ...rest } = r; const fields = {}; for (const [k, v] of Object.entries(rest)) if (v !== '' && v != null) fields[k] = String(v);
    return { date, feel: ['better', 'same', 'worse'].includes(overall) ? overall : '', note: observation || '', react: Array.isArray(reactions) ? reactions : [], fields, savedAt: savedAt || null };
  });
  const checkins = []; for (const [k, arr] of Object.entries(old.checkins || {})) if (k === 'pimples' || k === 'weight' || k === 'waist') for (const e of arr || []) if (e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && num(e.value) != null) checkins.push({ date: e.date, kind: k, value: num(e.value) });
  const photoDays = (old.checkins && old.checkins.photos || []).filter((e) => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date)).map((e) => e.date);
  const reviews = { weekly: Object.entries(old.weeklyReviews || {}).filter(([, t]) => typeof t === 'string' && t).map(([week, t]) => ({ week, improved: t, unc: '' })), month: Object.entries(old.monthReviews || {}).map(([key, r]) => ({ key, results: r.results || {}, score: num(r.score) || 0, note: r.note || '' })) };
  const milestones = Object.entries(old.milestoneLog || {}).filter(([k, v]) => v && /^\d{4}-\d{2}-\d{2}:./.test(k)).map(([k]) => ({ date: k.slice(0, 10), text: k.slice(11) }));
  return { products, tracking, checkins, photoDays, reviews, milestones, start: /^\d{4}-\d{2}-\d{2}$/.test(old.programStartDate || '') ? old.programStartDate : null, skipped: { ticks: Object.keys(old.stepLog || {}).length, blockLinks: Object.keys(old.skinBlockLinks || {}).length } };
}
