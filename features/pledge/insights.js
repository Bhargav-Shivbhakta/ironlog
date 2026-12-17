// Pledge insight cards (P1 to P3 in engines/insights): plain advice first, the numbers behind "Why?". The engine's Pledge input reads old log shapes, so the data
// for P1 to P3 is computed here from the Pledge engine (stats.insightInput) and put in after buildData, like Water does.
import { createStandard } from '../../engines/insights/index.js';
import { loadRecords, buildData } from '../../engines/insights/adapters/index.js';
import { ic, esc } from './html.js';

const eng = createStandard(), IDS = /^P[123]$/;
export async function insightData(store, today, engine) {
  const rec = await loadRecords(store, today, { kinds: [] }).catch(() => ({})); const data = buildData(rec, { today, me: 'me', partner: null, dateOf: (x) => x });
  data.pledge = engine.insightInput(); return data;
}
export function buildCards(data, today) { try { return eng.run(data, { today, viewer: 'me', owner: 'me', levelOf: () => 'view' }).filter((c) => IDS.test(c.id) && !c.needs); } catch { return []; } }
const table = (t) => `<table class="ic-table"><caption>${esc(t.title)}</caption><thead><tr>${t.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(typeof x === 'number' ? x.toLocaleString('en-US') : x)}</td>` : `<th scope="row">${esc(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
export function cardHtml(c, open) {
  const w = c.why || {}, id = 'ic-' + c.id;
  return `<article class="card insight ic" aria-labelledby="${id}-h"><div class="q"><span class="qi">${ic('flag', 'icon--s')}</span><span>${esc(c.question)}</span>${c.badge ? `<span class="status">${esc(c.badge)}</span>` : ''}</div><h3 class="t-title-2" id="${id}-h">${esc(c.headline)}</h3><p class="ic-sup">${esc(c.support)}</p>` +
    `<div class="ic-act"><button type="button" class="btn btn--plain btn--s" data-act="p.ins.why|${c.id}" aria-expanded="${!!open}" aria-controls="${id}-w">Why?</button></div>` +
    `<div class="ic-why" id="${id}-w"${open ? '' : ' hidden'}>${(w.numbers || []).length ? `<ul class="ic-nums">${w.numbers.map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b>${n.note ? `<small>${esc(n.note)}</small>` : ''}</li>`).join('')}</ul>` : ''}${(w.tables || []).map(table).join('')}</div></article>`;
}
