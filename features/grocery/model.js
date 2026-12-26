// The Grocery model: a plain-data snapshot of the engine for the widget and the sheets, and every action (each returns {msg, undo?} or {warn} or {error}).
// UI state (viewed week, category, typed text, open pantry row, rollover choices) lives here too, so a redraw never loses it.
import * as Ln from '../../engines/grocery/lines.js';
import * as Cy from '../../engines/grocery/cycle.js';
import { statusOf, pantryFull, STATUS_LABEL } from '../../engines/grocery/units.js';
import { sectionOf } from '../../engines/grocery/aisle.js';
import { search } from '../../engines/grocery/catalogue.js';
import { checkForPeople } from '../../engines/grocery/allergens.js';
import { planReceipt } from '../../engines/grocery/receipts.js';
import { mealsFromDiet, mealOfRecipe } from '../../engines/grocery/smart.js';

export const STORES_DEFAULT = ['Supermarket', 'Market', 'Pharmacy'];
export const PST = ['Full', '75%', 'Half', '25%', 'Low', 'Finished'], PST_RATIO = { Full: 1, '75%': 0.75, Half: 0.5, '25%': 0.25, Low: 0.1, Finished: 0 };
export const ONCE_MS = 800;
const unitText = (p) => (p ? (p.purchaseQty || 1) + ' ' + p.purchaseUnit : '');

