// The Grocery and Cook widgets on Today: register into the widget registry, draw S / M / L / Wide / Tall, open the sheets and route every control
// (data-act="g.<name>|<arg>" for Grocery, "c.<name>|<arg>" for Cook). Controls are the mockups', one for one, plus Scan, Receipt photo, Say a list, Prices, Settings.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { groceryBody } from './widget-views.js';
import { cookBody } from './cook-views.js';
import * as A from './sheets-a.js';
import * as B from './sheets-b.js';
import * as PC from './sheets-c.js';
import { fit } from './fit.js';
import { esc, setCurrency, regionSymbol } from './html.js';
import { startScan, shrinkImage, speechCtor, CAM_MESSAGES } from './camera.js';
import { createInsights } from '../../engines/insights/index.js';
import { GROCERY, insightData } from '../../engines/grocery/insights.js';
import { CARD_SHEETS } from './card-actions.js';
import { setCycleLength } from '../../engines/grocery/cycle.js';
import { savePeek } from './peek.js';
import { openPage, PAGE_VIEWS, routeOf, viewOf, takeOver } from './pages.js';
import PLUGINS from './g10-index.js';
import { openSettings } from '../settings/go.js';
import { createWake } from './wake.js';

const SHEETS = { list: A.listSheet, item: A.itemSheet, add: A.addSheet, pantry: A.pantrySheet, finish: A.finishSheet, scan: B.scanSheet, receipt: B.receiptSheet, ai: B.aiSheet, prices: B.pricesSheet, more: B.moreSheet, settings: B.settingsSheet, history: B.historySheet, insights: B.insightsSheet, warn: B.warnSheet, starter: B.starterSheet, helper: B.helperSheet, cook: B.cookSheet, weight: B.weightSheet, subs: B.subsSheet, offers: B.offersSheet, photo: B.photoSheet, products: PC.productsSheet, product: PC.productSheet };
const DETENT = { products: 'large', product: 'large', list: 'large', pantry: 'large', finish: 'large', settings: 'large', history: 'large', insights: 'large', offers: 'large', photo: 'large', subs: 'large', starter: 'large', cook: 'large', add: 'large' };
const APP = { cook: 'diet' };
const num = (v) => parseFloat(String(v).replace(',', '.'));

