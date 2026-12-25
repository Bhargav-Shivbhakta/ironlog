// The Medium body (ported from design/widgets/training.html bodyM): the peek imports only this file for a Medium widget.
import { esc, btn, ring, mmss } from './html-core.js';
import { n2 } from './model-view.js';
import { plan } from './widget-views-base.js';
export { headTools } from './widget-views-base.js';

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
