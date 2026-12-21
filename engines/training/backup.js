// Backup file: READ and restore plan only (the old format is never written again; export is CSV). Port of gym/index.html (exportBackup payload, isSafeDocId, parseBackup, importBackup summary and batches).
// The old format ({app:'IronLog Gym', profiles:{id:{dailyLogs|workoutLogs|cardioLogs|meta:{docId:data}}}}) is read for the one-time import.
// toRecords maps an old document to the new kinds. Old check-ins keep their stored fields (the old `habits.workout` tick still counts toward a trained day).
export const BACKUP_COLS = ['dailyLogs', 'workoutLogs', 'cardioLogs', 'meta'];
export const BACKUP_APP = 'IronLog Gym', BACKUP_VERSION = '2.0-firestore', RESTORE_BATCH = 400;

export const isSafeDocId = (id) => typeof id === 'string' && id.length > 0 && id.length < 200 && !id.includes('/') && id !== '.' && id !== '..';

// Accepts this format and the older on-device backup ({records:{key: json}}). profileIds: the profiles that exist. Throws Error('invalid').
export function parseBackup(payload, profileIds) {
  if (!payload || payload.app !== BACKUP_APP) throw new Error('invalid');
  const out = [];
  const push = (pid, col, id, data) => { if (profileIds.includes(pid) && BACKUP_COLS.includes(col) && isSafeDocId(id) && data && typeof data === 'object' && !Array.isArray(data)) out.push({ pid, col, id, data }); };
  if (payload.profiles && typeof payload.profiles === 'object') {
    for (const pid of Object.keys(payload.profiles)) { const p = payload.profiles[pid] || {}; for (const col of Object.keys(p)) { const docs = p[col] || {}; for (const id of Object.keys(docs)) push(pid, col, id, docs[id]); } }
  } else if (payload.records && typeof payload.records === 'object') {
    for (const key of Object.keys(payload.records)) {
      const parts = key.replace(/^[^:]*:/, '').split('/'), i = parts.indexOf('profiles');
      if (i < 0 || parts.length !== i + 4) continue;
      let data = null; try { data = JSON.parse(payload.records[key]); } catch { continue; }
      push(parts[i + 1], parts[i + 2], parts[i + 3], data);
    }
  } else throw new Error('invalid');
  return out;
}
// Text of the file -> entries; throws 'invalid' (bad file) or 'empty' (no records)
export function readBackup(text, profileIds) {
  let payload; try { payload = JSON.parse(text); } catch { throw new Error('invalid'); }
  const entries = parseBackup(payload, profileIds); if (!entries.length) throw new Error('empty'); return entries;
}
// The confirm text before restoring, and the batches (400 each). names: {profileId: display name}
export function restorePlan(entries, names) {
  const by = {}; for (const e of entries) by[e.pid] = (by[e.pid] || 0) + 1;
  const summary = Object.keys(by).map((pid) => names[pid] + ': ' + by[pid]).join(', ');
  const batches = []; for (let i = 0; i < entries.length; i += RESTORE_BATCH) batches.push(entries.slice(i, i + RESTORE_BATCH));
  return { confirm: 'Restore ' + entries.length + ' records (' + summary + ') into the cloud?\n\nRecords with the same date/key are overwritten; everything else you have is kept.', batches, count: entries.length };
}
export const backupError = (err) => (err && (err.message === 'invalid' || err.name === 'SyntaxError') ? 'That file is not a valid Gym backup.' : err && err.message === 'empty' ? 'That backup has no records in it.' : 'Could not restore — check your connection and try again.');

// Old document -> new records: check-in per date, workout per session, one cardio record per session, settings under trainingPlan.
export function toRecords(entry) {
  const { col, id, data } = entry;
  if (col === 'dailyLogs') return [{ kind: 'checkins', id: data.date || id, data }];
  if (col === 'workoutLogs') return [{ kind: 'workouts', id, data }];
  if (col === 'cardioLogs') { const date = data.date || id, list = Array.isArray(data.entries) ? data.entries : data.machine ? [data] : []; return list.map((e, i) => ({ kind: 'cardio', id: `${date}-${i}`, data: { ...e, date } })); }
  if (id === 'customExercises') return [{ kind: 'trainingPlan', id: 'custom', data: { byDay: Object.fromEntries(Object.entries(data.byDay || {}).map(([d, list]) => [d, Object.fromEntries((list || []).map((e) => [e.id, e]))])) } }];
  if (id === 'workoutOverrides') return [{ kind: 'trainingPlan', id: 'overrides', data: { byDate: { ...(data.map || {}) } } }];
  // the settings documents keep their shape; their ids are the ones the app reads (read.js units/removals/order/warmups, meta-tools.js
  // startOverride and targets). Copiers review 2 (2026-12-21): they were stored as meta-<old id>, where nothing reads them.
  if (META_IDS[id]) return [{ kind: 'trainingPlan', id: META_IDS[id], data: { ...data } }];
  return [{ kind: 'trainingPlan', id: 'meta-' + id, data: { ...data } }];
}
export const META_IDS = { exerciseUnits: 'units', exerciseRemovals: 'removals', exerciseOrder: 'order', warmups: 'warmups', startOverride: 'startOverride', dietTargetsOverride: 'targets' };
