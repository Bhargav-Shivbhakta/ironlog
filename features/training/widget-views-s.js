// The Small body (ported from design/widgets/training.html bodyS): the peek imports only this file for a Small widget.
import { esc, btn, mmss } from './html-core.js';
import { setNo, plan } from './widget-views-base.js';
export { headTools } from './widget-views-base.js';

export const tile = (look, p, big, small) => {
  if (look === 'daylight') { const c = 119.4; return `<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.min(1, p))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; }
  const bar = `<div class="t-bar"><i style="width:${Math.round(Math.min(1, p) * 100)}%"></i></div>`;
  return (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`) + bar;
};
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
