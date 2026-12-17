// The widget bodies S, M, L, Wide, Tall, ported from design/widgets/water.html (APP.W and its helper functions) onto the engine's numbers.
import { ic, esc, btn, ibtn, tk, tileNum, tileMeter, tbar, xr } from './html.js';
import { fmt, litres, clock, toUnit } from '../../engines/water/index.js';
import { addDays } from '../../engines/time/civil.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parts = (key) => { const [y, m, d] = key.split('-').map(Number); return { wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), d, m: m - 1 }; };
export const dlabel = (key) => { const x = parts(key); return WD[x.wd] + ' ' + x.d + ' ' + MON[x.m]; };
export const dshort = (key) => { const x = parts(key); return x.d + ' ' + MON[x.m]; };
const r50 = (ml) => Math.round(ml / 50) * 50;
// big number and its unit: "1.25 L" in ml mode, "42 oz" in oz mode
export const big = (v, ml) => (v.w.unit === 'oz' ? toUnit(v.w, ml) + ' oz' : litres(ml) + ' L');
const bigN = (v, ml) => (v.w.unit === 'oz' ? String(toUnit(v.w, ml)) : litres(ml));

export function paceText(v) {
  const p = v.pace, w = v.w;
  switch (p.kind) {
    case 'hit': return 'Goal reached';
    case 'onPace': return p.ahead ? fmt(w, r50(p.ml)) + ' ahead of pace' : 'On pace';
    case 'behind': return fmt(w, r50(p.ml)) + ' behind pace';
    case 'short': return fmt(w, r50(p.ml)) + ' short of goal';
    case 'dayStart': return 'Day starts at ' + clock(v.startMin);
    default: return '';
  }
}
const statusWord = (p, isNext) => (p.s === 'done' ? 'Drunk' : p.skipped ? 'Skipped' : isNext ? 'Next' + (p.snoozed ? ' · snoozed' : '') : 'Planned');
const partial = (v, p) => (p.s !== 'done' && p.fill > 0 ? ` · ${fmt(v.w, p.fill)} of ${fmt(v.w, p.ml)}` : '');
const amt = (v, ml) => fmt(v.w, ml);

