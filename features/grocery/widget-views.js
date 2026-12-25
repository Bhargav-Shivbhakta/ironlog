// The Grocery widget bodies S, M, L, Wide, Tall: ported from design/widgets/grocery.html (W, row, meter, groups ...) onto the model (model.js).
// Rows marked "xr" show only while they fit; fit.js turns them on one by one, as the mockup's fill() does.
import { ic, esc, money, money2, btn, tk, bar } from './html.js';
export const STORES_ORDER = ['Supermarket', 'Market', 'Pharmacy'];
const qtyText = (x) => (!x.u ? (x.q > 1 ? String(x.q) : '1') : x.q > 1 ? x.q + ' × ' + x.u : x.u);
const each = (x) => (x.pp != null ? x.pp : x.p);
export function warnText(D, x) { const c = D.check && D.check[x.id]; if (!c || !['stop', 'avoid', 'flag'].includes(c.level)) return '';
  const bad = c.people.filter((p) => ['stop', 'avoid', 'flag'].includes(p.level)), hit = bad.filter((p) => p.hits && p.hits.length), nameList = (l) => l.map((p) => p.name).join(' and ');
  return hit.length ? (hit.every((p) => p.level === 'flag') ? 'May contain an allergen for ' : 'Not for ') + nameList(hit) : 'Check the label for ' + nameList(bad); }
export function sub(D, x, store) { let s;
  if (x.done) s = 'Bought · ' + money2(x.b * each(x)) + (x.alt ? ' · ' + x.alt : ''); else if (x.b > 0) s = x.b + ' of ' + x.q + ' bought'; else s = qtyText(x) + ' · ' + money2(x.q * x.p);
  const w = warnText(D, x); return (store ? x.s + ' · ' : '') + s + (w ? ' · ' + w : ''); }
export const row = (D, x, store) => `<div class="wl${x.done ? ' done' : ''}">${tk('g.tick|' + x.id, x.done, (x.done ? 'Not bought: ' : 'Bought: ') + x.n)}<button type="button" class="t trow" data-act="g.item|${x.id}" aria-label="${esc(x.n)}: amount and price"><span class="tt">${esc(x.n)}</span><small>${esc(sub(D, x, store))}</small></button></div>`;
const left = (D) => D.items.filter((x) => !x.done).sort((a, b) => 0);
const byStore = (items) => { const names = [...new Set([...STORES_ORDER, ...items.map((x) => x.s)])]; return names.map((s) => [s, items.filter((x) => x.s === s)]).filter((g) => g[1].length); };
export const ordered = (items) => items.slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));
export function meter(D) { const st = D.cur.stats, what = st.n ? st.bought + ' of ' + st.n + ' bought' : 'Trip budget'; return `<button type="button" class="tap meter" data-act="g.list" aria-label="Open the whole list: ${what}, ${money(st.spent)} of ${money(D.budget)} spent"><div class="meter-top"><b>${what}</b><span>${money(st.spent)} of ${money(D.budget)}${ic('chevron-right')}</span></div>${bar(st.bought / Math.max(1, st.n))}</button>`; }
// the phone door's views (CEO 2026-12-23: List · Meals · Pantry · Cook, one tap each); drawn in the Large body and shown only on the Grocery door on a phone (app-entry.css)
export const DOOR_TABS = [['g.list', 'List'], ['g.smart', 'Meals'], ['g.pantry', 'Pantry'], ['c.cook', 'Cook']];
const onPhoneDoor = () => typeof document !== 'undefined' && document.documentElement.dataset.appDoor === 'grocery' && (typeof innerWidth === 'undefined' || innerWidth <= 700);      // drawn only there, so no hidden copy of List or Pantry sits anywhere else
export const doorTabs = (force) => (!force && !onPhoneDoor() ? '' : `<nav class="hchips gtabs" aria-label="Grocery views">${DOOR_TABS.map(([a, l], i) => `<button type="button" class="chip" data-act="${a}"${i ? '' : ' aria-current="page"'}>${l}</button>`).join('')}</nav>`);
export const addField = () => `<button type="button" class="fieldbtn" data-act="g.add">${ic('plus')}Add an item</button>`;
const names = (l) => l.map((x) => (x.product || x).name);
export function dueRow(D) { const d = D.due || []; if (!d.length || !D.canFinish) return ''; const n = esc(names(d).join(', '));
  return `<div class="sug sug--one">${ic('refresh-cw')}<button type="button" class="trow" data-act="g.staples" aria-label="Staples due: ${n}">Staples due<small>${n}</small></button>${btn('g.topupw', 'Add ' + d.length, 'btn--secondary')}</div>`; }
