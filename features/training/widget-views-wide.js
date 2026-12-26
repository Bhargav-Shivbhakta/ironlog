// The Training widget's Wide and Tall bodies (and the lists and goal rings only they and the sheets use). The peek imports this file only when a Wide or Tall widget is drawn.
import { ic, esc, btn, ring, fmtN } from './html-core.js';
import { n2 } from './model-view.js';
import { logger, doneView, restView, plan } from './widget-views-core.js';

function readyLine(m) {
  const rd = m.readiness();
  if (!rd) return `<button type="button" class="rline" data-act="t.sheet|checkin"><b>${ic('clipboard-check', 'icon--s')}Check in for readiness</b></button>`;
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
  return goalsRow(m) + readyLine(m) + '<div class="divider"></div>' + (S.restDay ? restView(m) : S.saved ? doneView(m, 5) : logger(m, { all: true, big: true }) + upNext(m)) + streakLine(m); }
// the exercises after this one; nothing (no empty heading) when there are none, as for a new user with no programme
const upNext = (m) => { const l = exList(m, 5, true); return l ? '<p class="mini-h">Up next</p>' + l.replace(/class="wl jump"/g, 'class="wl jump xr"') : ''; };
export const bodyWT = (m, size) => (size === 'W' ? bodyW(m) : bodyT(m));
