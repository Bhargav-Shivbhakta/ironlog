// Suggested daily goal from body weight (CEO 2026-12-23). The weight comes from check-ins (Training, Diet) or is typed here and never saved;
// "Use it" sets the goal with Undo, and the goal stays editable in Water settings. Loaded when first opened.
import { esc, btn } from './html.js';
import { goalFromWeight, GUIDE, toKg } from '../../engines/water/goal-weight.js';
import { big } from './views-core.js';
import { unit as unitOf, weightText } from '../../core/region/region.js';

const bodyUnit = () => { try { return unitOf('body'); } catch { return 'kg'; } };
export function goalSheet(v, D) {
  const G = D.goal || {}, kg = G.kg || (G.from && G.from.kg) || null, ml = kg ? goalFromWeight(kg) : null, u = bodyUnit();
  const who = G.typed ? 'the weight you typed' : G.from ? 'your last weigh-in' : '';
  return { t: 'Suggested goal', sub: 'From your body weight',
    b: (ml ? `<p class="wq">${esc(big(v, ml))} a day</p><p class="wsub">From ${esc(who)}, ${esc(weightText(kg))}. Your goal now: ${esc(big(v, v.goal))}.</p>` +
        `<div class="wrow2">${ml !== v.goal ? btn('wt.goaluse|' + ml, 'Use ' + big(v, ml), 'btn--primary', 'check') : '<span class="wsub">That is your goal already.</span>'}</div>` : '') +
      `<div class="frow"><label class="lab" for="wt-kg">${ml ? 'Use another weight' : 'Your weight'} (${esc(u)})</label><div class="wrow2"><input class="input" id="wt-kg" inputmode="decimal" autocomplete="off" data-bind="goal.w" value="${esc(G.w || '')}" aria-label="Your weight in ${esc(u)}">${btn('wt.goalcalc', 'Suggest', 'btn--secondary')}</div>${G.err ? `<p class="ferr" role="alert">${esc(G.err)}</p>` : ''}</div>` +
      `<p class="wsub">${esc(GUIDE)}</p>` };
}
export const typedKg = (text) => toKg(text, bodyUnit());
