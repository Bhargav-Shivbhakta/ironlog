// Grocery 10, builder A's screens (G10-API.md): meals to list, staples and cycles, stores and aisles, use it up, lunchbox, Cook meals per person.
import { ic, esc, btn, sel, tk, note, list, sec, blockBtn, fmtDate } from './html.js';
import * as B from './sheets-b.js';
import { mealOfRecipe } from '../../engines/grocery/smart.js';

const whyBtn = (key) => btn('g.smwhy|' + esc(key), 'Why?', 'btn--plain');
const every = (c) => (c.unit === 'month' ? (c.every > 1 ? 'Every ' + c.every + ' months' : 'Monthly') : c.every > 1 ? 'Every ' + c.every + ' weeks' : 'Every week');
const day = (i) => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][i - 1];

function smartSheet(m, X) { const r = X.smart; if (!r) return { t: 'From your meals', b: note('No meals planned in Diet.') };
  const picked = (x) => (x.picked ? !X.off.has(x.key) : X.back.has(x.key)), n = r.rows.filter(picked).length + r.skipped.filter((x) => X.back.has(x.key)).length;
  const row = (x) => `<div class="row">${tk('g.smtick|' + esc(x.key), picked(x), (picked(x) ? 'Do not add ' : 'Add ') + x.name)}<span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc(x.label)} · ${esc(x.meals.join(', '))}${x.merged ? ' · merged' : ''}</span>${x.warn ? `<span class="row-sub warn">${ic('triangle-alert', 'icon--s')} ${esc(x.warn)}</span>` : ''}${X.why === x.key ? `<span class="row-sub">${esc(x.why)}</span>` : ''}</span>${whyBtn(x.key)}</div>`;
  const swaps = r.swaps.map((s) => `<div class="row row--col"><span class="row-text"><span class="row-title">Busy ${esc(s.day)}: ${s.keep ? 'quick ' + esc(s.to.name) : esc(s.from.name) + ' stays'}</span>${X.why === s.date ? `<span class="row-sub">${esc(s.why)}</span>` : ''}</span><span class="inline-actions">${btn('g.smkeep|' + s.date, s.keep ? 'Cook ' + esc(s.from.name) + ' instead' : 'Use the quick one', 'btn--secondary')}${whyBtn(s.date)}</span></div>`);
  const skipped = r.skipped.length ? `<details class="decisions"${X.back.size ? ' open' : ''}><summary>Skipped ${r.skipped.length} you have</summary>${list(r.skipped.map((x) => `<div class="row"><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc(x.why)}</span></span>${btn('g.smback|' + esc(x.key), X.back.has(x.key) ? 'Will be added' : 'Put back', 'btn--plain', X.back.has(x.key) ? 'check' : 'undo-2')}</div>`))}</details>` : '';
  return { t: 'From your meals', sub: r.meals.slice(0, 4).join(', ') + (r.meals.length > 4 ? ' +' + (r.meals.length - 4) : ''), b: (swaps.length ? list(swaps) : '') + skipped + (r.rows.length ? list(r.rows.map(row)) : note(r.meals.length ? 'You have everything for these meals.' : 'No meals planned this week.')),
    f: n ? blockBtn('g.smadd', 'Add ' + n + ' to the list', 'btn--primary', 'plus') : '',
    parts: { swaps: swaps.length ? list(swaps) : '', skipped, rows: r.rows.length ? list(r.rows.map(row)) : note(r.meals.length ? 'You have everything for these meals.' : 'No meals planned this week.') } }; }

