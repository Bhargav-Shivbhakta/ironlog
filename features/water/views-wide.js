// The widget bodies the Wide and Tall bodies and the 30-day chart (laptop only; the phone never loads this file), ported from design/widgets/water.html (APP.W and its helper functions) onto the engine's numbers.
import { ic, esc, ibtn, btn } from './html.js';
import { tk, xr } from './controls.js';
import { fmt } from '../../engines/water/units.js';
import { stats as statsOf } from '../../engines/water/totals.js';
import { fit } from './fit.js';
import { big, dlabel, dshort, more, amt, on } from './views-core.js';
import { needs, topRow, btnRow, bell, paceLine, planRow, bars7, footRow } from './views-l.js';
import { timeText } from '../../core/ui/time-text.js';

// ---- one planned drink as a row (the Tall list, the plan and past-day sheets) ----
const statusWord = (v, p, isNext, past) => (p.s === 'done' ? (p.at == null ? 'Drank' : 'Drank at ' + timeText(p.at)) : p.skipped ? 'Skipped' : p.s === 'missed' ? 'Missed' : p.s === 'due' ? 'Due now'
  : (isNext ? 'Next' + (p.snoozed ? ' · moved' : '') : 'Planned') + (!past && v.w.rem && p.remind !== false ? ' · reminder on' : ''));
