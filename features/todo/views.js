// The To-Do widget bodies (S, M, L, Wide, Tall), taken from design/widgets/todo.html and wired to the engine through the view model.
// Order and grouping come from the engine (golden-tested against the live app); this file only draws.
import { ic, esc, av, xr, empty } from './html.js';
import { dLabel, dShort, VIEWN, fmt } from './model.js';
import { timeShort } from '../../engines/todo/dates.js';
// the parser's chip says "6:00 PM"; show it in the person's own time format
const chipText = (s) => String(s).replace(/\b(\d{1,2}):(\d{2}) ([AP])M\b/g, (_, h, m, ap) => timeShort(String((+h % 12) + (ap === 'P' ? 12 : 0)).padStart(2, '0') + ':' + m));

const R = (V, list) => list.map((t) => V.row.get(t.id)).filter(Boolean);
const fOf = (V, size) => V.ui.filter[size] || null;
const eng = (f) => (f ? (f.list ? { list: f.list } : f.lists ? { lists: f.lists } : { tag: f.tag }) : null);
export const focusLeft = (V) => { const ms = V.engine.focusLeft(), s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };

function subline(V, t, view, first, short) {
  const p = [], today = V.today;
  if (t.done) return t.by && t.by !== 'You' ? `<span class="pi">${av(t.by[0])}${esc(t.by)} ticked it${t.at ? ' at ' + t.at : ''}</span>` : 'Done' + (t.at ? ' at ' + t.at : '');
  if (first) p.push('<span class="first">Do this first</span>');
  if (V.focus && V.focus.taskId === t.id) p.push(`<span class="due">${ic('timer')}Focus <span data-focus-left>${focusLeft(V)}</span></span>`);
  if (t.due != null && t.due < 0) p.push(`<span class="late">${esc(dLabel(today, t.due))}</span>`);
  else if (t.due === 0 && t.time) p.push(`<span class="due">By ${esc(timeShort(t.time))}</span>`);
  else if (view !== 'today' && t.due !== 0) p.push(esc(dLabel(today, t.due)) + (t.time ? ' ' + esc(timeShort(t.time)) : ''));
  const b = V.blockedBy(t);
  if (b) p.push(`<span class="pi">${ic('lock')}Waiting on ${esc(b.n)}</span>`);
  else if (t.who === 'to') p.push(`<span class="pi">${av((t.whoName || '?')[0])}Given to ${esc(t.whoName)}</span>`);
  else if (t.who === 'from') p.push(`<span class="pi">${av((t.whoName || '?')[0])}From ${esc(t.whoName)}</span>`);
  else if (t.subs.length) p.push(t.subs.filter((s) => s.d).length + ' of ' + t.subs.length + ' steps');
  else if (p.length < 2 && t.list) p.push(esc(t.list));
  return p.slice(0, short ? 1 : 3).map((x, i, a) => `<span class="pi">${x}${i < a.length - 1 ? '<span class="dot" aria-hidden="true">·</span>' : ''}</span>`).join('');
}
export function trow(V, t, o = {}) {
  const b = V.blockedBy(t), sub = subline(V, t, o.view || 'today', o.first, o.short);
  const lead = o.sel ? `<button type="button" class="sbox" data-act="td.${o.selAct || 'tsel'}|${t.id}" aria-pressed="${o.sel.includes(t.id)}" aria-label="Select ${esc(t.n)}"><span>${ic('check')}</span></button>`
    : `<button type="button" class="tick${b && !t.done ? ' blocked' : ''}" data-act="td.tick|${t.id}" aria-pressed="${t.done}" aria-label="${t.done ? 'Mark not done: ' : b ? 'Waiting, explain: ' : 'Done: '}${esc(t.n)}"><span>${ic('check')}</span></button>`;
  return `<div class="wl${t.done ? ' done' : ''}" data-tid="${esc(t.id)}">${lead}<button type="button" class="tb t" data-act="td.${o.sel ? (o.selAct || 'tsel') : o.open || 'task'}|${t.id}"><span class="tl"><span class="tt">${esc(t.n)}</span>${t.pri >= 3 && !t.done ? ic('flag') : ''}${t.snoozed ? ic('bell-off') : ''}</span>${sub ? `<small>${sub}</small>` : ''}</button>`
    + (o.drag && !o.sel && !t.done ? `<button type="button" class="icon-btn dhandle" aria-label="Drag to reorder ${esc(t.n)}" title="Drag to reorder">${ic('grip-vertical')}</button>` : '')
    + (o.more && !o.sel ? `<button type="button" class="icon-btn more" data-act="td.rowmenu|${t.id}" aria-label="More for ${esc(t.n)}">${ic('ellipsis')}</button>` : '') + '</div>';
}
export function focusHTML(V) {
  const f = V.focus; if (!f) return ''; const t = V.byId(f.taskId); if (!t) return '';
  return `<div class="focus" role="group" aria-label="Focus">${ic('timer')}<span class="ft"><b data-focus-left>${focusLeft(V)}</b><span>${f.paused ? 'Paused · ' : 'Focus · '}${esc(t.n)}</span></span><button type="button" class="icon-btn" data-act="td.focus.pause" aria-label="${f.paused ? 'Resume focus' : 'Pause focus'}">${ic(f.paused ? 'play' : 'pause')}</button><button type="button" class="icon-btn" data-act="td.focus.end" aria-label="End focus">${ic('x')}</button></div>`;
}
export function parseChips(V, p) {
  if (!p) return ''; const chips = (p.chips || []).map((x) => `<span class="pchip">${ic(x.icon || 'tag')}${esc(chipText(x.label))}</span>`);
  return (chips.length ? chips.join('') : `<span class="pchip">${ic('calendar-days')}Someday</span>`) + '<span class="hint">Return to add</span>';
}
export function addField(V, size) {
  const d = V.ui.draft[size] || '', p = d.trim() ? V.engine.parse(d) : null;
  return `<form class="addf" data-form="td.add|${size}" autocomplete="off">${ic('plus', 'lead')}<input class="input mini-input" name="q" data-in="td.add|${size}" value="${esc(d)}" aria-label="Add a task. Type a day, a time, #list, @tag or ! for high priority" placeholder="Add a task" maxlength="400">`
    + `${V.status.voice ? `<button type="button" class="icon-btn trail" data-act="td.voice|${size}" aria-label="Say a task">${ic('mic')}</button>` : ''}<button type="button" class="icon-btn trail" data-act="td.new|${size}" aria-label="Add with all details">${ic('settings')}</button></form><div class="parse" id="pp-${size}"${p ? '' : ' hidden'}>${parseChips(V, p)}</div>`;
}
export function tabsHTML(V, size) {
  const v = V.ui.view[size] || V.settings.view || 'today', more = ['pending', 'all', 'done'].includes(v);
  return `<div class="wtabs" role="tablist" aria-label="To-Do view">${['today', 'upcoming', 'week'].map((k) => `<button type="button" role="tab" aria-selected="${v === k}" data-act="td.view|${size}|${k}">${VIEWN[k]}</button>`).join('')}<button type="button" role="tab" aria-selected="${more}" aria-haspopup="menu" data-act="td.menu|views|${size}">${more ? VIEWN[v] : 'More'}${ic('chevron-down')}</button></div>${filterChip(V, size)}`;
}
export function filterChip(V, size) {
  const f = fOf(V, size); if (!f) return ''; const lab = f.list ? V.engine.listName(f.list) : f.tag ? '@' + f.tag : f.name;
  return `<div class="fchip"><span class="wsub">Showing</span><button type="button" class="chip" data-act="td.filter.clear|${size}" aria-label="Showing ${esc(lab)} only. Show all tasks">${esc(lab)}${ic('x')}</button></div>`;
}
const viewList = (V, v, f) => (f && (f.q || f.saved) ? R(V, V.engine.runFilter(f.q || V.engine.filterOf(f))) : R(V, V.engine.view(v, eng(f))));
function listRows(V, size, n) {
  const v = V.ui.view[size] || V.settings.view || 'today', f = fOf(V, size), L = viewList(V, v, f);
  if (!L.length) return empty('circle-check', v === 'today' ? 'All done for today' : v === 'done' ? 'Nothing done yet' : 'Nothing here');
  const firstId = v === 'today' && !f && L[0] && !L[0].done ? L[0].id : null;
  return xr(L, n, (t) => trow(V, t, { view: v, more: true, first: t.id === firstId, drag: v !== 'done' }));
}
const openAll = (V) => V.rows.filter((t) => !t.done).length, doneToday = (V) => R(V, V.engine.doneToday()).length;
const todayRows = (V) => R(V, V.engine.todayOpen());
// TODO-004: the live progress ring (done today of all due today) on S, the streak pill on L
const ring = (V, left) => { const done = doneToday(V), all = done + left, f = all ? done / all : 0, C = 2 * Math.PI * 16;
  return `<svg class="sring" viewBox="0 0 40 40" role="img" aria-label="${done} of ${all} done today"><circle class="trk" cx="20" cy="20" r="16"/><circle class="fil" cx="20" cy="20" r="16" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}"/></svg>`; };
