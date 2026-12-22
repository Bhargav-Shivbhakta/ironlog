// Laptop · Pantry (design/grocery-10.html l10): a table with place filters, search and sort; the open item and Use it up beside it.
import { PLACES, placeOf as keptAt } from '../../engines/grocery/places.js';
import { ic, esc, money2, fmtDate } from './html.js';
import { pane, head, lbtn, ul, status, empty } from './laptop-util.js';
import { daysBetween } from '../../engines/time/civil.js';

// The same place the phone pantry shows (engines/grocery/places.js).
const placeOf = (r) => keptAt(r.product, r.inv);
const SORTS = [['useby', 'Use by, soonest'], ['name', 'Name'], ['place', 'Place'], ['left', 'Amount left']];
const LEFT = { finished: 0, low: 1, quarter: 2, half: 3, most: 4, full: 5 };

export async function prepPantry(ctx) {
  const { m, st } = ctx; st.pa = st.pa || { place: 'All', cat: 'all', sort: 'useby', q: '', only: {} };
  if (ctx.has('useup')) await ctx.api.prep('useup'); st.waste = await m.g.wasteCandidates();
  if (st.picked !== 'none' && !m.D.rows.some((r) => r.product.id === st.picked)) st.picked = (visibleRows(ctx).find((r) => r.tracked) || { product: {} }).product.id;
}

// days until it runs out or must be used; a date the person set wins over the estimate
const due = (ctx, r) => (r.inv.expiry ? daysBetween(ctx.today(), r.inv.expiry) : r.pred ? Math.floor(r.pred.daysLeft) : null);
function useBy(ctx, r) {
  if (!r.tracked) return status('—');
  if (r.inv.expiry) { const d = due(ctx, r); return d < 0 ? status('Past use-by', 'danger', 'triangle-alert') : d === 0 ? status('Today', 'warn', 'hourglass') : d <= 14 ? status(d + ' day' + (d === 1 ? '' : 's'), d <= 2 ? 'warn' : 'plan') : status(fmtDate(r.inv.expiry)); }
  if (!r.pred) return status('—'); const d = Math.floor(r.pred.daysLeft);
  return d <= 0 ? status('Run out', 'warn') : d > 60 ? status('Months') : status('Lasts ' + d + ' day' + (d === 1 ? '' : 's'));
}
const isLow = (r) => r.status === 'low' || r.status === 'finished';
const soon = (ctx, r) => r.tracked && r.inv.expiry && due(ctx, r) <= 3;

export function visibleRows(ctx) {
  const { m, st } = ctx, f = st.pa, q = f.q.trim().toLowerCase(), only = Object.keys(f.only).filter((k) => f.only[k]);
  const rows = m.D.rows.filter((r) => (f.cat === 'all' || (r.product.category || 'food') === f.cat) && (f.place === 'All' || placeOf(r) === f.place) && (!q || r.product.name.toLowerCase().includes(q))
    && (!only.length || only.some((k) => (k === 'soon' ? soon(ctx, r) || (r.pred && r.pred.daysLeft <= 3 && r.tracked) : k === 'low' ? r.tracked && isLow(r) : !r.tracked))));
  const key = { useby: (r) => { const d = r.tracked ? due(ctx, r) : null; return d == null ? 1e9 : d; }, left: (r) => (r.tracked ? (LEFT[r.status] ?? r.inv.onHand ?? 0) : 1e9), place: placeOf, name: (r) => r.product.name.toLowerCase() }[f.sort];
  return rows.sort((a, b) => { const x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : a.product.name.localeCompare(b.product.name); });
}