const partial = (v, p) => (p.s !== 'done' && p.fill > 0 ? ` · ${fmt(v.w, p.fill)} of ${fmt(v.w, p.ml)}` : '');
function planItem(v, p, nx, extra, past, tick = 'wt.ptick') {
  const cls = p.s === 'done' || p.skipped ? ' past' : nx ? ' now' : '';
  return `<div class="wl${cls}">${tk(tick + '|' + esc(p.id), p.s === 'done', (p.s === 'done' ? 'Not drunk: ' : 'Drank: ') + timeText(p.time) + ', ' + amt(v, p.ml))}<span class="t">${timeText(p.time)} · ${amt(v, p.ml)}<small>${statusWord(v, p, nx, past)}${partial(v, p)}</small></span>${extra || ''}</div>`;
}
export { planItem, statusWord, partial };
const hhText = (v) => { const h = v.household; return `Together ${big(v, h.together)} · ${h.others.map((o) => esc(o.name) + ' ' + big(v, o.ml)).join(', ')}`; };
const hhRow = (v) => (v.household && v.household.count > 1 ? xr(`<p class="wsub">${hhText(v)}</p>`) : '');
const planList = (v) => v.plan.map((p) => planItem(v, p, v.next && p.id === v.next.id)).join('');
function upcoming(v) {
  const l = v.plan.filter((p) => p.s !== 'done' && !p.skipped && !(v.next && p.id === v.next.id)); if (!l.length) return '';
  return xr('<p class="wsec">Later today</p>') + l.map((p) => xr(`<div class="wl">${tk('wt.ptick|' + esc(p.id), false, 'Drank: ' + timeText(p.time) + ', ' + amt(v, p.ml))}<span class="t">${timeText(p.time)} · ${amt(v, p.ml)}<small>${statusWord(v, p, false)}</small></span></div>`)).join('');
}
// ---- the 30-day chart: windows of 30 days ending `off` windows ago; v.all = every day in the window of data, oldest first ----
export function window30(v) {
  const all = v.all, n = all.length, end = n - v.off * 30, st = Math.max(0, end - 30), rows = all.slice(st, end);
  const sel = v.sel >= st && v.sel < end ? v.sel : end - 1;
  return { all, n, st, end, rows, sel, hasEarlier: st > 0 && all.slice(0, st).some((r) => r.ml > 0) };
}
export const statsInner = (v) => {
  const W = window30(v), s = (v.stats || statsOf)(W.rows);
  return `<div><b>${big(v, s.avgMl)}</b><span>a day</span></div><div><b>${s.atGoal} / ${s.days}</b><span>at goal</span></div><div><b>${s.best} days</b><span>best streak</span></div>`;
};
export function chart30(v, compact, bare) {      // bare: the page around it already says the figures
  const W = window30(v), max = 125, h = compact ? 96 : 120, s = (v.stats || statsOf)(W.rows), sv = W.all[W.sel];
  const nav = (a, i, label, dis) => `<button type="button" class="icon-btn" data-act="${a}" aria-label="${label}"${dis ? ' disabled' : ''}>${ic(i)}</button>`;
  return `<div class="chart30"><div class="nav">${nav('wt.dnav|1', 'chevron-left', 'Earlier 30 days', !W.hasEarlier)}<b>${dshort(W.all[W.st].date)} – ${dshort(W.all[W.end - 1].date)}</b>${nav('wt.dnav|-1', 'chevron-right', 'Later 30 days', v.off <= 0)}</div>` +
    `<div class="bars" style="height:${h}px" role="slider" tabindex="0" data-scrub="${W.st}|${W.rows.length}" aria-label="Day in the chart. Tap a bar, or use the arrow keys" aria-valuemin="${W.st}" aria-valuemax="${W.end - 1}" aria-valuenow="${W.sel}" aria-valuetext="${dlabel(sv.date)}, ${sv.pct} % of goal"><span class="goal" style="bottom:${(100 / max * 100).toFixed(1)}%"><span>Goal</span></span>` +
    W.rows.map((r, k) => `<span class="bb${r.pct < 100 ? ' off' : ''}${W.st + k === W.sel ? ' on' : ''}" aria-hidden="true"><i style="height:${(Math.min(max, r.pct) / max * 100).toFixed(1)}%"></i></span>`).join('') + '</div>' +
    `<div class="axis" aria-hidden="true"><span>${dshort(W.all[W.st].date)}</span><span>${dshort(W.all[W.st + Math.floor(W.rows.length / 2)].date)}</span><span>${v.off ? dshort(W.all[W.end - 1].date) : 'Today'}</span></div>` +
    `<p class="t-subhead" aria-live="polite"><b>${W.sel === W.n - 1 ? 'Today' : dlabel(sv.date)}</b> · ${big(v, sv.ml)} · ${sv.pct} % of goal</p>` +
    (W.sel < W.n - 1 ? btn('wt.day|' + sv.date, 'Open ' + dlabel(sv.date), 'btn--secondary', 'calendar-days') : '') +
    (compact ? `<p class="wsub">Average ${big(v, s.avgMl)} · at goal ${s.atGoal} of ${s.days} days · longest streak ${s.best} days</p><div class="wrow2">${on(v, 'showPattern') ? btn('wt.pattern', 'When you drink', 'btn--secondary', 'clock') : ''}${btn('wt.insights', 'Insights', 'btn--secondary', 'chart-column')}</div>` : bare ? '' : `<div class="stats3">${statsInner(v)}</div>`) + '</div>';
}
// ---- the five sizes ----
export function bodyW(v) {
  const left = needs(v) + topRow(v) + btnRow(v) + paceLine(v) + more.notes(v) + planRow(v) + footRow(v) + (on(v, 'showPlan') ? upcoming(v) : '') + hhRow(v);
  return on(v, 'showChart') ? `<div class="wsplit"><div>${left}</div><div>${chart30(v, true)}</div></div>` : left;
}
export function bodyT(v) {
  const n = v.next, plan = on(v, 'showPlan'), chart = on(v, 'showChart');
  return needs(v) + topRow(v) + btnRow(v) + paceLine(v) + more.notes(v) + (plan ? '<p class="wsec">Today\'s plan</p>' + planList(v) +
    `<div class="wl">${n ? ibtn('wt.later', 'clock', `Move the next drink ${v.w.snooze} minutes later`) + ibtn('wt.skip', 'x', 'Skip the next drink') : ''}${bell(v)}<span class="t"></span>${btn('wt.planopen', 'Plan a drink', 'btn--plain', 'plus')}</div>` : planRow(v)) +
    (chart ? '<p class="wsec">This week</p>' + bars7(v) : '') + footRow(v) + hhRow(v) + (chart ? xr(`<div class="stats3">${statsInner(v)}</div>`) : '');
}
export const BODIES_WIDE = { W: bodyW, T: bodyT };
// Wide and Tall: the rows marked .xr show only while they fit (fit.js): fit after the body is in, and again whenever a body changes size
const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => fit());
export const fitWhenSized = () => requestAnimationFrame(() => requestAnimationFrame(() => { fit(); if (ro) document.querySelectorAll('.widget[data-type="water"] .widget-body').forEach((b) => ro.observe(b)); }));
