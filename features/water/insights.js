// Water insight cards (design/analytics-mockup.html): plain advice first, numbers behind "Why?". The rules are in engines/insights (D5 "Did I drink enough?",
// X5 water and energy); this file gathers the inputs (water from the Water engine, energy ratings from the check-ins) and draws the cards.
import { createStandard } from '../../engines/insights/index.js';
import { loadRecords, buildData } from '../../engines/insights/adapters/index.js';
import { ic, esc } from './html.js';
import { dlabel } from './views-core.js';
// "2026-12-07" -> "Mon 7 Dec" wherever a card carries a date
export const friendly = (x) => String(x).replace(/\b\d{4}-\d{2}-\d{2}\b/g, dlabel);

const eng = createStandard(), IDS = /^(D5|X5)$/;
const NEEDS_Q = { D5: 'Did I drink enough?', X5: 'Does water help my energy?' };
export async function insightData(store, today) {
  const rec = await loadRecords(store, today, { kinds: ['water', 'checkins'] }).catch(() => ({ water: [], checkins: [] }));
  return buildData(rec, { today, me: 'me', partner: null, dateOf: (x) => x });
}
const run = (data, today) => eng.run(data, { today, viewer: 'me', owner: 'me', levelOf: () => 'view' }).filter((c) => IDS.test(c.id));
export const buildCards = (data, today) => run(data, today).filter((c) => !c.needs);
export const needsOf = (data, today) => run(data, today).filter((c) => c.needs).map((c) => ({ id: c.id, needs: c.needs, question: NEEDS_Q[c.id] }));
const table = (t) => `<table class="ic-table"><caption>${esc(t.title)}</caption><thead><tr>${t.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(typeof x === 'number' ? x.toLocaleString('en-US') : friendly(x))}</td>` : `<th scope="row">${esc(friendly(x))}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
export function cardHtml(c, open) {
  const txt = (x) => esc(friendly(x));
  const w = c.why || {}, id = 'ic-' + c.id;
  return `<article class="card insight ic" aria-labelledby="${id}-h"><div class="q"><span class="qi">${ic(c.id === 'D5' ? 'droplet' : 'zap', 'icon--s')}</span><span>${esc(c.question)}</span>${c.badge ? `<span class="status">${esc(c.badge)}</span>` : ''}</div>` +
    `<h3 class="t-title-2" id="${id}-h">${txt(c.headline)}</h3><p class="ic-sup">${txt(c.support)}</p>` +
    `<div class="ic-act">${c.action ? `<button type="button" class="btn btn--primary btn--s" data-act="wt.ins.do|${esc(c.action.id)}|${esc(JSON.stringify(c.action.params || {}))}">${esc(c.action.label)}</button>` : ''}<button type="button" class="btn btn--plain btn--s" data-act="wt.ins.why|${c.id}" aria-expanded="${!!open}" aria-controls="${id}-w">Why?</button></div>` +
    `<div class="ic-why" id="${id}-w"${open ? '' : ' hidden'}>${(w.numbers || []).length ? `<ul class="ic-nums">${w.numbers.map((n) => `<li><span>${txt(n.label)}</span><b>${txt(n.value)}</b>${n.note ? `<small>${txt(n.note)}</small>` : ''}</li>`).join('')}</ul>` : ''}${(w.tables || []).map(table).join('')}${w.summary ? `<p class="ic-note">${txt(w.summary)}</p>` : ''}${w.note ? `<p class="ic-note">${txt(w.note)}</p>` : ''}<p class="ic-basis">${txt(c.dataNote || (c.basis && c.basis.text) || '')}</p></div></article>`;
}
export function insightsSheet(D) {
  const cards = D.cards || [], needs = D.needs || [], open = D.open || new Set();
  const b = cards.map((c) => cardHtml(c, open.has(c.id))).join('') + needs.map((n) => `<article class="card insight ic ic-need"><p class="t-subhead semibold">${esc(n.question || n.id)}</p><p class="ic-sup">Needs ${esc(String(n.needs).toLowerCase())}</p></article>`).join('');
  return { t: 'Water insights', sub: 'What your drinks show', b: `<div class="ic-list">${b || '<p class="wsub">Nothing to say yet.</p>'}</div>` };
}
