// The widget bodies S, M, L, Wide, Tall, ported from design/widgets/water.html (APP.W and its helper functions) onto the engine's numbers.
import { ic, esc, btn, ibtn, tileNum, tileMeter } from './html.js';
import { fmt, litres, clock, toUnit } from '../../engines/water/units.js';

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
const nextText = (v, n) => (n.s === 'missed' ? 'Missed ' + clock(n.time) : n.s === 'due' ? 'Due now' : 'Next ' + clock(n.time)) + ' · ' + amt(v, n.ml) + (n.snoozed ? ' · moved' : '');
const on = (v, k) => v.w[k] !== false;      // the "Show" switches
const amt = (v, ml) => fmt(v.w, ml);

function topRow(v) {
  const n = v.next;
  return `<div class="wl"><span class="t"><b class="wbig" style="font-size:var(--type-title-3-size);line-height:var(--type-title-3-line)">${big(v, v.total)}</b> <span class="wsub">of ${big(v, v.goal)}</span></span>` +
    (n ? `<button type="button" class="btn btn--neutral btn--s" data-act="wt.plan|${esc(n.id)}" aria-label="Drank the ${clock(n.time)} drink, ${amt(v, n.ml)}">${clock(n.time)} · Drank it</button>` : `<span class="wsub">${v.plan.length ? 'Plan done' : 'No plan yet'}</span>`) + '</div>';
}
function btnRow(v, add = 'wt.add', more = 'wt.custom') {
  const w = v.w, bs = [[w.ncup, w.cup], [w.nbottle, w.bottle], [w.nthird, w.third]].filter((b) => b[1] > 0);
  return '<div class="wrow2 nowrap">' + bs.map(([n, ml]) => `<button type="button" class="btn btn--secondary btn--s" style="flex:1;flex-direction:column;gap:0;line-height:1.1;padding:0 var(--space-2)" data-act="${add}|${ml}|${esc(n)}" aria-label="${esc(n)}, ${amt(v, ml)}"><span>${esc(n)}</span><small style="font-weight:var(--font-weight-medium);font-size:var(--type-footnote-size)">${amt(v, ml)}</small></button>`).join('') + ibtn(more, 'plus', 'Custom amount') + '</div>';
}
const paceLine = (v) => { const t = [paceText(v), on(v, 'showStreak') ? v.streak + '-day streak' : ''].filter(Boolean).join(' · '); return t ? `<p class="wsub">${esc(t)}</p>` : ''; };
function planRow(v) {
  const n = v.next, done = v.plan.filter((p) => p.s === 'done').length, tot = v.plan.length;
  if (!on(v, 'showPlan')) return `<div class="wl"><span class="t wsub">${n ? nextText(v, n) : ''}</span>${bell(v)}</div>`;
  return `<div class="wl"><span class="t"><button type="button" class="wbtnline" data-act="wt.planopen" aria-label="Plan, ${done} of ${tot} drinks. Open today's plan">Plan · ${done} of ${tot} drinks ${ic('chevron-right', 'icon--s chev')}<small>${n ? nextText(v, n) : (tot ? 'Nothing left to drink' : 'Plan a drink or auto-plan')}</small></button></span>` +
    (n ? ibtn('wt.later', 'clock', `Move the next drink ${v.w.snooze} minutes later`) + ibtn('wt.skip', 'x', 'Skip the next drink') : '') + bell(v) + '</div>';
}
// one line at the top when an automation (Ask mode) has a proposal: "Hot day: +250 ml?"  [accept] [not today]
const nudgeRow = (v) => `<div class="wl needs"><span class="t">${esc(v.nudge.text)}</span>${ibtn('wt.planopen', 'chevron-right', 'Open today\'s plan')}</div>`;
const needs = (v) => { if (v.notice) return `<div class="wl needs"><span class="t">${esc(v.notice)}</span>${ibtn('wt.undoauto', 'undo-2', 'Undo: ' + v.notice)}${ibtn('wt.dismiss|notice', 'x', 'Dismiss')}</div>` + (v.nudge ? nudgeRow(v) : ''); const p = v.proposals && v.proposals[0]; if (!p && v.nudge) return `<div class="wl needs"><span class="t">${esc(v.nudge.text)}</span>${ibtn('wt.planopen', 'chevron-right', 'Open today\'s plan')}</div>`; return p ? `<div class="wl needs"><span class="t">${esc(p.text)}</span>${ibtn('wt.accept|' + p.id, 'check', 'Accept: ' + p.text)}${ibtn('wt.dismiss|' + p.id, 'x', 'Not today')}</div>` : ''; };
// the extra one-line notes (notes-lines.js) come in with the full widget, not the first paint
export const more = { notes: () => '' };
const bell = (v) => ibtn('wt.bell', v.w.rem ? 'bell' : 'bell-off', v.w.rem ? 'Reminders on' : 'Reminders off', '', v.w.rem);
function bars7(v) {
  if (!on(v, 'showChart')) return '';
  const a = v.days.slice(-7), L = a.map((r) => 'SMTWTFS'[parts(r.date).wd]);
  return `<button type="button" class="bars7btn" data-act="wt.days" aria-label="Last 7 days, percent of goal: ${a.map((r) => r.pct).join(', ')}. Open the last 30 days"><span class="bars7" aria-hidden="true">${a.map((r) => `<span${r.pct < 100 ? ' class="off"' : ''} style="height:${Math.max(8, Math.min(100, r.pct))}%"></span>`).join('')}</span><span class="lbls" aria-hidden="true">${L.map((l) => `<span>${l}</span>`).join('')}</span></button>`;
}
// with the plan or the chart switched off, its sheets still need a way in (settings, When you drink)
const footRow = (v) => `<div class="wrow2">${on(v, 'showPlan') ? btn('wt.auto', 'Auto-plan', 'btn--neutral', 'wand-sparkles', 'Auto-plan the rest of the day') : ''}${v.sips.length ? btn('wt.undo', 'Undo', 'btn--plain', null, 'Undo the last drink') : ''}${ibtn('wt.friends', 'users', 'Friends')}` +
  `${!on(v, 'showChart') && on(v, 'showPattern') ? ibtn('wt.pattern', 'chart-column', 'When you drink') : ''}${on(v, 'showPlan') && on(v, 'showChart') ? '' : ibtn('wt.settings', 'settings', 'Water settings')}</div>`;
