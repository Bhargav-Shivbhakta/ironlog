// Backup file: build, read and restore plan. Port of gym/index.html (exportBackup payload, isSafeDocId, parseBackup, importBackup summary and batches).
// The file keeps the old format ({app:'IronLog Gym', profiles:{id:{dailyLogs|workoutLogs|cardioLogs|meta:{docId:data}}}}) so an old backup restores here
// and a new one restores in the old app. toRecords maps an old document to the new kinds.
export const BACKUP_COLS = ['dailyLogs', 'workoutLogs', 'cardioLogs', 'meta'];
export const BACKUP_APP = 'IronLog Gym', BACKUP_VERSION = '2.0-firestore', RESTORE_BATCH = 400;

export const isSafeDocId = (id) => typeof id === 'string' && id.length > 0 && id.length < 200 && !id.includes('/') && id !== '.' && id !== '..';

// profilesData: {profileId: {dailyLogs:{id:data}, ...}}; counts every record
export function buildBackup(profilesData, exportedAt) {
  const payload = { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, profiles: {} };
  for (const pid of Object.keys(profilesData)) { payload.profiles[pid] = {}; for (const col of BACKUP_COLS) payload.profiles[pid][col] = profilesData[pid][col] || {}; }
  let n = 0; for (const p of Object.values(payload.profiles)) for (const c of Object.values(p)) n += Object.keys(c).length;
  return { payload, count: n };
}
export const backupFileName = (today) => 'gym-backup-' + today + '.json';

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
  return [{ kind: 'trainingPlan', id: 'meta-' + id, data: { ...data } }];
}
// and back, for export: groups new records into the old document shapes
export function fromRecords({ checkins = [], workouts = [], cardio = [], trainingPlan = [] }) {
  const out = { dailyLogs: {}, workoutLogs: {}, cardioLogs: {}, meta: {} };
  const clean = ({ id, owner, createdBy, createdAt, updatedBy, updatedAt, deleted, v, lastChangeId, ...rest }) => rest;
  for (const c of checkins) out.dailyLogs[c.id] = clean(c);
  for (const w of workouts) out.workoutLogs[w.id] = clean(w);
  for (const c of cardio.slice().sort((a, b) => (a.id < b.id ? -1 : 1))) { const { date, ...e } = clean(c); (out.cardioLogs[date] = out.cardioLogs[date] || { date, entries: [] }).entries.push(e); }
  for (const t of trainingPlan) {
    if (t.id.startsWith('meta-')) out.meta[t.id.slice(5)] = clean(t);
    else if (t.id === 'custom') out.meta.customExercises = { byDay: Object.fromEntries(Object.entries(t.byDay || {}).map(([d, m]) => [d, Object.values(m || {}).filter(Boolean)])) };
    else if (t.id === 'overrides') out.meta.workoutOverrides = { map: Object.fromEntries(Object.entries(t.byDate || {}).filter(([, v]) => v)) };
  }
  return out;
}
