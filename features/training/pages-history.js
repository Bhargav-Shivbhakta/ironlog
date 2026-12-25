// History (TRN-190 to 203): workouts, check-ins and cardio by week; dates, day, workout, search, sort and jump; open, edit, delete one,
// many or a whole week; Recently deleted. Every change has Undo. Rows and writes come from engines/training (histview, history-edit).
import { dailyRows, liftRows, cardioRows, groupByWeek, isWeekOpen, liftFilterOptions, defaultFilters, histLiftView } from '../../engines/training/histview.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { dayName } from '../../engines/training/checkin.js';
import { effortName } from './model-view.js';
import { ic, esc, seg, button, iconButton, section, empty, select, field, niceDate, weekLabel, plural, num } from './pages-lib.js';

const TABLES = [['lift', 'Workouts'], ['daily', 'Check-ins'], ['cardio', 'Cardio']];
const NOUN = { lift: ['workout', 'workouts'], daily: ['check-in', 'check-ins'], cardio: ['cardio session', 'cardio sessions'] };
const state = (ctx) => ctx.S.h || (ctx.S.h = { table: 'lift', f: defaultFilters(), weeks: {}, open: new Set(), select: false, sel: new Set(), filters: false, jump: '' });

export async function load(ctx, view) {
  if (view === 'trash') return { trash: await ctx.engine.history.trash() };
  const [data, units] = await Promise.all([ctx.engine.history.load(), ctx.engine.units.all()]);
  return { data, units };
}
export function rowsFor(table, data, f) { return table === 'daily' ? dailyRows(data, f) : table === 'lift' ? liftRows(data, f) : cardioRows(data, f); }