export function tableBody(ctx) {
  const { m, st } = ctx, D = m.D, onList = (p) => D.items.some((x) => x.pid === p.id);
  return visibleRows(ctx).map((r) => { const p = r.product, sel = st.picked === p.id, left = r.tracked ? status(m.STATUS_LABEL[r.status], isLow(r) ? 'warn' : 'plan') : status('Not counted');
    const act = !r.tracked ? lbtn('g.have|' + esc(p.id), 'I have it', 'btn--plain btn--s') : soon(ctx, r) ? lbtn('g.lapgo|cook', 'Cook', 'btn--plain btn--s', 'cooking-pot') : isLow(r) ? (onList(p) ? status('On the list', 'done', 'check') : lbtn('g.addp|' + esc(p.id), 'Add', 'btn--plain btn--s', 'plus')) : '';
    return `<tr${sel ? ' class="pt-sel" aria-selected="true"' : ''}><th scope="row"><button type="button" class="pt-open" data-act="g.lappick|${esc(p.id)}">${esc(p.name)}</button></th><td><span class="pt-pl">${esc(placeOf(r))}</span></td><td>${left}</td><td>${useBy(ctx, r)}</td><td class="pt-a">${act}</td></tr>`; }).join('') || `<tr><td colspan="5">${empty(D.rows.length ? 'Nothing matches.' : 'Nothing counted yet. Finish a trip, or use Set up my pantry in More.')}</td></tr>`;
}

