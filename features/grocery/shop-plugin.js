// Shopping mode and Finish trip (design/grocery-10.html p8, p10), plugged into the controller (G10-API.md). Phone sheets; on a laptop the pages in laptop-shop.js
// draw "shop" and "finish" themselves and only the actions here are shared. Ticking is the same action as everywhere (g.tick), so it has the same Undo.
import { ic, esc, money, money2, btn, tk, bar, sel, note, list, sec, blockBtn } from './html.js';
import * as A from './sheets-a.js';
import { warnText } from './widget-views.js';
import { tripView, finishTrip } from '../../engines/grocery/shop.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { useStyle } from './shop-style.js';

const view = (m, X) => tripView({ items: m.D.items, settings: m.D.s, aisle: m.D.aisle, products: m.D.products, store: X.shopStore });
const qtyText = (x) => (!x.u ? (x.q > 1 ? '× ' + x.q : '') : x.q > 1 ? x.q + ' × ' + x.u : x.u);
const whoFor = (D, id) => (D.people.find((p) => p.id === id) || {}).name;
function tags(m, X, x) {
  const raw = x.raw || {}, out = [], D = m.D, by = raw.askedBy || (['custom', 'substitute'].includes(raw.source) ? whoFor(D, raw.createdBy) : null);
  if (X.seen && !X.seen.has(x.id)) out.push(by ? 'New · ' + by : 'New'); else if (by) out.push('Added by ' + by);
  if (raw.claim) out.push((whoFor(D, raw.claim) || 'Someone') + ' is getting it');
  if (x.b > 0 && !x.done) out.push(x.b + ' of ' + x.q + ' in the cart');
  if (x.urgent) out.push('Urgent');
  if (x.memo) out.push(x.memo);
  return out;
}
function row(m, X, x) {
  const D = m.D, warn = warnText(D, x), price = x.done ? x.b * (x.pp != null ? x.pp : x.p) : x.q * x.p, parts = [qtyText(x), ...tags(m, X, x), warn].filter(Boolean);
  return `<div class="row gs-row${x.done ? ' done' : ''}${X.seen && !X.seen.has(x.id) ? ' gs-new' : ''}">${tk('g.tick|' + x.id, x.done, (x.done ? 'Not bought: ' : 'Bought: ') + x.n)}<button type="button" class="row-text trow" data-act="g.shopitem|${x.id}" aria-label="${esc(x.n)}: amount and price"><span class="row-title">${esc(x.n)}</span>${parts.length ? `<span class="row-sub">${esc(parts.join(' · '))}</span>` : ''}</button><span class="v">${price ? money2(price) : ''}</span></div>`;
}

function shopSheet(m, X) {
  useStyle();
  const D = m.D, v = view(m, X), share = Math.min(1, D.budget ? v.spent / D.budget : 0), over = v.spent > D.budget;
  const stores = v.stores.length > 1 ? `<div class="hchips" role="group" aria-label="Store">${v.stores.map((s) => `<button type="button" class="chip" data-act="g.shopstore|${esc(s.name)}" aria-pressed="${s.name === v.store}">${esc(s.name)} · ${s.left}</button>`).join('')}</div>` : '';
  const others = D.items.filter((x) => !x.done && x.raw && x.raw.claim).reduce((n, x) => { const who = whoFor(D, x.raw.claim) || 'Someone'; n[who] = (n[who] || 0) + 1; return n; }, {});
  const meter = `<div class="gs-meter"><div class="meter"><div class="meter-top"><b>${money2(v.spent)} so far of ${money(D.budget)}</b></div>${bar(share)}</div>${btn('g.shopwhy', 'Why?', 'btn--plain', null, ` aria-expanded="${!!X.why}"`)}</div>` +
    (X.why ? `<p class="note">${money2(v.spent)} is what is ticked so far, at the price you set or paid last time. ${money(D.budget)} is the budget for one trip (Settings, Weekly budget). About ${money2(v.toGo)} is still to tick.${X.foodLeft && X.foodLeft.hasLimit ? ' ' + (X.foodLeft.left < 0 ? 'Food is ' + money2(-X.foodLeft.left) + ' over' : 'You have ' + money2(X.foodLeft.left) + ' left for food') + ' this month in Budget.' : ''}</p>` : '') +
    `<p class="note${over ? ' warn' : ''}">${over ? money2(v.spent - D.budget) + ' over · ' : ''}${v.stores.length > 1 ? '' : v.left + ' left here · '}${v.cart.length} in the cart${Object.entries(others).map(([n, c]) => ' · ' + esc(n) + ' is getting ' + c).join('')}</p>`;
  const next = v.stores.find((s) => s.name !== v.store && s.left);
  const body = v.sections.map((g) => `<div class="sec"><p class="sec-h">${esc(g.section)}<span>${g.lines.length}</span></p>${list(g.lines.map((x) => row(m, X, x)))}</div>`).join('') ||
    (v.of ? `<div class="donebox">${ic('circle-check')}<div><b class="t-headline">Everything here is in the cart</b>${next ? `<p class="wsub">Next: ${esc(next.name)}, ${next.left} left</p>` : ''}</div></div>` : note('Nothing on the list yet.'));
  const cart = v.cart.length ? `<details class="decisions gs-cart"${X.cartOpen ? ' open' : ''}><summary data-act="g.shopcart">In the cart · ${v.cart.length}</summary>${list(v.cart.map((x) => row(m, X, x)))}</details>` : '';
  return { t: 'Shopping', sub: v.store ? (v.stores.length > 1 ? 'In store order' : v.store + ' · store order') : D.cur.label,
    b: stores + meter + body + cart + `<div class="inline-actions">${btn('g.shopadd', 'Add an item', 'btn--neutral', 'plus')}${btn('g.sheet|send', 'Send to my store', 'btn--neutral', 'share')}${btn('g.more', 'More', 'btn--plain', 'ellipsis')}</div>`,
    f: D.canFinish ? blockBtn('g.finish', 'Finish trip', 'btn--primary', 'check') : '' };
}