const setsOf = (w) => (w.exercises || []).reduce((s, e) => s + (e.sets || []).length, 0);
export function summary(table, r) {
  if (table === 'lift') { const w = r.w, min = w.sessionDurationSec ? Math.round(w.sessionDurationSec / 60) : 0; return { title: (w.day || 'Workout') + (w.mode === 'period' ? ' · Period' : ''), sub: [min ? min + ' min' : '', plural((w.exercises || []).length, 'exercise'), plural(setsOf(w), 'set')].filter(Boolean).join(' · ') }; }
  if (table === 'daily') { const d = r.doc.data; return { title: d.day || dayName(r.date), sub: [d.weight ? num(d.weight) + ' kg' : '', d.sleep != null ? d.sleep + ' h sleep' : '', d.steps ? num(d.steps) + ' steps' : ''].filter(Boolean).join(' · ') || 'No numbers' }; }
  const e = r.e; return { title: e.machine || 'Cardio', sub: [e.duration ? e.duration + ' min' : '', e.distance ? num(e.distance) + ' mi' : '', e.avgHr ? e.avgHr + ' bpm' : ''].filter(Boolean).join(' · ') };
}
const pairs = (list) => `<dl class="tr-dl">${list.filter(([, v]) => v !== '' && v != null).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
function detail(table, r, units) {
  if (table === 'lift') return `<ul class="tr-ex">${(r.w.exercises || []).map((e) => `<li><b>${esc(e.name)}</b><span>${(e.sets || []).map((s) => esc(num(s.weight || 0) + ' ' + (units[e.id] || 'kg') + ' × ' + (s.reps ?? 0) + (effortName(s.effort) ? ' ' + effortName(s.effort).toLowerCase() : ''))).join(' · ')}</span></li>`).join('')}</ul>`;
  if (table === 'daily') { const d = r.doc.data; return pairs([['Weight', d.weight && d.weight + ' kg'], ['Waist', d.waist && d.waist + ' cm'], ['Sleep', d.sleep != null ? d.sleep + ' h' : ''], ['Energy', d.energy], ['Soreness', d.knee], ['Hunger', d.hunger], ['Steps', d.steps && num(d.steps)], ['Water', d.water ? d.water + ' L' : ''], ['Period', d.period ? 'Yes' : ''], ['Notes', d.notes]]); }
  const e = r.e; return pairs([['Duration', e.duration && e.duration + ' min'], ['Speed', e.speed && e.speed + ' mph'], ['Incline', e.incline && e.incline + ' %'], ['Distance', e.distance && e.distance + ' mi'], ['Elevation', e.elevation && e.elevation + ' ft'], ['Active kcal', e.activeCal], ['Total kcal', e.totalCal], ['Heart rate', e.avgHr && e.avgHr + ' bpm'], ['Pace', e.avgPace], ['Effort', e.effort], ['Splits', (e.segments || []).length > 1 ? e.segments.map((s) => s.duration + ' min at ' + s.speed).join(', ') : ''], ['Notes', e.notes]]);
}
function row(ctx, H, table, r, units) {
  const s = summary(table, r), open = H.open.has(table + r.rowId), name = s.title + ' on ' + niceDate(r.date, ctx.today), id = esc(r.rowId);
  const lead = H.select ? `<button type="button" class="tick" data-act="tp.pick|${id}" aria-pressed="${H.sel.has(r.rowId)}" aria-label="Select ${esc(name)}"><span>${ic('check')}</span></button>` : '';
  return `<li class="tr-row" data-date="${r.date}"><div class="row">${lead}<button type="button" class="tr-open" data-act="tp.${H.select ? 'pick' : 'open'}|${id}" aria-expanded="${open}"><span class="row-text"><span class="row-title">${esc(niceDate(r.date, ctx.today))}</span><span class="row-sub">${esc(s.title)}${s.sub ? ' · ' + esc(s.sub) : ''}</span></span>${ic(open ? 'chevron-up' : 'chevron-down', 'icon--s')}</button>` +
    (H.select ? '' : iconButton('edit|' + id, 'pencil', (H.edit === table + r.rowId ? 'Stop editing ' : 'Edit ') + name, H.edit === table + r.rowId ? ' aria-pressed="true"' : '') + iconButton('del|' + id, 'trash-2', 'Delete ' + name)) + '</div>' +
    (H.edit === table + r.rowId ? inlineEdit(table, r, units) : open ? `<div class="tr-detail">${detail(table, r, units)}${button('edit|' + id, 'Edit', 'btn--neutral', 'pencil')}</div>` : '') + '</li>';
}
function list(ctx, D) {
  const H = state(ctx), rows = rowsFor(H.table, D.data, H.f), groups = groupByWeek(rows);
  const all = rowsFor(H.table, D.data, defaultFilters()).length;
  if (!rows.length) return empty(all ? 'Nothing matches.' : 'No ' + NOUN[H.table][1] + ' yet.');
  return groups.map((g, i) => {
    const o = isWeekOpen(H.weeks, H.f, g.key, i);
    return `<div class="tr-week"><div class="tr-weekhead"><button type="button" class="tr-fold" data-act="tp.week|${g.key}" aria-expanded="${o}">${ic(o ? 'chevron-down' : 'chevron-right', 'icon--s')}<b>${esc(weekLabel(g.key, ctx.today))}</b><span>${plural(g.rows.length, NOUN[H.table][0], NOUN[H.table][1])}</span></button>` +
      (o && !H.select ? button('weekdel|' + g.key, 'Delete week', 'btn--plain btn--s') : '') + '</div>' + (o ? `<ul class="list">${g.rows.map((r) => row(ctx, H, H.table, r, D.units)).join('')}</ul>` : '') + '</div>';
  }).join('');
}
const filterCount = (f) => [f.from, f.to, f.day !== 'all', f.workout !== 'all', f.sort === 'asc'].filter(Boolean).length;
function filters(ctx, D) {
  const H = state(ctx), f = H.f;
  const opts = liftFilterOptions(D.data.lift.map((d) => histLiftView(d.data)), f); f.day = opts.day; f.workout = opts.workout;
  return `<div class="card tr-filters"><div class="tr-grid2">${field('tr-from', 'From', f.from, 'type="date" data-tpc="from"')}${field('tr-to', 'To', f.to, 'type="date" data-tpc="to"')}</div>` +
    (H.table === 'lift' ? `<div class="tr-grid2">${select('tr-day', 'Day', 'day', [['all', 'All days'], ...opts.days.map((d) => [d, d])], f.day)}${select('tr-wo', 'Exercise', 'workout', [['all', 'All exercises'], ...opts.workouts.map((d) => [d, d])], f.workout)}</div>` : '') +
    seg('sort', [['desc', 'Newest first'], ['asc', 'Oldest first']], f.sort, 'Sort') +
    `<div class="tr-jump">${field('tr-jump', 'Jump to date', H.jump, 'type="date" data-tpc="jump" data-tpe="jump"')}${button('jump', 'Go', 'btn--neutral')}</div>` +
    `<div class="tr-actions">${button('clear', 'Clear filters', 'btn--neutral', 'x')}${button('csv', 'Export CSV', 'btn--neutral', 'download')}</div></div>`;
}
const trashText = (it) => {
  const d = it.data, date = d.date || String(it.docId).split(':')[0];
  if (it.table === 'lift') return ['Workout', date, (d.day || '') + ' · ' + plural((d.exercises || []).length, 'exercise') + ', ' + plural(setsOf(d), 'set')];
  if (it.table === 'daily') return ['Check-in', date, d.weight ? num(d.weight) + ' kg' : ''];
  const e = it.cardioEntry || {}; return ['Cardio', date, (e.machine || '') + (e.duration ? ' · ' + e.duration + ' min' : '')];
};
function trash(ctx, D) {
  const rows = D.trash;
  if (!rows.length) return section('Recently deleted', empty('Nothing deleted in the last 30 days.'));
  return section('Recently deleted', `<ul class="list">${rows.map((t) => { const [kind, date, more] = trashText(t.item), name = kind + ', ' + niceDate(date, ctx.today);
    return `<li class="row tr-gone"><span class="row-text"><span class="row-title">${esc(name)}</span><span class="row-sub">${esc(more)}${more ? ' · ' : ''}deleted ${esc(t.ago)}</span></span>${button('restore|' + esc(t.id), 'Restore', 'btn--neutral btn--s', 'undo-2')}${iconButton('purge|' + esc(t.id), 'x', 'Delete ' + name + ' for good')}</li>`; }).join('')}</ul>${button('purgeall', 'Delete all for good', 'btn--plain', 'trash-2')}`, 'Kept 30 days');
}

export function render(ctx, D, view) {
  if (!D) return '';
  if (view === 'trash') return `<div class="tr-actions">${button('page|history', 'Back to history', 'btn--plain', 'arrow-left')}</div>` + trash(ctx, D);
  const H = state(ctx), n = filterCount(H.f);
  return seg('table', TABLES, H.table, 'What to show') +
    `<div class="tr-tools"><div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="tr-q" type="search" placeholder="Search" aria-label="Search history" value="${esc(H.f.search)}" data-tpi="search"></div>` +
    `<button type="button" class="btn btn--neutral" data-act="tp.filters" aria-expanded="${H.filters}">${ic('list-filter')}<span>Filters${n ? ' · ' + n : ''}</span></button></div>` +
    (H.filters ? filters(ctx, D) : '') +
    `<div class="tr-actions">${H.select ? button('delsel', 'Delete selected' + (H.sel.size ? ' (' + H.sel.size + ')' : ''), 'btn--danger', 'trash-2', H.sel.size ? '' : ' disabled') + button('select', 'Cancel', 'btn--neutral') : button('select', 'Select', 'btn--neutral', 'square-check-big') + button('page|trash', 'Recently deleted', 'btn--plain', 'trash-2')}</div>` +
    `<div class="tr-list">${list(ctx, D)}</div>`;
}
const redrawList = (ctx) => { const el = ctx.body.querySelector('.tr-list'); if (el) el.innerHTML = list(ctx, ctx.data); };

const done = async (ctx, res, message) => {
  if (!res) return ctx.say('Nothing to change', null, 'error');
  const H = state(ctx); H.sel.clear(); H.select = false;
  await ctx.changed(); ctx.say(message || res.toast, () => ctx.engine.history.undo());
};
const rowOf = (ctx, id) => { const H = state(ctx); return rowsFor(H.table, ctx.data.data, defaultFilters()).find((r) => r.rowId === id); };

export const acts = {
  table: (ctx, v) => { const H = state(ctx); H.table = v; H.sel.clear(); H.select = false; ctx.redraw(); },
  sort: (ctx, v) => { state(ctx).f.sort = v; ctx.redraw(); },
  filters: (ctx) => { const H = state(ctx); H.filters = !H.filters; ctx.redraw(); },
  clear: (ctx) => { const H = state(ctx), q = H.f.search; H.f = { ...defaultFilters(), search: q }; H.jump = ''; H.weeks = {}; ctx.redraw(); },
  open: (ctx, id) => { const H = state(ctx), k = H.table + id; H.open.has(k) ? H.open.delete(k) : H.open.add(k); redrawList(ctx); },
  week: (ctx, k) => { const H = state(ctx), groups = groupByWeek(rowsFor(H.table, ctx.data.data, H.f)); H.weeks[k] = !isWeekOpen(H.weeks, H.f, k, groups.findIndex((g) => g.key === k)); redrawList(ctx); },
  jump: (ctx) => {
    const H = state(ctx); if (!H.jump) return ctx.say('Pick a date first', null, 'error');
    const rows = rowsFor(H.table, ctx.data.data, H.f); if (!rows.length) return ctx.say('Nothing to jump to', null, 'error');
    const t = Date.parse(H.jump), best = rows.reduce((a, r) => (Math.abs(Date.parse(r.date) - t) < Math.abs(Date.parse(a.date) - t) ? r : a));
    const wk = addDays(best.date, -((weekday(best.date) + 6) % 7)); H.weeks[wk] = true; redrawList(ctx);
    const el = ctx.body.querySelector(`.tr-row[data-date="${best.date}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('is-found'); el.querySelector('.tr-open').focus({ preventScroll: true }); }
    ctx.say(best.date === H.jump ? 'Showing ' + niceDate(best.date, ctx.today) : 'Nearest is ' + niceDate(best.date, ctx.today));
  },
  select: (ctx) => { const H = state(ctx); H.select = !H.select; H.sel.clear(); ctx.redraw(); },
  pick: (ctx, id) => { const H = state(ctx); H.sel.has(id) ? H.sel.delete(id) : H.sel.add(id); ctx.redraw(); },
  del: async (ctx, id) => done(ctx, await ctx.engine.history.deleteRows(state(ctx).table, [id], state(ctx).f)),
  delsel: async (ctx) => {
    const H = state(ctx), ids = [...H.sel]; if (!ids.length) return;
    const what = plural(ids.length, NOUN[H.table][0], NOUN[H.table][1]);
    if (await ctx.confirm('Delete ' + what + '?', 'You can undo it, or restore from Recently deleted.', 'Delete')) await done(ctx, await ctx.engine.history.deleteRows(H.table, ids, H.f), what + ' deleted');
  },
  weekdel: async (ctx, wk) => {
    const data = ctx.data.data, inWeek = (r) => r.date >= wk && r.date <= addDays(wk, 6);
    const counts = TABLES.map(([t]) => [t, rowsFor(t, data, defaultFilters()).filter(inWeek).length]).filter(([, n]) => n).map(([t, n]) => plural(n, NOUN[t][0], NOUN[t][1]));
    if (await ctx.confirm('Delete the week of ' + weekLabel(wk, ctx.today) + '?', counts.join(', ') + '. You can undo it.', 'Delete week')) await done(ctx, await ctx.engine.history.deleteWeek(wk), 'Week deleted');
  },
  restore: async (ctx, id) => {
    const it = ctx.data.trash.find((t) => t.id === id); if (!it) return;
    await ctx.engine.history.restore(id); await ctx.changed();
    ctx.say('Restored', () => ctx.m.store.softDelete({ kind: it.item.kind, id: it.item.rid }));
  },
  purge: async (ctx, id) => { if (await ctx.confirm('Delete for good?', 'This cannot be undone.', 'Delete for good')) { await ctx.engine.history.purge(id); await ctx.changed(); ctx.say('Deleted for good'); } },
  purgeall: async (ctx) => { if (await ctx.confirm('Delete everything here for good?', 'This cannot be undone.', 'Delete all')) { await ctx.engine.history.purgeAll(); await ctx.changed(); ctx.say('Recently deleted is empty'); } },
  csv: async (ctx) => {
    const H = state(ctx), out = await ctx.engine.history.exportCsv(H.table, H.f); if (!out) return ctx.say('Nothing to export with these filters', null, 'error');
    const { download } = await import('./pages-backup.js'); download(out.csv, out.filename, 'text/csv'); ctx.say(plural(out.count, 'row') + ' saved');
  },
  edit: (ctx, id) => { const H = state(ctx), k = H.table + id; H.edit = H.edit === k ? null : k; if (H.edit) H.open.add(k); redrawList(ctx); if (H.edit) setTimeout(() => { const f = ctx.body && ctx.body.querySelector('[data-edit] input'); if (f) f.focus(); }, 0); },
  eset: async (ctx, what, el) => { const root = el.closest('[data-edit]'); if (!root) return; editSet(root, el, what); await saveEdit(ctx, root); },
};
export function input(ctx, k, el) { if (k === 'search') { state(ctx).f.search = el.value.trim().toLowerCase(); redrawList(ctx); } }
export function change(ctx, k, el) {
  if (k === 'edit') { const root = el.closest('[data-edit]'); if (root) saveEdit(ctx, root); return; }
  const H = state(ctx);
  if (k === 'jump') { H.jump = el.value; return; }
  H.f[k] = el.value; if (k === 'from' || k === 'to') H.weeks = {}; ctx.redraw();
}

