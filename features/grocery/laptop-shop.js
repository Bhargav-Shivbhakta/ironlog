// Laptop · Shopping and Finish trip (design/grocery-10.html l6, l7): the trip in the store's aisle order with big rows; the running total and Finish beside it.
import { ic, esc, money, money2 } from './html.js';
import { warnText } from './widget-views.js';
import { tripView } from '../../engines/grocery/shop.js';
import { pane, head, lbtn, status, empty, lineTick, qtyText } from './laptop-util.js';

export async function prepShop(ctx) { if (!ctx.X.seen) ctx.X.seen = new Set(ctx.m.D.items.map((x) => x.id)); if (ctx.has('family')) { try { await ctx.api.prep('family'); } catch { /* no household: no partner card */ } } }

export function renderShop(ctx) {
  const { m, X } = ctx, D = m.D, s = D.cur.stats, v = tripView({ items: D.items, settings: D.s, aisle: D.aisle, products: D.products, store: X.shopStore });
  const spent = D.cur.record ? D.cur.record.actual : v.spent, who = (id) => (D.people.find((p) => p.id === id) || {}).name || 'Someone';
  const row = (x) => { const raw = x.raw || {}, fresh = X.seen && !X.seen.has(x.id), tags = [fresh ? 'New' : '', raw.claim ? who(raw.claim) + ' is getting it' : '', x.b > 0 && !x.done ? x.b + ' of ' + x.q + ' in the cart' : ''].filter(Boolean), w = warnText(D, x);
    return `<li><div class="row lr d-big${x.done ? ' done' : ''}${fresh ? ' d-new' : ''}">${lineTick(x)}<span class="row-text"><span class="row-title">${esc(x.n)}</span><span class="row-sub">${esc([qtyText(x), ...tags].join(' · '))}${w ? status(w, 'danger', 'triangle-alert') : ''}</span></span><button type="button" class="btn btn--plain btn--s lr-p" data-act="g.shopitem|${x.id}" aria-label="${esc(x.n)}: amount and price"><span>${money2(x.done ? (x.pp != null ? x.pp : x.p) * x.b : x.p * x.q)}</span></button></div></li>`; };
  const stores = v.stores.length > 1 ? `<div class="chips" role="group" aria-label="Store">${v.stores.map((t) => `<button type="button" class="chip" data-act="g.shopstore|${esc(t.name)}" aria-pressed="${t.name === v.store}">${esc(t.name)} · ${t.left} left</button>`).join('')}</div>` : '';
  const sections = v.sections.length ? `<div class="lshop">${v.sections.map((c) => `<div class="d-grp"><p class="d-gh">${esc(c.section)}<span>${c.lines.length}</span></p><ul class="list" role="list">${c.lines.map(row).join('')}</ul></div>`).join('')}</div>`
    : empty(v.of ? 'Everything here is in the cart.' : 'Nothing on the list for this week.');
  const cart = v.cart.length ? `<div class="d-grp"><p class="d-gh">In the cart<span>${v.cart.length}</span></p><ul class="list" role="list">${v.cart.map(row).join('')}</ul></div>` : '';
  const scan = D.svc.some((r) => r.name === 'barcode' && r.on);
  const F = X.fam, live = F && F.live && !F.live.mine ? `<button type="button" class="row lcard" data-act="g.lapgo|family"><span class="row-text"><span class="row-title">${esc(F.live.byName)} is shopping</span><span class="row-sub">${F.live.done} of ${F.live.of} bought · live</span></span>${ic('chevron-right', 'icon--s chev')}</button>` : '';
  const left = s.n - s.bought;
  const side = pane('This trip', '', `<div class="d-total"><span class="lring" style="--v:${Math.round(Math.min(1, s.n ? s.bought / s.n : 0) * 100)}%" aria-hidden="true"></span><div><p class="lbig"><b>${money2(spent)}</b></p><p class="lnote">so far, of ${money(D.budget)} ${lbtn('g.shopwhy', 'Why?', 'btn--plain btn--s', null, ` aria-expanded="${!!X.why}"`)}</p><p class="lcount"><b>${left}</b> left, <b>${s.bought}</b> in the cart</p></div></div>` +
    (X.why ? `<p class="basis">${ic('info', 'icon--s')}<span>${money2(spent)} is what is ticked so far, at the price you set or paid last time. ${money(D.budget)} is the budget for one trip (Settings, Weekly budget). About ${money2(v.toGo)} is still to tick.${X.foodLeft && X.foodLeft.hasLimit ? ' ' + (X.foodLeft.left < 0 ? 'Food is ' + money2(-X.foodLeft.left) + ' over' : 'You have ' + money2(X.foodLeft.left) + ' left for food') + ' this month in Budget.' : ''}</span></p>` : '') +
    (D.cur.done ? status('Trip complete', 'done', 'check') : D.canFinish ? lbtn('g.finish', 'Finish trip', 'btn--primary btn--block', 'check') : `<p class="lnote">Only this week’s trip can be finished.</p>`), 'lpane');
  const tools = `<div class="d-act">${D.cur.done ? '' : lbtn('g.shopadd', 'Add an item', 'btn--neutral btn--s', 'plus')}${scan && !D.cur.done ? lbtn('g.scan', 'Scan', 'btn--neutral btn--s', 'scan-barcode') : ''}${lbtn('g.lapgo|send', 'Send to my store', 'btn--plain btn--s', 'share')}</div>`;
  const elsewhere = v.stores.filter((t) => t.name !== v.store && t.left).map((t) => t.left + ' at ' + t.name).join(', ');
  const title = v.store ? `<div class="lshop-h"><h2 class="d-hl">${esc(v.store)}, in store order</h2><p class="lnote">${v.sections.reduce((n, c) => n + c.lines.length, 0)} left here.${elsewhere ? ' ' + esc(elsewhere) + '.' : ''}</p></div>` : '';
  return `<div class="lcols lcols--side"><div class="lcol">${title}${stores}${sections}</div><div class="lcol lside">${side}${cart}${live}${tools}</div></div>`;
}

export function renderFinish(ctx) {
  const { m } = ctx, D = m.D, w = D.cur, s = w.stats;
  if (w.done) return `<div class="lcols lcols--one"><div class="lcol">${pane('Trip saved', head('Trip saved', w.label + ' · ' + w.dates), `<p class="lbig"><b>${money2(w.record ? w.record.actual : s.spent)}</b></p><p class="lnote">spent</p><div class="d-act">${lbtn('g.lapgo|list', 'Back to the list', 'btn--primary', 'list-checks')}${lbtn('g.lapgo|history', 'Trips and budget', 'btn--neutral', 'list-checks')}</div>`)}</div></div>`;
  if (!D.canFinish) return empty('Only this week’s trip can be finished.') + lbtn('g.lapgo|list', 'Back to the list', 'btn--neutral', 'list-checks');
  const c = ctx.api.view('finish'), under = D.budget - s.spent;
  return `<div class="lcols lcols--side"><div class="lcol">${pane('Finish trip', head('Finish trip', c.sub), `<div class="lframe">${c.b}</div>`)}</div><div class="lcol lside">${pane('Totals', head('Totals'), `<p class="lbig"><b>${money2(s.spent)}</b></p><p class="lnote">${money2(Math.abs(under))} ${under >= 0 ? 'under' : 'over'} the weekly budget of ${money(D.budget)}</p><div class="lfoot">${c.f}</div>${lbtn('g.lapgo|shop', 'Keep shopping', 'btn--neutral btn--block', 'shopping-basket')}`, 'lpane')}</div></div>`;
}
