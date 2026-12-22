// The full backup of one person's Training records (TRN-210/211), in the new format only. Pure: records in, text out, and back.
// data: {checkins, workouts, cardio, body, trainingPlan}: each a list of {id, data}.
export const BACKUP_KINDS = ['checkins', 'workouts', 'cardio', 'body', 'trainingPlan'];
const safeId = (id) => typeof id === 'string' && id.length > 0 && id.length <= 200 && !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

export function makeBackup(data, date) {
  const out = { app: 'training', format: 1, date, ...Object.fromEntries(BACKUP_KINDS.map((k) => [k, data[k] || []])) };
  return { text: JSON.stringify(out), filename: 'training-backup-' + date + '.json', count: BACKUP_KINDS.reduce((n, k) => n + out[k].length, 0) };
}
// -> {records: [{kind, id, data}], date} or {error}
export function readBackupFile(text) {
  let p; try { p = JSON.parse(text); } catch { return { error: 'That is not a backup file.' }; }
  if (!isObj(p) || p.app !== 'training' || p.format !== 1) return { error: 'That is not a Training backup.' };
  const records = [];
  for (const kind of BACKUP_KINDS) for (const r of Array.isArray(p[kind]) ? p[kind] : []) if (r && safeId(r.id) && isObj(r.data)) records.push({ kind, id: r.id, data: r.data });
  return records.length ? { records, date: String(p.date || '') } : { error: 'That backup has no records in it.' };
}