const streakPill = (V) => (V.streak >= 2 ? `<p class="spill xr" aria-label="${V.streak} days in a row">${ic('flame', 'icon--s')}${V.streak} day streak</p>` : '');
const S = (V) => { const L = todayRows(V), late = L.filter((t) => t.due < 0).length;
  return `<div class="sline">${ring(V, L.length)}<p class="wbig">${L.length}<small>left today</small></p></div>${L[0] ? trow(V, L[0], { short: true }) : empty('circle-check', 'All done')}${late ? `<p class="wsub xr" style="color:var(--color-danger)">${late} overdue</p>` : ''}`; };
const M = (V) => { const L = todayRows(V); if (!L.length) { const nx = R(V, V.engine.view('upcoming'))[0]; return empty('circle-check', 'All done for today. Next: ' + (nx ? nx.n : 'nothing planned')); } return focusHTML(V) + xr(L, V.focus ? 1 : 2, (t) => trow(V, t, {})); };
// "13 open in all", or, when a task waits on another, "13 open · 1 waiting": one tap lists the waiting tasks (a second opens the task to unlink it)
const footRight = (V) => { const w = V.rows.filter((t) => !t.done && V.blockedBy(t)).length;
  return w ? `<button type="button" class="btn btn--plain btn--s" style="margin-inline:auto -10px" data-act="td.waiting|L">${openAll(V)} open · ${w} waiting</button>` : `<span class="wsub" style="text-align:end">${openAll(V)} open in all</span>`; };
