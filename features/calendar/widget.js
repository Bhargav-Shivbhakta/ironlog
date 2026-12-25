// The Calendar widget on Today: registers it in core/widgets, draws S / M / L / Wide / Tall, opens the menus and sheets, and routes every control
// (data-act="cal.<name>|<arg>"; the frame owns w.move and w.size). Every change goes through the engine, which hands back an Undo; this file shows the toast.
import { PEEK_KEY } from './peek.js';
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { overlayRoot } from '../../core/ui/root.js';
import { placeToast } from '../toast-place.js';
import { ic, esc, createGuard } from './html.js';
import { viewOf } from './model.js';
import { CAL, toolsFor } from './views.js';
import { fit, collapse } from './fit.js';
import { saveScroll, restoreScroll } from './grid.js';
import { addDays } from '../../engines/time/civil.js';
import { t } from '../../engines/calendar/strings.js';

const DETENT = { item: 'medium', edit: 'large', browse: 'large', show: 'medium', search: 'large', find: 'large', plan: 'large', suggest: 'large', capture: 'large', calendars: 'large', accounts: 'large', settings: 'large', insights: 'large', bin: 'medium', backup: 'large', share: 'large', invite: 'large', booking: 'large', rotations: 'large', zones: 'large', year: 'large', wall: 'large', poll: 'large', cancel: 'medium', steps: 'large', keys: 'medium', slot: 'medium', yearly: 'large' };
// deps: {engine, services, registry, kv?, today, bus?, onOpen?(app, ref), saveFile?(name, text, type), look?, openUrl?(url)}
export function installCalendar(deps) {
  const { engine, services, registry, today, onOpen = () => {}, saveFile = defaultSave, openUrl = defaultOpen } = deps;
  const UI = { view: {}, sel: null, wk: null, mo: null, draft: null, stack: [] }, ctx = { deps, engine, services, UI, saveFile, onOpen, openUrl };
  const once = createGuard();
  let ready = null, loadedFor = null, handle = null, S = null, menu = null, seq = 0, V = null;
  if (typeof document !== 'undefined' && !document.querySelector('link[data-calendar-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./calendar.css', import.meta.url).href; l.dataset.calendarCss = ''; document.head.append(l); }
  // the first draw needs only the engine's core: the rest of the engine (links, the plain-words reader, automations) is fetched after it (rest()), so on a slow
  // network it does not queue in front of the other apps' data the first screen shows (page weight, rating gap 11, 2026-12-25)
  const ensure = async () => { if (ready && loadedFor === today()) return ready; loadedFor = today(); ready = (async () => { await engine.load({ rest: false }); if (!ctx.watching) { ctx.watching = true; engine.watch(() => refresh()); if (deps.bus) for (const e of ['agenda.changed', 'event.saved', 'event.removed']) deps.bus.on(e, () => { clearTimeout(ctx.rt); ctx.rt = setTimeout(() => refresh(), 60); if (e !== 'agenda.changed') soon(); }); } })(); return ready; };
  // the outside services and links wait for the rest of the engine
  let resting = null; const rest = () => resting || (resting = Promise.resolve(engine.ready ? engine.ready() : null).then(async () => { await services.refreshKeys(); await engine.status().catch(() => null); if (engine.refreshFeeds) await engine.refreshFeeds().catch(() => null); await outside(); }).catch(() => null));
  // other calendars, closed-app alerts and the private link catch up after the app opens and after changes, never in front of a draw
  let later = 0; const outside = async () => { for (const n of ['syncAll', 'syncAlerts', 'refreshFeedLink']) if (engine[n]) await engine[n]().catch(() => null); };
  const soon = () => { clearTimeout(later); later = setTimeout(outside, 5000); };
  // sheets, menu, actions, keys and dragging come in one go after the first draw, or on the first tap if that is sooner
  let ui = null, loading = null;
  const ensureUI = () => loading || (loading = (async () => { await ensure(); rest(); const [m] = await Promise.all([import('./ui.js'), engine.ready ? engine.ready() : null]); m.install(ctx); ui = m; if (ctx.lap) ctx.lap.wire(); if (!V) await build(); return m;   /* a tap on the first-paint copy (peek) can come before the widget's first draw (offline): the actions need the built view */ })().catch((e) => { loading = null; throw e; }));
  // A tap that only moves around (day, week, month, view) redraws from the days already gathered; anything that may have changed data gathers them again.
  let had = null;   // {all, from, to, day, at}
  const within = (k) => had && had.day === k.today && Date.now() - had.at < 60000;
  const source = (reuse, d) => ({ ...engine, range: async (from, to) => {
    if (reuse && within(d) && from >= had.from && to <= had.to) return had.all;
    const lo = reuse ? addDays(from, -42) : from, hi = reuse ? addDays(to, 42) : to, list = await engine.range(lo, hi); had = { all: list, from: lo, to: hi, day: d.today, at: Date.now() }; return list; } });
  async function build(o = {}) { await ensure(); const d = engine.ctx(); if (!UI.sel) { UI.sel = d.today; UI.wk = d.today; UI.mo = d.today.slice(0, 7); } let all = null; try { V = await viewOf(source(o.reuse, d), UI, { status: services.status() }); } catch (e) { all = await engine.kvGet('cal.offline', null); if (!all) throw e; V = await viewOf({ ...engine, range: async () => all }, UI, { status: services.status() }); V.offline = true; }
    if (!V.offline && Date.now() - (ctx.savedAt || 0) > 60000) { ctx.savedAt = Date.now(); const keep = V.all.filter((i) => i.date >= d.today && i.date <= addDays(d.today, 7)); engine.kvSet('cal.offline', keep); } return V; }
  ctx.V = () => V; ctx.build = build;

  const meta = (v, size) => { const view = size === 'L' && (v.UI.view.L || v.settings.view.phone); if (view === 'week' || view === 'month') return ''; const n = v.day(v.today).filter((i) => i.t != null && !v.past(i)).length; return n ? t('{n} left', { n }) : ''; };
  registry.register({ type: 'calendar', app: 'calendar', title: t('Calendar'), icon: 'calendar-days', async load(size) { const v = await build(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); setTimeout(() => ensureUI().catch((e) => console.error(e)), 0); const out = { body: CAL[size](v), tools: toolsFor(v, size), meta: meta(v, size) }; remember(size, out, engine.ctx().today); return out; } });
  // the peek (peek.js) draws the first screen from this copy next time, before the engine loads
  let snap = null;
  const remember = (size, out, day) => { snap = snap && snap.date === day ? snap : { date: day, sizes: {} }; snap.sizes[size] = out; engine.kvSet(PEEK_KEY, snap); };

  // let the screen paint between the steps of a redraw, so no single step holds a tap back
  const frame = () => new Promise((res) => { if (typeof requestAnimationFrame !== 'function' || document.hidden) return setTimeout(res, 0); requestAnimationFrame(() => res()); });
  const painted = () => frame().then(() => new Promise((res) => setTimeout(res, 0)));
  async function refresh(o = {}) {
    const my = ++seq, fa = document.activeElement, fw = fa && fa.closest && fa.closest('.widget[data-type="calendar"]'), fact = fw && fa.dataset && fa.dataset.act; await ensure(); if (o.nav) await painted(); const v = await build({ reuse: o.nav }); if (my !== seq) return; if (o.nav) { await painted(); if (my !== seq) return; }
    const after = [], held = [];      // held: the hour grid goes in one frame after the rest (two small layouts, not one long one). after: what reads the layout waits until the new screen has been painted once
    for (const el of document.querySelectorAll('.widget[data-type="calendar"]')) {
      if (el.dataset.state === 'loading') continue; const body = el.querySelector('.widget-body'), size = el.dataset.size;
      if (body && !(body.contains(document.activeElement) && document.activeElement.matches('input,textarea'))) { const sv = saveScroll(body), fid = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.tgid; const html = CAL[size](v); if (o.nav && html.includes('tg-scroll')) { await painted(); if (my !== seq) return; } body.innerHTML = html; collapse(body); const g = o.nav && body.querySelector('.tg-scroll'); if (g) { const mark = document.createComment(''); g.replaceWith(mark); held.push(() => mark.replaceWith(g)); } after.push(() => { restoreScroll(body, v, sv); if (fid) { const el = body.querySelector(`.tg-b[data-tgid="${CSS.escape(fid)}"]`); if (el) el.focus({ preventScroll: true }); } }); }
      const c = el.querySelector('.widget-head .cnt'); if (c) c.textContent = meta(v, size); const tl = el.querySelector('.wtools'); if (tl) tl.innerHTML = toolsFor(v, size);
    }
    await painted(); if (my !== seq) return; if (held.length) { for (const f of held) f(); await painted(); if (my !== seq) return; } for (const f of after) f(); if (app && app.live()) await app.draw(v); if (my !== seq) return; fit(); if (o.sheet !== false) redrawSheet(v);
    // the first-paint copy follows changes made after the first draw (an event added today), so a later offline start shows them
    if (!v.offline && v.sel === v.today && addDays(v.wk, 0) <= v.today && v.today <= addDays(v.wk, 6)) for (const el of document.querySelectorAll('.widget[data-type="calendar"]')) { const sz = el.dataset.size; if (sz && CAL[sz]) remember(sz, { body: CAL[sz](v), tools: toolsFor(v, sz), meta: meta(v, sz) }, v.today); }
    // A6: a redraw replaces the tapped control (week and month arrows, tabs): give focus back to its new copy so the keyboard keeps its place
    if (fact && fw.isConnected && (!fa.isConnected || document.activeElement === document.body)) { const n = [...fw.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fact); if (n) try { n.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  ctx.refresh = refresh; ctx.painted = painted; ctx.page = () => (app && app.live() ? app : null);
  // the laptop page (laptop.js, fetched when first opened); the phone keeps the widget. The page is drawn first; the sheets and actions (ui.js) and the rest
  // of the engine come right after it, or on the first tap (the click handler waits for them), so the first screen does not wait on them (rating gap 11)
  let app = null, mounting = null;
  const sheetIn = (l) => new Promise((res) => { l.addEventListener('load', res, { once: true }); l.addEventListener('error', res, { once: true }); setTimeout(res, 4000); });
  async function mountApp(el, tab) {
    await (mounting = mounting || Promise.all([ensure(), import('./laptop.js')]).then(async ([, m]) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL((window.__assets && window.__assets['features/calendar/laptop.css']) || 'features/calendar/laptop.css', new URL('../../', import.meta.url)).href; document.head.append(l); app = m.createPage(ctx); ctx.lap = app; if (ui) app.wire(); await sheetIn(l); }));          // ctx.lap: the laptop page, for the gear tab (Settings v2)
    await app.mount(el, tab);
    ensureUI().catch((e) => console.error(e));
  }
  const say = (message, undo, o = {}) => { const show = () => { toast({ message, kind: o.kind || 'ok', action: undo ? { label: t('Undo'), run: async () => { await undo(); await refresh(); toast({ message: t('Undone') }); placeToast(); } } : o.action || null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  ctx.say = say;
  // run an engine write: it returns {msg, undo} or {error, message}
  ctx.run = async (p, o = {}) => { await ensure(); let r; const rf = () => refresh(o.noSheet ? { sheet: false } : {});
    try { r = await p; } catch (e) { console.error(e); await rf(); say(t('Something went wrong. Nothing was changed.'), null, { kind: 'error' }); return null; }
    await rf(); if (!r) return null; if (r.error) { if (!o.quiet) say(r.message || t('That did not work.'), null, { kind: 'error' }); return null; } if (r.msg && !o.silent) say(r.msg, r.undo); return r; };

  // ---------- menus ----------
  const mroot = () => { let r = document.getElementById('cal-menu-root'); if (!r) { r = document.createElement('div'); r.id = 'cal-menu-root'; overlayRoot().append(r); } return r; };
  ctx.openMenu = (type, arg, trigger) => { const r = trigger.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16); menu = { type, arg, x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 4, opener: trigger };
    const root = mroot(); root.innerHTML = ui.menuHTML(V, menu); const m = root.querySelector('.menu'); if (!m) { menu = null; return; } const h = m.offsetHeight; if (menu.y + h > window.innerHeight - 8) m.style.top = Math.max(8, r.top - h - 4) + 'px'; const f = m.querySelector('button'); if (f) f.focus(); };
  ctx.closeMenu = () => { const o = menu && menu.opener; menu = null; const r = document.getElementById('cal-menu-root'); if (r) r.innerHTML = ''; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* gone */ } };
  document.addEventListener('keydown', (e) => { if (menu && e.key === 'Escape') { e.stopPropagation(); ctx.closeMenu(); } if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { const b = [...document.querySelectorAll('#cal-menu-root .menu button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); } }, true);

  // ---------- sheets ----------
  const setHead = (h3, c) => { h3.textContent = c.t; };
  const draw = (v) => ui.ALL[S.type](v || V, S, ctx);
  ctx.show = async (type, state = {}) => {
    await ensureUI(); await painted(); V = await build({ reuse: !(handle && handle.el.isConnected) && !!had }); if (ui.ALL[type].load) await ui.ALL[type].load(V, state, ctx); S = { type, ...state }; const c = draw(); ctx.closeMenu();
    if (handle && handle.el.isConnected) { setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; footer(c); handle.body.scrollTop = 0; handle.el.dataset.sheetName = type; handle.el.dataset.detent = DETENT[type] || 'medium'; focusIn(c); return; }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[type] || 'medium', onClose: () => { if (me === handle) { handle = null; S = null; } } });
    const me = handle; handle.el.dataset.app = 'calendar'; handle.el.dataset.sheetName = type; handle.el.classList.add('wsheet'); setHead(handle.el.querySelector('h3'), c);
    for (const ev of ['input', 'change', 'submit']) handle.el.addEventListener(ev, onForm); focusIn(c);
  };
  const focusIn = (c) => { if (c.focus) setTimeout(() => { const f = handle && handle.el.querySelector(c.focus); if (f) try { f.focus({ preventScroll: true }); } catch { /* gone */ } }, 30); };
  function footer(c) { let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove(); }
  function redrawSheet(v) {
    if (!handle || !handle.el.isConnected || !S) return; const ae = document.activeElement, inSheet = handle.el.contains(ae);
    if (inSheet && ae.matches('input[data-in],textarea[data-in]')) return;
    const c = draw(v), body = handle.body, y = body.scrollTop, fa = inSheet && ae.dataset && ae.dataset.act; setHead(handle.el.querySelector('h3'), c); const sv = saveScroll(body); body.innerHTML = c.b; body.scrollTop = y; restoreScroll(body, v, sv); footer(c);
    if (fa) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  ctx.redraw = () => redrawSheet(V); ctx.sheet = () => S; ctx.setSheet = (s) => { S = s; };
  ctx.closeSheet = () => { if (!handle) return; const h = handle; handle = null; S = null; h.close(true); }; ctx.sheetEl = () => (handle ? handle.el : null);

  const call = async (f, v, tg, e) => { try { await f(v, tg, e); } catch (x) { console.error(x); toast({ message: t('Something went wrong. Try again.'), kind: 'error' }); placeToast(); } };
  document.addEventListener('click', (e) => {
    const tg = e.target.closest('[data-act^="cal."]'); if (!tg) return; if (ctx.noClick) { ctx.noClick = false; e.preventDefault(); e.stopPropagation(); return; }
    const a = tg.dataset.act, i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (!once(a + (tg.closest('.sheet') ? '\n' + [...tg.closest('.sheet').querySelectorAll('input,textarea')].map((x) => x.value).join('\n') : ''))) { e.preventDefault(); e.stopPropagation(); return; }
    const go = () => { if (ctx.onAct) ctx.onAct(k); const f = ctx.acts[k]; if (f) return call(f, v, tg, e); };
    if (ui) { if (!ctx.acts[k]) return; e.stopPropagation(); if (tg.tagName === 'A') e.preventDefault(); go(); return; }
    e.stopPropagation(); if (tg.tagName === 'A') e.preventDefault(); ensureUI().then(go).catch((x) => { console.error(x); toast({ message: t('Something went wrong. Try again.'), kind: 'error' }); placeToast(); });
  }, true);
  async function onForm(e) {
    const tg = e.target; if (e.type === 'submit') e.preventDefault(); await ensureUI(); const acts = ctx.acts; if (e.type === 'submit') { const f = tg.closest && tg.closest('[data-form^="cal."]'); if (!f) return; e.preventDefault(); const k = f.dataset.form; if (!once('form ' + k + [...f.querySelectorAll('input')].map((x) => x.value).join('\n'))) return; const i = k.indexOf('|'), fn = acts[i < 0 ? k : k.slice(0, i)]; if (fn) await call(fn, i < 0 ? '' : k.slice(i + 1), f, e); return; }
    const key = e.type === 'input' ? tg.dataset && tg.dataset.in : tg.dataset && (tg.dataset.chg || tg.dataset.in); if (!key) return; const i = key.indexOf('|'), base = i < 0 ? key : key.slice(0, i), fn = e.type === 'input' ? acts[base + '.in'] || acts[base] : acts[base + '.chg'];
    if (fn) await call(fn, i < 0 ? '' : key.slice(i + 1), tg, e);
  }
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('[data-form^="cal."]'); if (f && !f.closest('.sheet')) onForm(e); }, true);
  document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('.widget') && e.target.dataset.in && e.target.dataset.in.startsWith('cal.')) onForm(e); }, true);
  document.addEventListener('change', (e) => { if (e.target.closest && !e.target.closest('.sheet-body') && e.target.dataset && e.target.dataset.chg && e.target.dataset.chg.startsWith('cal.')) onForm(e); }, true);
  const timer = setInterval(async () => { if (typeof document !== 'undefined' && document.hidden) return; try { if (loadedFor !== today()) { await ensure(); await refresh(); } } catch { /* next tick */ } }, 30000);
  return { refresh, show: ctx.show, open: ctx.show, mountApp, ready: ensureUI, get acts() { return Object.keys(ctx.acts || {}); }, engine, ctx, dispose() { clearInterval(timer); } };
}
function defaultSave(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function defaultOpen(url) { const u = /^https?:\/\//.test(url) ? url : 'https://' + url; window.open(u, '_blank', 'noopener'); }
export { ic, esc };