// deps: {model, cook (createCook), registry, today, people?}
export function installController({ model: m, cook, registry, today, onAction = null, look = () => document.documentElement.dataset.look || 'precision', env = {}, router = null, uid = null }) {
  if (cook && cook.diet && m.ports && !m.ports.diet) m.ports.diet = cook.diet;   // meals for the smart list come from the same Diet port Cook reads
  const keep = (type, size, body) => { try { const u = typeof uid === 'function' ? uid() : uid; savePeek(type, u, size, look(), body); } catch { /* no cache */ } return body; };
  let forcePage = false, leaving = false, routing = false, handle = null, name = null, X = {}, C = null, loaded = false, stopCam = null, rec = null;
  const wake = createWake(), UNITS_KEY = 'grocery.cookUnits';          // Cook keeps the screen on while it is open; its units are this device's choice
  try { X.units = localStorage.getItem(UNITS_KEY) || 'recipe'; } catch { X.units = 'recipe'; }
  const reload = async () => { await m.load(); setCurrency(regionSymbol()); C = cook ? await cook.model() : null; if (X.cook) X.cook = C; loaded = true; };
  const ensure = () => (loaded ? Promise.resolve() : reload());

  // Settings v2: the currency follows Language and region; a row changed in Settings › Grocery is read again
  if (typeof addEventListener === 'function') {
    addEventListener('hub:region', () => { const c = regionSymbol(); setCurrency(c); if (loaded) refresh().catch(() => {}); });
    addEventListener('hub:settings', (e) => { if (e.detail === 'grocery' && loaded) reload().then(() => refresh()).catch(() => {}); });
  }
  async function refresh() {
    await reload();
    for (const el of document.querySelectorAll('.widget[data-type="grocery"],.widget[data-type="cook"]')) { const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body) continue;
      if (el.dataset.type === 'grocery') body.innerHTML = keep('grocery', size, groceryBody(m.D, size, m.ui)); else if (C && C.people.some((p) => p.has)) body.innerHTML = keep('cook', size, cookBody(C, size)); }
    fit(); redrawSheet();
  }
  const say = (r) => { if (!r || !r.msg) return; const show = () => { toast({ message: r.msg, action: r.noUndo || (r.external && !r.undo) ? null : { label: 'Undo', run: async () => { const u = r.external ? (await r.undo(), { msg: 'Undone' }) : await m.A.undoLast(); await refresh(); toast({ message: u.msg }); placeToast(); } } }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  const done = async (r) => { if (r && r.warn) { X.warn = { check: r.warn, product: r.product }; await show('warn'); return; } if (r && r.error) { await refresh(); toast({ message: r.error, kind: 'error' }); placeToast(); return; }
    if (r && r.sheet) await show(r.sheet); await refresh(); say(r); };

  // ---------- sheets ----------
  async function prep(n, arg) {
    const g = m.g;
    if (n === 'item') { X.id = arg; X.cheaper = {}; const x = m.D.items.find((y) => y.id === arg); if (x && x.pid) { const c = await g.cheaper(x.pid, x.s); if (c) X.cheaper[x.id] = { store: c.store, save: c.save }; } }
    if (n === 'add') X.recents = await g.recents();
    if (n === 'pantry') { X.useFirst = await g.useFirst(); X.waste = await g.wasteCandidates(); }
    if (n === 'prices') X.book = await g.priceBook();
    if (n === 'history') { X.hist = (await g.history()).map((t) => ({ ...t, label: t.label })); X.hmet = await g.historyMetrics(); X.budget = await g.budget(); }
    if (n === 'insights') { X.cards = createInsights(GROCERY).run(await insightData(g), { today: today() }); X.open = X.open || new Set(); }
    if (n === 'ai') X.canVoice = !!speechCtor(env.window || window);
    if (n === 'cook' || n === 'weight') { C = await cook.model(); X.cook = C; }
    if (n === 'starter') X.choices = X.choices || {};
    if (n === 'scan') { X.camMsg = CAM_MESSAGES.ready; }
    if (n === 'subs') { X.id = arg; X.subs = await G.subsFor(arg); }
    if (n === 'offers') { m.ui.offers = null; }
    if (n === 'photo') { X.busy = false; }
    if (n === 'product') X.pid = arg || 'new';
    for (const p of PLUGINS) if (p.prep && p.prep[n]) await p.prep[n](m, X, arg, { cook });
    if (n === 'history') X.hfilter = '';
  }
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t) + (c.sub ? `<span class="sub">${esc(c.sub)}</span>` : ''); };
  const stopAll = () => { wake.off(); X.awake = ''; if (stopCam) { stopCam(); stopCam = null; } if (rec) { try { rec.stop(); } catch { /* done */ } rec = null; } };
  async function show(n, arg) {
    if (await takeOver(n, arg)) { closeSheet(); return; }   // laptop: laptop.js draws this page
    if (name === 'scan' && n !== 'scan') stopAll();
    if (!m.D) await ensure();
    await prep(n, arg); name = n; const c = SHEETS[n](m, X);
    const asPage = PAGE_VIEWS.includes(n) && (forcePage || (typeof window !== 'undefined' && window.innerWidth > 700));   // laptop and tablet: the app views are pages; a phone keeps the sheets
    if (handle && handle.el.isConnected && !!handle.isPage !== asPage) { const old = handle; handle = null; leaving = true; old.close(true); leaving = false; }
    if (handle && handle.el.isConnected) { setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      if (asPage && router && !routing) router.go(routeOf(n));
      handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; }
    else { const close = () => { stopAll(); if (me === handle) { handle = null; name = null; } };
      handle = asPage ? openPage({ title: c.t, onClose: () => { close(); if (router && !leaving) router.go('grocery'); } }) : openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: close }); const me = handle;
      if (asPage) { handle.body.innerHTML = c.b; if (c.f) { const f = document.createElement('div'); f.className = 'sheet-foot'; f.innerHTML = c.f; handle.el.append(f); } if (router && !routing) router.go(routeOf(n)); }
      handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c); handle.el.addEventListener('change', onChange); handle.el.addEventListener('input', onInput); }
    handle.el.dataset.app = n === 'cook' || n === 'weight' ? 'diet' : 'grocery';
    if (n === 'cook') wake.on((t) => { X.awake = t; if (name === 'cook') redrawSheet(); }); else wake.off();
    if (n === 'scan' && !(m.ui.scan && m.ui.scan.ok)) beginScan();
    if (n === 'weight') onInput({ target: { id: 'cw' } });
    if (n === 'offers') { await G.loadOffers(); redrawSheetForce('offers'); }
  }
  function redrawSheet() { if (!handle || !handle.el.isConnected || !name) return; if (name === 'scan' || name === 'weight' && document.activeElement && document.activeElement.id === 'cw') return;
    const c = SHEETS[name](m, X), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement);
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; let f = handle.el.querySelector('.sheet-foot'); if (f && c.f) f.innerHTML = c.f; else if (f && !c.f) f.remove(); else if (!f && c.f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); f.innerHTML = c.f; }
    if (fa && inSheet) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } } }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; stopAll(); h.close(true); };
  // the shell router calls this for every route: #grocery-list and the other app pages open as pages; any other route closes an open page
  async function route(r) { const v = viewOf(r && r.name); routing = true;
    try { if (v) { if (handle && handle.isPage && name === v) return; forcePage = true; await ensure(); await show(v); } else if (handle && handle.isPage) { leaving = true; closeSheet(); leaving = false; } } finally { routing = false; forcePage = false; } }
  function beginScan() { const v = handle.el.querySelector('#sc-video'), msg = handle.el.querySelector('#sc-msg'); if (!v) return; stopAll();
    stopCam = startScan(v, async (code) => { stopAll(); await act.scancode(code); }, (st) => { if (msg) msg.textContent = CAM_MESSAGES[st] || ''; if (st !== 'ready' && v) v.hidden = true; }, env); }

  // ---------- actions ----------
  const G = m.A, R = (p) => p.then(done);
  // Grocery 10 areas plug in from g10-index.js (G10-API.md "Adding your own screens")
  const api = { m, cook, get X() { return X; }, show: (n, a) => show(n, a), done: (r) => done(r), refresh: () => refresh(), close: () => closeSheet(), redraw: () => redrawSheet(), onChange: (e) => onChange(e), onInput: (e) => onInput(e), prep: (n, a) => prep(n, a), view: (n) => (SHEETS[n] ? SHEETS[n](m, X) : null) };
  const changes = {};
  m.moreRows = PLUGINS.flatMap((p) => p.more || []);   // the More rows of every area, on the phone sheet and the laptop menu
  for (const p of PLUGINS) { Object.assign(SHEETS, p.sheets || {}); for (const n of p.large || []) DETENT[n] = 'large'; if (p.changes) Object.assign(changes, p.changes(api)); }
  const act = {
    // grocery
    'g.tick': (id) => R(G.tick(id)), 'g.cat': (c) => R(G.cat(c)), 'g.wk': (w) => R(G.wk(w)), 'g.plan': () => R(G.plan()),
    'g.list': () => show('list'), 'g.add': () => { m.ui.q = ''; return show('add'); }, 'g.pantry': () => show('pantry'), 'g.more': () => show('more'), 'g.settings': () => { closeSheet(); const tab = document.querySelector('.g-lap [data-act="g.lapgo|gsettings"]'); if (tab) { tab.click(); return; } openSettings('grocery'); }, 'g.sheet': (n) => show(n), 'g.products': () => show('products'), 'g.pacat': (c) => { X.pacat = c; redrawSheet(); }, 'g.pcat': (c) => { X.pcat = c; redrawSheet(); }, 'g.prod': (id) => show('product', id),
    'g.prodsave': async (id) => { const r = await G.productSave(readProduct(), id === 'new' ? undefined : id); if (r && r.error) { toast({ message: r.error, kind: 'error' }); placeToast(); return; } await show('products'); await done(r); },
    'g.proddel': async (id) => { const r = await G.productDelete(id); await show('products'); await done(r); },
    'g.moveline': async (id) => { const r = await G.moveLine(id, (document.getElementById('gi-to') || {}).value); closeSheet(); await done(r); }, 'g.viewwk': async (w) => { await G.wk(+w); await show('list'); await refresh(); }, 'g.clearhist': async () => { await done(await G.clearHistory()); await show('history'); }, 'g.close': () => closeSheet(),
    'g.item': (id) => show('item', id), 'g.item0': () => show('list'), 'g.prices': () => show('prices'),
    'g.finish': async () => { const r = await G.finish(); await done(r && r.sheet ? r : r); if (r && r.sheet) { } },
    'g.addpred': () => R(G.addPredicted()), 'g.addlow': () => R(G.addLow()), 'g.addp': (id) => R(G.addPredicted([id])),
    'g.addc': (id) => R(G.addProduct(id)), 'g.addforce': (id) => { closeSheetSoft(); return R(G.addProduct(id, 1, { force: true })); },
    'g.newstore': (s) => { m.ui.newStore = s; redrawSheet(); }, 'g.addnew': async () => { const p = document.getElementById('ga-p'), r = await G.addNew(m.ui.q, m.ui.newStore, p && p.value); m.ui.q = ''; await done(r); await show('add'); },
    'g.nophoto': async (id) => { await done(await G.setPhoto(id, '')); redrawSheet(); },
    'g.rm': async (id) => { closeSheet(); await done(await G.remove(id)); },
    'g.saveitem': async (id) => { const v = (i) => (document.getElementById(i) || {}).value; const u = document.getElementById('gi-urgent'), r = await G.saveItem(id, v('gi-q'), v('gi-p'), v('gi-a'), v('gi-pl'), { memo: v('gi-memo'), urgent: u ? u.checked : null }); closeSheet(); await done(r); },
    'g.popen': (id) => { m.ui.open = m.ui.open === id ? null : id; redrawSheet(); }, 'g.pst': (a) => { const [id, s] = a.split('~'); return R(G.pantryState(id, s)); }, 'g.have': (id) => R(G.have(id)),
    'g.waste': async (id) => { await done(await G.waste(id)); await show('pantry'); },
    'g.rollall': (to) => G.rollAll(to).then(redrawSheet), 'g.complete': async () => { closeSheet(); await done(await G.complete()); },
    // scan
    'g.scan': () => { m.ui.scan = null; X.code = ''; return show('scan'); }, 'g.scanagain': () => { m.ui.scan = null; return show('scan'); },
    'g.scancode': async (code) => { const el = handle && handle.el.querySelector('#sc-code'), c = typeof code === 'string' && code ? code : el ? el.value : ''; X.code = c; await G.scan(c); stopAll(); redrawSheetForce('scan'); },
    'g.scansave': async () => { const p = document.getElementById('sc-price'); const r = await G.saveScanned(X.scanStore || m.D.stores[0], p && p.value); m.ui.scan = null; closeSheet(); await done(r); },
    // receipt
    'g.receipt': () => { m.ui.receipt = null; return show('receipt'); },
    'g.rcconfirm': async () => { const r = await G.confirmReceipt(); closeSheet(); await done(r); },
    // assistant list
    'g.voice': () => { X.ai = null; X.text = ''; X.skip = new Set(); return show('ai'); },
    'g.aigo': async () => { const t = (document.getElementById('ai-text') || {}).value || ''; X.text = t; X.skip = new Set(); X.ai = t.trim() ? await G.aiText(t, true) : { ok: false, message: 'Type or say what you need.', fallback: 'manual' }; await show('ai'); },
    'g.aiadd': async () => { const l = X.ai.lines.filter((x, i) => !X.skip.has(i)); closeSheet(); await done(await G.addProposed(l)); },
    'g.mic': () => { const S = speechCtor(env.window || window); if (!S) return; if (rec) { rec.stop(); return; } rec = new S(); rec.lang = (env.navigator || navigator).language || 'en-US'; rec.interimResults = false; X.listening = true; redrawSheetForce('ai');
      rec.onresult = (e) => { const t = [...e.results].map((r) => r[0].transcript).join(' '); X.text = ((X.text ? X.text + ', ' : '') + t); }; rec.onerror = (e) => { X.ai = { ok: false, message: e.error === 'not-allowed' ? 'The microphone is blocked. Type instead.' : 'Could not hear that. Type instead.', fallback: 'manual' }; };
      rec.onend = () => { rec = null; X.listening = false; show('ai'); }; try { rec.start(); } catch { rec = null; X.listening = false; } },
    // more / settings
    'g.mode': () => {}, 'g.autoundo': async (id) => { await m.automations.undo(id); await refresh(); }, 'g.accept': (id) => R(G.accept(id)), 'g.dismiss': async (id) => { await G.dismiss(id); redrawSheet(); },
    'g.refreshrec': async (w) => { await done(await G.refreshRecord(+w)); await show('history'); }, 'g.delrec': async (w) => { await done(await G.deleteRecord(+w)); await show('history'); },
    'g.export': async (k) => { const g = m.g, txt = k === 'json' ? JSON.stringify(await g.exportJson(), null, 1) : k === 'pantry' ? await g.exportPantry() : await g.exportLines(); download('grocery-' + k + (k === 'json' ? '.json' : '.csv'), txt, k === 'json' ? 'application/json' : 'text/csv'); toast({ message: 'Saved ' + k + ' file' }); placeToast(); },
    'g.why': (id) => { X.open.has(id) ? X.open.delete(id) : X.open.add(id); redrawSheet(); },
    'g.country': async (c) => { await m.g.saveSettings({ country: c }); X.country = c; X.choices = {}; await reload(); redrawSheet(); }, 'g.stock': (a) => { const i = a.lastIndexOf('|'), n = a.slice(0, i), v = a.slice(i + 1); X.choices[n] = v; redrawSheet(); },
    'g.stsave': async () => { const r = await G.starter(X.country || m.D.s.country, X.choices || {}); closeSheet(); await done(r); },
    'g.helpermake': async () => { X.helper = await m.services.helperLink.create(m.D.active); await show('helper'); }, 'g.copylink': async () => { try { await (env.navigator || navigator).clipboard.writeText(X.helper.data.url); toast({ message: 'Link copied' }); } catch { toast({ message: 'Could not copy. Select the link and copy it.', kind: 'error' }); } placeToast(); },
    'g.revoke': async (id) => { await m.services.helperLink.revoke(id); X.helper = null; await show('helper'); },
    // substitutions, offers and cards, pantry photo, insight actions
    'g.subs': (id) => show('subs', id), 'g.swap': async (a) => { const [id, pid] = a.split('~'); closeSheet(); await done(await G.swap(id, pid)); },
    'g.offers': async () => { m.ui.offers = null; redrawSheetForce('offers'); await G.loadOffers(); redrawSheetForce('offers'); }, 'g.offadd': (pid) => R(G.addProduct(pid)),
    'g.cardsave': async () => { const v = (i) => (document.getElementById(i) || {}).value; const r = await G.saveCard({ store: v('cd-store'), number: v('cd-num') }); await done(r); redrawSheetForce('offers'); },
    'g.carddel': async (id) => { await done(await G.removeCard(id)); redrawSheetForce('offers'); },
    'g.photo': () => { m.ui.photo = null; return show('photo'); }, 'g.ppconfirm': async () => { const r = await G.confirmPhoto(); closeSheet(); await done(r); },
    'g.card': async (id) => { if (CARD_SHEETS[id]) return show(CARD_SHEETS[id]);
      if (onAction && (await onAction(id, {}))) return; toast({ message: 'Open that app to continue.' }); placeToast(); },
    // cook
    'c.slot': async (s) => { cook.pick(s); C = await cook.model(); X.cook = C; await refresh(); }, 'c.cook': () => show('cook'), 'c.weight': () => show('weight'),
    'c.serve': async () => { const r = await cook.serve(); await done({ msg: r.msg, undoCook: true }); }, 'c.unserve': async () => { const r = await cook.unserve(); await done({ ...r, noUndo: true }); },
    'c.log': async (i) => { const p = C.people[+i]; const r = await cook.serve(p.pid); await done({ msg: r.msg, noUndo: true }); }, 'c.unlog': async (i) => { const r = await cook.unlog(C.people[+i].pid); await done({ ...(r || {}), noUndo: true }); },
    'c.units': (u) => { X.units = ['metric', 'us'].includes(u) ? u : 'recipe'; try { localStorage.setItem(UNITS_KEY, X.units); } catch { /* no storage: this visit only */ } redrawSheet(); },
    'c.tick': async (i) => { await cook.tick(+i); await refresh(); X.cook = C; redrawSheet(); }, 'c.step': async (i) => { await cook.step(+i); await refresh(); X.cook = C; redrawSheet(); }, 'c.timer': async (i) => { await done(await cook.timer(+i)); },
    'c.saveweight': async () => { const p = C.pot, v = (document.getElementById('cw') || {}).value, inPot = !!(document.getElementById('cw-pot') || {}).checked, r = await cook.weight(v, inPot, p.emptyG, p.id);
      if (r.error) { toast({ message: r.error, kind: 'error' }); placeToast(); return; } closeSheet(); await done({ msg: 'Cooked weight saved: ' + Math.round(r.grams).toLocaleString('en-US') + ' g', noUndo: true }); },
  };
  for (const p of PLUGINS) if (p.actions) Object.assign(act, p.actions(api));
  const closeSheetSoft = () => { if (name === 'warn') closeSheet(); };
  function redrawSheetForce(n) { if (handle && name === n) { const c = SHEETS[n](m, X); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove(); setHead(handle.el.querySelector('h3'), c); } }
  function download(file, text, type) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type })); a.href = u; a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }

  const onClick = (e) => { const t = e.target.closest('[data-act^="g."],[data-act^="c."],[data-act^="sheet."]'); if (!t || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'button')) return;
    const a = t.dataset.act; if (a === 'sheet.close') { if (handle && handle.isPage && handle.el.contains(t)) { e.stopPropagation(); closeSheet(); } return; } const i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = act[k]; if (!f) return; if (t.tagName === 'A') e.preventDefault(); e.stopPropagation();
    Promise.resolve(m.D ? f(v, t) : ensure().then(() => f(v, t))).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); }); };
  document.addEventListener('click', onClick, true);
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); const q = new FormData(f);
    if (f.dataset.form === 'g.addq') { const t = String(q.get('q') || '').trim(); if (!t) return; m.ui.q = t; const hit = m.matches(t)[0]; if (hit && !m.D.items.some((x) => x.pid === hit.id)) act['g.addc'](hit.id); else act['g.addnew'](); }
    if (f.dataset.form === 'g.histq') return;
    if (f.dataset.form === 'g.scancode') act['g.scancode'](String(q.get('code') || '')); });
  const readProduct = () => { const q = (i) => handle.el.querySelector('#' + i), v = (i) => (q(i) ? q(i).value : ''), macros = {}; handle.el.querySelectorAll('[data-macro]').forEach((el) => { macros[el.dataset.macro] = num(el.value) || 0; });
    return { name: v('pf-name').trim(), store: v('pf-store').trim(), price: num(v('pf-price')) || 0, note: v('pf-note').trim(), link: v('pf-link').trim(), category: v('pf-cat') || 'food', purchaseUnit: v('pf-unit') || 'g', purchaseQty: num(v('pf-qty')) || 1, servingUnit: v('pf-sunit').trim(), servingSize: num(v('pf-ssize')) || 1, macros }; };
  function onInput(e) { const t = e.target || {};
    if (t.id === 'gh-q') { X.hfilter = t.value; const r = document.getElementById('gh-list'); if (r) r.innerHTML = B.historyRows(X); } if (t.id === 'ga-q') { m.ui.q = t.value; const r = document.getElementById('ga-res'); if (r) r.innerHTML = A.addResults(m, X); }
    if (t.id === 'gi-q' || t.id === 'gi-p') { const q = num(document.getElementById('gi-q').value) || 0, p = num(document.getElementById('gi-p').value) || 0, tot = document.getElementById('gi-tot'), x = m.D.items.find((y) => y.id === X.id); if (tot && x) tot.innerHTML = 'Total <b>' + (q * p).toFixed(2) + '</b>'; }
    if (t.id === 'cw' || t.id === 'cw-pot') { const p = C && C.pot, el = document.getElementById('cw-prev'); if (!p || !el) return; const v = num(((document.getElementById('cw') || {}).value || '').replace(/,/g, '')), inPot = (document.getElementById('cw-pot') || {}).checked, g = isNaN(v) ? 0 : inPot ? v - (p.emptyG || 0) : v;
      el.textContent = g > 0 ? 'About ' + Math.round(g / Math.max(1, p.meals || 1) / 5) * 5 + ' g for the whole pot per meal if shared evenly' : v ? 'That is less than the empty pot.' : ''; } }
  async function onChange(e) { const t = e.target, c = t.dataset && t.dataset.chg; if (!c) { if (t.id === 'cw-pot') onInput(e); if (t.id === 'pf-unit') { const l = document.getElementById('pf-ssl'); if (l) l.textContent = '1 serving = ? ' + ({ g: 'g', kg: 'g', oz: 'g', lb: 'g', ml: 'ml', l: 'ml', gallon: 'ml', piece: 'piece' }[t.value] || 'g'); return; }
    if (t.id === 'rc-file') await receiptFile(t.files && t.files[0]); if (t.id === 'pp-file') await photoFile(t.files && t.files[0]); if (t.id === 'gi-photo' && t.files && t.files[0]) { try { const img = await shrinkImage(t.files[0], { maxSide: 320, maxBytes: 30 * 1024 }); await done(await G.setPhoto(t.dataset.id, 'data:' + img.mime + ';base64,' + img.base64)); redrawSheet(); } catch { await done({ error: 'Could not open that photo.' }); } } return; }
    const i = c.indexOf('|'), k = i < 0 ? c : c.slice(0, i), a = i < 0 ? '' : c.slice(i + 1), v = t.type === 'checkbox' ? t.checked : t.value;
    const h = { 'g.onhand': () => G.pantryNumber(a, v), 'g.exp': () => G.setExp(a, v), 'g.loc': () => G.setLoc(a, v), 'g.rq': () => G.rollSet(a, 'q', Math.max(0, num(v) || 0)), 'g.rto': async () => { G.rollSet(a, 'to', v); redrawSheet(); }, 'g.scanstore': () => { X.scanStore = v; },
      'g.svc': async () => { await G.toggle(a, v); await refresh(); }, 'g.mode': async () => { await G.mode(a, v); await refresh(); }, 'g.budget': () => G.setBudget(v), 'g.cyclen': async () => { await m.g.saveSettings({ cycleLength: +v }); setCycleLength(+v); m.ui.wk = null; },
      'g.currency': async () => { await m.g.saveSettings({ currency: String(v).slice(0, 4) || '$' }); }, 'g.start': () => G.setStart(v), 'g.rc': () => { m.ui.receipt.plan.rows[+a].include = v; }, 'g.pp': () => { m.ui.photo.rows[+a].include = v; }, 'g.ail': () => { v ? X.skip.delete(+a) : X.skip.add(+a); } };
    if (changes[k]) { const r = await changes[k](a, v); if (r && (r.msg || r.error)) await done(r); return; }
    if (h[k]) { const r = await h[k](); if (r && (r.msg || r.error)) await done(r); else if (['g.svc', 'g.mode', 'g.budget', 'g.cyclen', 'g.currency', 'g.start'].includes(k)) { await refresh(); } } }
  async function receiptFile(file) { if (!file) return; X.busy = true; redrawSheetForce('receipt'); let r; try { r = await G.readReceipt(await shrinkImage(file)); } catch { r = { error: { ok: false, message: 'Could not open that photo.', fallback: 'retry' } }; m.ui.receipt = r; } X.busy = false; await show('receipt'); }
  async function photoFile(file) { if (!file) return; X.busy = true; redrawSheetForce('photo'); try { await G.readPantryPhoto(await shrinkImage(file)); } catch { m.ui.photo = { error: { ok: false, message: 'Could not open that photo.', fallback: 'retry' } }; } X.busy = false; await show('photo'); }
  document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('.sheet')) return; });
  window.addEventListener('resize', () => fit());
  return { refresh, show, route, open: show, acts: Object.keys(act), dispose() { document.removeEventListener('click', onClick, true); stopAll(); } };
}
