// The Medium and Large widget bodies and the rows Wide and Tall share with them. Its own file so that Small (the phone's default) does not carry it at first paint.
import { ic, esc, btn, ibtn } from './html.js';
import { big, paceText, more, parts, amt, on } from './views-core.js';
import { clock } from '../../engines/water/units.js';
import { timeText } from '../../core/ui/time-text.js';
export const nextText = (v, n) => (n.s === 'missed' ? 'Missed ' + timeText(n.time) : n.s === 'due' ? 'Due now' : 'Next ' + timeText(n.time)) + ' · ' + amt(v, n.ml) + (n.snoozed ? ' · moved' : '');
export function topRow(v) {
  const n = v.next;
  return `<div class="wl"><span class="t"><b class="wbig" style="font-size:var(--type-title-3-size);line-height:var(--type-title-3-line)">${big(v, v.total)}</b> <span class="wsub">of ${big(v, v.goal)}</span></span>` +
    (n ? `<button type="button" class="btn btn--neutral btn--s" data-act="wt.plan|${esc(n.id)}" aria-label="Drank the ${timeText(n.time)} drink, ${amt(v, n.ml)}">${timeText(n.time)} · Drank it</button>` : `<span class="wsub">${v.plan.length ? 'Plan done' : 'No plan yet'}</span>`) + '</div>';
}
export function btnRow(v, add = 'wt.add', more = 'wt.custom') {
  const w = v.w, bs = [[w.ncup, w.cup], [w.nbottle, w.bottle], [w.nthird, w.third]].filter((b) => b[1] > 0);
  return '<div class="wrow2 nowrap">' + bs.map(([n, ml]) => `<button type="button" class="btn btn--secondary btn--s" style="flex:1;flex-direction:column;gap:0;line-height:1.1;padding:0 var(--space-2)" data-act="${add}|${ml}|${esc(n)}" aria-label="${esc(n)}, ${amt(v, ml)}"><span>${esc(n)}</span><small style="font-weight:var(--font-weight-medium);font-size:var(--type-footnote-size)">${amt(v, ml)}</small></button>`).join('') + ibtn(more, 'plus', 'Custom amount') + '</div>';
}
// one line at the top when an automation (Ask mode) has a proposal: "Hot day: +250 ml?"  [accept] [not today]
const nudgeRow = (v) => `<div class="wl needs"><span class="t">${esc(v.nudge.text)}</span>${ibtn('wt.planopen', 'chevron-right', 'Open today\'s plan')}</div>`;
export const needs = (v) => { if (v.notice) return `<div class="wl needs"><span class="t">${esc(v.notice)}</span>${ibtn('wt.undoauto', 'undo-2', 'Undo: ' + v.notice)}${ibtn('wt.dismiss|notice', 'x', 'Dismiss')}</div>` + (v.nudge ? nudgeRow(v) : ''); const p = v.proposals && v.proposals[0]; if (!p && v.nudge) return `<div class="wl needs"><span class="t">${esc(v.nudge.text)}</span>${ibtn('wt.planopen', 'chevron-right', 'Open today\'s plan')}</div>`; return p ? `<div class="wl needs"><span class="t">${esc(p.text)}</span>${ibtn('wt.accept|' + p.id, 'check', 'Accept: ' + p.text)}${ibtn('wt.dismiss|' + p.id, 'x', 'Not today')}</div>` : ''; };
export const bell = (v) => ibtn('wt.bell', v.w.rem ? 'bell' : 'bell-off', v.w.rem ? 'Reminders on' : 'Reminders off', '', v.w.rem);
export const bodyM = (v) => needs(v) + topRow(v) + btnRow(v);
export const paceLine = (v) => { const t = [paceText(v), on(v, 'showStreak') ? v.streak + '-day streak' : ''].filter(Boolean).join(' · '); return t ? `<p class="wsub">${esc(t)}</p>` : ''; };
export function planRow(v) {
  const n = v.next, done = v.plan.filter((p) => p.s === 'done').length, tot = v.plan.length;
  if (!on(v, 'showPlan')) return `<div class="wl"><span class="t wsub">${n ? nextText(v, n) : ''}</span>${bell(v)}</div>`;
  return `<div class="wl"><span class="t"><button type="button" class="wbtnline" data-act="wt.planopen" aria-label="Plan, ${done} of ${tot} drinks. Open today's plan">Plan · ${done} of ${tot} drinks ${ic('chevron-right', 'icon--s chev')}<small>${n ? nextText(v, n) : (tot ? 'Nothing left to drink' : 'Plan a drink or auto-plan')}</small></button></span>` +
    (n ? ibtn('wt.later', 'clock', `Move the next drink ${v.w.snooze} minutes later`) + ibtn('wt.skip', 'x', 'Skip the next drink') : '') + bell(v) + '</div>';
}
export function bars7(v) {
  if (!on(v, 'showChart')) return '';
  const a = v.days.slice(-7), L = a.map((r) => 'SMTWTFS'[parts(r.date).wd]);
  return `<button type="button" class="bars7btn" data-act="wt.days" aria-label="Last 7 days, percent of goal: ${a.map((r) => r.pct).join(', ')}. Open the last 30 days"><span class="bars7" aria-hidden="true">${a.map((r) => `<span${r.pct < 100 ? ' class="off"' : ''} style="height:${Math.max(8, Math.min(100, r.pct))}%"></span>`).join('')}</span><span class="lbls" aria-hidden="true">${L.map((l) => `<span>${l}</span>`).join('')}</span></button>`;
}
// with the plan or the chart switched off, its sheets still need a way in (settings, When you drink)
export const footRow = (v) => `<div class="wrow2">${on(v, 'showPlan') ? btn('wt.auto', 'Auto-plan', 'btn--neutral', 'wand-sparkles', 'Auto-plan the rest of the day') : ''}${v.sips.length ? btn('wt.undo', 'Undo', 'btn--plain', null, 'Undo the last drink') : ''}${ibtn('wt.friends', 'users', 'Friends')}` +
  `${!on(v, 'showChart') && on(v, 'showPattern') ? ibtn('wt.pattern', 'chart-column', 'When you drink') : ''}${on(v, 'showPlan') && on(v, 'showChart') ? '' : ibtn('wt.settings', 'settings', 'Water settings')}</div>`;
export const bodyL = (v) => needs(v) + topRow(v) + btnRow(v) + paceLine(v) + more.notes(v) + planRow(v) + bars7(v) + footRow(v);
