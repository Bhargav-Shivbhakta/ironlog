// The widget bodies S, M and L (and the shared pieces: the logger, the saved view, the rest-day view); Wide and Tall are in widget-views-wide.js. Ported from design/widgets/training.html (bodyS ... bodyT) onto the model (model.js).
import { ic, esc, btn, tk, ring, effSeg, mmss, fmtN } from './html-core.js';
import { n2 } from './model-read.js';

export const tile = (look, p, big, small) => {
  if (look === 'daylight') { const c = 119.4; return `<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.min(1, p))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; }
  const bar = `<div class="t-bar"><i style="width:${Math.round(Math.min(1, p) * 100)}%"></i></div>`;
  return (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`) + bar;
};
export const setNo = (e, s) => (s ? e.sets.indexOf(s) + 1 : 0);
export const plan = (S) => S.planName;
// m.decor is what only the full model adds (model-day.js): the past day being logged and the trained-yesterday line. The peek is always today.
const pastRow = (m) => (m.decor ? m.decor.past() : '');
export function headTools(m, size) {
  if (size === 'S' || size === 'M') return '';
  const rd = m.readiness(), S = m.state;
  const chip = size === 'L' ? (!S.checkin ? `<button type="button" class="btn btn--primary cichip" data-act="t.sheet|checkin">${ic('clipboard-check')}Check in</button>`
    : `<button type="button" class="rchip ${rd.tone}" data-act="t.sheet|ready" aria-label="Readiness ${rd.lab}, ${rd.sc}. Reasons, goals and streaks"><i></i>${rd.lab}<small>${rd.sc}</small></button>`) : '';
  return chip + `<button type="button" class="icon-btn" data-act="t.sheet|more" aria-label="More Training actions">${ic('ellipsis')}</button>`;
}
export function bodyS(m, look) {
  const S = m.state, sd = m.setsDone(), e = m.curEx(), s = e && m.nextSet(e), any = m.anyDone(); let sub, b;
  if (S.restDay) return tile(look, 0, 'Rest', 'day off') + (look !== 'precision' ? '' : '<p class="wsub">Walk and stretch</p>') + `<div class="wfoot">${btn('plan', 'Back to plan', 'btn--neutral')}</div>`;
  if (S.saved) { sub = plan(S) + ' saved'; b = btn('sheet|finished', 'Saved', 'btn--ok', 'check'); }
  else if (!S.checkin && !any && !S.past) { sub = plan(S) + ' · 55 min'; b = btn('sheet|checkin', 'Check in', 'btn--primary'); }
  else if (!any) { sub = plan(S) + ' · 55 min'; b = btn('sheet|guided', 'Start', 'btn--primary', 'play'); }
  else { sub = S.rest.on ? `Rest <span data-rest>${mmss(m.restLeft())}</span>` : s ? 'Next: ' + e.name : 'All sets logged'; b = s ? btn('logset', 'Log set ' + setNo(e, s), 'btn--primary') : btn('save', 'Save', 'btn--primary'); }
  if (S.past) sub = m.decor.day() + ' · ' + sub;
  const pre = !any && !S.saved, big = pre ? m.live().length : sd[0], small = pre ? (look === 'almanac' ? 'exercises today' : 'exercises') : 'of ' + sd[1] + ' sets';
  return tile(look, sd[1] ? sd[0] / sd[1] : 0, big, small) + (look !== 'precision' ? '' : `<p class="wsub" style="overflow-wrap:anywhere">${esc(sub).replace('&lt;span data-rest&gt;', '<span data-rest>').replace('&lt;/span&gt;', '</span>')}</p>`) + `<div class="wfoot">${b}</div>`;
}
export function bodyM(m) {
  const S = m.state, sd = m.setsDone(), e = m.curEx(), s = e && m.nextSet(e), rd = m.readiness(), any = m.anyDone(); let t, sub, bs;
  const rg = `<button type="button" class="ringbtn" data-act="t.sheet|ready" aria-label="${sd[0]} of ${sd[1]} sets. Open goals and readiness">${ring(S.restDay || !sd[1] ? 0 : sd[0] / sd[1], 92, S.restDay ? '—' : sd[0], S.restDay ? 'rest' : 'of ' + sd[1])}</button>`;
  const n = m.live().length;
  if (S.restDay) { t = 'Rest day'; sub = 'Walk, stretch, sleep well'; bs = btn('plan', 'Back to the plan', 'btn--neutral'); }
  else if (S.saved) { t = plan(S) + ' saved'; sub = sd[0] + ' sets · ' + m.prs().length + ' new bests'; bs = btn('sheet|finished', 'Summary', 'btn--neutral') + btn('sheet|cardio', 'Cardio', 'btn--plain'); }
  else if (!S.checkin && !any && !S.past) { t = plan(S); sub = n + ' exercises · 55 min'; bs = btn('sheet|checkin', 'Check in', 'btn--primary') + btn('sheet|workout', 'Preview', 'btn--plain'); }
  else if (!any) { t = plan(S); sub = rd ? `<i class="tone ${rd.tone}"></i>${rd.lab} · ${n} exercises` : n + ' exercises'; bs = btn('sheet|guided', 'Start guided', 'btn--primary', 'play') + btn('sheet|workout', 'Preview', 'btn--plain'); }
  else if (s) { const i = e.sets.indexOf(s); t = e.name; sub = S.rest.on ? `Rest <span data-rest>${mmss(m.restLeft())}</span> · then set ${i + 1}` : `Set ${i + 1} · ${n2(s.w)} ${e.unit} × ${s.r || (e.last[i] || [0, e.prog.reps || e.rr[1]])[1] || e.rr[1]}`; bs = btn('logset', 'Log set', 'btn--primary') + btn('sheet|guided', 'Guided', 'btn--plain'); }
  else { t = 'All sets logged'; sub = sd[0] + ' sets'; bs = btn('save', 'Save workout', 'btn--primary', 'check'); }
  if (S.past) { sub = m.decor.day() + ' · ' + sub; bs = bs.replace(/<button[^>]*btn--plain[\s\S]*?<\/button>/, '') + btn('day.today', 'Today', 'btn--plain'); }
  return `<div class="mh">${rg}<div class="mc"><b>${esc(t)}</b><span class="wsub">${sub}</span><div class="wrow2">${bs}</div></div></div>`;
}
export function logger(m, opt = {}) {
  const S = m.state, e = m.curEx(); if (!e) return pastRow(m) + `<p class="wsub">${S.past ? 'Nothing planned that day.' : 'No exercises left today.'}</p>`;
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
// X: the Wide/Tall module (widget-views-wide.js), needed for those two sizes only
export function widgetBody(m, size, look = 'precision', X = null) { return size === 'S' ? bodyS(m, look) : size === 'M' ? bodyM(m) : size === 'L' ? bodyL(m) : X.bodyWT(m, size); }
