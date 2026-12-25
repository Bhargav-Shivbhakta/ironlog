// Suggested daily goal from body weight (CEO 2026-12-23). The weight comes from check-ins (Training, Diet) or is typed here and never saved;
// "Use it" sets the goal with Undo, and the goal stays editable in Water settings. Loaded when first opened.
import { esc, btn } from './html.js';
import { goalFromWeight, GUIDE, toKg, ACTIVITY, CLIMATE, whyLines } from '../../engines/water/goal-weight.js';
import { big } from './views-core.js';
import { unit as unitOf, weightText } from '../../core/region/region.js';

const bodyUnit = () => { try { return unitOf('body'); } catch { return 'kg'; } };
export function goalSheet(v, D) {
  const vv = v;
  const G = D.goal || {}, kg = G.kg || (G.from && G.from.kg) || null, o = { activity: G.activity || 'low', climate: G.climate || 'mild' }, ml = kg ? goalFromWeight(kg, o) : null, u = bodyUnit();
  const pick = (name, list, cur) => `<div class="chips" role="group" aria-label="${name}">${list.map(([k, l]) => `<button type="button" class="chip" data-act="wt.goalset|${name === 'How active' ? 'activity' : 'climate'}~${k}" aria-pressed="${k === cur}">${esc(l)}</button>`).join('')}</div>`;
  const why = kg ? `<button type="button" class="btn btn--plain btn--s" data-act="wt.goalwhy" aria-expanded="${!!G.why}" aria-controls="wt-gwhy">Why?</button><ul class="list" id="wt-gwhy"${G.why ? '' : ' hidden'}>${whyLines(kg, o).map(([l, v], i, a) => `<li><div class="row d-static"><span class="row-text"><span class="row-title">${esc(l)}</span></span><span class="row-trail">${i === a.length - 1 ? '' : i ? '+ ' : ''}${esc(big(vv, v))}</span></div></li>`).join('')}</ul>` : '';
  const who = G.typed ? 'the weight you typed' : G.from ? 'your last weigh-in' : '';
  return { t: 'Suggested goal', sub: 'From your body weight',
    b: (ml ? `<p class="wq">${esc(big(v, ml))} a day</p><p class="wsub">From ${who ? esc(who) + ', ' : ''}${esc(weightText(kg))}. Your goal now: ${esc(big(v, v.goal))}.</p>` +
        `<div class="frow"><span class="lab">How active</span>${pick('How active', ACTIVITY, o.activity)}</div><div class="frow"><span class="lab">Where you live</span>${pick('Where you live', CLIMATE, o.climate)}</div>${why}<div class="wrow2">${ml !== v.goal ? btn('wt.goaluse|' + ml, 'Use ' + big(v, ml), 'btn--primary', 'check') : '<span class="wsub">That is your goal already.</span>'}</div>` : '') +
      `<div class="frow"><label class="lab" for="wt-kg">${ml ? 'Use another weight' : 'Your weight'} (${esc(u)})</label><div class="wrow2"><input class="input" id="wt-kg" inputmode="decimal" autocomplete="off" data-bind="goal.w" value="${esc(G.w || '')}" aria-label="Your weight in ${esc(u)}">${btn('wt.goalcalc', 'Suggest', 'btn--secondary')}</div>${G.err ? `<p class="ferr" role="alert">${esc(G.err)}</p>` : ''}</div>` +
      `<p class="wsub">${esc(GUIDE)}</p>` };
}
export const typedKg = (text) => toKg(text, bodyUnit());
