// Sheets: Pantry, Running low, Plan my week (pantry first, money slider), Weekly check, Diet settings (switches for outside services, automations, allergies).
// Pantry, Running low: design/widgets/diet.html (shPantry, shLow). The rest are new and use the same kit parts.
import { ic, esc, fmt, btn, tk, list } from './html.js';
import { dayShort } from './widget-views.js';
import { MODES, MODE_LABEL } from '../../engines/diet/index.js';

const left = (g, p) => { const inv = g.inventory[p.id] || {}; return inv.status === 'finished' ? 'Out' : (inv.status === 'low' ? 'Low · ' : '') + fmt(inv.onHand || 0) + ' ' + p.purchaseUnit + (inv.status === 'low' ? ' left' : ''); };
export function pantry(m, D) {
  const g = m.v.groc || { products: [], inventory: {} }, lw = m.v.lows.filter((p) => !p.listed);
  const b = `<ul class="list" role="list">${g.products.map((p) => { const inv = g.inventory[p.id] || {}, bad = ['low', 'finished'].includes(inv.status), open = D.pantryOpen === p.id, listed = m.v.onList(p.id);
    return `<li><div class="row" data-act="d.p.open|${p.id}" role="button" tabindex="0" aria-expanded="${open}"><span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${left(g, p)}${listed ? ' · on your list' : ''}</span></span>${bad ? btn('p.full|' + p.id, 'Restock', 'btn--secondary', '', 'Restock ' + p.name) : `<span class="row-trail">${inv.status === 'full' ? 'Full' : ''}</span>`}</div>${open ? `<div class="dw-amt"><div class="dw-amtrow"><span class="wsub">In the pantry now</span><div class="stepper" role="group" aria-label="Stock of ${esc(p.name)}"><button type="button" data-act="d.p.amt|${p.id}|-1" aria-label="Less ${esc(p.name)}">${ic('minus')}</button><output>${fmt(inv.onHand || 0)} ${p.purchaseUnit}</output><button type="button" data-act="d.p.amt|${p.id}|1" aria-label="More ${esc(p.name)}">${ic('plus')}</button></div></div></div>` : ''}</li>`; }).join('')}</ul><p class="dw-note">Shared with your household and read live from Grocery. Logging a meal uses up what it needs.</p>`;
  return { t: 'Pantry', sub: 'Tap an item to set the exact amount', b, f: lw.length ? btn('buyall', `Add ${lw.length} low item${lw.length > 1 ? 's' : ''} to my list`, 'btn--primary', 'shopping-basket') : '' };
}
export function low(m, D) {
  const items = m.v.lows.filter((p) => !p.listed); if (!D.ticks) { D.ticks = {}; items.forEach((p) => { D.ticks[p.pid] = true; }); }
  const n = items.filter((p) => D.ticks[p.pid]).length;
  const b = items.length ? `<ul class="list dw-ticks" role="list">${items.map((p) => `<li><div class="row dw-static">${tk('r.tick|' + p.pid, D.ticks[p.pid], p.name)}<span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${p.status === 'finished' ? 'Out' : 'Low · ' + fmt(p.onHand) + ' ' + p.unit + ' left'}${p.need ? ' · needed for ' + p.need.slot.toLowerCase() : ''}</span></span></div></li>`).join('')}</ul><p class="list-head">Add to</p><div class="seg seg--block" role="radiogroup" aria-label="Add to"><button type="button" role="radio" aria-checked="${D.dest !== 'todo'}" data-act="d.r.dest|shop">Shopping list</button><button type="button" role="radio" aria-checked="${D.dest === 'todo'}" data-act="d.r.dest|todo">To-Do</button></div><p class="dw-note">${D.dest === 'todo' ? 'Each one becomes a task, like “Buy tofu”, due today.' : 'Goes on this week’s shopping list in Grocery.'}</p>` : '<p class="dw-note">Nothing is running low.</p>';
  return { t: 'Running low', sub: 'After logging, from the pantry', b, f: items.length ? btn('sheet.close', 'Ignore', 'btn--neutral') + `<button type="button" class="btn btn--s btn--primary" data-act="d.r.add"${n ? '' : ' disabled'}>${ic('shopping-basket', 'icon--s')}Add ${n} to my list</button>` : '' };
}
const money = (n) => (D0.cur || '$') + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0);
const D0 = { cur: '$' };
export function plan(m, D) {
  const P = D.plan; if (!P) return { t: 'Plan my week', b: '<p class="dw-note">Working…</p>' };
  if (P.blocked) return { t: 'Plan my week', b: `<div class="su-al su-al--amber" role="alert">${ic('triangle-alert')}<span><b>Your allergies come first.</b> Answer the allergy question before we plan.</span></div>`, f: btn('sheet|allergies', 'Answer now', 'btn--primary') };
  const R = D.range, bud = D.budget, p = P.plan;
  const b = `<section class="su-grp" aria-label="Food budget"><div class="su-gh"><h3 class="t-headline">Money a day</h3></div><div class="su-bud"><div class="su-big"><b class="num" data-out="bud">${bud == null ? 'No limit' : money(bud)}</b><span>${bud == null ? 'on food spending' : 'a day, for food'}</span></div><input type="range" class="su-range" data-pbudget min="${R.min}" max="${R.max}" step="1" value="${bud == null ? R.max : Math.max(R.min, bud)}" aria-label="Food budget per day" aria-valuetext="${bud == null ? 'No limit' : bud + ' a day'}"><div class="su-scale"><span>Lowest here: ${money(R.min)}</span><span>No limit</span></div></div></section>` +
    (P.via === 'ai' ? '' : `<p class="dw-note">${P.notice ? esc(P.notice) + ' ' : ''}Planned from your pantry and prices by the rules${D.aiOn ? '' : '; the AI plan is off'}.</p>`) +
    (p.withinBudget ? '' : `<div class="su-al su-al--amber" role="status">${ic('triangle-alert')}<span><b>No plan fits that.</b> The lowest we can do is ${money(R.lowestPerDay)} a day. Move the slider up, or add to your pantry.</span></div>`) +
    `<p class="wsub">${p.days.length} days · about ${money(p.perDay)} a day${p.shopping.length ? ' · ' + p.shopping.length + ' things to buy' : ' · nothing to buy'}</p>` +
    p.days.map((d) => `<p class="list-head">${dayShort(d.date, D.off0 + p.days.indexOf(d))} · ${fmt(d.kcal)} kcal · ${money(d.cost)}</p><ul class="list" role="list">${d.slots.map((s) => s.empty ? `<li><div class="row dw-static su-swaprow"><span class="row-text"><span class="row-title">${s.slot}</span><span class="row-sub">${s.reason === 'allergy' ? 'Nothing here passed your allergy check' : 'No recipes yet'}</span></span></div></li>` : `<li><div class="row dw-static${s.swapped ? ' su-swaprow' : ''}"><span class="row-text"><span class="row-title">${s.slot}: ${esc(s.name)}</span><span class="row-sub">${fmt(s.kcal)} kcal · ${fmt(s.protein)} g protein · ${s.cost ? money(s.cost) : 'from your pantry'}${s.covered && s.cost ? ' · ' + Math.round(s.covered * 100) + '% at home' : ''}</span>${s.swapped ? `<span class="su-swap"><span>${esc(s.swapped)}</span></span>` : ''}</span></div></li>`).join('')}</ul>`).join('') +
    (p.swaps && p.swaps.length ? '<p class="su-src">' + ic('info', 'icon--s') + '<span>From the recipe ingredients. Check the label.</span></p>' : '');
  const f = (p.shopping.length ? btn('p.tolist', `Add ${p.shopping.length} to my list`, 'btn--neutral', 'shopping-basket') : '') + btn('p.use', 'Use this plan', 'btn--primary', 'check');
  return { t: 'Plan my week', sub: P.via === 'ai' ? 'AI plan' : 'Uses your pantry first', b, f, detent: 'large' };
}
export function weekly(m, D) {
  const p = D.proposal;
  if (!p) return { t: 'Weekly check', b: '<p class="dw-note">Nothing to approve. We check every week and you approve any change.</p>' + `<p class="dw-note">${esc(D.weeklyNote || '')}</p>`, f: btn('w.check', 'Check now', 'btn--neutral', 'refresh-cw') };
  const up = p.proposed > (m.v.targets ? m.v.targets.kcal : 0);
  return { t: 'Weekly check', sub: 'You approve any change', b: p.status === 'propose' ? `<div class="dw-sum"><p class="wbig">${fmt(p.proposed)}<small>kcal a day, was ${fmt(m.v.targets.kcal)}</small></p></div><p class="dw-note">${esc(p.reason || (up ? 'Your weight is moving slower than planned.' : 'Your weight is moving as planned.'))}</p><p class="dw-note">We never go below ${fmt(m.v.targets.floor)}. This is an estimate, not medical advice.</p>` : `<p class="dw-note">${esc(p.reason || p.status)}</p>`, f: p.status === 'propose' ? btn('w.keep', 'Keep my target', 'btn--neutral') + btn('w.accept', 'Use ' + fmt(p.proposed), 'btn--primary', 'check') : btn('w.keep', 'OK', 'btn--primary') };
}
// Settings v2: "Diet settings" is one page for every way in (features/diet/settings.js rows, drawn by features/settings/page.js). On a laptop page or in a
// sheet this view holds it; the outside services and the USDA key, which need a field, are their own small sheet ("Outside services").
export function settings() { return { t: 'Diet settings', b: '<div data-sv-tab="diet"></div>' }; }
export function services(m, D) {
  const S = D.settings || [];
  const sw = S.filter((s) => s.available).map((s) => `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${esc(s.title)}</span><span class="row-sub">${esc(s.line)}</span></span><input type="checkbox" class="toggle" role="switch" data-act="d.s.svc|${s.key}" aria-label="${esc(s.title)}"${s.on ? ' checked' : ''}></div></li>`).join('');
  return { t: 'Outside services', b: `${sw ? `<ul class="list" role="list">${sw}</ul>` : '<p class="dw-note">Nothing to switch on yet.</p>'}${D.svc && D.svc.fooddb ? `<label class="field full"><span class="field-label">Your own USDA key (optional, kept on this device)</span><input class="input" data-fdc value="${esc(D.fdcKey || '')}" autocomplete="off" maxlength="80" placeholder="Without one, 30 searches an hour"></label><p class="dw-note">Food data: Open Food Facts (ODbL) and U.S. Department of Agriculture, FoodData Central.</p>` : ''}` };
}