// ---- edit one record (TRN-197), in place: each change is saved at once, with Undo (LAUNCH A8; the A2 proposal) ----
// The same fields serve the History page (inside the row) and the laptop History inspector (laptop.js): editBody draws them, readEdit reads them, saveEdit saves.
const inp = (id, label, v, mode = 'decimal') => field('te-' + id, label, v, `inputmode="${mode}" data-f="${id}" data-tpc="edit"`);
const setRow = (ei, i, w, r, unit) => `<div class="tr-set" data-set="${i}"><span class="n">${i + 1}</span><input class="input" id="te-w-${ei}-${i}" inputmode="decimal" autocomplete="off" data-w data-tpc="edit" value="${esc(w ?? '')}" aria-label="Weight in ${unit}, set ${i + 1}"><input class="input" id="te-r-${ei}-${i}" inputmode="numeric" autocomplete="off" data-r data-tpc="edit" value="${esc(r ?? '')}" aria-label="Reps, set ${i + 1}"><button type="button" class="icon-btn" data-act="tp.eset|rm" data-tl="eset|rm" aria-label="Remove set ${i + 1}">${ic('trash-2', 'icon--s')}</button></div>`;
export function editBody(table, r, units) {
  if (table === 'lift') return (r.w.exercises || []).map((e, ei) => { const u = units[e.id] || 'kg'; return `<fieldset class="tr-exedit" data-ex="${ei}" data-unit="${u}"><legend>${esc(e.name)}</legend><div class="tr-set tr-sethead" aria-hidden="true"><span class="n">Set</span><span>${u}</span><span>Reps</span><span></span></div>${(e.sets || []).map((s, i) => setRow(ei, i, s.weight, s.reps, u)).join('')}<button type="button" class="btn btn--neutral btn--s" data-act="tp.eset|add" data-tl="eset|add" data-n="${(e.sets || []).length}" id="te-add-${ei}">${ic('plus', 'icon--s')}<span>Add set</span></button></fieldset>`; }).join('');
  if (table === 'daily') { const d = r.doc.data; return `<div class="tr-grid2">${inp('weight', 'Weight (kg)', d.weight)}${inp('waist', 'Waist (cm)', d.waist)}${inp('steps', 'Steps', d.steps, 'numeric')}${inp('sleep', 'Sleep (h)', d.sleep)}${inp('water', 'Water (L)', d.water)}</div>${field('te-notes', 'Notes', d.notes, 'data-f="notes" data-tpc="edit"')}`; }
  const e = r.e; return `${field('te-machine', 'Machine', e.machine, 'data-f="machine" data-tpc="edit"')}<div class="tr-grid2">${inp('duration', 'Minutes', e.duration)}${inp('speed', 'Speed (mph)', e.speed)}${inp('incline', 'Incline (%)', e.incline)}${inp('distance', 'Distance (mi)', e.distance)}${inp('elevation', 'Elevation (ft)', e.elevation)}${inp('activeCal', 'Active kcal', e.activeCal)}${inp('totalCal', 'Total kcal', e.totalCal)}${inp('avgHr', 'Heart rate', e.avgHr)}${inp('avgPace', 'Pace', e.avgPace, 'text')}${inp('effort', 'Effort', e.effort, 'text')}</div>${field('te-notes', 'Notes', e.notes, 'data-f="notes" data-tpc="edit"')}`;
}
// the fields in place, with a Done that closes them; root carries the record: data-edit="<table>|<rowId>"
export const inlineEdit = (table, r, units, done = 'tp.edit|' + esc(r.rowId)) => `<div class="tr-detail tr-inline" data-edit="${table}|${esc(r.rowId)}">${editBody(table, r, units)}<div class="tr-inline-foot">${done.startsWith('tp.') ? `<button type="button" class="btn btn--neutral btn--s" data-act="${done}">Done</button>` : `<button type="button" class="btn btn--neutral btn--s" data-tl="${done}">Done</button>`}</div></div>`;
export function readEdit(table, root) {
  if (table === 'lift') return [...root.querySelectorAll('[data-ex]')].map((x) => [...x.querySelectorAll('.tr-set[data-set]')].map((s) => ({ set: +s.dataset.set, w: s.querySelector('[data-w]').value.replace(',', '.'), r: s.querySelector('[data-r]').value })));
  return Object.fromEntries([...root.querySelectorAll('[data-f]')].map((x) => [x.dataset.f, x.value]));
}
// save what the fields say now; ctx: {engine, say, changed}; a wrong value is said and nothing is saved
export async function saveEdit(ctx, root) {
  const [table, id] = root.dataset.edit.split('|'), hist = ctx.engine.history, v = readEdit(table, root);
  const res = table === 'lift' ? await hist.editLift(id, v) : table === 'daily' ? await hist.editDaily(id, v) : await hist.editCardio(id, v);
  if (typeof res === 'string') return ctx.say(res, null, 'error');
  if (!res) return null;
  await ctx.changed(); ctx.say(res.toast, () => ctx.engine.history.undo());
  return res;
}
// add or remove a set row in the fields, then save (a new row copies the last one)
export function editSet(root, el, what) {
  const fs = el.closest('fieldset'); if (!fs) return;
  if (what === 'rm') { el.closest('.tr-set').remove(); return; }
  const prev = [...fs.querySelectorAll('.tr-set[data-set]')].pop(), n = +el.dataset.n; el.dataset.n = n + 1;      // a new set: an index past the stored ones
  el.insertAdjacentHTML('beforebegin', setRow(+fs.dataset.ex, n, prev && prev.querySelector('[data-w]').value, prev && prev.querySelector('[data-r]').value, fs.dataset.unit));
}