function staplesSheet(m, X) { const cycles = X.cycles || [], due = X.topup || [], us = X.usuals || [];
  const cards = cycles.length ? list(cycles.map((c) => `<button type="button" class="row" data-act="g.cycle|${esc(c.id)}"><span class="row-text"><span class="row-title">${esc(c.name)}</span><span class="row-sub">${esc(every(c))}${c.on === false ? ' · off' : c.next ? ' · next ' + esc(fmtDate(c.next)) : ''}${c.store ? ' · ' + esc(c.store) : ''}</span><span class="row-sub">${c.count} ${c.count === 1 ? 'item' : 'items'}: ${esc(c.names.slice(0, 5).join(', '))}</span></span>${ic('chevron-right', 'icon--s chev')}</button>`)) : note('No cycles yet.');
  return { t: 'Staples', sub: cycles.length + (cycles.length === 1 ? ' cycle' : ' cycles'), b: (due.length ? sec('Due or low', list(due.map((x) => `<div class="row"><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc(x.why || x.from + ' · ' + fmtDate(x.date))}</span></span>${btn('g.topupone|' + esc(x.productId), 'Add', 'btn--secondary', 'plus')}</div>`)) + (due.length > 1 ? `<div class="inline-actions">${btn('g.topup', 'Add ' + due.length, 'btn--primary', 'plus')}</div>` : '')) : '') +
    sec('Cycles', cards) + (us.length ? sec('Your usuals', list(us.map((u) => `<div class="row"><span class="row-text"><span class="row-title">${esc(u.name)}</span><span class="row-sub">${u.count} of ${u.of} trips</span></span>${btn('g.topupone|' + esc(u.productId), 'Add', 'btn--secondary', 'plus')}</div>`))) : ''),
    f: blockBtn('g.cycle|new', 'New cycle', 'btn--primary', 'plus') }; }

function cycleSheet(m, X) { const c = X.cy, D = m.D; if (!c) return { t: 'Cycle', b: '' };
  const name = (p) => (D.products.find((x) => x.id === p) || {}).name || 'Removed product';
  const rest = D.products.filter((p) => !c.items.some((i) => i.p === p.id)).sort((a, b) => a.name.localeCompare(b.name));
  return { t: c.id ? 'Change cycle' : 'New cycle', sub: c.name, b: `<label class="field"><span class="field-label">Name</span><input class="input" maxlength="60" value="${esc(c.name)}" data-chg="g.cyf|name" aria-label="Name of the cycle"></label>` +
    `<div class="fgrid"><label class="field"><span class="field-label">Repeats every</span><input class="input" inputmode="numeric" value="${c.every}" data-chg="g.cyf|every" aria-label="Repeats every"></label><label class="field"><span class="field-label">Weeks or months</span>${sel('g.cyf|unit', [['week', 'Weeks'], ['month', 'Months']], c.unit, 'Weeks or months')}</label><label class="field"><span class="field-label">Next on</span><input class="input" type="date" value="${esc(c.next || '')}" data-chg="g.cyf|next" aria-label="Next on"></label><label class="field"><span class="field-label">Store</span>${sel('g.cyf|store', [['', 'Any store'], ...D.stores.map((s) => [s, s])], c.store, 'Store')}</label></div>` +
    (c.id ? `<label class="toggle-row"><span class="t-callout">On</span><input type="checkbox" class="toggle" role="switch" data-chg="g.cyf|on" ${c.on ? 'checked' : ''} aria-label="Cycle on"></label>` : '') +
    sec('Items', (c.items.length ? list(c.items.map((i) => `<div class="row"><span class="row-text"><span class="row-title">${esc(name(i.p))}</span></span><div class="input-wrap qty"><input class="input" inputmode="decimal" value="${i.q}" data-chg="g.cyq|${esc(i.p)}" aria-label="How many ${esc(name(i.p))}"></div>${btn('g.cyrm|' + esc(i.p), 'Remove', 'btn--plain', 'x')}</div>`)) : note('Nothing in it yet.')) +
      (rest.length ? `<label class="field"><span class="field-label">Add an item</span>${sel('g.cyadd', [['', 'Choose a product'], ...rest.map((p) => [p.id, p.name])], '', 'Add an item')}</label>` : ''), String(c.items.length)) +
    (c.id ? `<div class="inline-actions">${btn('g.cydel', 'Delete cycle', 'btn--dangerplain', 'trash-2')}</div>` : ''), f: blockBtn('g.cysave', 'Save', 'btn--primary', 'check') }; }

