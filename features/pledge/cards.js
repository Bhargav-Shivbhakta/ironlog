// The Insights card as HTML (plain advice first, the numbers behind "Why?"). Kept apart from insights.js so opening a sheet does not load the Insights engine.
import { ic, esc } from './html.js';

const table = (t) => `<table class="ic-table"><caption>${esc(t.title)}</caption><thead><tr>${t.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(typeof x === 'number' ? x.toLocaleString('en-US') : x)}</td>` : `<th scope="row">${esc(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
export function cardHtml(c, open) {
  const w = c.why || {}, id = 'ic-' + c.id;
  return `<article class="card insight ic" aria-labelledby="${id}-h"><div class="q"><span class="qi">${ic('flag', 'icon--s')}</span><span>${esc(c.question)}</span>${c.badge ? `<span class="status">${esc(c.badge)}</span>` : ''}</div><h3 class="t-title-2" id="${id}-h">${esc(c.headline)}</h3><p class="ic-sup">${esc(c.support)}</p>` +
    `<div class="ic-act"><button type="button" class="btn btn--plain btn--s" data-act="p.ins.why|${c.id}" aria-expanded="${!!open}" aria-controls="${id}-w">Why?</button></div>` +
    `<div class="ic-why" id="${id}-w"${open ? '' : ' hidden'}>${(w.numbers || []).length ? `<ul class="ic-nums">${w.numbers.map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b>${n.note ? `<small>${esc(n.note)}</small>` : ''}</li>`).join('')}</ul>` : ''}${(w.tables || []).map(table).join('')}</div></article>`;
}
