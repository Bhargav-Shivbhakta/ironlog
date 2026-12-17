// The widget bodies S, M, L, Wide, Tall: ported from design/widgets/training.html (bodyS ... bodyT) onto the model (model.js).
import { ic, esc, btn, tk, ring, effSeg, mmss, fmtN } from './html.js';
import { n2 } from './model.js';

const tile = (look, p, big, small) => {
  if (look === 'daylight') { const c = 119.4; return `<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.min(1, p))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; }
  const bar = `<div class="t-bar"><i style="width:${Math.round(Math.min(1, p) * 100)}%"></i></div>`;
  return (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`) + bar;
};
const setNo = (e, s) => (s ? e.sets.indexOf(s) + 1 : 0);
const plan = (S) => S.planName;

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
  else if (!S.checkin && !any) { sub = plan(S) + ' · 55 min'; b = btn('sheet|checkin', 'Check in', 'btn--primary'); }
  else if (!any) { sub = plan(S) + ' · 55 min'; b = btn('sheet|guided', 'Start', 'btn--primary', 'play'); }
  else { sub = S.rest.on ? `Rest <span data-rest>${mmss(m.restLeft())}</span>` : s ? 'Next: ' + e.name : 'All sets logged'; b = s ? btn('logset', 'Log set ' + setNo(e, s), 'btn--primary') : btn('save', 'Save', 'btn--primary'); }
  const pre = !any && !S.saved, big = pre ? m.live().length : sd[0], small = pre ? (look === 'almanac' ? 'exercises today' : 'exercises') : 'of ' + sd[1] + ' sets';
  return tile(look, sd[1] ? sd[0] / sd[1] : 0, big, small) + (look !== 'precision' ? '' : `<p class="wsub" style="overflow-wrap:anywhere">${esc(sub).replace('&lt;span data-rest&gt;', '<span data-rest>').replace('&lt;/span&gt;', '</span>')}</p>`) + `<div class="wfoot">${b}</div>`;
}
export function bodyM(m) {
  const S = m.state, sd = m.setsDone(), e = m.curEx(), s = e && m.nextSet(e), rd = m.readiness(), any = m.anyDone(); let t, sub, bs;
  const rg = `<button type="button" class="ringbtn" data-act="t.sheet|ready" aria-label="${sd[0]} of ${sd[1]} sets. Open goals and readiness">${ring(S.restDay || !sd[1] ? 0 : sd[0] / sd[1], 92, S.restDay ? '—' : sd[0], S.restDay ? 'rest' : 'of ' + sd[1])}</button>`;
  const n = m.live().length;
  if (S.restDay) { t = 'Rest day'; sub = 'Walk, stretch, sleep well'; bs = btn('plan', 'Back to the plan', 'btn--neutral'); }
  else if (S.saved) { t = plan(S) + ' saved'; sub = sd[0] + ' sets · ' + m.prs().length + ' new bests'; bs = btn('sheet|finished', 'Summary', 'btn--neutral') + btn('sheet|cardio', 'Cardio', 'btn--plain'); }
  else if (!S.checkin && !any) { t = plan(S); sub = n + ' exercises · 55 min'; bs = btn('sheet|checkin', 'Check in', 'btn--primary') + btn('sheet|workout', 'Preview', 'btn--plain'); }
  else if (!any) { t = plan(S); sub = `<i class="tone ${rd.tone}"></i>${rd.lab} · ${n} exercises`; bs = btn('sheet|guided', 'Start guided', 'btn--primary', 'play') + btn('sheet|workout', 'Preview', 'btn--plain'); }
  else if (s) { const i = e.sets.indexOf(s); t = e.name; sub = S.rest.on ? `Rest <span data-rest>${mmss(m.restLeft())}</span> · then set ${i + 1}` : `Set ${i + 1} · ${n2(s.w)} ${e.unit} × ${s.r || (e.last[i] || [0, e.prog.reps || e.rr[1]])[1] || e.rr[1]}`; bs = btn('logset', 'Log set', 'btn--primary') + btn('sheet|guided', 'Guided', 'btn--plain'); }
  else { t = 'All sets logged'; sub = sd[0] + ' sets'; bs = btn('save', 'Save workout', 'btn--primary', 'check'); }
  return `<div class="mh">${rg}<div class="mc"><b>${esc(t)}</b><span class="wsub">${sub}</span><div class="wrow2">${bs}</div></div></div>`;
}
export function logger(m, opt = {}) {
  const S = m.state, e = m.curEx(); if (!e) return '<p class="wsub">No exercises left today.</p>';
  const idx = S.ex.indexOf(e), L = m.live(), pos = L.indexOf(e), s = m.nextSet(e), ci = s ? e.sets.indexOf(s) : e.sets.length - 1; let h = '';
  if (!m.anyDone() && S.warm.some((w) => !w[1])) { const wd = S.warm.filter((w) => w[1]).length; h += `<button type="button" class="wl warm${opt.big ? '' : ' xr'}" data-act="t.sheet|warm">${ic('flame')}<span class="t">Warm-up</span><span class="v">${wd} of ${S.warm.length} done</span>${ic('chevron-right', 'icon--s')}</button>`; }
  const done = e.sets.filter((x) => x.d).length;
  h += `<div class="exrow"><button type="button" class="icon-btn" data-act="t.go|-1" aria-label="Previous exercise">${ic('chevron-left')}</button><button type="button" class="exname" data-act="t.sheet|workout" aria-label="${esc(e.name)}, exercise ${pos + 1} of ${L.length}. Open the workout"><b>${esc(e.name)}</b><small>${e.supersetId != null ? ic('repeat', 'icon--s') : ''}<span class="dots" aria-label="${done} of ${e.sets.length} sets done">${e.sets.map((x) => `<i${x.d ? ' class="on"' : ''}></i>`).join('')}</span>${esc(m.lastTxt(e))}</small></button><button type="button" class="icon-btn" data-act="t.go|1" aria-label="Next exercise">${ic('chevron-right')}</button></div>`;
  const st = opt.all ? 0 : Math.max(0, ci - 1), TYPEI = { warmup: 'flame', drop: 'minus', failure: 'zap' };
  e.sets.forEach((x, i) => {
    const extra = !opt.all && i > ci, before = !opt.all && i < st, last = e.last[i];
    h += `<div class="setrow${x.d ? ' done' : ''}${i === ci && !x.d ? ' cur' : ''}${extra ? ' xr' : ''}${before ? ' xb' : ''}"><button type="button" class="n" data-act="t.sheet|setopt|${idx}|${i}" aria-label="Set ${i + 1} options: type ${x.type}${x.rpe ? ', RPE ' + x.rpe : ''}">Set ${i + 1}${x.pr ? ic('trophy') : TYPEI[x.type] ? ic(TYPEI[x.type]) : ''}</button>` +
      `<div class="input-wrap"><input class="input" inputmode="decimal" autocomplete="off" aria-label="Weight, set ${i + 1}, ${e.unit}" value="${n2(x.w)}" data-chg="w|${idx}|${i}"><span class="affix">${e.unit}</span></div>` +
      `<div class="input-wrap"><input class="input" inputmode="numeric" autocomplete="off" aria-label="Reps, set ${i + 1}" value="${x.r || ''}" placeholder="${last ? last[1] : e.prog.reps || e.rr[1]}" data-chg="r|${idx}|${i}"><span class="affix">reps</span></div>${tk('tick|' + idx + '|' + i, x.d, 'Set ' + (i + 1) + ' done')}</div>`;
  });
  if (S.rest.on) { const rs = S.ex[S.rest.ex].sets[S.rest.set] || {}, left = m.restLeft();
    h += `<div class="rest" role="group" aria-label="Rest timer"><div class="rest-top"><span class="rest-t">${ic('timer')}<b data-rest>${mmss(left)}</b>rest</span>${btn('rest.add', '+15 s', 'btn--plain')}${btn('rest.skip', 'Skip', 'btn--plain')}</div><div class="eff"><span>Set ${S.rest.set + 1} felt</span>${effSeg('eff', rs.e)}</div><div class="rest-p"><i data-restp style="width:${(S.rest.total ? (1 - left / S.rest.total) * 100 : 0).toFixed(1)}%"></i></div></div>`;
  } else h += `<div class="rowa"><div class="stepper" role="group" aria-label="Number of sets"><button type="button" data-act="t.rmset" aria-label="Remove a set"${e.sets.length < 2 ? ' disabled' : ''}>${ic('minus', 'icon--s')}</button><output>${e.sets.length} sets</output><button type="button" data-act="t.addset" aria-label="Add a set">${ic('plus', 'icon--s')}</button></div>${btn('same', 'Same as last', 'btn--neutral')}</div>`;
  return h + `<div class="rowb">${btn('skip', 'Skip', 'btn--neutral', 'skip-forward', ` aria-label="Skip ${esc(e.name)} today"`)}${btn('sheet|cardio', 'Cardio', 'btn--neutral', 'activity')}<span class="grow"></span>${btn('save', 'Save', 'btn--primary', 'check', ' aria-label="Save the workout"')}</div>`;
}
export function doneView(m, n) {
  const S = m.state; let h = `<div class="dn-hero"><b>${esc(plan(S))} saved</b><span>${S.savedAt ? S.savedAt + ' · ' : ''}${m.setsDone()[0]} sets · ${m.prs().length} new bests</span></div>`;
  h += m.live().map((e, i) => { const ds = e.sets.filter((s) => s.d), top = ds.slice().sort((a, b) => b.w - a.w)[0], all = ds.length === e.sets.length;
    return `<div class="wl${i >= n ? ' xr' : ''}${all || e.skip ? '' : ' past'}">${ic(e.skip ? 'skip-forward' : all ? 'circle-check' : 'circle-dashed', 'ck')}<span class="t"><span class="nm">${esc(e.name)}</span></span><span class="v">${e.skip ? 'Skipped' : !ds.length ? 'Not logged' : all ? n2(top.w) + ' × ' + top.r : ds.length + ' of ' + e.sets.length + ' sets'}</span></div>`; }).join('');
  if (S.cardio.length) h += `<div class="wl xr">${ic('activity', 'ck')}<span class="t">${esc(S.cardio[0].machine)}</span><span class="v">${S.cardio[0].duration} min</span></div>`;
  return h + `<div class="rowb">${btn('sheet|finished', 'Summary', 'btn--neutral')}${btn('sheet|cardio', 'Log cardio', 'btn--neutral', 'activity')}</div>`;
}
const restView = (m) => `<div class="dn-hero"><b>Rest day</b><span>${m.state.swappedFrom ? 'Swapped from ' + m.state.swappedFrom : 'Recovery is training too'}. A walk and a stretch are enough.</span></div><div class="rowb">${btn('plan', 'Back to the plan', 'btn--primary')}${btn('sheet|cardio', 'Log cardio', 'btn--neutral', 'activity')}</div>`;
export const bodyL = (m) => `<div class="sb">${m.state.restDay ? restView(m) : m.state.saved ? doneView(m, 3) : logger(m)}</div>`;
function readyLine(m) {
  const rd = m.readiness();
  if (!rd) return `<button type="button" class="rline" data-act="t.sheet|checkin"><b>${ic('clipboard-check', 'icon--s')}Check in for readiness</b><span>Weight, sleep, energy, soreness. About 20 seconds.</span></button>`;
  return `<button type="button" class="rline ${rd.tone}" data-act="t.sheet|ready"><b><i class="tone"></i>${rd.lab} · ${rd.sc} of 100</b><span>${rd.R.slice(0, 3).map((r) => r[1]).join(' · ')}</span></button>`;
}
export function exList(m, n, skipCur) {
  const S = m.state, e = m.curEx();
  return m.live().filter((x) => !skipCur || x !== e).map((x, i) => { const d = x.sets.filter((s) => s.d).length, all = d === x.sets.length;
    return `<button type="button" class="wl jump${i >= n ? ' xr' : ''}" data-act="t.jump|${S.ex.indexOf(x)}" aria-current="${x === e && !S.saved}">${ic(x.skip ? 'skip-forward' : all ? 'circle-check' : 'dumbbell', 'ck')}<span class="t"><span class="nm">${esc(x.name)}</span><small>${x.sets.length} × ${x.rr[0]}–${x.rr[1]} · ${n2(x.sets[0].w)} ${x.unit}</small></span><span class="v">${x.skip ? 'Skipped' : d + ' of ' + x.sets.length}</span></button>`; }).join('');
}
const streakLine = (m) => { const S = m.state; return `<div class="streak">${ic('flame')}<span><b>You ${S.streak[0]} days</b>${S.streak[1] != null ? ` · ${esc(S.partner)} ${S.streak[1]} days in a row` : ''}${(S.streaks || []).length > 1 ? ` · +${S.streaks.length - 1} more` : ''}</span></div>`; };
const wideSaved = (m) => `<p class="mini-h">Today in numbers</p><div class="stats"><div class="stat"><b>${Math.max(1, Math.round(m.state.dur / 60))} min</b><span>Time</span></div><div class="stat"><b>${fmtN(m.vol())}</b><span>kg lifted</span></div><div class="stat"><b>${m.setsDone()[0]}</b><span>Sets</span></div><div class="stat"><b>${m.prs().length}</b><span>New bests</span></div></div>`;
export function bodyW(m) { const S = m.state;
  return `<div class="wide-b"><div class="wide-l">${readyLine(m)}${S.saved ? wideSaved(m) : `<p class="mini-h">${esc(plan(S))} · ${m.live().length} exercises</p>` + exList(m, 3)}${streakLine(m)}</div><div class="wide-r">${S.restDay ? restView(m) : S.saved ? doneView(m, 4) : logger(m)}</div></div>`; }
export const goalsRow = (m) => `<div class="goals">${m.state.goals.map((g) => `<button type="button" class="goal" data-act="t.sheet|ready" aria-label="${g[0]} ${fmtN(g[2])} of ${fmtN(g[3])} ${g[1]}">${ring(g[3] ? g[2] / g[3] : 0, 46, '', '')}<span>${g[0]}</span><small>${g[3] >= 1000 ? (g[2] / 1000).toFixed(1) + 'k' : g[2]}</small><small>of ${g[3] >= 1000 ? (g[3] / 1000).toFixed(1) + 'k' : g[3]}</small></button>`).join('')}</div>`;
export function bodyT(m) { const S = m.state;
  return goalsRow(m) + readyLine(m) + '<div class="divider"></div>' + (S.restDay ? restView(m) : S.saved ? doneView(m, 5) : logger(m, { all: true, big: true }) + '<p class="mini-h">Up next</p>' + exList(m, 5, true).replace(/class="wl jump"/g, 'class="wl jump xr"')) + streakLine(m); }
export function widgetBody(m, size, look = 'precision') { return size === 'S' ? bodyS(m, look) : size === 'M' ? bodyM(m) : size === 'L' ? bodyL(m) : size === 'W' ? bodyW(m) : bodyT(m); }
