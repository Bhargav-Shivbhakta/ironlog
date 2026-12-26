// CSV: export of the history tables (same columns, order, escaping and file name as the live app) and import (own export, Strong, Hevy).
import { dayName } from './checkin.js';
import { dailyRows, liftRows, cardioRows } from './histview.js';
import { kcalForEntry } from './cardio.js';
import { effortLabel } from './history.js';
import { neutral } from '../../core/text/csv.js';

// Quotes cells with , " or line breaks; a text cell that starts like a formula (= + - @, a tab or a CR, after spaces or quotes) gets a
// leading ' so a spreadsheet does not run it (core/text/csv.js, review L2). Numbers stay numbers.
export function csvCell(v) {
  if (v == null) return '';
  const s = neutral(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const toCsv = (header, rows) => '﻿' + [header].concat(rows).map((r) => r.map(csvCell).join(',')).join('\r\n');

export const HEADERS = {
  daily: ['date', 'day', 'weight_kg', 'waist_cm', 'steps', 'sleep_h', 'water_l', 'energy', 'hunger', 'notes'],
  lift: ['date', 'day', 'mode', 'exercise', 'set', 'weight', 'unit', 'reps', 'effort', 'session_min'],
  cardio: ['date', 'machine', 'duration_min', 'speed_mph', 'incline_pct', 'distance_mi', 'elevation_ft', 'avg_hr', 'avg_pace', 'effort', 'kcal_gross', 'kcal_active', 'notes'],
};
// data: {daily, lift, cardio} documents; f: filters (histview.defaultFilters); ctx: {unitFor(exId), startWeight}
export function exportRows(table, data, f, ctx = {}) {
  const unitFor = ctx.unitFor || (() => 'kg');
  if (table === 'daily') return dailyRows(data, f).map((r) => { const d = r.doc.data; return [r.date, d.day || dayName(r.date), d.weight, d.waist, d.steps, d.sleep, d.water, d.energy, d.hunger, d.notes || '']; });
  if (table === 'lift') {
    const rows = [];
    for (const r of liftRows(data, f)) {
      const w = r.w, mins = w.sessionDurationSec ? Math.round(w.sessionDurationSec / 60) : '';
      for (const e of w.exercises) (e.sets || []).forEach((s, i) => rows.push([r.date, w.day, w.mode === 'period' ? 'period' : 'regular', e.name, i + 1, s.weight, unitFor(e.id) === 'kg' ? 'kg' : 'lb', s.reps, s.effort, mins]));
    }
    return rows;
  }
  return cardioRows(data, f).map((r) => { const e = r.e, k = kcalForEntry(e, ctx.startWeight); return [r.date, e.machine, e.duration, e.speed, e.incline, e.distance || '', e.elevation || '', e.avgHr || '', e.avgPace || '', e.effort ? effortLabel(e.effort) : '', k ? k.gross : '', k ? k.active : '', e.notes || '']; });
}
// Returns null when there is nothing to export ("Nothing to export with the current filters."), else {csv, filename, count}.
export function exportCsv(table, data, f, ctx = {}) {
  const rows = exportRows(table, data, f, ctx);
  if (!rows.length) return null;
  const range = f.from || f.to ? '-' + (f.from || 'start') + '_to_' + (f.to || 'now') : '';
  return { csv: toCsv(HEADERS[table], rows), count: rows.length, filename: 'gym-' + ctx.profileId + '-' + { daily: 'daily', lift: 'workouts', cardio: 'cardio' }[table] + range + '-' + ctx.today + '.csv' };
}

// ---- import (new; the live app has none) ----
// Parse CSV text (BOM, quotes, CRLF or LF). Returns rows of strings. A leading ' added against formulas is removed.
export function parseCsv(text) {
  const src = text.replace(/^﻿/, ''), rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== '')).map((r) => r.map((x) => (/^'[=+\-@]/.test(x) ? x.slice(1) : x)));
}
const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; };
const dateOf = (v) => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? m[0] : null; };
const LB = 0.45359237;
// Detect the format from the header row: 'own' (this app's workouts export), 'strong', 'hevy' or null.
export function detectFormat(header) {
  const h = header.map((x) => x.trim().toLowerCase());
  if (h.includes('exercise') && h.includes('session_min') && h.includes('unit')) return 'own';
  if (h.includes('exercise name') && h.includes('set order')) return 'strong';
  if (h.includes('exercise_title') && h.includes('set_index')) return 'hevy';
  return null;
}
// Rows -> workout records {date, day, mode, exercises:[{name, sets:[{weight, reps, type?, rpe?, effort?}]}], sessionDurationSec?} grouped by date + workout name.
// Weights come in as the file's unit (own: its unit column, converted to kg when lb; Strong: kg; Hevy: weight_kg). Unrecognised files return {error}.
export function importWorkouts(text) {
  const rows = parseCsv(text); if (rows.length < 2) return { error: 'empty' };
  const fmt = detectFormat(rows[0]); if (!fmt) return { error: 'unknown format' };
  const idx = (name) => rows[0].findIndex((x) => x.trim().toLowerCase() === name), col = (r, name) => r[idx(name)];
  const groups = new Map();
  for (const r of rows.slice(1)) {
    let date, day, name, set;
    if (fmt === 'own') { date = dateOf(col(r, 'date')); day = col(r, 'day'); name = col(r, 'exercise'); const kg = col(r, 'unit') === 'lb' ? LB : 1, w = num(col(r, 'weight')); set = { weight: w == null ? null : Math.round(w * kg * 100) / 100, reps: num(col(r, 'reps')), effort: num(col(r, 'effort')) ?? undefined }; if (set.effort === undefined) delete set.effort; }
    else if (fmt === 'strong') { date = dateOf(col(r, 'date')); day = col(r, 'workout name'); name = col(r, 'exercise name'); set = { weight: num(col(r, 'weight')), reps: num(col(r, 'reps')) }; const rpe = num(col(r, 'rpe')); if (rpe != null) set.rpe = rpe; if (/^[a-z]/i.test(col(r, 'set order') || '')) set.type = /^w/i.test(col(r, 'set order')) ? 'warmup' : /^d/i.test(col(r, 'set order')) ? 'drop' : /^f/i.test(col(r, 'set order')) ? 'failure' : 'working'; }
    else { date = dateOf(col(r, 'start_time')); day = col(r, 'title'); name = col(r, 'exercise_title'); set = { weight: num(col(r, 'weight_kg')), reps: num(col(r, 'reps')) }; const rpe = num(col(r, 'rpe')); if (rpe != null) set.rpe = rpe; const t = (col(r, 'set_type') || '').toLowerCase(); if (['warmup', 'dropset', 'failure'].includes(t)) set.type = t === 'dropset' ? 'drop' : t; }
    if (!date || !name) continue;
    const key = date + '|' + (day || ''); if (!groups.has(key)) groups.set(key, { date, day: day || '', mode: 'regular', exercises: [], byName: new Map() });
    const g = groups.get(key); let ex = g.byName.get(name.trim().toLowerCase());
    if (!ex) { ex = { id: 'import-' + g.exercises.length, name: name.trim(), sets: [] }; g.byName.set(name.trim().toLowerCase(), ex); g.exercises.push(ex); }
    ex.sets.push(set);
  }
  const records = [...groups.values()].map(({ byName, ...w }) => w).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { format: fmt, records };
}