function topRow(v) {
  const n = v.next;
  return `<div class="wl"><span class="t"><b class="wbig" style="font-size:var(--type-title-3-size);line-height:var(--type-title-3-line)">${big(v, v.total)}</b> <span class="wsub">of ${big(v, v.goal)}</span></span>` +
    (n ? `<button type="button" class="btn btn--neutral btn--s" data-act="wt.plan|${esc(n.id)}" aria-label="Drank the ${clock(n.time)} drink, ${amt(v, n.ml)}">${clock(n.time)} · Drank it</button>` : `<span class="wsub">${v.plan.length ? 'Plan done' : 'No plan yet'}</span>`) + '</div>';
}
function btnRow(v) {
  const w = v.w, bs = [[w.ncup, w.cup], [w.nbottle, w.bottle], [w.nthird, w.third]].filter((b) => b[1] > 0);
  return '<div class="wrow2 nowrap">' + bs.map(([n, ml]) => `<button type="button" class="btn btn--secondary btn--s" style="flex:1;flex-direction:column;gap:0;line-height:1.1;padding:0 var(--space-2)" data-act="wt.add|${ml}|${esc(n)}" aria-label="${esc(n)}, ${amt(v, ml)}"><span>${esc(n)}</span><small style="font-weight:var(--font-weight-medium);font-size:var(--type-footnote-size)">${amt(v, ml)}</small></button>`).join('') + ibtn('wt.custom', 'plus', 'Custom amount') + '</div>';
}
const paceLine = (v) => { const t = paceText(v); return `<p class="wsub">${t ? esc(t) + ' · ' : ''}${v.streak}-day streak</p>`; };
function planRow(v) {
  const n = v.next, done = v.plan.filter((p) => p.s === 'done').length, tot = v.plan.length;
  return `<div class="wl"><span class="t"><button type="button" class="wbtnline" data-act="wt.planopen" aria-label="Plan, ${done} of ${tot} drinks. Open today's plan">Plan · ${done} of ${tot} drinks ${ic('chevron-right', 'icon--s chev')}<small>${n ? 'Next ' + clock(n.time) + ' · ' + amt(v, n.ml) + (n.snoozed ? ' · snoozed' : '') : (tot ? 'Nothing left to drink' : 'Plan a drink or auto-plan')}</small></button></span>` +
    (n ? ibtn('wt.snooze', 'clock', `Snooze the next drink ${v.w.snooze} minutes`) + ibtn('wt.skip', 'x', 'Skip the next drink') : '') + bell(v) + '</div>';
}
// one line at the top when an automation (Ask mode) has a proposal: "Hot day: +250 ml?"  [accept] [not today]
const nudgeRow = (v) => `<div class="wl needs"><span class="t">${esc(v.nudge.text)}</span>${ibtn('wt.planopen', 'chevron-right', 'Open today\'s plan')}</div>`;
const needs = (v) => { if (v.notice) return `<div class="wl needs"><span class="t">${esc(v.notice)}</span>${ibtn('wt.undoauto', 'undo-2', 'Undo: ' + v.notice)}${ibtn('wt.dismiss|notice', 'x', 'Dismiss')}</div>` + (v.nudge ? nudgeRow(v) : ''); const p = v.proposals && v.proposals[0]; if (!p && v.nudge) return `<div class="wl needs"><span class="t">${esc(v.nudge.text)}</span>${ibtn('wt.planopen', 'chevron-right', 'Open today\'s plan')}</div>`; return p ? `<div class="wl needs"><span class="t">${esc(p.text)}</span>${ibtn('wt.accept|' + p.id, 'check', 'Accept: ' + p.text)}${ibtn('wt.dismiss|' + p.id, 'x', 'Not today')}</div>` : ''; };
const hhText = (v) => { const h = v.household; return `Together ${big(v, h.together)} · ${h.others.map((o) => esc(o.name) + ' ' + big(v, o.ml)).join(', ')}`; };
const hhRow = (v) => (v.household && v.household.count > 1 ? xr(`<p class="wsub">${hhText(v)}</p>`) : '');
const bell = (v) => ibtn('wt.bell', v.w.rem ? 'bell' : 'bell-off', v.w.rem ? 'Reminders on' : 'Reminders off', '', v.w.rem);
function bars7(v) {
  const a = v.days.slice(-7), L = a.map((r) => 'SMTWTFS'[parts(r.date).wd]);
  return `<button type="button" class="bars7btn" data-act="wt.days" aria-label="Last 7 days, percent of goal: ${a.map((r) => r.pct).join(', ')}. Open the last 30 days"><span class="bars7" aria-hidden="true">${a.map((r) => `<span${r.pct < 100 ? ' class="off"' : ''} style="height:${Math.max(8, Math.min(100, r.pct))}%"></span>`).join('')}</span><span class="lbls" aria-hidden="true">${L.map((l) => `<span>${l}</span>`).join('')}</span></button>`;
}
const footRow = (v) => `<div class="wrow2">${btn('wt.auto', 'Auto-plan', 'btn--neutral', 'wand-sparkles', 'Auto-plan the rest of the day')}${v.sips.length ? btn('wt.undo', 'Undo', 'btn--plain', null, 'Undo the last drink') : ''}</div>`;
function planItem(v, p, nx, extra) {
  const cls = p.s === 'done' || p.skipped ? ' past' : nx ? ' now' : '';
  return `<div class="wl${cls}">${tk('wt.ptick|' + esc(p.id), p.s === 'done', (p.s === 'done' ? 'Not drunk: ' : 'Drank: ') + clock(p.time) + ', ' + amt(v, p.ml))}<span class="t">${clock(p.time)} · ${amt(v, p.ml)}<small>${statusWord(p, nx)}${partial(v, p)}</small></span>${extra || ''}</div>`;
}
const planList = (v) => v.plan.map((p) => planItem(v, p, v.next && p.id === v.next.id)).join('');
function upcoming(v) {
  const l = v.plan.filter((p) => p.s !== 'done' && !p.skipped && !(v.next && p.id === v.next.id)); if (!l.length) return '';
  return xr('<p class="wsec">Later today</p>') + l.map((p) => xr(`<div class="wl">${tk('wt.ptick|' + esc(p.id), false, 'Drank: ' + clock(p.time) + ', ' + amt(v, p.ml))}<span class="t">${clock(p.time)} · ${amt(v, p.ml)}<small>Planned</small></span></div>`)).join('');
}
// ---- the 30-day chart: windows of 30 days ending `off` windows ago; v.all = every day in the window of data, oldest first ----
export function window30(v) {
  const all = v.all, n = all.length, end = n - v.off * 30, st = Math.max(0, end - 30), rows = all.slice(st, end);
  const sel = v.sel >= st && v.sel < end ? v.sel : end - 1;
  return { all, n, st, end, rows, sel, hasEarlier: st > 0 && all.slice(0, st).some((r) => r.ml > 0) };
}
export const statsInner = (v) => {
  const W = window30(v), s = v.stats(W.rows);
  return `<div><b>${big(v, s.avgMl)}</b><span>a day</span></div><div><b>${s.atGoal} / ${s.days}</b><span>at goal</span></div><div><b>${s.best} days</b><span>best streak</span></div>`;
};
export function chart30(v, compact) {
  const W = window30(v), max = 125, h = compact ? 96 : 120, s = v.stats(W.rows), sv = W.all[W.sel];
  const nav = (a, i, label, dis) => `<button type="button" class="icon-btn" data-act="${a}" aria-label="${label}"${dis ? ' disabled' : ''}>${ic(i)}</button>`;
  return `<div class="chart30"><div class="nav">${nav('wt.dnav|1', 'chevron-left', 'Earlier 30 days', !W.hasEarlier)}<b>${dshort(W.all[W.st].date)} – ${dshort(W.all[W.end - 1].date)}</b>${nav('wt.dnav|-1', 'chevron-right', 'Later 30 days', v.off <= 0)}</div>` +
    `<div class="bars" style="height:${h}px" role="slider" tabindex="0" data-scrub="${W.st}|${W.rows.length}" aria-label="Day in the chart. Tap a bar, or use the arrow keys" aria-valuemin="${W.st}" aria-valuemax="${W.end - 1}" aria-valuenow="${W.sel}" aria-valuetext="${dlabel(sv.date)}, ${sv.pct} % of goal"><span class="goal" style="bottom:${(100 / max * 100).toFixed(1)}%"><span>Goal</span></span>` +
    W.rows.map((r, k) => `<span class="bb${r.pct < 100 ? ' off' : ''}${W.st + k === W.sel ? ' on' : ''}" aria-hidden="true"><i style="height:${(Math.min(max, r.pct) / max * 100).toFixed(1)}%"></i></span>`).join('') + '</div>' +
    `<div class="axis" aria-hidden="true"><span>${dshort(W.all[W.st].date)}</span><span>${dshort(W.all[W.st + Math.floor(W.rows.length / 2)].date)}</span><span>${v.off ? dshort(W.all[W.end - 1].date) : 'Today'}</span></div>` +
    `<p class="t-subhead" aria-live="polite"><b>${W.sel === W.n - 1 ? 'Today' : dlabel(sv.date)}</b> · ${big(v, sv.ml)} · ${sv.pct} % of goal</p>` +
    (compact ? `<p class="wsub">Average ${big(v, s.avgMl)} · at goal ${s.atGoal} of ${s.days} days · longest streak ${s.best} days</p>` : `<div class="stats3">${statsInner(v)}</div>`) + '</div>';
}
// ---- the five sizes ----
export function bodyS(v, look) {
  const g = Math.round(v.total / v.w.cup), segs = `<div class="t-segs" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i${i < g ? ' class="f"' : ''}></i>`).join('')}</div>`;
  const nx = v.next, b = btn(`wt.add|${v.w.cup}|${esc(v.w.ncup)}`, look === 'almanac' ? 'Add a glass' : 'Add ' + amt(v, v.w.cup), 'btn--secondary');
  if (look === 'daylight') return tileMeter(v.total / v.goal, big(v, v.total), 'of ' + big(v, v.goal)) + `<div class="wfoot">${b}</div>`;
  const oz = v.w.unit === 'oz';
  return (look === 'almanac' ? tileNum(look, bigN(v, v.total), (oz ? 'oz' : 'litres') + ' of ' + bigN(v, v.goal)) + segs
    : tileNum(look, bigN(v, v.total), 'of ' + big(v, v.goal)) + segs + `<p class="wsub">${nx ? 'Next at ' + clock(nx.time) : (v.total >= v.goal ? 'Goal reached' : 'No plan yet')}</p>`) + `<div class="wfoot">${b}</div>`;
}
export const bodyM = (v) => needs(v) + topRow(v) + btnRow(v);
export const bodyL = (v) => needs(v) + topRow(v) + btnRow(v) + paceLine(v) + planRow(v) + bars7(v) + footRow(v);
export const bodyW = (v) => `<div class="wsplit"><div>${needs(v)}${topRow(v)}${btnRow(v)}${paceLine(v)}${planRow(v)}${footRow(v)}${upcoming(v)}${hhRow(v)}</div><div>${chart30(v, true)}</div></div>`;
export function bodyT(v) {
  const n = v.next;
  return needs(v) + topRow(v) + btnRow(v) + paceLine(v) + '<p class="wsec">Today\'s plan</p>' + planList(v) +
    `<div class="wl">${n ? ibtn('wt.snooze', 'clock', `Snooze the next drink ${v.w.snooze} minutes`) + ibtn('wt.skip', 'x', 'Skip the next drink') : ''}${bell(v)}<span class="t"></span>${btn('wt.planopen', 'Plan a drink', 'btn--plain', 'plus')}</div>` +
    '<p class="wsec">This week</p>' + bars7(v) + footRow(v) + hhRow(v) + xr(`<div class="stats3">${statsInner(v)}</div>`);
}
export const widgetBody = (v, size, look) => ({ S: bodyS, M: bodyM, L: bodyL, W: bodyW, T: bodyT }[size] || bodyL)(v, look);
export { planItem, statusWord, partial, amt };
