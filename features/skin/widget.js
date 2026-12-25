// The Skin widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall from the model, opens the sheets (core/ui/sheet) and the menu,
// mounts the app screens, and routes every control (data-act="k.<name>|<arg>"). Controls are the mockups', one for one.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { placeToast } from '../toast-place.js';
import { keepFocus, focusOn } from '../keep-focus.js';
import { widgetBody, headTools } from './widget-views.js';
import { fit } from './fit.js';
import { ic, esc, mmss } from './html.js';
import { secondTap } from '../tap-once.js';
import { openSettings } from '../settings/go.js';
// the actions a double tap must not repeat
const ONCE = /^(tick|all|dsave|xadd|xwadd|xwdel|xavadd|xavdel|xlayer|remove|lrm|lnew|refill|send|sendall|accept|declineall|cpost|ccopy|cshare|cremove|msadd|mstick|wsave|mrsave|psave)$/;

const DETENT = { milestones: 'large', month: 'large', routine: 'large', weekly: 'large', tonight: 'large', products: 'large', add: 'large', compare: 'large', scan: 'large', share: 'large', face: 'large', guide: 'large', wish: 'medium', check: 'large', buddy: 'medium', community: 'large', croutine: 'large', cshare: 'large', creviews: 'large', vault: 'medium', newkey: 'medium', key: 'medium', start: 'large', settings: 'large', step: 'medium', photo: 'medium', product: 'medium' };

