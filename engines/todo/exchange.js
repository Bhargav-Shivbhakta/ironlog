// Backup and moving in or out (T-31): JSON and CSV export, JSON restore, import from Todoist, TickTick, Things, Apple Reminders and our own CSV.
// Import columns were written from the products' documented exports, NOT checked against real files (README "Not tested"); a column we do not know is skipped, never guessed.
import { normalize } from './model.js';
import { toMin } from './dates.js';

export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false; const s = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; } else cell += c;
  }
  row.push(cell); if (row.some((x) => x !== '')) rows.push(row); return rows;
}
const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };   // a leading = + - @ is made safe for spreadsheets
export const COLUMNS = ['title', 'list', 'due', 'time', 'priority', 'repeat', 'tags', 'estimate_min', 'done', 'done_on', 'notes', 'link', 'steps'];
export function exportCSV(tasks, listName = () => '') {
  const rows = [COLUMNS.join(',')];
  for (const t of tasks.filter((x) => !x.deleted)) rows.push([t.title, listName(t.listId), t.due, t.dueTime, t.priority || 0, t.repeat ? t.repeat.freq + ':' + t.repeat.every : '', (t.tags || []).join(' '), t.est || '', t.done ? 1 : 0, t.completedOn || '', t.notes, t.link, (t.subtasks || []).map((s) => (s.done ? '[x] ' : '[ ] ') + s.title).join(' | ')].map(esc).join(','));
  return rows.join('\n') + '\n';
}
export const exportJSON = (state, today) => JSON.stringify({ app: 'todo', version: 1, exportedOn: today, lists: state.lists || [], templates: state.templates || [], tasks: (state.tasks || []).filter((t) => !t.deleted) }, null, 1);
export function readJSON(text) {
  let d; try { d = JSON.parse(text); } catch { return { ok: false, message: 'That file is not a To-Do backup.' }; }
  if (!d || d.app !== 'todo' || !Array.isArray(d.tasks)) return { ok: false, message: 'That file is not a To-Do backup.' };
  return { ok: true, lists: Array.isArray(d.lists) ? d.lists : [], templates: Array.isArray(d.templates) ? d.templates : [], tasks: d.tasks.filter((t) => t && t.title).map(normalize), counts: { tasks: d.tasks.length, lists: (d.lists || []).length } };
}
// ---- importing ----
const ALIAS = { title: ['title', 'content', 'task', 'name', 'task name'], notes: ['notes', 'description', 'content body', 'note'], due: ['due', 'due date', 'deadline', 'date', 'start'], list: ['list', 'list name', 'project', 'folder name', 'area'], tags: ['tags', 'labels', 'tag'], priority: ['priority'], done: ['done', 'status', 'completed', 'is completed'], repeat: ['repeat', 'recurrence'], time: ['time'], steps: ['steps'] };
const idx = (head, key) => { const h = head.map((x) => x.trim().toLowerCase()); for (const a of ALIAS[key]) { const i = h.indexOf(a); if (i >= 0) return i; } return -1; };
export function sniff(rows) {
  const head = (rows[0] || []).map((x) => x.trim().toUpperCase());
  if (head.includes('TYPE') && head.includes('CONTENT') && head.includes('PRIORITY')) return 'todoist';
  if (head.includes('LIST NAME') && head.includes('TITLE') && (head.includes('IS CHECK LIST') || head.includes('CONTENT'))) return 'ticktick';
  if (head.includes('TITLE') && head.includes('TYPE') && (head.includes('PROJECT') || head.includes('AREA'))) return 'things';
  if (head.join(',') === COLUMNS.join(',').toUpperCase()) return 'own';
  return head.includes('TITLE') || head.includes('NAME') ? 'reminders' : 'unknown';
}
// a date as written ("2026-12-18", "18/12/2026"? no: ISO, "2026-12-18 09:30", "2026-12-18T09:30:00Z") -> {due, time}
export function dateOf(s) { const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(s || '').trim()); if (!m) return { due: null, time: null }; return { due: `${m[1]}-${m[2]}-${m[3]}`, time: m[4] && !(m[4] === '00' && m[5] === '00') ? `${m[4]}:${m[5]}` : null }; }
const PRI = { todoist: { 1: 3, 2: 2, 3: 1, 4: 0 }, ticktick: { 5: 3, 3: 2, 1: 1, 0: 0 }, reminders: { 1: 3, 5: 2, 9: 1, 0: 0 }, things: {}, own: {} };
const truthy = (v) => /^(1|true|yes|done|completed|complete|2)$/i.test(String(v || '').trim());
export function importCSV(text, o = {}) {
  const rows = parseCSV(text); if (rows.length < 2) return { ok: false, message: 'There is nothing to import in that file.' };
  const fmt = o.format || sniff(rows); if (fmt === 'unknown') return { ok: false, message: 'This file has no Title column, so nothing was imported.' };
  const head = rows[0], c = Object.fromEntries(Object.keys(ALIAS).map((k) => [k, idx(head, k)])), out = []; let skipped = 0;
  const hd = head.map((x) => x.trim().toUpperCase());
  for (const r of rows.slice(1)) {
    if (fmt === 'todoist' && r[hd.indexOf('TYPE')] && r[hd.indexOf('TYPE')].toLowerCase() !== 'task') { skipped++; continue; }
    const get = (k) => (c[k] >= 0 ? (r[c[k]] || '').trim() : ''), title = get('title'); if (!title) { skipped++; continue; }
    const dt = dateOf(fmt === 'ticktick' ? get('due') : get('due')), pr = Number(get('priority')), map = PRI[fmt] || {};
    const t = { title: title.slice(0, 200), notes: get('notes').slice(0, 4000), due: dt.due, dueTime: dt.time, priority: Number.isFinite(pr) ? (map[pr] != null ? map[pr] : Math.max(0, Math.min(3, pr))) : 0, tags: get('tags').split(/[\s,;]+/).map((x) => x.replace(/^[#@]/, '')).filter(Boolean), done: truthy(get('done')), listName: get('list') || null };
    if (fmt === 'own') { const m = /^(\w+):(\d+)$/.exec(get('repeat')); if (m) t.repeat = { freq: m[1], every: +m[2] }; const sub = get('steps'); if (sub) t.subtasks = sub.split(' | ').map((x, i) => ({ id: 'i' + i, title: x.replace(/^\[[ x]\]\s*/, ''), done: /^\[x\]/.test(x) })); }
    out.push(t);
  }
  return { ok: true, format: fmt, tasks: out, skipped, lists: [...new Set(out.map((t) => t.listName).filter(Boolean))] };
}
export { toMin };
