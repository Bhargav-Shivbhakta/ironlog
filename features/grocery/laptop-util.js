// Small shared pieces of the laptop pages (design/grocery-10.html l2-l12).
import { ic, esc, money2, tk, fmtDate } from './html.js';
import { weekday } from '../../engines/time/civil.js';

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dayName = (iso) => NAMES[weekday(iso)];
export const weekdayDate = (iso) => dayName(iso).slice(0, 3) + ' ' + fmtDate(iso);
export const qtyText = (x) => (!x.u ? String(x.q > 1 ? x.q : 1) : x.q > 1 ? x.q + ' × ' + x.u : x.u);

export const pane = (label, head, body, cls) => `<section class="pane${cls ? ' ' + cls : ''}" aria-label="${esc(label)}">${head || ''}${body || ''}</section>`;
export const head = (title, sub, right) => `<div class="ph"><h2 class="ph-t">${esc(title)}${sub ? `<span class="ph-s">${esc(sub)}</span>` : ''}</h2>${right || ''}</div>`;
export const lbtn = (act, label, cls, icn, extra) => `<button type="button" class="btn ${cls || 'btn--neutral'}" data-act="${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}<span>${label}</span></button>`;
export const ul = (items, cls) => `<ul class="list${cls ? ' ' + cls : ''}" role="list">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
export const status = (text, kind, icn) => `<span class="status status--${kind || 'plan'}">${icn ? ic(icn, 'icon--s') : ''}${esc(text)}</span>`;
export const empty = (text) => `<p class="lempty">${esc(text)}</p>`;

// The lines of a week by store, then by aisle section. The engine's own store grouping is used when it is there (G10-API "Store-aware lists").
export async function grouped(m) {
  const D = m.D, byId = new Map(D.items.map((x) => [x.id, x]));
  if (m.g.stores && m.g.stores.grouped) {
    const g = await m.g.stores.grouped(D.wk);
    return g.map((s) => ({ store: s.store, sections: s.sections.map((c) => ({ section: c.section, items: c.lines.map((l) => byId.get(l.id)).filter(Boolean) })).filter((c) => c.items.length) })).filter((s) => s.sections.length);
  }
  const names = [...new Set([...D.stores, ...D.items.map((x) => x.s)])], order = Array.isArray(D.order) ? D.order : [];
  const at = (c) => { const i = order.indexOf(c); return i < 0 ? 999 : i; };
  return names.map((store) => { const l = D.items.filter((x) => x.s === store), secs = [...new Set(l.map((x) => x.c))].sort((a, b) => at(a) - at(b));
    return { store, sections: secs.map((section) => ({ section, items: l.filter((x) => x.c === section) })) }; }).filter((s) => s.sections.length);
}
export const storeTotals = (s) => { const l = s.sections.flatMap((c) => c.items); return { n: l.length, total: l.reduce((a, x) => a + (x.done ? (x.pp != null ? x.pp : x.p) * x.b : x.p * x.q), 0) }; };
export const storeHead = (s) => { const t = storeTotals(s); return `<p class="d-colh">${ic('store', 'icon--s')}<span class="lstore-name">${esc(s.store)}</span><span class="lstore-n">${t.n} item${t.n === 1 ? '' : 's'} · ${money2(t.total)}</span></p>`; };
export const lineTick = (x) => tk('g.tick|' + x.id, x.done, (x.done ? 'Not bought: ' : 'Bought: ') + x.n);