function storesSheet(m, X) { const st = X.stores || [], open = X.store || (st[0] && st[0].name);
  const th = (i) => i + 1 + (['st', 'nd', 'rd'][i] || 'th');
  return { t: 'Stores and aisles', b: st.map((s) => sec(esc(s.name),
    (s.name === open ? list(s.sections.map((x, i) => `<div class="row"><span class="row-text"><span class="row-title">${esc(x)}</span></span>${sel('g.aisle|' + s.name + '~' + x, s.sections.map((_, j) => [String(j), th(j)]), String(i), 'Place of ' + x + ' in ' + s.name)}</div>`)) +
      `<label class="field"><span class="field-label">Store name</span><input class="input" maxlength="60" value="${esc(s.name)}" data-chg="g.stname|${esc(s.name)}" aria-label="Name of ${esc(s.name)}"></label><div class="inline-actions">${s.custom ? btn('g.streset|' + esc(s.name), 'Learn the order again', 'btn--plain', 'refresh-cw') : ''}${s.name === 'Other' ? '' : btn('g.strm|' + esc(s.name), 'Remove store', 'btn--dangerplain', 'trash-2')}</div>`
      : `<div class="inline-actions">${btn('g.stopen|' + esc(s.name), 'Aisle order', 'btn--neutral', 'list-checks')}</div>`), s.count + (s.count === 1 ? ' product' : ' products'))).join('') +
    `<label class="field"><span class="field-label">Add a store</span><input class="input" maxlength="60" data-chg="g.stadd" placeholder="Store name" aria-label="Add a store"></label>` }; }

function useupSheet(m, X) { const items = X.first || [], ideas = X.ideas || [];
  return { t: 'Use it up', sub: items.slice(0, 3).map((x) => x.product.name).join(', '), b: (items.length ? sec('Use first', list(items.map((x) => `<div class="row"><span class="row-text"><span class="row-title">${esc(x.product.name)}</span><span class="row-sub">${esc(x.place)} · ${x.daysLeft < 0 ? 'past use-by' : x.daysLeft === 0 ? 'today' : x.daysLeft + (x.daysLeft === 1 ? ' day' : ' days')}</span></span>${x.place === 'Freezer' ? '' : btn('g.freeze|' + esc(x.product.id), 'Freeze', 'btn--plain', 'package')}</div>`))) + note('Estimated dates. Check the pack.') : note('Nothing needs using up.')) +
    (items.length ? sec('Meal ideas', ideas.length ? list(ideas.map((i) => `<div class="row row--col"><span class="row-text"><span class="row-title">${esc(i.name)}</span><span class="row-sub">${esc(i.uses.join(', '))}${i.minutes ? ' · ' + i.minutes + ' min' : ''}</span>${i.allergens === 'hit' ? `<span class="row-sub warn">${ic('triangle-alert', 'icon--s')} ${esc(i.warn)}</span>` : i.allergens === 'none' ? '<span class="row-sub">No allergen found</span>' : i.allergens === 'unknown' ? '<span class="row-sub">Allergens not known for some items</span>' : ''}</span><span class="inline-actions">${i.allergens !== 'hit' ? btn('g.idea|' + esc(i.recipeId), 'Add to plan', 'btn--secondary', 'cooking-pot') : ''}${btn('g.ideashop|' + esc(i.recipeId), 'Shop what is missing', 'btn--plain', 'plus')}</span></div>`)) : note('None of your recipes use these.')) : '') + (items.length && ideas.some((i) => i.allergens !== 'unchecked') ? note('Based on the labels we have. Check the packs.') : '') }; }

