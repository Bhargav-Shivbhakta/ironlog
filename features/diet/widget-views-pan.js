// The lines of the widget that come from outside the day (v.pan, v.ban): the training-day offer and the faster-pace line (they need the pace and automation code), and the low-stock line.
// The low-stock line of the widget (L, Wide, Tall): what the next planned meal needs that Grocery has run low on, and a one-tap "Add to my list".
// It reads Grocery's stock, so the Today peek does not draw it (v.pan is empty there); the full widget adds it (widget-views.js widgetBody).
import { ic, esc, btn, cap, list } from './html.js';

// the offer to use the training-day target (when the day has no note yet) and the faster-pace line; they sit between the training note and the weekly check
export const banLine = (v) => (!v.trainNote && v.trainProposal ? `<div class="dw-link dw-train" role="group" aria-label="Training day"><span>${esc(v.trainProposal)}</span>${btn('train.use', 'Use it', 'btn--secondary')}${btn('train.no', 'Not today', 'btn--plain')}</div>` : '') + (v.fasterLine ? `<p class="dw-fast" role="status">${esc(v.fasterLine)}</p>` : '');

export function panLine(v) {
  if (!v.isToday) return '';
  const nd = v.needed.filter((x) => !x.listed);
  if (!nd.length) { const on = v.needed.filter((x) => x.listed); if (!on.length) return ''; return `<div class="dw-pan ok"><button type="button" class="dw-tap" data-act="d.sheet|pantry">${ic('circle-check')}<span>${cap(list(on.map((p) => p.name.toLowerCase())))}${on.length > 1 ? ' are' : ' is'} on your list</span></button></div>`; }
  const a = nd[0], w = a.status === 'finished' ? ' is out' : ' is low', more = nd.length > 1 ? ' +' + (nd.length - 1) : '';
  return `<div class="dw-pan"><button type="button" class="dw-tap" data-act="d.sheet|low" aria-label="${esc(a.name)}${w}, needed for ${a.slot.toLowerCase()}. Choose what to buy">${ic('shopping-basket')}<span><b>${esc(a.name)}${w}</b> · for ${a.slot.toLowerCase()}${more}</span></button>${btn('buy', 'Add to my list', 'btn--plain', '', 'Add ' + list(nd.map((x) => x.name.toLowerCase())) + ' to my list')}</div>`;
}

// the same need, by meal (CEO 2026-12-25): said inside the meal's row (widget-views-core.js mrow) instead of a line of its own, so no meal drops off the card
export function needFor(v) {
  if (!v.isToday) return {}; const out = {};
  for (const x of v.needed || []) { const k = String(x.slot || '').toLowerCase(), o = out[k] || (out[k] = { miss: [], on: [], out: false });
    if (x.listed) o.on.push(x.name.toLowerCase()); else { o.miss.push(x.name.toLowerCase()); if (x.status === 'finished') o.out = true; } }
  return out;
}
// the row's part for one planned meal: {line, buy} or null (widget-views-core.js mrow); need = needFor(v)
export const needRow = (need) => (r) => {
  const n = need[String(r.slot || '').toLowerCase()]; if (!n) return null; const miss = n.miss;
  if (!miss.length) return n.on.length ? { line: `<span class="dw-need ok">${esc(cap(n.on[0]))} on your list</span>`, buy: '' } : null;
  return { line: `<span class="dw-need">${esc(cap(miss[0]))}${miss.length > 1 ? ' +' + (miss.length - 1) : ''} ${n.out ? 'is out' : 'is low'}</span>`,
    buy: `<button type="button" class="icon-btn dw-buy" data-act="d.buy" aria-label="${esc(cap(miss.join(', ')))} ${miss.length > 1 ? 'are' : 'is'} ${n.out ? 'out' : 'low'}, needed for ${r.slot.toLowerCase()}. Add to my list">${ic('shopping-basket')}</button>` };
};