// deps: {engine, services, automations, people: () => [{id, name, allergies}], today, io?}
export function createModel({ engine: g, services, automations, people = () => [], today, ports = {} }) {
  const m = { D: null, ui: { wk: null, cat: 'All', q: '', newStore: null, open: null, roll: {}, scan: null, receipt: null, prices: false }, undo: null };
  const view = (x, products, pantry) => { const p = x.productId ? products.find((q) => q.id === x.productId) : null, name = Ln.itemName(x, products), store = Ln.itemStore(x, products);
    return { id: x.id, n: name, s: store, c: sectionOf(Ln.itemCategory(x, products)), cat: Ln.itemCategory(x, products), q: Ln.openQty(x), b: x.purchasedQty || 0, p: x.unitPrice || 0, pp: x.actualPrice, alt: x.substituteName || '', memo: x.memo || '', urgent: !!x.urgent, photo: x.photo || '', u: unitText(p), pid: x.productId || null, rem: Ln.remaining(x), done: Ln.isBought(x), raw: x }; };
  const wkName = (w, active) => (w === active ? 'This week' : w === active + 1 ? 'Next week' : w === active - 1 ? 'Last week' : null);
  async function weekInfo(w, s, active) {
    const ws = await g.weeks(), h = ws.find((x) => x.week === w), lines = (await g.ensureWeek(w, { preview: true })).lines, st = Ln.weekStats(lines), start = Cy.weekStart(s.startDate, w);
    return { w, label: wkName(w, active) || 'Week of ' + Cy.shortDate(start).replace(/^(\w+) (\d+)$/, '$2 $1'), dates: Cy.weekRange(s.startDate, w), done: !!(h && h.completed), stats: st, record: h && h.record };
  }
  m.load = async () => {
    if (automations.live) await automations.load();
    const s = await g.settings(), active = await g.activeWeek(); if (s.activeWeek !== active) try { await g.saveSettings({ activeWeek: active }); } catch (e) { if (e.code !== 'permission-denied') throw e; }   // view only: whoever may change the list moves the week on
    const wk = m.ui.wk == null ? active : m.ui.wk, products = await g.products(), pantry = await g.pantryMap(); const made = await g.ensureWeek(active);
    const lines = wk === active ? (made.stored === false ? made.lines : await g.linesOf(wk)) : (await g.ensureWeek(wk, { preview: true })).lines, items = lines.map((x) => view(x, products, pantry));
    const order = await g.aisleOrder('Supermarket');
    const aisle = {}; for (const st of new Set(items.map((x) => x.s))) aisle[st] = await g.stores.order(st);
    const weeks = []; for (const w of [wk - 1, wk, wk + 1, wk + 2].filter((n) => n >= 1)) weeks.push(await weekInfo(w, s, active));
    const D = { s: { ...s, activeWeek: active }, active, wk, products, pantry, items, aisle, cur: await weekInfo(wk, s, active), weeks, budget: s.weeklyBudget, stores: [...new Set([...STORES_DEFAULT, ...products.map((p) => p.store)])], order,
      predicted: wk === active ? await g.predicted() : [], low: await g.lowStock(), rows: await g.pantryRows(), people: people(), svc: await services.settingsRows(), auto: automations.modes(), autoLocked: automations.locked ? automations.locked() : {}, proposals: automations.proposals.slice(), log: automations.log.slice(0, 8), nonce: Math.random() };
    D.check = {}; if (D.people.length) for (const x of items) if (x.cat === 'food') D.check[x.id] = x.pid ? checkForPeople(products.find((p) => p.id === x.pid), D.people) : checkForPeople(null, D.people);   // only food is checked: soap and cream carry no allergen tags
    D.due = wk === active ? await g.staples.due() : [];
    // an empty list shows something to add at once (widget-views.js againRows): what is usually bought, else what is running low at home, else your products
    D.again = null;
    if (wk === active && !items.length) {
      const rec = g.recents ? await g.recents(6).catch(() => []) : [], low = rec.length ? [] : await g.staples.low().catch(() => []);
      D.again = rec.length ? { title: 'Usually on your list', icon: 'rotate-ccw', items: rec } : low.length ? { title: 'Running low at home', icon: 'package', items: low.map((x) => ({ id: x.productId, name: x.name, store: x.why })) }
        : products.length ? { title: 'Your products', icon: 'plus', items: products.filter((p) => !p.deleted && !p.archived).slice(0, 6) } : null;
    }
    D.cards = await g.cards(); D.canFinish = wk === active && !D.cur.done; D.shared = D.people.length > 1; D.queued = (await services.queued()).length;
    m.D = D; return D;
  };
  // Grocery 10: meals come from Diet (the controller hands in Cook's port), busy evenings from the host's Schedule port when it has one
  m.ports = { ...ports };
  m.meals = async ({ from = today, days = 7 } = {}) => { const d = m.ports.diet; return d ? mealsFromDiet(await d.state(), { from: typeof from === 'function' ? from() : from, days }) : []; };
  m.smartBuild = async ({ keep = {}, only = null } = {}) => {
    const from = typeof today === 'function' ? today() : today, meals = only || (await m.meals()).concat(await g.lunch.meals(from));
    const S = m.ports.diet ? await m.ports.diet.state() : { recipes: [] }, quick = (S.recipes || []).map((r) => mealOfRecipe(S, r)).filter((q) => q.minutes && q.minutes <= 20);
    const busy = !only && m.ports.busy ? await m.ports.busy({ from, days: 7 }) : [];
    return g.smart.build(meals, { busy, quick, keep, people: people() });
  };
  const after = async (r) => { await m.load(); if (r && r.undo) m.undo = r.undo; return r; };
  const wrap = (fn) => async (...a) => after(await fn(...a));
  // one change per tap (launch A8): the same add (or tick, or remove) of the same thing is ignored while the first is saving and for ONCE_MS after it
  // (a double tap, a tap that bounces), so it is never made twice; another item, or the same one a moment later, goes through.
  const busy = new Map(), last = new Map(), clock = ports.now || Date.now;
  const once = (name, fn) => async (...a) => { const k = name + '|' + JSON.stringify(a.slice(0, name === 'tick' || name === 'remove' || name === 'product' ? 1 : a.length));
    if (busy.has(k) || clock() - (last.get(k) || -Infinity) < ONCE_MS) return null;
    const run = fn(...a); busy.set(k, run); let r = null; try { r = await run; return r; } finally { busy.delete(k); if (r && !r.warn && !r.error) last.set(k, clock()); } };   // a question (allergy) or an error is no change: Add anyway goes through
  const A = {};
  A.tick = once('tick', wrap((id) => g.tick(id)));
  A.cat = async (c) => { m.ui.cat = c; await m.load(); return null; };
  A.wk = async (w) => { w = +w; if (w < 1) return false; m.ui.wk = w; await m.load(); return null; };
  A.plan = async () => { m.ui.wk = null; const D = await m.load(); return { msg: 'Shopping ' + D.cur.label.toLowerCase(), noUndo: true }; };
  A.saveItem = wrap(async (id, q, p, alt, planned, extra = {}) => { const x = await g.line(id); if (!x) return { error: 'That item is gone' }; planned = parseFloat(planned); q = parseFloat(q); p = parseFloat(p); if (isNaN(q) || q < 0) q = 0; q = Math.min(q, 99);
    const set = [];
    if (Number.isFinite(planned) && planned >= 0 && planned !== Ln.openQty(x)) set.push(['plannedQty', Math.min(planned, 999) + (x.carriedQty || 0) + (x.dismissedQty || 0)]);
    set.push(['purchasedQty', q]); if (!isNaN(p) && p >= 0) set.push(['actualPrice', p]); if (alt != null) set.push(['substituteName', alt.trim()]);
    if (extra.memo != null) set.push(['memo', extra.memo.trim().slice(0, 200)]); if (extra.urgent != null) set.push(['urgent', extra.urgent]);
    const r = await g.editLine(id, set, { ts: Date.now() });
    const nm = Ln.itemName(x, m.D.products); return { ...r, msg: nm + ': ' + (q ? q + ' bought, $' + (q * (isNaN(p) ? x.unitPrice : p)).toFixed(2) : 'saved') }; });
  A.setPhoto = wrap(async (id, url) => { const r = await g.editLine(id, 'photo', url); return { ...r, msg: url ? 'Photo added' : 'Photo removed' }; });
  A.remove = once('remove', wrap((id) => g.removeLine(id)));
  A.addProduct = once('product', async (pid, qty = 1, { force = false } = {}) => {
    const p = m.D.products.find((q) => q.id === pid); if (!p) return { error: 'No such product' };
    if (!force && m.D.people.length) { const c = checkForPeople(p, m.D.people); if (c.level === 'stop' || c.level === 'avoid') return { warn: c, product: p }; }
    return after(await g.addLine({ productId: pid, qty, week: m.D.active }));
  });
  A.addNew = once('new', wrap(async (name, store, price) => { name = String(name || '').trim(); if (!name) return { error: 'Type what you need' }; const r = await g.addLine({ name: name.charAt(0).toUpperCase() + name.slice(1), store: store || m.ui.newStore || 'Supermarket', category: 'food', qty: 1, price: parseFloat(price) || 0, week: m.D.active }); return { ...r, msg: 'Added ' + name + ' · ' + (store || m.ui.newStore || 'Supermarket') }; }));
  A.addText = once('text', wrap((text) => g.addText(text)));
  A.addPredicted = once('pred', wrap((ids) => g.addPredicted(ids))); A.addLow = once('low', wrap(() => g.addLow()));
  A.pantryState = wrap(async (pid, label) => { const p = m.D.products.find((q) => q.id === pid), full = pantryFull((m.D.pantry[pid] || {}).onHand || 0, p.purchaseQty || 1); return { ...(await g.editPantry(pid, 'onHand', Math.round(full * PST_RATIO[label] * 100) / 100)), msg: p.name + ': ' + label.toLowerCase() }; });
  A.have = wrap((pid) => g.assumeFull(pid)); A.setLoc = wrap((pid, v) => g.editPantry(pid, 'location', v)); A.setExp = wrap((pid, v) => g.editPantry(pid, 'expiry', v));
  A.rollSet = (id, k, v) => { m.ui.roll[id] = { ...(m.ui.roll[id] || {}), [k]: v }; };
  A.rollAll = async (to) => { for (const x of await g.remainder(m.D.wk)) A.rollSet(x.id, 'to', to); return null; };
  A.finish = async () => { const r = await g.finishTrip(m.D.wk); if (r.needsReview) { m.ui.roll = {}; return { sheet: 'finish' }; } return after(r); };
  A.complete = wrap(async () => { const rem = await g.remainder(m.D.wk), next = String(m.D.wk + 1);
    const dec = rem.map((x) => { const r = m.ui.roll[x.id] || {}, to = r.to || next; return { id: x.id, move: to !== 'drop' && (r.q == null || r.q > 0), qty: r.q != null ? r.q : Ln.remaining(x), to: to === 'drop' ? 0 : +to }; }); return g.rollover(m.D.wk, dec, true); });
  A.scan = async (code) => { m.ui.scan = await services.barcode(code); return m.ui.scan; };
  A.saveScanned = wrap(async (store, price) => { const s = m.ui.scan; if (!s || !s.ok) return { error: 'Scan something first' }; const p = s.product; const r = await g.saveProduct({ ...p, store: store || 'Supermarket', price: parseFloat(price) || 0 }); if (r.error) return r; return { ...r, msg: p.name + ' added to your products' }; });
  A.readReceipt = async (image) => { const r = await services.receipt({ image, hints: { stores: m.D.stores, productNames: m.D.products.map((p) => p.name) } }); if (r.ok) m.ui.receipt = { plan: planReceipt(r.receipt, m.D.products, (await g.linesOf(m.D.active))), receipt: r.receipt }; else m.ui.receipt = { error: r }; return m.ui.receipt; };
  A.confirmReceipt = wrap(async () => { const rc = m.ui.receipt; if (!rc || !rc.plan) return { error: 'No receipt to confirm' }; const r = await g.applyReceipt(rc.plan); m.ui.receipt = null; return r; });
  A.aiText = async (text, useAi) => services.listFromText(text, { known: m.D.products.map((p) => p.name), useAi });
  A.addProposed = wrap(async (lines) => { const out = []; for (const l of lines) { const hit = search(m.D.products, l.name, 1)[0]; out.push(await g.addLine(hit ? { productId: hit.id, qty: l.qty } : { name: l.name, qty: l.qty })); } return { msg: 'Added ' + out.length + ' items', canUndo: false }; });
  A.setBudget = wrap((v) => g.setBudget(v)); A.setStart = wrap((v) => g.setStart(v));
  A.toggle = async (name, on) => { await services.setToggle(name, on); await services.refresh(); await m.load(); return null; };
  A.mode = async (id, mode) => { await automations.setMode(id, mode); await m.load(); return null; };
  A.accept = wrap(async (pid) => { const p = automations.proposals.find((x) => x.id === pid); if (!p) return null; const r = await p.accept(); return { msg: p.summary, noUndo: !r.entry, undo: r.entry && r.entry.undo }; });
  A.dismiss = async (pid) => { const p = automations.proposals.find((x) => x.id === pid); if (p) p.dismiss(); await m.load(); return null; };
  A.waste = wrap((pid) => g.logWaste(pid)); A.starter = wrap((country, choices) => g.starter(country, choices));
  A.undoLast = async () => { const msg = await g.undo(); await m.load(); return { msg: msg ? 'Undone' : 'Nothing to undo', noUndo: true }; };
  A.pantryNumber = wrap((pid, v) => { const n = parseFloat(String(v).replace(',', '.')); if (!Number.isFinite(n) || n < 0) return { error: 'Type a number, 0 or more' }; return g.editPantry(pid, 'onHand', n); });
  A.moveLine = wrap(async (id, to) => { const x = await g.line(id); if (!x) return { error: 'That item is gone' }; const q = Ln.remaining(x); if (!(q > 0)) return { error: 'There is nothing left to move' }; return g.rollover(m.D.wk, [{ id, move: true, qty: q, to: +to }], false); });
  A.productSave = wrap((form, id) => g.saveProduct(form, id)); A.productDelete = wrap((id) => g.removeProduct(id));
  A.resetWeek = wrap((w) => g.resetWeek(w)); A.deleteRecord = wrap((w) => g.deleteRecord(w)); A.clearHistory = wrap(() => g.clearHistory()); A.refreshRecord = wrap((w) => g.refreshRecord(w));
  // substitutions, offers and loyalty cards, fridge photo
  A.subsFor = (id) => g.substitutesFor(id, m.D.people);
  A.swap = wrap(async (id, pid) => g.swapLine(id, pid));
  A.loadOffers = async () => { const s = await services.offers({ stores: m.D.stores, productNames: m.D.products.map((p) => p.name), country: m.D.s.country, locationId: (m.D.s.kroger || {}).locationId || '' }); m.ui.offers = s.ok ? { list: await g.offersFor(s.offers), empty: !!s.empty } : { error: s }; return m.ui.offers; };
  A.saveCard = wrap((c) => g.saveCard(c)); A.removeCard = wrap((id) => g.removeCard(id));
  A.readPantryPhoto = async (image) => { const r = await services.pantryPhoto({ image, known: m.D.products.map((p) => p.name) }); m.ui.photo = r.ok ? { rows: await g.planPantryPhoto(r.items) } : { error: r }; return m.ui.photo; };
  A.confirmPhoto = wrap(async () => { const p = m.ui.photo; if (!p || !p.rows) return { error: 'No photo to confirm' }; const r = await g.applyPantryPhoto(p.rows); m.ui.photo = null; return r; });
  m.A = A; m.g = g; m.services = services; m.automations = automations; m.useAutomations = async (a) => { await a.load(); automations = a; m.automations = a; await m.load(); }; m.today = today; m.matches = (q) => search(m.D.products, q);
  m.PST = PST; m.STATUS_LABEL = STATUS_LABEL; m.statusOf = statusOf;
  return m;
}