function lunchSheet(m, X) { const l = X.lunch || { kids: [], days: {} }, D = m.D, name = (p) => (D.products.find((x) => x.id === p) || {}).name || 'Removed product';
  const all = D.products.filter((p) => (p.category || 'food') === 'food').sort((a, b) => a.name.localeCompare(b.name));
  return { t: 'Lunchbox', sub: 'School days', b: `<label class="field"><span class="field-label">Who takes a lunch (names, commas between)</span><input class="input" value="${esc(l.kids.join(', '))}" data-chg="g.lkids" aria-label="Who takes a lunch"></label>` +
    [1, 2, 3, 4, 5].map((d) => { const ids = l.days[d] || []; return sec(day(d), (ids.length ? list(ids.map((p) => `<div class="row"><span class="row-text"><span class="row-title">${esc(name(p))}</span></span>${btn('g.lrm|' + d + '~' + esc(p), 'Remove', 'btn--plain', 'x')}</div>`)) : '') + sel('g.ladd|' + d, [['', 'Add to ' + day(d)], ...all.filter((p) => !ids.includes(p.id)).map((p) => [p.id, p.name])], '', 'Add to ' + day(d))); }).join(''),
    f: Object.values(l.days).some((x) => x.length) ? blockBtn('g.lshop', 'Shop for the week', 'btn--primary', 'plus') : '' }; }

// the Cook sheet, plus each person's recipes: make their meal, add or take out a recipe (R-9 for the other person)
function cookSheet(m, X) { const base = B.cookSheet(m, X), C = X.cook; if (!C || !C.slot) return base; // no meals at all: Cook's own empty state (A4)
  const per = C.people.map((p) => { const can = (X.canMeal || {})[p.pid], opts = (X.opts || {})[p.pid] || [];
    if (!can) return sec(esc(p.name), note('Their diet is not shared with you for changes.'));
    if (!p.has) return sec(esc(p.name), `<div class="inline-actions">${btn('c.make|' + esc(p.pid), 'Create ' + esc(C.slot.toLowerCase()) + ' for ' + esc(p.name), 'btn--secondary', 'plus')}</div>`);
    const recs = (X.recipes || {})[p.pid] || [];
    return sec(esc(p.name), (recs.length ? list(recs.map((r) => `<div class="row"><span class="row-text"><span class="row-title">${esc(r.name)}</span></span>${X.change ? btn('c.rmrec|' + esc(p.pid) + '~' + esc(r.id), 'Remove', 'btn--plain', 'x') : ''}</div>`)) : note('No recipes in this meal yet.')) +
      (X.change && opts.length ? sel('c.addrec|' + p.pid, [['', 'Add a recipe'], ...opts.map((r) => [r.id, r.name])], '', 'Add a recipe for ' + p.name) : '')); }).join('');
  return { ...base, t: base.t === 'Cooking' ? 'Cooking ' + C.slot.toLowerCase() : base.t, b: base.b + (C.people.length ? `<div class="sec"><p class="sec-h">Recipes in this meal</p></div>` + per : '') }; }

async function cookData(cook, m, X) { if (!cook) return; const C = X.cook, S = await cook.diet.state(); X.canMeal = {}; X.opts = {}; X.recipes = {};
  X.change = cook.canChangeRecipes();
  for (const p of C.people) { X.canMeal[p.pid] = await cook.can(p.pid); X.opts[p.pid] = await cook.options(p.pid); X.recipes[p.pid] = (p.recipeIds || []).map((id) => (S.recipes || []).find((r) => r.id === id)).filter(Boolean); } }

async function listData(m, X) { const g = m.g; X.src = await g.smart.sources(m.D.active); X.smart = m.ports.diet ? await m.smartBuild() : null; await dueData(m, X); }
async function dueData(m, X) { const g = m.g, due = await g.staples.due(), low = await g.staples.low(); X.topup = due.concat(low.filter((x) => !due.some((d) => d.productId === x.productId))); }
async function smartData(m, X) { X.smart = await m.smartBuild({ keep: X.keep }); }