// the shopping list, with the way into shopping mode on top of its own footer
function listSheet(m, X) { const r = A.listSheet(m, X); if (!m.D.canFinish || !m.D.items.length) return r;
  useStyle();
  return { ...r, f: `<div class="gs-foot">${blockBtn('g.shop', 'Start shopping', 'btn--primary', 'shopping-basket')}${r.f.replace('btn--primary', 'btn--neutral')}</div>` }; }

function finishSheet(m, X) {
  const D = m.D, ui = m.ui, w = D.cur, st = w.stats, rem = D.items.filter((x) => !x.done), under = D.budget - st.spent, stores = [...new Set(D.items.map((x) => x.s))];
  if (!D.canFinish) return A.finishSheet(m, X);
  useStyle();
  const stock = (D.auto || {})['AUT-035'] !== 'off', noBudget = !!(D.autoLocked || {})['AUT-036'], money_ = noBudget ? 'off' : (D.auto || {})['AUT-036'] || 'do', boughtN = D.items.filter((x) => x.b > 0).length;
  const into = `<div class="row"><span class="row-lead" aria-hidden="true">${ic('package')}</span><span class="row-text"><span class="row-title">${stock ? 'Into the pantry' : 'Pantry not changed'}</span><span class="row-sub">${stock ? boughtN + (boughtN === 1 ? ' item' : ' items') : 'Switched off in Automations'}</span></span></div>`;
  const toB = `<div class="row"><span class="row-lead" aria-hidden="true">${ic('wallet')}</span><span class="row-text"><span class="row-title">${money_ === 'off' ? 'Not sent to Budget' : 'To Budget'}</span><span class="row-sub">${noBudget ? 'Budget is not connected here' : money_ === 'off' ? 'Switched off in Automations' : money2(st.spent) + ' · Groceries' + (money_ === 'ask' ? ' · asks you first' : '')}</span></span></div>`;
  const whyRow = `<div class="sec"><p class="sec-h">What happens<span>${btn('g.finwhy', 'Why?', 'btn--plain', null, ` aria-expanded="${!!X.finwhy}"`)}</span></p>${list([into, toB])}${X.finwhy ? note('Ticking an item already counted it into the pantry, with a use-by date estimated from its type. Finishing saves the trip to history and hands the total to Budget as Groceries. One Undo takes the finish back.') : ''}</div>`;
  const next = String(D.wk + 1), opts = [[next, 'Next trip'], ...stores.map((s) => ['store:' + s, s + ' (next trip)']), ...D.weeks.filter((x) => x.w > D.wk + 1).map((x) => [String(x.w), x.label]), ['drop', 'Drop it']];
  const rows = rem.map((x) => { const r = ui.roll[x.id] || {}, to = r.to || next, q = r.q != null ? r.q : x.rem;
    return `<div class="row rollrow"><span class="row-text"><span class="row-title">${esc(x.n)}</span><span class="row-sub">${x.b ? x.b + ' of ' + x.q + ' bought · ' : ''}${x.rem} left</span></span><div class="rollctl"><div class="input-wrap qty"><input class="input" inputmode="decimal" value="${q}" data-chg="g.rq|${x.id}" aria-label="How many of ${esc(x.n)} to move"${to === 'drop' ? ' disabled' : ''}></div>${sel('g.rto|' + x.id, opts, to, 'Where ' + x.n + ' goes')}</div></div>`; });
  return { t: 'Finish trip', sub: stores.join(', ').slice(0, 80) + ' · ' + w.dates, b: `<div class="stats gs-stats"><div class="stat"><b>${st.bought} of ${st.n}</b><span>bought</span></div><div class="stat"><b>${money2(st.spent)}</b><span>spent</span></div><div class="stat"><b>${money2(Math.abs(under))}</b><span>${under >= 0 ? 'under' : 'over'} budget</span></div></div>` + whyRow +
    (rem.length ? sec('Not bought', list(rows) + `<div class="inline-actions">${btn('g.rollall|' + next, 'Move all', 'btn--neutral', 'chevron-right')}${btn('g.rollall|drop', 'Drop all', 'btn--neutral', 'x')}${btn('g.receipt', 'Receipt', 'btn--neutral', 'receipt')}</div>`) : note('Everything on the list was bought.') + `<div class="inline-actions">${btn('g.receipt', 'Receipt', 'btn--neutral', 'receipt')}</div>`),
    f: blockBtn('g.complete', 'Finish trip', 'btn--primary', 'check') };
}