const L_ = (V) => { const fh = focusHTML(V); return fh + digestCard(V) + streakPill(V) + addField(V, 'L') + tabsHTML(V, 'L') + listRows(V, 'L', fh ? 1 : 2)
  + `<div class="wfoot2"><button type="button" class="btn btn--plain btn--s" data-act="td.view|L|done">${doneToday(V)} done today</button>${footRight(V)}</div>`; };
const W = (V) => { const up = R(V, V.engine.upcoming(eng(fOf(V, 'W')), 7)); let last = null, h = '';
  for (const t of up) { if (t.due !== last) { h += `<p class="glab xr">${esc(dLabel(V.today, t.due))}</p>`; last = t.due; } h += trow(V, t, { view: 'upcoming', more: true }).replace('class="wl', 'class="wl xr'); }
  return `<div class="wcols"><div class="wcol">${focusHTML(V)}${digestCard(V)}${addField(V, 'W')}${tabsHTML(V, 'W')}${listRows(V, 'W', 2)}</div><div class="wcol"><p class="glab" style="padding-top:12px">Next 7 days <span class="c">${up.length}</span></p>${h || empty('circle-check', 'Nothing planned')}</div></div>`; };
const T = (V) => { const f = fOf(V, 'T'), sel = V.ui.tsel; let h = '';
  for (const g of V.engine.grouped(eng(f))) h += `<p class="glab${g.id === 'overdue' ? ' late' : ''}">${esc(g.label)} <span class="c">${g.tasks.length}</span></p>` + R(V, g.tasks).map((t) => trow(V, t, { view: g.id === 'today' ? 'today' : 'all', more: true, sel, drag: !sel })).join('');
  const done = R(V, V.engine.view('done', eng(f)));
  h += `<button type="button" class="btn btn--plain btn--s" style="justify-self:start;margin-inline-start:-10px;flex:none" data-act="td.tdone" aria-expanded="${V.ui.tdone}">${ic(V.ui.tdone ? 'chevron-down' : 'chevron-right')}${V.ui.tdone ? 'Hide ' : 'Show '}${done.length} done</button>${V.ui.tdone ? done.map((t) => trow(V, t, { view: 'all', more: true, sel })).join('') : ''}`;
  const bar = sel ? `<div class="selbar" role="group" aria-label="Selected tasks"><div class="r1"><b>${sel.length} selected</b><button type="button" class="btn btn--plain btn--s" data-act="td.tsel.all">Select all</button><button type="button" class="btn btn--plain btn--s" data-act="td.tsel.cancel">Cancel</button></div><div class="r2"><button type="button" class="btn btn--secondary btn--s" data-act="td.bulk.done|T"${sel.length ? '' : ' disabled'}>${ic('check')}Complete</button><button type="button" class="btn btn--secondary btn--s" data-act="td.bulk.move|T|1"${sel.length ? '' : ' disabled'}>${ic('sunrise')}Tomorrow</button><button type="button" class="btn btn--secondary btn--s" data-act="td.menu|bulkmove|T"${sel.length ? '' : ' disabled'}>${ic('calendar-days')}Move</button><button type="button" class="btn btn--secondary btn--s" data-act="td.bulk.del|T"${sel.length ? '' : ' disabled'}>${ic('trash-2')}Delete</button></div></div>` : '';
  return (sel ? '' : focusHTML(V) + digestCard(V) + addField(V, 'T')) + (h || empty('circle-check', 'Nothing to do')) + bar; };
// the morning card, ONE line at every width: "1 overdue · To today · More". More = Spread, Pick day, Not now.
export function digestCard(V) {
  const d = V.digest; if (!d) return '';
  const n = d.overdue.length, short = n ? `${n} overdue` : `${d.total} today`;
  return `<div class="notice dcard xc" role="group" aria-label="Morning check: ${esc(d.text)}"><p class="notice-title" title="${esc(d.text)}">${esc(short)}</p>${n ? `<button type="button" class="btn btn--primary btn--s" data-act="td.digest|today">To today</button><button type="button" class="icon-btn" data-act="td.menu|digest|L" aria-haspopup="menu" aria-label="More ways to move ${n === 1 ? 'it' : 'them'}">${ic('ellipsis')}</button>` : ''}${n ? '' : `<button type="button" class="icon-btn" data-act="td.digest|skip" aria-label="Not now">${ic('x')}</button>`}</div>`;
}
export const TD = { S, M, L: L_, W, T };
export const todayCount = (V) => todayRows(V).length;
export const dShortOf = dShort;
export const clockOf = fmt;