function editor(ctx) {
  const { m, st } = ctx, r = m.D.rows.find((x) => x.product.id === st.picked);
  if (!r) return '';
  const p = r.product, locs = [...new Set([...PLACES, placeOf(r)])];
  const body = r.tracked ? `<div class="field"><span class="field-label">How much is left</span><div class="chips" role="group" aria-label="How much is left">${m.PST.map((s) => `<button type="button" class="chip" data-act="g.pst|${esc(p.id)}~${s}" aria-pressed="${m.STATUS_LABEL[r.status] === s}">${s}</button>`).join('')}</div></div>` +
    `<div class="d-two"><label class="field"><span class="field-label">On hand (${esc(p.purchaseUnit || 'unit')})</span><input class="input" inputmode="decimal" value="${esc(+(r.inv.onHand || 0).toFixed(2))}" data-chg="g.onhand|${esc(p.id)}" aria-label="How much of ${esc(p.name)} you have"></label><label class="field"><span class="field-label">Place</span><span class="selwrap"><select class="input" data-chg="g.loc|${esc(p.id)}" aria-label="Place of ${esc(p.name)}">${locs.map((l) => `<option${l === placeOf(r) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${ic('chevron-down')}</span></label>` +
    `<label class="field full"><span class="field-label">Use by</span><input class="input" type="date" value="${esc(r.inv.expiry || '')}" data-chg="g.exp|${esc(p.id)}" aria-label="Use by date of ${esc(p.name)}"></label></div>` : `<p class="lempty">Not counted yet.</p>${lbtn('g.have|' + esc(p.id), 'I have it', 'btn--secondary')}`;
  const d = r.tracked ? due(ctx, r) : null;
  return pane(p.name, head(p.name, placeOf(r) + (r.inv.expiry ? ' · ' + (d < 0 ? 'past use-by' : d === 0 ? 'use today' : 'use in ' + d + ' days') : ''), `<button type="button" class="icon-btn" data-act="g.lappickclose" aria-label="Close item">${ic('x')}</button>`), body, 'lpane');
}

function useUp(ctx) {
  const waste = ctx.st.waste || [], c = ctx.has('useup') ? ctx.api.view('useup') : null;
  const body = (c ? `<div class="lframe">${c.b}</div>` : '') +
    (waste.length ? `<p class="d-gh">Past use-by</p>` + ul(waste.map((u) => `<div class="row"><span class="row-text"><span class="row-title">${esc(u.product.name)}</span><span class="row-sub">Use-by ${esc(fmtDate(u.expiry))} · about ${money2(u.value)}</span></span>${lbtn('g.waste|' + esc(u.product.id), 'Threw it out', 'btn--plain btn--s', 'trash-2')}</div>`)) : '') +
    lbtn('g.lapgo|cook', 'Cook together', 'btn--primary btn--block', 'cooking-pot');
  return pane('Use it up', head('Use it up'), body, 'lpane');
}
function running(ctx) {
  const D = ctx.m.D, pr = D.predicted, lo = D.low, onList = (p) => D.items.some((x) => x.pid === p.id);
  const extra = lo.filter((p) => !pr.some((x) => x.product.id === p.id));
  if (!pr.length && !lo.length) return '';
  const body = (pr.length ? ul(pr.map((n) => { const d = Math.max(0, Math.floor(n.pred ? n.pred.daysLeft : 0)); return `<div class="row"><span class="row-text"><span class="row-title">${esc(n.product.name)}</span><span class="row-sub">${d <= 0 ? 'Finished' : 'About ' + d + ' day' + (d === 1 ? '' : 's') + ' left'}</span></span>${onList(n.product) ? status('On the list', 'done', 'check') : lbtn('g.addp|' + esc(n.product.id), 'Add', 'btn--secondary btn--s', 'plus')}</div>`; })) : '') +
    (extra.length ? `<p class="lnote">${extra.length} low or finished: ${esc(extra.map((p) => p.name).join(', '))}</p>` : '') +
    `<div class="d-act">${pr.length > 1 ? lbtn('g.addpred', 'Add all (' + pr.length + ')', 'btn--secondary btn--s', 'plus') : ''}${extra.length ? lbtn('g.addlow', 'Add low to list', 'btn--plain btn--s', 'plus') : ''}</div>`;
  return pane('Running low', head('Running low'), body, 'lpane');
}

export function renderPantry(ctx) {
  const { m, st } = ctx, f = st.pa, places = ['All', ...PLACES];
  const chip = (act, on, label) => `<button type="button" class="chip" data-act="${act}" aria-pressed="${!!on}">${esc(label)}</button>`;
  const n = visibleRows(ctx).length;
  return `<div class="ltools"><div class="chips" role="group" aria-label="Place">${places.map((p) => chip('g.lapplace|' + esc(p), f.place === p, p)).join('')}</div><span class="ltools-r"><span class="chips" role="group" aria-label="Show only">${[['soon', 'Use soon'], ['low', 'Running low'], ['un', 'Not counted']].map(([k, l]) => chip('g.laponly|' + k, f.only[k], l)).join('')}</span>${lbtn('g.lapwhy', 'Why?', 'btn--plain btn--s', null, ` aria-expanded="${!!st.why}"`)}<span class="input-wrap ltools-s">${ic('search', 'icon--s lead')}<input class="input" id="lp-q" type="search" placeholder="Find in the pantry" aria-label="Find in the pantry" value="${esc(f.q)}"></span>` +
    `<label class="ltools-sort"><span class="field-label">Sort</span><span class="selwrap"><select class="input" data-chg="g.lapsort" aria-label="Sort the pantry">${SORTS.map(([v, l]) => `<option value="${v}"${f.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>${ic('chevron-down')}</span></label></span></div>` +
    `<div class="chips" role="group" aria-label="Category">${[['all', 'Everything'], ['food', 'Food'], ['household', 'Household'], ['skin', 'Skin']].map(([v, l]) => chip('g.lapcat|' + v, f.cat === v, l)).join('')}</div>` +
    `<div class="lcols lcols--pantry"><div class="lcol">` + pane('Pantry', `<div class="ph"><h2 class="ph-t" id="lp-n">${n} item${n === 1 ? '' : 's'}</h2></div>`,
      (st.why ? `<p class="basis">${ic('info', 'icon--s')}<span>“Lasts” is worked out from how fast you use it. Dates you set come first. Check the pack.</span></p>` : '') +
      `<div class="pt-w"><table class="pt"><caption class="sr-only">Pantry</caption><thead><tr><th scope="col">Item</th><th scope="col">Place</th><th scope="col">Left</th><th scope="col">Use by</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead><tbody id="lp-rows">${tableBody(ctx)}</tbody></table></div>`) +
    `</div><div class="lcol lside">${editor(ctx)}${running(ctx)}${useUp(ctx)}</div></div>`;
}
