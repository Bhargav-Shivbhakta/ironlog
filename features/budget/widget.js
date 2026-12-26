// The Budget widget on Today: registers into the widget registry, draws S / M / L / Wide / Tall, opens the sheets and routes every control
// (data-act="b.<name>|<arg>"). One Undo per change: the engine hands back an undo with every write.
import { openSheet } from '../../core/ui/sheet.js';
import { escapeHTML } from '../../core/widgets/frame.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { widgetBody } from './views.js';
import { SHEETS as BASE } from './sheets.js';
import { fit } from './fit.js';
import { parseAmt } from './model.js';
import { niceDate, btn as bbtn, ic as bic } from './html.js';
import * as LOCK from './lock.js';
import { pctTotalText, importResult, importFoot, partsLeft } from './sheets.js';

const DETENT = { subs: 'large', forecast: 'large', groups: 'large', alerts: 'large', history: 'large', reviews: 'large', networth: 'large', whatif: 'large', bplan: 'large', future: 'large', changes: 'large', settleup: 'large', advisor: 'large', assistant: 'large', sec: 'large', form: 'large', menu: 'medium', tx: 'large', month: 'large', needs: 'medium', review: 'large', import: 'large', autos: 'large', services: 'medium' };
// deps: {model, registry, look?, ownerHousehold?, services?}  services = createServices(...) or null (the Connections sheet then shows every service as off)
export function installBudget({ model: m, registry, look = () => document.documentElement.dataset.look || 'precision', services = null, ownerHousehold = false, bus = null, addTask = null, call = null }) {
  const eng = m.engine; m.ownerHousehold = ownerHousehold;
  const SHEETS = { ...BASE }; let appActsMap = null, appBox = null, lp = null, autos = null, extra = null;
  const EXTRA = ['history', 'reviews', 'networth', 'whatif', 'bplan', 'future', 'changes', 'settleup', 'advisor', 'assistant', 'forecast', 'groups', 'alerts'];
  const lazy = () => (lp = lp || import('./lazy.js'));
  const APPSHEETS = ['menu', 'hub', 'sec', 'form', ...EXTRA];
  async function ensureApp() { if (appBox) return; const L = await lazy(); appBox = L.createBudgetApp({ m, eng, D, services }); Object.assign(SHEETS, appBox.sheets, { menu: appBox.sheets.hub }); appActsMap = L.appActs({ m, eng, D, app: appBox, services, show, redraw, reload, done, closeSheet: () => closeSheet() }); extra = L.createExtras({ m, eng, D, services, done, show, redraw, reload }); const more = L.createMore({ m, eng, D, done, show, redraw, call }); subs = L.createSubs({ m, eng, D, done, show, call, app: appBox, redraw: () => { drawPage(); return redraw(true); } }); Object.assign(extra.sheets, subs.sheets); Object.assign(extra.acts, subs.acts); const b1 = more.bind, bs = subs.bind; more.bind = (b, t) => bs(b, t) || b1(b, t); Object.assign(extra.sheets, more.sheets); Object.assign(extra.acts, more.acts); const b0 = extra.bind; extra.bind = (b, t) => more.bind(b, t) || b0(b, t); Object.assign(SHEETS, extra.sheets); }
  let handle = null, name = null, ready = null; const D = { tx: null, err: '', imp: null, review: [], settings: {}, toggles: [] };
  if (typeof document !== 'undefined' && !document.querySelector('link[data-budget-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./budget.css', import.meta.url).href; l.dataset.budgetCss = ''; document.head.append(l); }
  let started = false;
  // BUD-251: the first open gives the default categories (engines/budget/seed.js), once, with Undo; never while looking at someone else's Budget.
  // Off the open path (launch A10: Today's laptop open stays under 50 ms a task): it starts with the other late work (4 s), and the Add spending form
  // waits for it, so a first tap never finds an empty Category list.
  // Only while Budget itself is on screen (its card, its page, or the Add spending form about to open), so the Undo toast is seen with what it undoes.
  let seedP = null;
  let late = false; const seedLater = () => { if (late && !seedP) setTimeout(() => seedOnce(), 1000); };       // Budget came on screen after the late work ran (the first-run setup was showing)
  const onScreen = () => typeof document !== 'undefined' && !!document.querySelector('.widget[data-type="budget"], .pa[data-app="budget"]');
  const seedOnce = (form = false) => { if (!seedP && !form && !onScreen()) return Promise.resolve(); return (seedP = seedP || (async () => { try { if (localStorage.getItem('hub.viewAs')) return; } catch { /* no storage: go on */ }
    let r = null; try { if ((D.set || (await eng.settings())).catsSeeded || !eng.mk) return; r = await (await import('../../engines/budget/seed.js')).seedDefaults(eng); } catch { r = null; }
    if (r) { await refresh(); say(r.msg, r.undo, 'ok'); } })()); };
  const ensure = () => (ready = ready || eng.loadCurrency().then(() => m.load()).then(async () => { D.set = await eng.settings(); }).then(() => { if (!started) { started = true; setTimeout(() => { late = true; seedOnce(); }, 4000); setTimeout(() => startAutos().catch(() => {}), 4000); } }));
  // the whole history is read only when a screen needs it (History, Reviews, the app sections); the widget runs on this and last month
  async function loadData() { D.book = await eng.book(); D.set = await eng.settings(); }
  const reload = async () => { await m.load(); if (D.book) await loadData(); else D.set = await eng.settings(); };
  // Budget is a private widget (CEO 2026-12-18): its body (money) is never kept on the device for the next first paint; an older kept copy is removed.
  // Lock with Face ID (lock.js): while locked the card shows no money, only the way to open it; the sheets and the laptop page wait for the check
  const lockedBody = () => `<div class="wl" role="group" aria-label="Budget is locked"><span class="t">${bic('lock', 'icon--s')} Budget is locked<small>Face ID opens it</small></span>${bbtn('unlock', 'Unlock', 'btn--primary', 'scan-face')}</div>`;
  const cardBody = (size) => (LOCK.isLocked() ? lockedBody() : widgetBody(m, size, look()));
  const keep = (size) => { try { localStorage.removeItem(`budget.peek.${m.me}.${size}.${look()}`); } catch { /* no storage */ } };
  registry.register({ type: 'budget', app: 'budget', title: 'Budget', icon: 'wallet', async load(size) { await ensure(); seedLater(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); const body = cardBody(size); keep(size, body); return { body }; } });

  // A6: the card is redrawn after most actions, which replaces the button that had focus or opened the sheet. It is found again by its action.
  let opener = null;
  const mark = () => { const a = document.activeElement; return a && a.dataset && a.dataset.act && !a.closest('.sheet') ? { act: a.dataset.act, id: a.id } : null; };
  // back to the control that opened a sheet: in the widget, or on the Budget page (the phone door since 2026-12-23)
  const refocus = (o) => { const a = document.activeElement; if (!o || (a && a !== document.body && a.isConnected)) return; const el = [...document.querySelectorAll('.widget[data-type="budget"] [data-act], .pa[data-app="budget"] [data-act]')].find((x) => x.dataset.act === o.act && x.offsetParent !== null) || document.querySelector('.widget[data-type="budget"] [data-act="b.menu"], .widget[data-type="budget"] [data-act="b.month"], .pa[data-app="budget"] [data-act="b.lpmore"]'); if (el) el.focus({ preventScroll: true }); };
  async function refresh() {
    const had = mark() || (handle ? null : opener);
    await reload();
    for (const el of document.querySelectorAll('.widget[data-type="budget"]')) { const body = el.querySelector('.widget-body'); if (body && el.dataset.state !== 'loading') { body.innerHTML = cardBody(el.dataset.size); keep(el.dataset.size, body.innerHTML); } }
    fit(); refocus(had); drawPage(); await redrawSheet();
  }
  // ---------- the laptop pages (laptop.js): loaded only when the app's own page is opened on a wide screen ----------
  const PG = { el: null, code: null, P: null, kit: null };
  let subs = null;
  const pageCtx = () => ({ m, D, P: PG.P, app: appBox, subs, draw: drawPage, go: (t) => { PG.P.tab = t; PG.P.menu = false; if (location.hash !== '#budget-' + t) location.hash = '#budget-' + t; return t === 'subs' ? subs.load().then(drawPage) : drawPage(); }, appActs: () => appActsMap });
  function drawPage() {
    if (!PG.el || !PG.el.isConnected || !PG.code || !D.book || !m.state.v) return;
    const back = PG.kit.keepFocus(PG.el), a = document.activeElement, pos = a && PG.el.contains(a) && a.selectionStart != null ? a.selectionStart : null, field = a && PG.el.contains(a) && a.dataset.bind, y = window.scrollY;
    PG.el.innerHTML = PG.code.budgetPage(pageCtx()); back();
    if (field) { const same = PG.el.querySelector(`[data-bind="${field}"]`); if (same) same.focus({ preventScroll: true }); }
    const now = document.activeElement; if (pos != null && now && now.setSelectionRange) try { now.setSelectionRange(pos, pos); } catch { /* not a text field */ }
    window.scrollTo(0, y);
  }
  async function mountApp(el, tab) {
    if (LOCK.isLocked()) { el.innerHTML = `<div class="pa"><div style="max-width:420px;margin:15vh auto;text-align:center">${lockedBody()}</div></div>`; PG.lockedEl = el; PG.lockedTab = tab; return; }
    await ensure(); await ensureApp(); await loadData(); seedLater();
    if (!PG.code) { const [code, shared, kit] = await Promise.all([import('./laptop.js'), import('../pages-a.js'), import('../keep-focus.js')]); PG.code = code; PG.kit = kit; PG.P = code.initPage(); shared.pagesCss(el.ownerDocument);
      Object.assign(act, code.pageActs({ P: PG.P, D, app: appBox, draw: drawPage, go: (t) => pageCtx().go(t), appActs: () => appActsMap }));
      // a page button closes the menu it came from
      document.addEventListener('click', (e) => { if (!PG.el || !PG.P.menu || e.target.closest('[data-act="b.lpmore"]')) return; if (!e.target.closest('.pa .pop') || e.target.closest('[role="menuitem"]')) { PG.P.menu = false; setTimeout(drawPage, 0); } });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && PG.el && PG.P.menu) { PG.P.menu = false; drawPage(); const x = PG.el.querySelector('[data-act="b.lpmore"]'); if (x) x.focus(); } });
      bus && bus.on && bus.on('budget.changed', drawPage);
    }
    if (PG.el !== el) { PG.el = el; const typed = (e) => { const t = e.target; if (t.dataset && (t.dataset.bind || '').startsWith('lp.')) PG.code.pageInput(pageCtx(), t); }; el.addEventListener('input', (e) => { if (e.target.tagName !== 'SELECT') typed(e); }); el.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') typed(e); }); }
    PG.P.tab = tab || 'today'; PG.P.menu = false; if (PG.P.tab === 'subs') await subs.load(); drawPage();
  }
  const say = (message, undo, kind, own) => {
    const show = () => { toast({ message, kind, action: own || undo ? own || { label: 'Undo', run: async () => { await undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait();
  };
  if (eng.onRefused) eng.onRefused((msg) => { say(msg, null, 'error'); refresh().catch(() => {}); });   // a refused save is never silent (C-3)
  const done = async (r) => { await refresh(); if (r && r.msg) say(r.msg, r.noUndo ? null : r.undo, r.error ? 'error' : 'ok'); if (r && r.focus) { const e = document.querySelector(r.focus); if (e) e.focus(); } };

  const applyUsual = (d) => m.applyUsual(d, D.set);
  // ---------- sheets ----------
  async function prep(n) {
    await ensure();
    if (n === 'tx' && !D.tx) { D.tx = m.newDraft(); applyUsual(D.tx); }
    if (n === 'tx' && D.tx.id && !D.toggles.length) loadToggles().then(() => redrawSheet(true)).catch(() => {});
    if (n === 'review') await loadReview();
    if (n === 'sec' || n === 'form' || n === 'menu' || EXTRA.includes(n)) { await loadData(); if (!D.toggles.length) await loadToggles(); }
    if (n === 'subs') await subs.load();
    if (n === 'services') await loadToggles();
    if (false) { D.toggles = services ? await services.toggles((await eng.settings()).services || {}) : [{ id: 'bank', title: 'Bank connection', ready: false, disabled: true, on: false, why: 'Not set up yet. Add spending by hand, or import a file.' }, { id: 'receipts', title: 'Receipt photos', ready: false, disabled: true, on: false, why: 'Not set up yet. Type the total instead.' }]; }
  }
  async function loadToggles() { D.toggles = services ? await services.toggles((await eng.settings()).services || {}) : [{ id: 'bank', title: 'Bank connection', ready: false, disabled: true, on: false, why: 'Not set up yet. Add spending by hand, or import a file.' }, { id: 'receipts', title: 'Receipt photos', ready: false, disabled: true, on: false, why: 'Not set up yet. Type the total instead.' }, { id: 'attach', title: 'Receipt on a transaction', ready: false, disabled: true, on: false, why: 'Not set up yet. The file store is not available.' }, { id: 'advisor', title: 'Advisor link', ready: false, disabled: true, on: false, why: 'Not set up yet. Export a file to share instead.' }, { id: 'assistant', title: 'Assistant connector', ready: false, disabled: true, on: false, why: 'Needs the AI switch. Not set up yet.' }, { id: 'aiRecap', title: 'Weekly recap in words', ready: false, disabled: true, on: false, why: 'Not set up yet. The plain recap is shown.' }, { id: 'aiAsk', title: '"Can we afford it?"', ready: false, disabled: true, on: false, why: 'Not set up yet. See the 30-day balance.' }]; }
  const setHead = (h3, c) => { h3.innerHTML = escapeHTML(c.t) + (c.sub ? `<small>${escapeHTML(c.sub)}</small>` : ''); };
  async function show(n) {
    if (LOCK.isLocked()) { const r = await LOCK.unlock(); if (!r.ok) { toast({ message: r.error, kind: 'error' }); placeToast(); return; } }
    if (APPSHEETS.includes(n)) await ensureApp();
    if (n === 'tx' || n === 'form') await seedOnce(true);          // Add spending's first tap waits for the starter categories
    await prep(n); const c = SHEETS[n](m, D); name = n;
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; return;
    }
    opener = mark() || opener;
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: () => { if (me === handle) { handle = null; name = null; D.tx = null; D.err = ''; } if (!handle) { refocus(opener); requestAnimationFrame(() => refocus(opener)); } } });
    const me = handle; handle.el.dataset.app = 'budget'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
    handle.el.addEventListener('input', onInput); handle.el.addEventListener('change', onInput);
  }
  async function redrawSheet(force) {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement);
    if (!force && inSheet && document.activeElement.matches('input[data-bind],textarea[data-bind]')) return;
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; const f = handle.el.querySelector('.sheet-foot'); if (f && c.f !== undefined) f.innerHTML = c.f;
    if (fa && inSheet) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; D.tx = null; D.err = ''; h.close(true); };
  const redraw = (force) => { D.err = ''; return redrawSheet(force === true); };

  // ---------- review and import ----------
  async function loadReview() {
    const b = await eng.book(), cats = [...b.personal.categories, ...b.shared.categories], all = b.personal.transactions.map((t) => ({ ...t, _scope: 'personal' })).concat(b.shared.transactions.map((t) => ({ ...t, _scope: 'shared' })));
    const L = await lazy(), q = L.reviewQueue(all, { cats, rules: (await eng.settings()).rules || [], history: all.filter((t) => t.status !== 'review') });
    D.review = q.map((x) => { const t = x.txn, c = cats.find((k) => k.id === (x.suggestion && x.suggestion.categoryId)); return { id: t.id, scope: t._scope, n: t.note || 'Transaction', sub: niceDate(t.date, eng.today()), amt: Number(t.amount) || 0, pick: c ? c.name : '', sure: x.sure, raw: t, sug: x.suggestion }; });
  }
  async function confirmOne(x) {
    const b = await eng.book(), cats = [...b.personal.categories, ...b.shared.categories], s = await eng.settings();
    const pick = x.pick && cats.find((c) => c.name === x.pick && (x.scope === 'shared' ? b.shared.categories.includes(c) : b.personal.categories.includes(c))); const cid = pick ? pick.id : await m.catId(x.scope, x.pick || 'Misc');
    const r = (await lazy()).reviewConfirm(x.raw, { categoryId: cid, rules: s.rules || [], suggested: x.sug }); const out = { ...r.txn, status: null };
    const prev = await eng.put('transactions', x.scope, out, x.id); if (r.rules !== (s.rules || [])) await eng.settings({ rules: r.rules }); return prev;
  }
  // CSV, OFX / QFX or QIF: the format is found from the text, the duplicate check is the same for all three
  async function importCheck() {
    const i = D.imp = D.imp || { text: '' }; i.err = ''; i.rows = null; i.note = ''; const L = await lazy(), { parseCsv, guessMapping, toCandidates, dedupe, detectFormat, parseOfx, parseQif } = L, fmt = detectFormat(i.text); let c;
    if (fmt === 'ofx' || fmt === 'qif') {
      c = fmt === 'ofx' ? parseOfx(i.text) : parseQif(i.text); if (!c.rows.length) { i.err = 'No transactions could be read from that text.'; return; }
      if (c.currency && c.currency !== eng.currency) i.note = `This file is in ${c.currency}; your budget uses ${eng.currency}. Amounts are not converted.`;
    } else {
      const rows = parseCsv(i.text); if (rows.length < 2) { i.err = 'No rows found in that text. Check it is the bank export (CSV, OFX or QIF).'; return; }
      const map = guessMapping(rows[0]); if (!map.ok) { i.err = 'Could not find the date and amount columns. The first line should name them (Date, Amount).'; return; }
      c = toCandidates(rows, map);
    }
    i.fmt = fmt; const b = await eng.book(), ex = b.personal.transactions.concat(b.shared.transactions), d = dedupe(c.rows, ex);
    i.rows = { fresh: d.fresh, dup: d.dup, skipped: c.bad.length };
  }
  let impTimer = 0;
  // the result of the check, in place (the text box keeps its focus)
  function showImport() { if (!handle || name !== 'import') return; const i = D.imp, r = handle.el.querySelector('[data-imp-result]'), f = handle.el.querySelector('.sheet-foot'); if (r) r.innerHTML = importResult(i); if (f) f.innerHTML = importFoot(i); }
  async function importGo() {
    const i = D.imp; if (!i || !i.rows) return; const ids = [];
    for (const c of i.rows.fresh) { const id = eng.ids(); await eng.mk('personal', 'transactions', { amount: c.amount, type: c.type, categoryId: '', who: null, note: c.note, date: c.date, createdAt: eng.now(), status: 'review', importKey: c.key }, id); ids.push(id); }
    const n = ids.length; D.imp = null; closeSheet();
    return { msg: `${n} imported · waiting in New from bank or file`, undo: async () => { for (const id of ids) await eng.del('personal', 'transactions', id); } };
  }
  async function exportCsv() {
    const b = await eng.book(), rows = [...b.personal.transactions.map((t) => ({ ...t, _scope: 'personal' })), ...b.shared.transactions.map((t) => ({ ...t, _scope: 'shared' }))];
    const text = (await lazy()).toCsv(rows, (t) => { const c = [...b[t._scope].categories, ...b[t._scope].incomeCats].find((k) => k.id === t.categoryId); return c ? c.name : ''; });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'budget.csv'; document.body.append(a); a.click(); a.remove();
    return { msg: `Exported ${rows.length} transactions`, noUndo: true };
  }

  // ---------- actions ----------
  const act = {
    // the "…" first row and the laptop Settings tab's link: Budget settings (Settings v2, one page for every way in)
    settings: () => { closeSheet(); location.hash = '#settings?p=' + encodeURIComponent('app:budget'); },
    panel: (v) => { m.state.panel = v; return refresh(); }, filter: (v) => { m.state.filter = v; return refresh(); },
    qcat: (v) => { m.state.q.cat = v; return refresh(); }, qwho: (v) => { m.state.q.who = v; return refresh(); },
    quick: () => m.act.quick().then(done), new: () => { D.tx = m.newDraft(); return show('tx'); }, more: () => { D.tx = m.newDraft(); return show('tx'); },
    edit: async (a) => { const [sc, id] = a.split('|'); await ensure(); const row = m.state.v.rows.find((r) => r.id === id && r.scope === sc); if (!row) return; D.tx = m.draftFor(row); return show('tx'); },
    month: () => show('month'), needs: () => show('needs'), menu: () => { if (appBox) appBox.A.from = null; return show('menu'); }, review: () => show('review'), import: () => { D.imp = { text: '' }; return show('import'); }, autos: () => { location.hash = '#settings?p=auto:budget'; }, services: () => show('services'),          // autos: Budget's rules have one place, Settings › Budget › Automations (A16)
    // a split across categories (rating gap 2): on (the chosen category and an empty part), add, remove, back to one category
    react: async (k) => { const d = D.tx; if (!d || !d.id) return; const r = await eng.reactTxn(d.scope, d.id, k); if (r.ok === false) return done({ msg: r.error, noUndo: true, error: true });
      const sync = async () => { const t = (await eng.book())[d.scope].transactions.find((x) => x.id === d.id); if (D.tx && D.tx.id === d.id) { D.tx.reactions = (t && t.reactions) || {}; await redraw(true); } }; await sync(); return done({ msg: r.msg, undo: async () => { await r.undo(); await sync(); } }); },
    cmt: async () => { const d = D.tx; if (!d || !d.id) return; const el = handle && handle.el.querySelector('#tx-cmt'), text = String((el && el.value) || d.cmt || '').trim(); if (!text) return; const r = await eng.commentTxn(d.scope, d.id, text); if (r.ok === false) { D.err = r.error; return redraw(true); }
      d.cmt = ''; const t = (await eng.book())[d.scope].transactions.find((x) => x.id === d.id); d.comments = (t && t.comments) || []; await redraw(true); return done({ msg: r.msg, undo: async () => { await r.undo(); const t2 = (await eng.book())[d.scope].transactions.find((x) => x.id === d.id); if (D.tx && D.tx.id === d.id) { D.tx.comments = (t2 && t2.comments) || []; redraw(true); } } }); },
    part: (a) => { const d = D.tx; if (!d) return; const [k, i] = a.split('~'), names = m.state.v.catNames; D.err = '';
      if (k === 'on') { d.splitCats = true; d.parts = [{ cat: d.cat, amt: d.amt ? String(d.amt).replace(/[^0-9.,]/g, '') : '' }, { cat: names.find((c) => c !== d.cat) || '', amt: '' }]; }
      else if (k === 'add') (d.parts = d.parts || []).push({ cat: '', amt: '' }); else if (k === 'del') d.parts.splice(+i, 1);
      else if (k === 'off') { const top = (d.parts || []).filter((p) => p.cat).sort((x, y) => (parseFloat(y.amt) || 0) - (parseFloat(x.amt) || 0))[0]; if (top) d.cat = top.cat; d.splitCats = false; d.parts = null; }
      return redraw(true); },
    d: (a) => { const i = a.indexOf('|'), k = a.slice(0, i), v = a.slice(i + 1); D.tx[k] = k === 'inc' || k === 'shared' || k === 'usual' ? v === '1' : v; if (k === 'inc' && D.tx.inc) D.tx.shared = false; if (k === 'split') D.tx.splitPicked = true; if (k === 'cur') { if (v === 'more') { D.tx.other = true; D.tx.cur = D.tx.cur || ''; } else D.tx.rate = String(((D.set || {}).rates || {})[v] || ''); if (v === 'more') return redraw(true); } if (k === 'shared' || k === 'cat') applyUsual(D.tx);
      if ((k === 'split' && v === 'percent') || (k === 'cat' && D.tx.split === 'percent')) { const u = ((D.set || {}).splitUsual || {})[D.tx.cat]; if (u) D.tx.pct = Object.fromEntries(Object.entries(u).map(([x, y]) => [x, String(y)])); else if (k === 'split' && !Object.values(D.tx.pct || {}).some(Boolean)) D.tx.pct = {}; }
      return redraw(); },
    save: async () => {
      const keep = D.tx, r = await m.act.saveDraft(D.tx); if (r.error) { D.err = r.error; D.errField = r.field || ''; await redrawSheet(true); const e = handle && handle.el.querySelector('[data-pct-err]'); if (e) e.scrollIntoView({ block: 'nearest' }); return; }
      D.errField = '';
      // "use this split for the category from now on": the split is kept in the settings record, with the same Undo as the save
      if (keep.usual && keep.split === 'percent' && keep.shared) { const s = await eng.settings(), prev = s.splitUsual || {}, pct = {}; Object.entries(keep.pct || {}).forEach(([u, x]) => { pct[u] = parseFloat(x) || 0; }); if (eng.members().length === 2) { const o = eng.members().find((u) => u !== m.me); pct[o] = Math.round((100 - (pct[m.me] || 0)) * 100) / 100; }
        await eng.settings({ splitUsual: { ...prev, [keep.cat]: pct } }); const undo = r.undo; r.undo = async () => { await undo(); await eng.settings({ splitUsual: prev }); }; r.msg += ' · split kept for ' + keep.cat; }
      D.tx = null; closeSheet(); await done(r); },
    del: async (a) => { const [sc, id] = a.split('|'); D.tx = null; closeSheet(); await done(await m.act.del(sc, id)); },
    again: async (a) => { const [sc, id] = a.split('|'); D.tx = null; closeSheet(); await done(await m.act.again(sc, id)); },
    bill: (a) => { const [sc, id, un] = a.split('|'); return m.act.bill(sc, id, un === 'un').then(done); },
    settle: () => m.act.settle().then(done), settle1: (id) => m.act.settle1(id).then(done),
    rpick: (a) => { const i = a.indexOf('|'), x = D.review.find((r) => r.id === a.slice(0, i)); if (x) x.pick = a.slice(i + 1); return redrawSheet(); },
    rok: async (id) => { const x = D.review.find((r) => r.id === id); if (!x) return; const r = await confirmOne(x); await loadReview(); await done({ msg: `${x.n} confirmed`, undo: r.undo }); },
    rall: async () => { const sure = D.review.filter((r) => r.sure), us = []; for (const x of sure) us.push((await confirmOne(x)).undo); await loadReview(); await done({ msg: `${sure.length} confirmed`, undo: async () => { for (const u of us) await u(); } }); },
    impcheck: async () => { await importCheck(); return redrawSheet(); }, impgo: async () => { const r = await importGo(); await done(r); },
    export: async () => done(await exportCsv()),
    // shortcuts from the widget: a repeat (Bills tab), a new bill (Bills tab) and a category (month sheet) open their own form; saving closes it and shows the toast with Undo
    allrepeats: async () => { await ensureApp(); await loadData(); return appActsMap.sec('recurring'); },
    rrow: async (a) => { await ensureApp(); await loadData(); appBox.A.from = 'widget'; return appActsMap.row('recurring|' + a); },
    addcat: async () => { await ensureApp(); await loadData(); appBox.A.from = 'tx'; return appActsMap.add('categories'); },          // Add spending with no categories (all deleted, or the starter set undone)
    addbill: async () => { await ensureApp(); await loadData(); appBox.A.from = 'widget'; return appActsMap.add('bills'); },
    catedit: async (a) => { await ensureApp(); await loadData(); appBox.A.from = 'month'; return appActsMap.row('categories|' + a); },
    // a receipt on this transaction (behind the file store; the picture never goes into the record)
    rview: async () => { const d = D.tx, r = d && d.receipt; if (!r) return; const x = await services.attach.view(r); if (!x.ok) { D.err = x.error.message; return redrawSheet(true); }
      const url = URL.createObjectURL(new Blob([x.bytes], { type: x.mime || 'application/octet-stream' })); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000); },
    rdrop: async (v) => { const d = D.tx; if (!d || !d.receipt) return; if (v !== 'go') { d.dropAsk = true; return redrawSheet(true); }
      const r = await services.attach.remove(d.receipt); if (!r.ok) { D.err = r.error.message; d.dropAsk = false; return redrawSheet(true); }
      const w = await eng.setReceipt(d.scope, d.id, null); d.receipt = null; d.dropAsk = false; await done({ msg: w.msg, noUndo: true }); return redrawSheet(true); },
    ...Object.fromEntries(EXTRA.map((k) => [k, async (v) => { await ensureApp(); return extra.acts[k](v); }])),
    unlock: async () => { const r = await LOCK.unlock(); if (!r.ok) { toast({ message: r.error, kind: 'error' }); placeToast(); return; } if (PG.lockedEl) { const el = PG.lockedEl; PG.lockedEl = null; await mountApp(el, PG.lockedTab); } await refresh(); },
    svc: async (id) => { const s = await eng.settings(), on = !((s.services || {})[id]); await eng.settings({ services: { ...(s.services || {}), [id]: on } }); await prep('services'); return redrawSheet(); },
  };
  function onInput(e) {
    const t = e.target, b = t.dataset && t.dataset.bind; if (!b) return;
    { const h = (extra && extra.bind(b, t)) || (appActsMap && appActsMap.bind(b, t)); if (h) { if (h === 'change' && e.type === 'change') redrawSheet(true); return; } }
    if (b === 'amt' && D.tx && D.tx.splitCats) queueMicrotask(() => { const el = handle && handle.el.querySelector('[data-parts-left]'); if (el) el.textContent = partsLeft(m, D.tx); });
    if (b.startsWith('part.')) { const [, i, k] = b.split('.'), p = D.tx && (D.tx.parts || [])[+i]; if (p) p[k] = t.value; D.err = ''; const el = handle && handle.el.querySelector('[data-parts-left]'); if (el) el.textContent = partsLeft(m, D.tx); return; }
        if (b.startsWith('share.')) { D.tx.shares[b.slice(6)] = t.value; D.err = ''; }
    else if (b.startsWith('pct.')) { (D.tx.pct = D.tx.pct || {})[b.slice(4)] = t.value; D.err = ''; D.errField = ''; const el = handle && handle.el.querySelector('[data-pct-total]'); if (el) el.textContent = pctTotalText(m, D.tx); const er = handle && handle.el.querySelector('[data-pct-err]'); if (er) er.remove(); }
    else if (b === 'cur') { D.tx.cur = t.value; D.tx.rate = String(((D.set || {}).rates || {})[t.value] || ''); D.tx.other = false; redraw(true); }
    else if (b === 'amt' || b === 'n' || b === 'dateOther' || b === 'until' || b === 'rate') { D.tx[b] = t.value.replace(/^[^0-9.]*/, (x) => (b === 'amt' ? '' : x)); D.err = ''; const er = handle && handle.el.querySelector('.ferr'); if (er) er.remove(); }
    else if (b === 'rattach' && t.files && t.files[0] && D.tx && D.tx.id) { const d = D.tx, file = t.files[0]; services.attach.attach(d.id, file).then(async (r) => {
      if (!r.ok) { D.err = r.error.message + (r.error.fallback ? ' ' + r.error.fallback : ''); return redrawSheet(true); }
      const w = await eng.setReceipt(d.scope, d.id, r.receipt); d.receipt = r.receipt; await done({ msg: w.msg, undo: async () => { await w.undo(); await services.attach.remove(r.receipt); d.receipt = null; } }); await redrawSheet(true); }); }
    else if (b === 'imptext') { D.imp = D.imp || {}; if (D.imp.text === t.value && D.imp.rows) return; D.imp.text = t.value; D.imp.rows = null; clearTimeout(impTimer); impTimer = setTimeout(() => importCheck().then(showImport).catch(() => {}), 350); }
    else if (b === 'impfile' && t.files && t.files[0]) t.files[0].text().then((x) => { D.imp = { text: x }; return importCheck().then(showImport); });
  }
  document.addEventListener('input', (e) => { const t = e.target; if (t.dataset && t.dataset.bind === 'q.amt') m.state.q.amt = t.value; });
  document.addEventListener('submit', (e) => { const f = e.target.closest('[data-form="b.quick"]'); if (!f) return; e.preventDefault(); const i = f.querySelector('input[name=amt]'); if (i) m.state.q.amt = i.value; act.quick(); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="b."]'); if (!t || t.disabled) return;
    const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = act[k] || (appActsMap && appActsMap[k]) || (extra && extra.acts[k]); if (!f) return;
    e.stopPropagation(); if (t.tagName === 'A') e.preventDefault();
    Promise.resolve(f(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); });
  }, true);
  const bankAuto = async () => { if (!services || !((await eng.settings()).services || {}).bank) return; const { autoImport } = await import('../../engines/budget/services/bank-import.js'), r = await autoImport({ eng, services }); if (r.added) { await refresh(); say(`${r.added} new from your bank`, r.undo, 'ok'); } };
  const subsSync = async () => { if (!(((await eng.settings()).subs || {}).items || []).length) return; await ensureApp(); await subs.sync(); };
  const startAutos = async () => { const L = await lazy(); autos = L.wireAutomations({ bus, engine: eng, ownerHousehold, addTask, notify: ({ message, undo, action }) => { refresh().catch(() => {}); say(message, undo, 'ok', action); } }); await autos.repeats(); bankAuto().then(subsSync).catch(() => {}); const nw = await eng.recordNetWorth().catch(() => null); if (nw && nw.changed) D.set = await eng.settings(); };
  return { refresh, show, open: show, mountApp, acts: Object.keys(act), model: m, get automations() { return autos; }, section: async (id) => { await ensureApp(); return appActsMap.sec(id); }, ensureApp };
}
