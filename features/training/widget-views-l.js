// The Large body and the pieces Wide and Tall reuse (the logger, the saved view, the rest-day view; ported from design/widgets/training.html bodyL).
// The peek imports only this file for a Large widget (and fit.js, which shows the extra rows that fit).
import { ic, esc, btn, tk, effSeg, mmss } from './html-core.js';
import { n2 } from './model-view.js';
import { plan, pastRow } from './widget-views-base.js';
export { headTools } from './widget-views-base.js';
export { fit } from './fit.js';

// no exercise to log: say why, and offer the laptop's two ways on (L-5): add an exercise, or swap the day
const emptyDay = (m) => pastRow(m) + `<p class="wsub">${m.state.past ? 'Nothing planned that day.' : m.live().length ? 'No exercises left today.' : 'No workout planned today.'}</p>` +
  `<div class="rowb">${btn('sheet|add', 'Add exercise', 'btn--primary', 'plus')}${btn('sheet|swap', 'Swap today', 'btn--neutral', 'replace')}</div>`;
export function logger(m, opt = {}) {
  const S = m.state, e = m.curEx(); if (!e) return emptyDay(m);
  const idx = S.ex.indexOf(e), L = m.live(), pos = L.indexOf(e), s = m.nextSet(e), ci = s ? e.sets.indexOf(s) : e.sets.length - 1, reps = e.repUnit === 'sec' ? 'sec' : 'reps', open = S.guided && !S.past; let h = pastRow(m);
  if (!m.anyDone() && S.warm.some((w) => !w[1])) { const wd = S.warm.filter((w) => w[1]).length; h += `<button type="button" class="wl warm${opt.big ? '' : ' xr'}" data-act="t.sheet|warm">${ic('flame')}<span class="t">Warm-up</span><span class="v">${wd} of ${S.warm.length} done</span>${ic('chevron-right', 'icon--s')}</button>`; }
  if (m.decor) h += m.decor.overlap();
  const done = e.sets.filter((x) => x.d).length;
  h += `<div class="exrow"><button type="button" class="icon-btn" data-act="t.go|-1" aria-label="Previous exercise">${ic('chevron-left')}</button><button type="button" class="exname" data-act="t.sheet|workout" aria-label="${esc(e.name)}, exercise ${pos + 1} of ${L.length}. Open the workout"><b>${esc(e.name)}</b><small>${e.supersetId != null ? ic('repeat', 'icon--s') : ''}<span class="dots" aria-label="${done} of ${e.sets.length} sets done">${e.sets.map((x) => `<i${x.d ? ' class="on"' : ''}></i>`).join('')}</span>${esc(m.lastTxt(e))}</small></button><button type="button" class="icon-btn" data-act="t.go|1" aria-label="Next exercise">${ic('chevron-right')}</button></div>`;
  const st = opt.all ? 0 : Math.max(0, ci - 1), TYPEI = { warmup: 'flame', drop: 'minus', failure: 'zap' };
  e.sets.forEach((x, i) => {
    const extra = !opt.all && i > ci, before = !opt.all && i < st, last = e.last[i];
    h += `<div class="setrow${x.d ? ' done' : ''}${i === ci && !x.d ? ' cur' : ''}${extra ? ' xr' : ''}${before ? ' xb' : ''}"><button type="button" class="n" data-act="t.sheet|setopt|${idx}|${i}" aria-label="Set ${i + 1} options: type ${x.type}${x.rpe ? ', RPE ' + x.rpe : ''}">Set ${i + 1}${x.pr ? ic('trophy') : TYPEI[x.type] ? ic(TYPEI[x.type]) : ''}</button>` +
      `<div class="input-wrap"><input class="input" inputmode="decimal" autocomplete="off" aria-label="Weight, set ${i + 1}, ${e.unit}" value="${n2(x.w)}" data-chg="w|${idx}|${i}"><span class="affix">${e.unit}</span></div>` +
      `<div class="input-wrap"><input class="input" inputmode="numeric" autocomplete="off" aria-label="${reps === 'sec' ? 'Seconds' : 'Reps'}, set ${i + 1}" value="${x.r || ''}" placeholder="${last ? last[1] : e.prog.reps || e.rr[1]}" data-chg="r|${idx}|${i}"><span class="affix">${reps}</span></div>${tk('tick|' + idx + '|' + i, x.d, 'Set ' + (i + 1) + ' done')}</div>`;
  });
  if (S.rest.on) { const rs = S.ex[S.rest.ex].sets[S.rest.set] || {}, left = m.restLeft();
    h += `<div class="rest" role="group" aria-label="Rest timer"><div class="rest-top"><span class="rest-t">${ic('timer')}<b data-rest>${mmss(left)}</b>rest</span>${btn('rest.add', '+15 s', 'btn--plain')}${btn('rest.skip', 'Skip', 'btn--plain')}</div><div class="eff"><span>Set ${S.rest.set + 1} felt</span>${effSeg('eff', rs.e)}</div><div class="rest-p"><i data-restp style="width:${(S.rest.total ? (1 - left / S.rest.total) * 100 : 0).toFixed(1)}%"></i></div></div>`;
  } else h += `<div class="rowa"><div class="stepper" role="group" aria-label="Number of sets"><button type="button" data-act="t.rmset" aria-label="Remove a set"${e.sets.length < 2 ? ' disabled' : ''}>${ic('minus', 'icon--s')}</button><output>${e.sets.length} sets</output><button type="button" data-act="t.addset" aria-label="Add a set">${ic('plus', 'icon--s')}</button></div>${btn('same', 'Same as last', 'btn--neutral')}</div>`;
  const skip = ` aria-label="Skip ${esc(e.name)} today"`;
  // while a guided session is open: resume or end it from here (TRN-121/122); Skip and Cardio shrink to their icons to make room
  const two = open ? btn('skip', '', 'btn--neutral bicon', 'skip-forward', skip) + btn('sheet|cardio', '', 'btn--neutral bicon', 'activity', ' aria-label="Cardio"') + btn('sheet|guided', '', 'btn--ok bicon', 'play', ' aria-label="Resume the guided session"') + btn('fl.end', '', 'btn--neutral bicon', 'x', ' aria-label="End the guided session"')
    : btn('skip', 'Skip', 'btn--neutral', 'skip-forward', skip) + btn('sheet|cardio', 'Cardio', 'btn--neutral', 'activity');
  return h + `<div class="rowb">${two}<span class="grow"></span>${btn('save', 'Save', 'btn--primary', 'check', ' aria-label="Save the workout"')}</div>`;
}
export function doneView(m, n) {
  const S = m.state; let h = pastRow(m) + `<div class="dn-hero"><b>${esc(plan(S))} saved</b><span>${S.savedAt ? S.savedAt + ' · ' : ''}${m.setsDone()[0]} sets · ${m.prs().length} new bests</span></div>`;
  h += m.live().map((e, i) => { const ds = e.sets.filter((s) => s.d), top = ds.slice().sort((a, b) => b.w - a.w)[0], all = ds.length === e.sets.length;
    return `<div class="wl${i >= n ? ' xr' : ''}${all || e.skip ? '' : ' past'}">${ic(e.skip ? 'skip-forward' : all ? 'circle-check' : 'circle-dashed', 'ck')}<span class="t"><span class="nm">${esc(e.name)}</span></span><span class="v">${e.skip ? 'Skipped' : !ds.length ? 'Not logged' : all ? n2(top.w) + ' × ' + top.r : ds.length + ' of ' + e.sets.length + ' sets'}</span></div>`; }).join('');
  if (S.cardio.length) h += `<div class="wl xr">${ic('activity', 'ck')}<span class="t">${esc(S.cardio[0].machine)}</span><span class="v">${S.cardio[0].duration} min</span></div>`;
  return h + `<div class="rowb">${btn('sheet|finished', 'Summary', 'btn--neutral')}${btn('sheet|cardio', 'Log cardio', 'btn--neutral', 'activity')}</div>`;
}
export const restView = (m) => pastRow(m) + `<div class="dn-hero"><b>Rest day</b><span>${m.state.swappedFrom ? 'Swapped from ' + m.state.swappedFrom : 'Recovery is training too'}. A walk and a stretch are enough.</span></div><div class="rowb">${btn('plan', 'Back to the plan', 'btn--primary')}${btn('sheet|cardio', 'Log cardio', 'btn--neutral', 'activity')}</div>`;
export const bodyL = (m) => `<div class="sb">${m.state.restDay ? restView(m) : m.state.saved ? doneView(m, 3) : logger(m)}</div>`;
