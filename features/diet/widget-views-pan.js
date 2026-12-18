// The low-stock line of the widget (L, Wide, Tall): what the next planned meal needs that Grocery has run low on, and a one-tap "Add to my list".
// It reads Grocery's stock, so the Today peek does not draw it (v.pan is empty there); the full widget adds it (widget-views.js widgetBody).
import { ic, esc, btn, cap, list } from './html.js';

export function panLine(v) {
  if (!v.isToday) return '';
  const nd = v.needed.filter((x) => !x.listed);
  if (!nd.length) { const on = v.needed.filter((x) => x.listed); if (!on.length) return ''; return `<div class="dw-pan ok"><button type="button" class="dw-tap" data-act="d.sheet|pantry">${ic('circle-check')}<span>${cap(list(on.map((p) => p.name.toLowerCase())))}${on.length > 1 ? ' are' : ' is'} on your list</span></button></div>`; }
  const a = nd[0], w = a.status === 'finished' ? ' is out' : ' is low', more = nd.length > 1 ? ' +' + (nd.length - 1) : '';
  return `<div class="dw-pan"><button type="button" class="dw-tap" data-act="d.sheet|low" aria-label="${esc(a.name)}${w}, needed for ${a.slot.toLowerCase()}. Choose what to buy">${ic('shopping-basket')}<span><b>${esc(a.name)}${w}</b> · for ${a.slot.toLowerCase()}${more}</span></button>${btn('buy', 'Add to my list', 'btn--plain', '', 'Add ' + list(nd.map((x) => x.name.toLowerCase())) + ' to my list')}</div>`;
}