function actions(api) {
  const { m } = api, X = () => api.X;
  const val = (i) => (document.getElementById(i) || {}).value;
  const start = async () => { X().seen = null; X().shopStore = null; await api.show('shop'); };
  return {
    'g.shop': start,
    'g.shopstore': (s) => { X().shopStore = s; api.redraw(); },
    'g.shopwhy': async () => { X().why = !X().why; api.redraw(); if (!X().why || !m.ports || !m.ports.budgetLeft) return; try { X().foodLeft = await m.ports.budgetLeft(); } catch { X().foodLeft = null; } api.redraw(); },
    'g.shopcart': () => { X().cartOpen = !X().cartOpen; api.redraw(); },
    'g.shopitem': (id) => { X().back = 'shop'; return api.show('item', id); },
    'g.item': (id) => { X().back = null; return api.show('item', id); },
    'g.shopadd': () => { m.ui.q = ''; X().back = 'shop'; return api.show('add'); },
    'g.shopback': () => { X().back = null; return api.show('shop'); },
    'g.saveitem': async (id) => { const u = document.getElementById('gi-urgent'), r = await m.A.saveItem(id, val('gi-q'), val('gi-p'), val('gi-a'), val('gi-pl'), { memo: val('gi-memo'), urgent: u ? u.checked : null }), back = X().back; X().back = null; if (back === 'shop') await api.show('shop'); else api.close(); await api.done(r); },
    'g.rm': async (id) => { const back = X().back; X().back = null; if (back === 'shop') await api.show('shop'); else api.close(); await api.done(await m.A.remove(id)); },
    'g.finish': () => { m.ui.roll = {}; X().finwhy = false; return api.show('finish'); },
    'g.finwhy': () => { X().finwhy = !X().finwhy; api.redraw(); },
    'g.complete': async () => {
      const w = m.D.wk, decisions = m.D.items.filter((x) => !x.done).map((x) => ({ id: x.id, ...(m.ui.roll[x.id] || {}) })).map((d) => ({ id: d.id, to: d.to, qty: d.q }));
      const r = await finishTrip(m.g, w, decisions);
      if (r.error) return api.done(r);
      m.ui.roll = {}; X().shopStore = null; api.close(); await api.refresh();
      // one Undo: the finish itself, and the Budget line it caused
      const undo = async () => { await m.A.undoLast(); const e = m.automations && m.automations.log.find((x) => x.rule === 'AUT-036' && x.ref === 'trip-' + w && !x.undone); if (e) await m.automations.undo(e.id); await api.refresh(); toast({ message: 'Undone' }); placeToast(); };
      const t0 = performance.now(), say = () => { if (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700) return requestAnimationFrame(say); toast({ message: r.msg, action: { label: 'Undo', run: undo } }); placeToast(); };
      say();
    },
  };
}

export default {
  sheets: { shop: shopSheet, finish: finishSheet, list: listSheet },
  large: ['shop', 'finish'],
  // what was on the list when shopping started: anything that arrives later is marked New
  prep: { shop: async (m, X) => { if (!X.seen) X.seen = new Set(m.D.items.map((x) => x.id)); X.why = false; } },
  actions,
};
