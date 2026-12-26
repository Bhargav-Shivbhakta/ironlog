// Backup and moving in or out (T-31): JSON and CSV export, JSON restore, import from Todoist, TickTick, Things, Apple Reminders and our own CSV.
// Import columns were written from the products' documented exports, NOT checked against real files (README "Not tested"); a column we do not know is skipped, never guessed.
import { normalize } from './model.js';
import { toMin } from './dates.js';
import { repeatOf } from './repeat.js';
import { stepDepth, STEP_DEPTH } from './actions.js';
import { BRAND } from '../../core/brand.js';
import { neutral } from '../../core/text/csv.js';   // formula starts neutralised (review L2)

export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false; const s = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; } else cell += c;
  }
  row.push(cell); if (row.some((x) => x !== '')) rows.push(row); return rows;
}
const csvCell = (v) => { const s = neutral(v); return /[",\n\r]/.test(s) || s !== String(v == null ? '' : v) ? '"' + s.replace(/"/g, '""') + '"' : s; };   // a leading = + - @ is made safe for spreadsheets
export const COLUMNS = ['title', 'list', 'due', 'time', 'priority', 'repeat', 'tags', 'estimate_min', 'done', 'done_on', 'notes', 'link', 'steps'];
// own CSV repeat cell: "weekly:1", plus ":nth=2:wd=3", ":nth=-1:work", ":done" (counted from when done), ":until=2027-06-30"
export function repeatCell(r) { let c = r.freq + ':' + r.every; if (r.nth != null) c += ':nth=' + r.nth + (r.workday ? ':work' : ':wd=' + r.weekday); if (r.fromDone) c += ':done'; if (r.until) c += ':until=' + r.until; return c; }
export function repeatFromCell(s) {
  const p = String(s || '').trim().split(':'), m = /^(\w+)$/.test(p[0] || '') && /^\d+$/.test(p[1] || ''); if (!m) return null;
  const r = { freq: p[0], every: +p[1] };
  for (const x of p.slice(2)) { const [k, v] = x.split('='); if (k === 'nth') r.nth = +v; else if (k === 'wd') r.weekday = +v; else if (k === 'work') r.workday = true; else if (k === 'done') r.fromDone = true; else if (k === 'until' && /^\d{4}-\d{2}-\d{2}$/.test(v || '')) r.until = v; }
  return repeatOf({ repeat: r });
}
export function exportCSV(tasks, listName = () => '') {
  const rows = [COLUMNS.join(',')];
  for (const t of tasks.filter((x) => !x.deleted)) rows.push([t.title, listName(t.listId), t.due, t.dueTime, t.priority || 0, t.repeat ? repeatCell(t.repeat) : '', (t.tags || []).join(' '), t.est || '', t.done ? 1 : 0, t.completedOn || '', t.notes, t.link, (t.subtasks || []).map((s) => (s.done ? '[x] ' : '[ ] ') + '> '.repeat(stepDepth(t.subtasks, s)) + s.title).join(' | ')].map(csvCell).join(','));
  return rows.join('\n') + '\n';
}
export const exportJSON = (state, today) => JSON.stringify({ app: 'todo', version: 1, exportedOn: today, lists: state.lists || [], templates: state.templates || [], tasks: (state.tasks || []).filter((t) => !t.deleted) }, null, 1);
export function readJSON(text) {
  let d; try { d = JSON.parse(text); } catch { return { ok: false, message: 'That file is not a To-Do backup.' }; }
  if (!d || d.app !== 'todo' || !Array.isArray(d.tasks)) return { ok: false, message: 'That file is not a To-Do backup.' };
  return { ok: true, lists: Array.isArray(d.lists) ? d.lists : [], templates: Array.isArray(d.templates) ? d.templates : [], tasks: d.tasks.filter((t) => t && t.title).map(normalize), counts: { tasks: d.tasks.length, lists: (d.lists || []).length } };
}
// ---- importing ----
// One reader per product, each with the columns that product writes (Todoist: TYPE, CONTENT, DESCRIPTION, PRIORITY, INDENT, DATE, DURATION...; TickTick backup: a few lines of preamble, then
// Folder Name, List Name, Title, Kind, Tags, Content, Start Date, Due Date, Repeat (an RRULE), Priority 0/1/3/5, Status 0/1/2, Timezone, taskId, parentId; Things (no official file, the usual community export):
// Title, Type, Status, Notes, Project or Area, Tags, When, Deadline; Apple Reminders (a Shortcut or tool export): Title, Notes, URL, Due Date, Priority 1/5/9, Completed, List, Flagged).
// None of these was checked against a real export file from the product (README "Not tested"); a column we do not know is skipped, never guessed, and the sheet shows what was read.
const norm = (x) => String(x == null ? '' : x).trim().toLowerCase().replace(/[\s_]+/g, ' ');
const ALIAS = {
  title: ['title', 'content', 'task', 'name', 'task name', 'summary'], notes: ['notes', 'description', 'note', 'content body'], due: ['due', 'due date', 'deadline', 'date', 'when', 'start date', 'start'],
  list: ['list', 'list name', 'project', 'project or area', 'area', 'folder name'], tags: ['tags', 'labels', 'tag'], priority: ['priority'], done: ['done', 'status', 'completed', 'is completed'],
  repeat: ['repeat', 'recurrence'], time: ['time'], steps: ['steps'], type: ['type', 'kind'], indent: ['indent'], link: ['url', 'link'], tz: ['timezone', 'time zone'], id: ['taskid', 'task id'], parent: ['parentid', 'parent id'],
  duration: ['duration', 'estimate min'], unit: ['duration unit'], flagged: ['flagged'],
};
const idx = (h, key, prefer) => { for (const a of prefer ? [...prefer, ...ALIAS[key]] : ALIAS[key]) { const i = h.indexOf(a); if (i >= 0) return i; } return -1; };
export function headerRow(rows) { for (let i = 0; i < Math.min(rows.length, 8); i++) { const h = rows[i].map(norm); if (rows[i].filter((x) => x.trim()).length >= 2 && (h.includes('title') || h.includes('content') || h.includes('name') || h.includes('task name'))) return i; } return 0; }
export function sniff(rows) {
  const head = (rows[headerRow(rows)] || []).map((x) => norm(x).toUpperCase());
  if (head.includes('TYPE') && head.includes('CONTENT') && head.includes('PRIORITY')) return 'todoist';
  if (head.includes('LIST NAME') && head.includes('TITLE') && (head.includes('IS CHECK LIST') || head.includes('CONTENT') || head.includes('KIND'))) return 'ticktick';
  if (head.includes('TITLE') && head.includes('TYPE') && (head.includes('PROJECT') || head.includes('AREA') || head.includes('PROJECT OR AREA') || head.includes('WHEN'))) return 'things';
  if (head.join(',') === COLUMNS.join(',').toUpperCase().replace(/_/g, ' ')) return 'own';
  if (head.includes('TITLE') && (head.includes('DUE DATE') || head.includes('FLAGGED') || head.includes('URL') || head.includes('LIST'))) return 'reminders';
  return head.includes('TITLE') || head.includes('NAME') || head.includes('TASK NAME') ? 'reminders' : 'unknown';
}
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const p2 = (n) => String(n).padStart(2, '0'), key = (y, m, d) => { if (m < 1 || m > 12 || d < 1 || d > 31) return null; const dt = new Date(Date.UTC(y, m - 1, d)); return dt.getUTCMonth() !== m - 1 ? null : `${y}-${p2(m)}-${p2(d)}`; };
const hm = (h, m, ap) => { h = +h; m = +m || 0; if (ap) { const pm = /p/i.test(ap); h = (h % 12) + (pm ? 12 : 0); } return h > 23 || m > 59 || (h === 0 && m === 0) ? null : `${p2(h)}:${p2(m)}`; };
// the wall-clock date and time of an instant in a zone ("2026-12-18T16:00:00+0000" + "Asia/Kolkata")
function inZone(s, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.exec(s); if (!m || !m[7] || !tz) return null;
  const off = m[7] === 'Z' ? 0 : (m[7][0] === '-' ? -1 : 1) * (+m[7].slice(1, 3) * 60 + +m[7].slice(-2)), ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - off * 60000;
  try { const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)), g = (n) => f.find((x) => x.type === n).value; return { due: `${g('year')}-${g('month')}-${g('day')}`, time: hm(g('hour'), g('minute')) }; } catch { return null; }
}
// a date as the products write it: ISO (with or without a time or an offset), "Dec 18 2026 9:30 AM", "18 Dec 2026", "12/18/2026, 9:30 AM", "18.12.2026". A slash date is month first unless the first number is over 12.
export function dateOf(s, tz) {
  const x = String(s || '').trim(); if (!x) return { due: null, time: null };
  const z = tz && inZone(x, tz); if (z) return z;
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(x); if (m) return { due: key(+m[1], +m[2], +m[3]), time: m[4] != null ? hm(m[4], m[5]) : null };
  const tm = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i.exec(x), time = tm ? hm(tm[1], tm[2], tm[3]) : null, d0 = tm ? x.replace(tm[0], ' ') : x;
  if ((m = /(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/.exec(d0))) { const a = +m[1], b = +m[2]; return { due: a > 12 || /\./.test(m[0]) ? key(+m[3], b, a) : key(+m[3], a, b), time }; }
  if ((m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/i.exec(d0)) && MONTHS[m[2].toLowerCase()]) return { due: key(+m[3], MONTHS[m[2].toLowerCase()], +m[1]), time };
  if ((m = /\b([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i.exec(d0)) && MONTHS[m[1].toLowerCase()]) return { due: key(+m[3], MONTHS[m[1].toLowerCase()], +m[2]), time };
  return { due: null, time: null };
}
// a repeat written as an RRULE (TickTick) or in words (Todoist: "every day", "every 3 days", "every monday", "every weekday", "every other week", "every month")
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export function repeatFrom(s) {
  const x = String(s || '').trim(); if (!x) return null;
  if (/FREQ=/i.test(x)) {
    const g = (k) => (new RegExp('(?:^|;)' + k + '=([^;]+)', 'i').exec(x) || [])[1], f = (g('FREQ') || '').toUpperCase(), n = Math.max(1, +g('INTERVAL') || 1), by = (g('BYDAY') || '').toUpperCase().split(',').filter(Boolean);
    if (f === 'DAILY') return n === 1 ? { freq: 'daily', every: 1 } : { freq: 'days', every: n };
    if (f === 'WEEKLY') return by.length === 5 && !by.includes('SA') && !by.includes('SU') && n === 1 ? { freq: 'weekdays', every: 1 } : { freq: 'weekly', every: n };
    if (f === 'MONTHLY') { const pos = +g('BYSETPOS'), one = /^([+-]?\d)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(by[0] || ''), nth = one && one[1] ? +one[1] : pos;
      if (by.length === 1 && one && (nth === -1 || (nth >= 1 && nth <= 4))) return { freq: 'monthly', every: n, nth, weekday: RR.indexOf(one[2]) };
      if (by.length === 5 && (pos === -1 || (pos >= 1 && pos <= 4)) && !by.includes('SA') && !by.includes('SU')) return { freq: 'monthly', every: n, nth: pos, workday: true };
      return { freq: 'monthly', every: n }; }
    if (f === 'YEARLY') return { freq: 'yearly', every: n };
    return null;
  }
  const done = /^every!/i.test(x), r = wordsRule(x.toLowerCase().replace(/^every!\s*/, 'every '));
  return r && done ? { ...r, fromDone: true } : r;
}
const RR = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], ORD = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, last: -1 };
function wordsRule(w) {
  const o = /^every\s+(first|1st|second|2nd|third|3rd|fourth|4th|last)\s+(sun|mon|tue|wed|thu|fri|sat|weekday|workday)/.exec(w);   // Todoist: "every 3rd friday" is that day of each month
  if (o) return o[2] === 'weekday' || o[2] === 'workday' ? { freq: 'monthly', every: 1, nth: ORD[o[1]], workday: true } : { freq: 'monthly', every: 1, nth: ORD[o[1]], weekday: DAYS.findIndex((d) => d.startsWith(o[2])) };
  const m = /^every\s+(?:(other|second)\s+|(\d+)\s*)?(day|days|week|weeks|month|months|year|years|weekday|weekdays|workday|workdays)\b/.exec(w);
  if (m) { const n = m[1] ? 2 : +m[2] || 1, u = m[3].replace(/s$/, ''); return u === 'day' ? (n === 1 ? { freq: 'daily', every: 1 } : { freq: 'days', every: n }) : u === 'week' ? { freq: 'weekly', every: n } : u === 'month' ? { freq: 'monthly', every: n } : u === 'year' ? { freq: 'yearly', every: n } : { freq: 'weekdays', every: 1 }; }
  if (/^every\s+(?:other\s+)?(mon|tue|wed|thu|fri|sat|sun)/.test(w)) return { freq: 'weekly', every: /other/.test(w) ? 2 : 1 };
  if (DAYS.some((d) => w.startsWith('every ' + d))) return { freq: 'weekly', every: 1 };
  return null;
}
const PRI = { todoist: { 1: 3, 2: 2, 3: 1, 4: 0 }, ticktick: { 5: 3, 3: 2, 1: 1, 0: 0 }, reminders: { 1: 3, 5: 2, 9: 1, 0: 0 }, things: {}, own: {} };
const truthy = (v) => /^(1|true|yes|done|completed|complete|checked|2|x)$/i.test(String(v || '').trim());
const isDoneStatus = (fmt, v) => { const s = norm(v); return fmt === 'things' ? s === 'completed' || s === 'canceled' || s === 'cancelled' : fmt === 'ticktick' ? s === '1' || s === '2' : truthy(v); };
export const FORMATS = { todoist: 'Todoist', ticktick: 'TickTick', things: 'Things', reminders: 'Apple Reminders', own: BRAND.name };
export function importCSV(text, o = {}) {
  const rows = parseCSV(text), h0 = headerRow(rows); if (rows.length < h0 + 2) return { ok: false, message: 'There is nothing to import in that file.' };
  const fmt = o.format || sniff(rows); if (fmt === 'unknown') return { ok: false, message: 'This file has no Title column, so nothing was imported.' };
  const head = rows[h0].map(norm), c = Object.fromEntries(Object.keys(ALIAS).map((k) => [k, idx(head, k, k === 'due' && fmt === 'things' ? ['deadline', 'when'] : k === 'due' && fmt === 'ticktick' ? ['due date'] : k === 'done' && fmt !== 'reminders' ? ['status'] : null)]));
  const out = [], byId = new Map(); let skipped = 0, sections = 0, lastTop = null;
  for (const r of rows.slice(h0 + 1)) {
    const get = (k) => (c[k] >= 0 ? (r[c[k]] || '').trim() : ''), type = norm(get('type'));
    if (fmt === 'todoist' && type && type !== 'task') { if (type === 'section') sections++; else skipped++; continue; }
    if (fmt === 'things' && type && !/^(to ?-?do|task)$/.test(type)) { skipped++; continue; }
    if (fmt === 'ticktick' && type === 'note') { skipped++; continue; }
    const title = get('title'); if (!title) { skipped++; continue; }
    const dt = dateOf(get('due'), fmt === 'ticktick' ? get('tz') : null), tm = get('time') && !dt.time ? hm(...(/(\d{1,2}):(\d{2})/.exec(get('time')) || []).slice(1, 3)) : null, pr = Number(get('priority')), map = PRI[fmt] || {};
    const dur = Number(get('duration')), unit = norm(get('unit')), est = dur > 0 ? Math.round(dur * (unit.startsWith('hour') ? 60 : unit.startsWith('day') ? 480 : 1)) : 0;
    let priority = Number.isFinite(pr) ? (map[pr] != null ? map[pr] : Math.max(0, Math.min(3, pr))) : 0; if (fmt === 'reminders' && /^(1|true|yes)$/i.test(get('flagged')) && priority < 2) priority = 2;
    const t = { title: title.slice(0, 200), notes: get('notes').slice(0, 4000), due: dt.due, dueTime: dt.time || tm || null, priority, tags: get('tags').split(/[\s,;]+/).map((x) => x.replace(/^[#@]/, '')).filter(Boolean), done: isDoneStatus(fmt, get('done')), listName: get('list') || o.listName || null };
    if (est) t.est = Math.min(1440, est); if (get('link')) t.link = get('link').slice(0, 500);
    const rep = fmt === 'own' ? repeatFromCell(get('repeat')) : repeatFrom(get('repeat') || (fmt === 'todoist' ? get('due') : ''));
    if (rep) t.repeat = rep;
    if (fmt === 'own') { const sub = get('steps'); if (sub) { const at = []; t.subtasks = sub.split(' | ').map((x, i) => { const body = x.replace(/^\[[ x]\]\s*/, ''), d = Math.min(STEP_DEPTH - 1, (/^(?:>\s)*/.exec(body)[0].match(/>/g) || []).length), st = { id: 'i' + i, title: body.replace(/^(?:>\s)*/, ''), done: /^\[x\]/.test(x) };
      if (d && at[d - 1]) st.parent = at[d - 1]; at[d] = st.id; at.length = d + 1; return st; }); } }
    // a sub-task: Todoist INDENT 2+, TickTick parentId
    const parent = fmt === 'ticktick' && get('parent') ? byId.get(get('parent')) : fmt === 'todoist' && +get('indent') > 1 ? lastTop : null;
    if (parent) { const subs = (parent.subtasks = parent.subtasks || []), st = { id: 'i' + subs.length, title: t.title, done: t.done }, ind = fmt === 'todoist' ? +get('indent') : 2;
      if (ind > 2) { const mum = [...subs].reverse().find((x) => (x._ind || 2) === Math.min(ind, STEP_DEPTH + 1) - 1); if (mum) st.parent = mum.id; }   // Todoist INDENT 3, 4: a step inside a step
      Object.defineProperty(st, '_ind', { value: st.parent ? Math.min(ind, STEP_DEPTH + 1) : 2, enumerable: false }); subs.push(st); continue; }
    if (fmt === 'ticktick' && get('id')) byId.set(get('id'), t); if (!(+get('indent') > 1)) lastTop = t; out.push(t);
  }
  return { ok: true, format: fmt, label: FORMATS[fmt] || fmt, tasks: out, skipped, sections, lists: [...new Set(out.map((t) => t.listName).filter(Boolean))] };
}
export { toMin };
