// Backup and restore (TRN-210/211). The file format is the engine's (engines/training/backup-full.js, the same one the Import, export and backup
// sheet writes). Restore adds and overwrites, never deletes, and can be undone here. The old app's file is still read (one-time move). CSV is on History.
import { openSheet } from '../../core/ui/sheet.js';
import { parseBackup, toRecords } from '../../engines/training/backup.js';
import { BACKUP_KINDS, readBackupFile } from '../../engines/training/backup-full.js';
import { ic, esc, button, section, plural, niceDate } from './pages-lib.js';

const WORD = { checkins: 'check-in', workouts: 'workout', cardio: 'cardio session', body: 'body record', trainingPlan: 'plan record' };
const STAMPS = ['id', 'owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'deleted', 'v', 'lastChangeId'];
const bare = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !STAMPS.includes(k)));

export function download(text, filename, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = filename; document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 1000); }
export const countText = (records) => BACKUP_KINDS.map((k) => [records.filter((r) => r.kind === k).length, WORD[k]]).filter(([n]) => n).map(([n, w]) => plural(n, w)).join(', ');

// {records, date} | {error} | {old: true, people, payload} for the old app's file. Writes nothing.
export function inspect(text) {
  let d; try { d = JSON.parse(text); } catch { return { error: 'That is not a backup file.' }; }
  if (!d || d.app !== 'IronLog Gym') return readBackupFile(text);
  const people = d.profiles ? Object.keys(d.profiles) : [...new Set(Object.keys(d.records || {}).map((k) => k.split('/').slice(-3)[0]))];
  return people.length ? { old: true, people, payload: d } : { error: 'That backup has no records in it.' };
}
// the old file's records for one person, in the same shape as a new file's
export const oldRecords = (payload, person) => parseBackup(payload, [person]).flatMap(toRecords);
// what undo needs: every record the restore would touch, as it is now
export async function snapshot(store, records) {
  const out = [];
  for (const r of records) out.push({ kind: r.kind, id: r.id, old: await store.get({ kind: r.kind, id: r.id }).catch(() => null) });
  return out;
}
export async function revert(store, snap) {
  for (const x of snap) {
    const ref = { kind: x.kind, id: x.id };
    if (!x.old) await store.softDelete(ref);
    else { const f = bare(x.old); if (Object.keys(f).length) await store.update(ref, f); if (x.old.deleted) await store.softDelete(ref); }
  }
}

export async function load() { return {}; }
export function render() {
  return section('Back up', `<p class="tr-sub">Check-ins, workouts, cardio, your programme and settings in one file.</p>${button('backup', 'Save a backup', 'btn--primary', 'download')}`) +
    section('Restore', `<label class="btn btn--neutral tr-file">${ic('upload')}<span>Restore from a file</span><input type="file" accept="application/json,.json" data-tpc="file"></label>`);
}
export const acts = {
  backup: async (ctx) => {
    const b = await ctx.m.day.exportBackup(); if (!b.count) return ctx.say('Nothing to back up yet', null, 'error');
    download(b.text, b.filename); ctx.say(plural(b.count, 'record') + ' saved');
  },
};
async function apply(ctx, records, date) {
  if (!(await ctx.confirm('Restore ' + countText(records) + '?', (date ? 'Saved ' + niceDate(date, ctx.today) + '. ' : '') + 'Records with the same date are replaced. Everything else is kept.', 'Restore', false))) return;
  const st = ctx.m.store, snap = await snapshot(st, records);
  await ctx.m.day.restoreBackup(records); await ctx.changed();
  ctx.say(plural(records.length, 'record') + ' restored', () => revert(st, snap));
}
export async function change(ctx, k, el) {
  const file = k === 'file' && el.files && el.files[0]; if (!file) return;
  const res = inspect(await file.text()); el.value = '';
  if (res.error) return ctx.say(res.error, null, 'error');
  if (!res.old) return apply(ctx, res.records, res.date);
  if (res.people.length === 1) return apply(ctx, oldRecords(res.payload, res.people[0]));
  // an old file can hold several people: only your own records come in
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const h = openSheet({ title: 'Which records are yours?', detent: 'medium', body: `<ul class="list">${res.people.map((p) => `<li><button type="button" class="row" data-person="${esc(p)}"><span class="row-text"><span class="row-title">${esc(cap(p))}</span></span>${ic('chevron-right', 'icon--s')}</button></li>`).join('')}</ul>` });
  h.el.dataset.app = 'training';
  h.body.addEventListener('click', async (e) => { const b = e.target.closest('[data-person]'); if (!b) return; const records = oldRecords(res.payload, b.dataset.person); await h.close(true); apply(ctx, records); });
}