// deps: {model, app, registry, look?, services?, kv?}
export function installSkin({ model: m, app, registry, look = () => document.documentElement.dataset.look || 'precision', services = null }) {
  const lap = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 701px)') : null;
  let handle = null, name = null, D = {}, loading = null, menu = null, appEl = null;
  if (typeof document !== 'undefined' && !document.querySelector('link[data-skin-css]')) for (const f of ['skin-widget.css', 'skin-wide.css', 'skin.css', 'skin-app.css', 'skin-progress.css', 'skin-lap.css']) { if ([...document.querySelectorAll('link[rel="stylesheet"]')].some((x) => new RegExp('/' + f.slice(0, -4) + '(-[A-Z0-9]{8})?\\.css').test(x.href))) continue; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./' + f, import.meta.url).href; l.dataset.skinCss = f; document.head.append(l); }
  // the widget needs only the model. The app's state loads with the first app screen or app sheet; sheets, screens and the laptop layout are their own files, fetched when first drawn.
  const ensure = () => (m.S.ready ? Promise.resolve() : (loading = loading || m.load()));
  let A = null, B = null, C = null, CM = null, PV = null, screens = null, X = null;
  const sheetCode = async () => { if (!screens) { screens = await import('./ui.js'); ({ A, B, C, CM, PV } = screens); X = screens.createExtra({ m, app, services, show: (n) => show(n), redraw: () => redrawSheet(true) }); Object.assign(CHG, X.chg); } };
  const screenCode = sheetCode;
  const SHEETS = { milestones: (a, b) => PV.milestones(a, b, app), month: (a, b) => PV.month(a, b, app), step: (a, b) => A.step(a, b), routine: (a, b) => A.routine(a, b), tonight: (a, b) => A.tonight(a, b), weekly: (a, b) => A.weekly(a, b), products: (a, b) => A.products(a, b), start: (a, b) => A.start(a, b), add: (a, b) => B.add(a, b, app), product: (a, b) => B.product(a, b, app), scan: (a, b) => C.scan(a, b, app), share: (a, b) => C.share(a, b, app), face: (a, b) => C.face(a, b, app), guide: (a, b) => C.guide(a, b, app), wish: (a, b) => C.wish(a, b, app), check: (a, b) => C.check(a, b, app), buddy: (a, b) => C.buddy(a, b, app), community: (a, b) => CM.community(a, b, app), croutine: (a, b) => CM.croutine(a, b, app), cshare: (a, b) => CM.cshare(a, b, app), creviews: (a, b) => CM.creviews(a, b, app), compare: (a, b) => B.compare(a, b, app), vault: (a, b) => B.vault(a, b, app), key: (a, b) => B.key(a, b, app), newkey: (a, b) => B.newkey(a, b, app), photo: (a, b) => B.photo(a, b, app), settings: (a, b) => B.settings(a, b, app) };

  registry.register({ type: 'skin', app: 'skin', title: 'Skin', icon: 'sparkles', async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: widgetBody(m, size, look()), tools: headTools(m, size) }; } });
  registry.register({ type: 'skin-streak', app: 'skin', title: 'Skin streak', icon: 'flame', sizes: ['S'], async load(size) { await ensure(); return { body: widgetBody(m, 'S', look(), 'streak'), tools: '' }; } });

  let opener = null;
  const scope = () => (appEl && appEl.isConnected ? appEl : document.querySelector('.widget[data-type="skin"]'));
  const settle = (want = opener) => { const t0 = performance.now(), go = () => { if (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 900) return requestAnimationFrame(go); if (!(handle && handle.el.isConnected)) focusOn(scope(), want); }; requestAnimationFrame(go); };

  async function refresh() {
    for (const el of document.querySelectorAll('.widget[data-type="skin"],.widget[data-type="skin-streak"]')) {
      const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body || el.dataset.state === 'loading') continue;
      const fa = body.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      body.innerHTML = widgetBody(m, size, look(), el.dataset.type === 'skin-streak' ? 'streak' : 'next');
      const row = el.querySelector('.whrow'); let tools = row && row.querySelector('.wtools'); const t = headTools(m, size);
      if (t && row && el.dataset.type === 'skin') { if (!tools) { tools = document.createElement('span'); tools.className = 'wtools'; row.append(tools); } tools.innerHTML = t; }
      if (fa) { const f = [...body.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (f) try { f.focus({ preventScroll: true }); } catch { /* gone */ } }
    }
    fit(); redrawSheet(); drawApp();
  }
  // the first draw into a new screen reads and sets no scroll place: both force the whole page's style and layout inside this task (A10 2026-12-25: 25 ms of
  // the 55-65 ms laptop task); a new screen starts at its top anyway
  function drawApp() { if (!appEl || !appEl.isConnected || !screens) return; const first = !appEl.__skinDrawn, y = first ? 0 : appEl.scrollTop, fa = document.activeElement && appEl.contains(document.activeElement) ? document.activeElement.dataset.act : null; const back = keepFocus(appEl); appEl.innerHTML = lap && lap.matches ? screens.lapScreen(m, app.A) : screens.screen(m, app.A); if (!first) appEl.scrollTop = y; appEl.__skinDrawn = true; if (fa) { const f = [...appEl.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (f) try { f.focus({ preventScroll: true }); } catch { /* gone */ } } back(); }
  if (lap && lap.addEventListener) lap.addEventListener('change', drawApp);
  function mountApp(el) {
    if (el !== appEl) wired = false; appEl = el;
    return ensure().then(() => Promise.all([app.load(), screenCode()])).then(() => {
      screens.lapCss(el.ownerDocument);
      if (!wired) { wired = true; screens.wireReorder(el, async (r, id, to) => done(await X.acts.lmove(r, id, to))); el.addEventListener('change', (e) => { const t = e.target; if (t.dataset && t.dataset.chg && !t.closest('.sheet') && t.type !== 'file') { e.stopPropagation(); onChange(e); } }); }
      drawApp();
    });
  }
  let wired = false;
  window.addEventListener('resize', () => fit());

  const say = (r) => { if (!r || !r.msg) return;
    const show = () => { toast({ message: r.msg, action: r.undo && !r.noUndo ? { label: 'Undo', run: async () => { await r.undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  async function done(r, act) { if (r && r.close) closeSheet(); await refresh(); say(r); if (!(handle && handle.el.isConnected)) settle(act); }

  // ---------- sheets ----------
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t) + (c.sub ? `<span class="sub">${c.sub}</span>` : ''); };
  async function prep(n, arg) {
    if (n === 'step') D.step = arg; if (n === 'product') D.product = arg; if (n === 'photo') D.photo = arg;
    await sheetCode(); X.stop(); await X.prep(n, arg);
    if (['add', 'product', 'compare', 'vault', 'key', 'newkey', 'photo', 'settings'].includes(n) && !app.A.settings) await app.load();
    if (n === 'routine') { await m.loadDay(m.S.off); }
    if (n === 'milestones' || n === 'month') { await app.load(); app.A.pg.editStart = arg === 'start'; }
    if (n === 'add' && !app.A.draft) app.act.draft();
    if (n === 'compare') await app.load(); if (n === 'newkey') await app.act.nkstart(); if (n === 'settings') D.svc = services ? await services.settings() : [];
    if (n === 'weekly' || n === 'tonight') { m.S.wtext = n === 'weekly' ? m.S.wtext : null; }
  }
  async function show(n, arg) {
    if (!(handle && handle.el.isConnected)) { const a = document.activeElement; opener = a && a.dataset && a.dataset.act ? a.dataset.act : opener; }
    await prep(n, arg); name = n; const c = SHEETS[n](m, D);
    if (handle && handle.el.isConnected) { setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove(); handle.body.scrollTop = 0; X.opened(n); handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; return; }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: () => { if (me === handle) { if (name === 'newkey') app.act.nkcancel(); if (X) X.stop(); handle = null; name = null; settle(); } } }); const me = handle;
    handle.el.dataset.app = 'skin'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
    handle.el.addEventListener('change', onChange); handle.el.addEventListener('input', onInput);
    X.opened(n);
  }
  function redrawSheet(force) {
    if (!handle || !handle.el.isConnected || !name) return; if (!force && X && (name === 'guide' || X.live)) return; const c = SHEETS[name](m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement), typing = inSheet && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (typing && !force) return; const back = keepFocus(handle.el); const caret = typing ? [document.activeElement.id, document.activeElement.selectionStart] : null; setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
    if (caret && caret[0]) { const el = handle.el.querySelector('#' + caret[0]); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(caret[1], caret[1]); } catch { /* not text */ } } } else if (fa && inSheet) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
    back();          // a control that went away (a button that opened choices): the nearest one
  }
  const closeSheet = () => { if (!handle) return; if (name === 'newkey') app.act.nkcancel(); if (X) X.stop(); const h = handle; handle = null; name = null; h.close(true); };

  // ---------- the menu (the L widget's ellipsis) ----------
  function openMenu(btn) {
    closeMenu(); const r = btn.getBoundingClientRect(), sec = m.section(m.S.sec), low = m.low().length, due = m.weeklyDue() && m.S.wdraft;
    const items = [['settings', 'Skin settings', 'settings'], ['list-checks', (sec ? sec.name : 'Routine') + ': tick all', 'all|' + (sec ? sec.key : '') + '~0'], ['calendar-days', 'All steps and other days', 'sheet|routine'], ['moon', 'Tonight’s check-in', 'sheet|tonight'], ['calendar-check', 'Weekly check-in', 'sheet|weekly', due ? 'Due today' : 'Done'], ['package', 'Products and stock', 'sheet|products', low ? low + ' low' : '']];          // Settings v2: Skin settings first
    menu = document.createElement('div'); menu.className = 'cm-menu sk-menu'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Skin');
    menu.innerHTML = items.map((i) => `<button type="button" role="menuitem" data-act="k.${i[2]}">${ic(i[0])}<span>${i[1]}</span>${i[3] ? `<small class="mv">${i[3]}</small>` : ''}</button>`).join('');
    document.body.append(menu); const w = menu.offsetWidth, h = menu.offsetHeight; menu.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px'; menu.style.top = (r.bottom + 4 + h > innerHeight - 8 ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px'; menu.querySelector('button').focus();
  }
  const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };

  // ---------- routing ----------
  const fileOf = (t) => t.files && t.files[0];
  const U = {
    settings: async () => { closeMenu(); closeSheet(); openSettings('skin'); return null; },     // the menu's first row (Settings v2)
    sheet: async (a) => { closeMenu(); const i = a.indexOf('~'); await show(i < 0 ? a : a.slice(0, i), i < 0 ? undefined : a.slice(i + 1)); return null; },
    close: () => { closeSheet(); return null; }, pop: (a, t) => { openMenu(t); return null; },
    vcreate: async () => { const r = await app.act.vcreate(); if (app.A.key) await show('key'); return r; },
    draft: async (key) => { await app.act.draft(key); await show('add'); return null; },
    dset: (a) => { const i = a.indexOf('|'); return app.act.dset(a.slice(0, i), a.slice(i + 1)); },
    cardact: () => null,
    kcopy: async () => { try { await navigator.clipboard.writeText(app.A.key.text); return { msg: 'Key copied', noUndo: true }; } catch { return { msg: 'Copy did not work. Select the key and copy it.', noUndo: true }; } },
    kprint: () => { window.print(); return null; },
    nkmake: () => app.act.nkmake((document.getElementById('sk-oldkey') || {}).value || app.A.nkText || ''),
    export: async () => { const j = await m.E.exportBackup(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: 'application/json' })); a.download = 'skin-backup.json'; a.click(); return { msg: 'Backup saved to your downloads', noUndo: true }; },
  };
  const all = () => ({ ...m.act, ...app.act, ...U, ...(X ? X.acts : {}) });
  const NEEDS_OK = new Set(['pdelall', 'remove']);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="k."]'); if (!t) return; const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (t.tagName === 'A') e.preventDefault(); const f = all()[k]; if (!f) return; e.stopPropagation(); if (k !== 'pop') closeMenu();
    const again = secondTap(e); if (again && ONCE.test(k)) return;
    t.classList.add('is-press');
    setTimeout(() => { t.classList.remove('is-press'); (async () => { if (NEEDS_OK.has(k) && t.dataset.confirm && !(await confirmDialog({ title: t.dataset.confirm === '1' ? 'Remove this?' : t.dataset.confirm, confirm: 'Yes, do it' }))) return; const r = await f(v, t); if (k === 'sheet' || k === 'close' || k === 'pop' || k === 'cardact') return k === 'close' ? refresh() : undefined; await done(r, { begin: 'k.play', play: 'k.pause', stop: 'k.play' }[k]); })().catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); }); }, 0);
  }, true);
  document.addEventListener('pointerdown', (e) => { if (menu && !e.target.closest('.sk-menu') && !e.target.closest('[data-act="k.pop|skin"]')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  // typed fields: a change saves (and shows a toast with Undo); typing alone does not redraw
  const chgOf = (t) => { const p = (t.dataset.chg || '').split('|'); return { k: p[0], a: p.slice(1).join('|') }; };
  const val = (t) => (t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value);
  const CHG = {
    note: (a, v) => m.act.note(v), photos: (a, v) => m.act.photos(v), wtext: (a, v) => m.act.wtext(a, v), dset: (a, v) => app.act.dset(a, v), cpick: (a, v) => app.act.cpick(a, v), cslide: (a, v) => app.act.cslide(v), device: (a, v) => app.act.device(v),
    svc: async (a, v) => { const r = await services.setFlag(a, v === '1'); D.svc = await services.settings(); return { msg: r.ok ? (v === '1' ? 'Turned on' : 'Turned off') : r.say, noUndo: true }; },
    cycle: (a, v) => app.act.cycle(v),
    vkey: (a, v) => { app.A.keyText = v; return null; },
    nkold: (a, v) => { app.A.nkText = v; return null; },
    goto: async (a, v) => { await m.act.goto(v); redrawSheet(true); return null; }, mrscore: (a, v) => app.act.mrscore(v), mrnote: (a, v) => app.act.mrnote(v),
  };
  function onInput(e) { const t = e.target; if (!t.dataset || !t.dataset.chg) return; const { k, a } = chgOf(t); if (k === 'cslide') { const c = t.closest('.cmp2'); if (c) c.style.setProperty('--p', t.value + '%'); } if (k === 'wtext') m.act.wtext(a, t.value); if (k === 'vkey') app.A.keyText = t.value; if (k === 'nkold') app.A.nkText = t.value; if (k === 'mrnote') app.act.mrnote(t.value); if (k === 'mrscore') { app.act.mrscore(t.value); const o = document.getElementById('sk-mrs-out'); if (o) o.textContent = t.value; } if (k === 'dset' && a === 'name') { clearTimeout(onInput.t); onInput.t = setTimeout(() => app.act.dset('name', t.value).then(redrawAll), 250); } }
  async function onChange(e) { const t = e.target, { k, a } = chgOf(t); if (t.type === 'file' && X && fileOf(t)) { const r = await X.file(k, fileOf(t)); if (r) return done(r); if (k !== 'import') return; } const h = CHG[k]; if (!h) return; const r = await h(a, val(t)); if (r == null) return; await done(r); }
  const redrawAll = () => redrawSheet(true);
  document.addEventListener('change', async (e) => { const t = e.target; if (!t.dataset || !t.dataset.chg || t.closest('.sheet')) { return; } const { k } = chgOf(t); if (k === 'import' && fileOf(t)) { const r = await m.E.importBackup(await fileOf(t).text()); await m.load(); await done({ msg: r.ok ? 'Backup restored' : r.say, noUndo: true }); } if (k === 'vkey') app.A.keyText = t.value; });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act="k.vunlock"]'); if (b) { const v = document.getElementById('sk-key'); if (v) app.A.keyText = v.value; } }, true);
  U.vunlock = async () => app.act.vunlock(app.A.keyText || '');

  // ---------- a clock: the wait timer chips and the player count down in place; when they end, the next step is named ----------
  let tick = null;
  const onTick = async () => {
    const t = m.S.timer; if (t && t.run) { const s = m.tleft(); document.querySelectorAll('[data-tleft]').forEach((x) => { x.textContent = mmss(s); }); if (s <= 0) { const nx = m.find(t.id); m.S.timer = null; await refresh(); toast({ message: 'Wait over · next: ' + (nx ? nx.step.name : 'the next step') }); placeToast(); } }
    const P = app.A.player; if (P && P.run) { const s = app.left(); document.querySelectorAll('[data-pleft]').forEach((x) => { x.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }); if (s <= 0) { const r = await app.onTick(); await done(r); } }
  };
  tick = setInterval(onTick, 1000);
  return { refresh, show, open: show, mountApp, acts: Object.keys(all()), dispose() { if (tick) clearInterval(tick); closeMenu(); } };
}