export function bodyS(v, look) {
  const g = Math.round(v.total / v.w.cup), segs = `<div class="t-segs" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i${i < g ? ' class="f"' : ''}></i>`).join('')}</div>`;
  const nx = v.next, b = btn(`wt.add|${v.w.cup}|${esc(v.w.ncup)}`, look === 'almanac' ? 'Add a glass' : 'Add ' + amt(v, v.w.cup), 'btn--secondary');
  if (look === 'daylight') return tileMeter(v.total / v.goal, big(v, v.total), 'of ' + big(v, v.goal)) + `<div class="wfoot">${b}</div>`;
  const oz = v.w.unit === 'oz';
  return (look === 'almanac' ? tileNum(look, bigN(v, v.total), (oz ? 'oz' : 'litres') + ' of ' + bigN(v, v.goal)) + segs
    : tileNum(look, bigN(v, v.total), 'of ' + big(v, v.goal)) + segs + `<p class="wsub">${nx ? 'Next at ' + clock(nx.time) : (v.total >= v.goal ? 'Goal reached' : 'No plan yet')}</p>`) + `<div class="wfoot">${b}</div>`;
}
export const bodyM = (v) => needs(v) + topRow(v) + btnRow(v);
export const bodyL = (v) => needs(v) + topRow(v) + btnRow(v) + paceLine(v) + more.notes(v) + planRow(v) + bars7(v) + footRow(v);
export const BODIES_CORE = { S: bodyS, M: bodyM, L: bodyL };
export { needs, topRow, btnRow, paceLine, planRow, bell, bars7, footRow, amt, on };