export function sugRow(D, one) { const p = D.predicted; if (!p.length || !D.canFinish) return ''; const n = esc(names(p).join(', '));
  return `<div class="sug${one ? ' sug--one' : ''}">${ic('sparkles')}<button type="button" class="trow" data-act="g.pantry" aria-label="Running out soon: ${n}. Open the pantry">${one ? 'Running out' : 'Running out soon'}<small>${n}</small></button>${btn('g.addpred', 'Add all', 'btn--secondary')}</div>`; }
export function pantryRow(D) { const l = D.low; return `<div class="wl"><span class="row-lead" aria-hidden="true">${ic('package')}</span><button type="button" class="t trow" data-act="g.pantry"><span class="tt">Pantry</span><small>${l.length ? l.length + ' low: ' + esc(names(l).join(', ')) : 'Everything stocked'}</small></button>${l.length ? btn('g.addlow', 'Add low', 'btn--secondary') : ''}</div>`; }
export function groups(D, items, n, store) { const out = [], k = { v: 0 };
  byStore(items).forEach((g) => { out.push({ lab: g[0], cnt: g[1].filter((x) => !x.done).length }); g[1].forEach((x) => out.push({ x })); });
  return out.map((o, i) => { const h = o.lab ? `<p class="glabel">${esc(o.lab)}<span>${o.cnt ? o.cnt + ' left' : 'all bought'}</span></p>` : row(D, o.x, store); if (o.x) k.v++; return (o.x ? k.v > n : i > 0) ? h.replace(/class="(wl|glabel)/, 'class="$1 xr') : h; }).join(''); }
export function doneBox(D, big) { const w = D.cur, st = w.stats, nx = D.weeks.find((x) => x.w === D.wk + 1), spent = w.record ? w.record.actual : st.spent;
  return `<div class="donebox">${ic('circle-check')}<div><b class="t-headline">Trip complete</b><p class="wsub">${st.bought} of ${st.n} bought · ${money2(spent)} of ${money(D.budget)}</p></div></div>${big && nx ? `<p class="wsub">${esc(nx.label)}: ${nx.stats.n} items, about ${money(nx.stats.planned)}</p>` : ''}`; }
export function wfoot(D, np) { const pb = np ? '<span class="grow"></span>' : btn('g.pantry', 'Pantry', 'btn--neutral', 'package');
  if (D.cur.done) return `<div class="wfoot split">${pb}${btn('g.plan', 'Plan next week', 'btn--primary', 'chevron-right')}</div>`;
  if (D.wk !== D.active) return `<div class="wfoot split">${pb}${btn('g.plan', 'Back to this week', 'btn--neutral')}</div>`;
  if (!D.cur.stats.n) return np ? '' : `<div class="wfoot split">${pb}</div>`;          // nothing on the list: nothing to finish (rating 2026-12-25)
  return `<div class="wfoot split">${pb}${btn('g.finish', 'Finish trip', 'btn--primary', 'check')}</div>`; }
// an empty list: something to add at once, one tap each (model.js D.again: the last 13 weeks' most bought, else what is running low, else your products)
export function againRows(D) { const a = D.again || (D.recents ? { title: 'Usually on your list', items: D.recents } : null), r = a ? a.items.filter((p) => !D.items.some((x) => x.pid === p.id)).slice(0, 4) : []; if (!r.length) return '';
  return `<p class="glabel">${esc(a.title)}</p>` + r.map((p, i) => `<div class="wl${i ? ' xr' : ''}"><span class="row-lead" aria-hidden="true">${ic(a.icon || 'rotate-ccw')}</span><span class="t"><span class="tt">${esc(p.name)}</span>${p.store ? `<small>${esc(p.store)}</small>` : ''}</span>${btn('g.addc|' + p.id, 'Add', 'btn--secondary', '', ` aria-label="Add ${esc(p.name)}"`)}</div>`).join(''); }
function chips(D, ui) { const present = [...new Set(D.items.map((x) => x.c))]; return `<div class="hchips" role="group" aria-label="Category">${['All', ...present].map((c) => `<button type="button" class="chip" data-act="g.cat|${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c)}</button>`).join('')}</div>`; }
const xr = (list, n, fn) => list.map((x, i) => { const h = fn(x, i); return i < n ? h : h.replace(/class="(wl|glabel|sug)/, 'class="$1 xr'); }).join('');
export function headTools(D, size) { return size === 'S' || size === 'M' ? '' : `<button type="button" class="icon-btn" data-act="g.more" aria-label="More Grocery actions">${ic('ellipsis')}</button>`; }
export function groceryBody(D, size, ui) {
  const w = D.cur, st = w.stats, lf = ordered(D.items).filter((x) => !x.done), done = w.done;
  if (size === 'S') return done ? `<p class="wbig">Done<small>trip</small></p><p class="wsub">${money(st.spent)} spent · ${st.bought} of ${st.n}</p><div class="wfoot">${btn('g.plan', 'Next week', 'btn--neutral')}</div>`
    : `<button type="button" class="tap" data-act="g.list" aria-label="Open the whole list"><p class="wbig">${st.left}<small>to buy</small></p></button>` + (lf[0] ? row(D, lf[0], false) + `<div class="wfoot sfoot"><span class="wsub">${money(st.spent)} of ${money(D.budget)} spent</span>${bar(st.bought / Math.max(1, st.n))}</div>` : st.n ? `<p class="wsub">All bought</p><div class="wfoot">${btn('g.finish', 'Finish trip', 'btn--primary')}</div>` : `<p class="wsub">Nothing on the list</p><div class="wfoot">${btn('g.add', 'Add', 'btn--primary', 'plus', ' aria-label="Add an item"')}</div>`);
  if (size === 'M') return (done ? doneBox(D) : (lf.length ? xr(lf, 1, (x) => row(D, x, true)) : (st.n ? '<p class="wsub">Everything is bought.</p>' : '<p class="wsub">Nothing on the list.</p>'))) + `<div class="wfoot mfoot">${meter(D)}</div>`;
  if (size === 'L') return doorTabs() + (done ? '' : `<div class="madd">${meter(D)}<button type="button" class="icon-btn icon-btn--tinted" data-act="g.add" aria-label="Add an item">${ic('plus')}</button></div>`)
    + (done ? doneBox(D, true) : (lf.length ? `<div class="glist fill">${groups(D, lf, 1, false)}</div>` : (st.n ? `<div class="allbought">${ic('circle-check')}<span>Everything is bought<small>${money2(st.spent)} of ${money(D.budget)}. Finish the trip when you are done.</small></span></div>` : `<div class="gempty fill"><div class="allbought">${ic('shopping-basket')}<span>Nothing on the list yet</span></div>${againRows(D)}</div>`)) + (sugRow(D, 1) || dueRow(D))) + wfoot(D);
  if (size === 'W') { const L = meter(D) + (done ? doneBox(D, true) : addField() + sugRow(D)) + pantryRow(D) + wfoot(D, 1), gs = byStore(ordered(D.items)), c1 = [], c2 = []; let h1 = 0, h2 = 0;
    gs.forEach((g) => { const hg = g[1].length + 1; if (h1 <= h2) { c1.push(g); h1 += hg; } else { c2.push(g); h2 += hg; } });
    const col = (gl) => gl.map((g, gi) => { const n = g[1].filter((x) => !x.done).length; return `<p class="glabel${gi ? ' xr' : ''}">${esc(g[0])}<span>${n ? n + ' left' : 'all bought'}</span></p>` + g[1].map((x, i) => row(D, x, false).replace('class="wl', 'class="wl' + (gi || i ? ' xr' : ''))).join(''); }).join('');
    return `<div class="wide"><div class="wl-left">${L}</div><div class="cols"><div class="fill">${col(c1)}</div><div class="fill">${col(c2)}</div></div></div>`; }
  const items = ordered(D.items).filter((x) => ui.cat === 'All' || x.c === ui.cat);
  return chips(D, ui) + meter(D) + (done ? doneBox(D, true) : addField()) + `<div class="glist fill">${items.length ? groups(D, items, 1, false) : `<p class="wsub">Nothing in ${esc(ui.cat)} this week.</p>`}</div>` + (done ? '' : sugRow(D)) + pantryRow(D) + wfoot(D, 1);
}
export const todayLine = (D) => (D.cur.done && D.wk === D.active ? 'Shopping done for this week.' : D.cur.stats.left + ' things left to buy, ' + money(D.budget - D.cur.stats.spent) + ' left in the trip budget.');