export default {
  sheets: { smart: smartSheet, staples: staplesSheet, cycle: cycleSheet, stores: storesSheet, useup: useupSheet, lunch: lunchSheet, cook: cookSheet },
  large: ['smart', 'staples', 'cycle', 'stores', 'useup', 'lunch'],
  more: [['g.smart', 'cooking-pot', 'From your meals', 'Merged, and without what you have'], ['g.staples', 'refresh-cw', 'Staples and cycles', 'What repeats, what is low, your usuals'], ['g.stores', 'list-checks', 'Stores and aisles', 'Each store in its own order'], ['g.useup', 'package', 'Use it up', 'What expires first, and meal ideas'], ['g.lunch', 'package', 'Lunchbox', 'The school week']],
  prep: {
    list: listData,
    smart: async (m, X) => { X.off = new Set(); X.back = new Set(); X.keep = {}; X.why = null; await smartData(m, X); },
    staples: async (m, X) => { await dueData(m, X); X.cycles = await m.g.cycles.list(); X.usuals = await m.g.staples.usuals(); },
    cycle: async (m, X, id) => { const c = id && id !== 'new' ? await m.g.cycles.get(id) : null; X.cy = c ? { id: c.id, name: c.name, every: c.every, unit: c.unit, next: c.next || c.start, store: c.store || '', on: c.on !== false, items: c.items.map((x) => ({ ...x })) } : { name: '', every: 1, unit: 'week', next: m.today(), store: '', on: true, items: [] }; },
    cook: async (m, X, arg, api) => { X.cook = await api.cook.model(); await cookData(api.cook, m, X); },
    stores: async (m, X) => { X.stores = await m.g.stores.list(); },
    useup: async (m, X) => { X.first = await m.g.useUp.first(); const S = m.ports.diet ? await m.ports.diet.state() : { recipes: [] }; X.ideas = await m.g.useUp.ideas((S.recipes || []).map((r) => mealOfRecipe(S, r)).map((x) => ({ ...x, id: x.recipeId })), { people: m.D.people }); },
    lunch: async (m, X) => { X.lunch = await m.g.lunch.get(); },
  },
  actions: (api) => {
    const { m } = api, E = () => m.g, cook = () => api.cook;
    const reopen = async (name, r) => { await api.show(name); if (r) await api.done(r); };
    const listAgain = async (r) => { await api.done(r); await listData(m, api.X); api.redraw(); };
    const draft = async (fn) => { fn(api.X.cy); api.redraw(); };
    const meal = async (r) => { await api.show('cook'); await api.done(r); };
    return {
      'g.smart': () => api.show('smart'), 'g.staples': () => api.show('staples'), 'g.stores': () => api.show('stores'), 'g.useup': () => api.show('useup'), 'g.lunch': () => api.show('lunch'),
      'g.smtick': (k) => { const X = api.X, r = X.smart.rows.find((x) => x.key === k), s = r && r.picked ? X.off : X.back; s.has(k) ? s.delete(k) : s.add(k); api.redraw(); },
      'g.smback': (k) => { const s = api.X.back; s.has(k) ? s.delete(k) : s.add(k); api.redraw(); },
      'g.smwhy': (k) => { api.X.why = api.X.why === k ? null : k; api.redraw(); },
      'g.smkeep': async (date) => { api.X.keep[date] = api.X.keep[date] === false; await smartData(m, api.X); api.redraw(); },
      'g.smadd': async () => { const r = await E().smart.add(api.X.smart, { off: [...api.X.off], back: [...api.X.back] }); await api.show('list'); await listAgain(r); },
      'g.putback': async (k) => listAgain(await E().smart.add(api.X.smart, { back: [k], off: api.X.smart.rows.map((x) => x.key) })),
      'g.topup': async () => { const r = await E().staples.topUp(api.X.topup.map((x) => x.productId)); await api.done({ ...r, noUndo: !r.count }); await dueData(m, api.X); if (api.X.src) await listData(m, api.X); api.redraw(); },
      'g.topupone': async (id) => { const r = await E().staples.topUp([id]); await api.done({ ...r, noUndo: !r.count }); await dueData(m, api.X); api.redraw(); },
      'g.topupw': async () => { const r = await E().staples.topUp(m.D.due.map((x) => x.productId)); await api.done({ ...r, noUndo: !r.count }); },
      'g.cycle': (id) => api.show('cycle', id),
      'g.cyrm': (p) => draft((c) => { c.items = c.items.filter((x) => x.p !== p); }),
      'g.cysave': async () => { const r = await E().cycles.save(api.X.cy); if (r.error) return api.done(r); await reopen('staples', r); },
      'g.cydel': async () => reopen('staples', await E().cycles.remove(api.X.cy.id)),
      'g.stopen': (n) => { api.X.store = n; api.redraw(); },
      'g.streset': async (n) => reopen('stores', await E().stores.reset(n)), 'g.strm': async (n) => reopen('stores', await E().stores.remove(n)),
      'g.alwaysat': async (id) => { const x = m.D.items.find((y) => y.id === id); const r = await E().stores.assign(x.pid, x.s); await api.show('item', id); await api.done(r); },
      'g.freeze': async (id) => { const r = await E().useUp.freeze(id), here = api.X.first ? 'useup' : null; await api.done(r); if (here) { api.X.first = await E().useUp.first(); api.redraw(); } },
      'g.idea': async (rid) => { if (!cook()) return api.done({ error: 'Open Diet to plan this meal' }); const r = await cook().addRecipe(cook().me, rid); await api.done(r); },
      'g.ideashop': async (rid) => { const S = await m.ports.diet.state(), rec = S.recipes.find((x) => x.id === rid); api.X.smart = await m.smartBuild({ only: [mealOfRecipe(S, rec)] }); const r = await E().smart.add(api.X.smart); await api.done(r); },
      'g.lrm': async (a) => { const [d, p] = a.split('~'), l = await E().lunch.get(); const r = await E().lunch.set(+d, (l.days[d] || []).filter((x) => x !== p)); await reopen('lunch', r); },
      'g.lshop': async () => { api.X.smart = await m.smartBuild({ only: await E().lunch.meals(m.today()) }); const r = await E().smart.add(api.X.smart); await api.done(r); },
      'c.make': async (pid) => meal(await cook().createMeal(pid)),
      'c.rmrec': async (a) => { const [pid, rid] = a.split('~'); await meal(await cook().removeRecipe(pid, rid)); },
    };
  },
  changes: (api) => {
    const { m } = api, E = () => m.g;
    const reopen = async (name, r) => { await api.show(name); if (r) await api.done(r); };
    return {
      'g.cyf': (k, v) => { api.X.cy[k] = k === 'every' ? Math.max(1, parseInt(v, 10) || 1) : v; api.redraw(); },
      'g.cyq': (p, v) => { const i = api.X.cy.items.find((x) => x.p === p); if (i) i.q = Math.max(1, parseFloat(String(v).replace(',', '.')) || 1); },
      'g.cyadd': (a, v) => { if (v) api.X.cy.items.push({ p: v, q: 1 }); api.redraw(); },
      'g.aisle': async (a, v) => { const [store, sec_] = a.split('~'), o = await E().stores.order(store), i = o.indexOf(sec_); o.splice(i, 1); o.splice(+v, 0, sec_); await reopen('stores', await E().stores.setOrder(store, o)); },
      'g.stname': async (from, v) => { api.X.store = v.trim() || from; await reopen('stores', await E().stores.rename(from, v)); },
      'g.stadd': async (a, v) => { if (!v.trim()) return; api.X.store = v.trim(); await reopen('stores', await E().stores.add(v)); },
      'g.atstore': async (id, v) => { const r = await E().stores.assignLine(id, v); await api.refresh(); await api.show('item', id); await api.done(r); },
      'g.lkids': async (a, v) => reopen('lunch', await E().lunch.setKids(v.split(','))),
      'g.ladd': async (d, v) => { if (!v) return; const l = await E().lunch.get(); await reopen('lunch', await E().lunch.set(+d, (l.days[d] || []).concat(v))); },
      'c.addrec': async (pid, v) => { if (!v) return; const r = await api.cook.addRecipe(pid, v); await api.show('cook'); await api.done(r); },
    };
  },
};
