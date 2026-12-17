// The To-Do and Up next widgets on Today: registers both in core/widgets, draws S / M / L / Wide / Tall, opens the menus and sheets,
// and routes every control (data-act="td.<name>|<arg>" for To-Do, "un.<name>|<arg>" for Up next; the frame owns w.move and w.size).
// Every change goes through the engine, which keeps one record per task and hands back an Undo; this file shows the toast.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { overlayRoot } from '../../core/ui/root.js';
import { placeToast } from '../toast-place.js';
import { ic, esc } from './html.js';
import { viewOf } from './model.js';
import { TD, focusLeft } from './views.js';
import { UN } from './upviews.js';
import { SHEETS } from './sheets.js';
import { SHEETS2 } from './sheets2.js';
import { menuHTML } from './menus.js';
import { fit } from './fit.js';
import { makeActs } from './acts.js';
import { makeActs2 } from './acts2.js';

const ALL = { ...SHEETS, ...SHEETS2 };
const DETENT = { task: 'large', date: 'large', search: 'large', select: 'large', templates: 'medium', utom: 'medium', usrc: 'medium', cantdo: 'medium', capture: 'large', filters: 'large', bin: 'medium', exchange: 'large', board: 'large', insights: 'large', share: 'large', settings: 'large' };
// deps: {engine, upnext, services, registry, kv?, today, blocks?: async () => [labels], upSources?: () => [...], onOpen?(app, ref), here?: async () => {lat, lon}, saveFile?(name, text, type), look?}
export function installTodo(deps) {
  const { engine, upnext, services, registry, today, onOpen = () => {}, saveFile = defaultSave } = deps, look = deps.look || (() => document.documentElement.dataset.look || 'precision');
  const UI = { view: {}, filter: {}, draft: {}, tsel: null, tdone: false }, ctx = { deps, engine, upnext, services, UI, saveFile, onOpen };
  let ready = null, loadedFor = null, handle = null, S = null, menu = null, seq = 0, extra = {};
  if (typeof document !== 'undefined' && !document.querySelector('link[data-todo-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./todo.css', import.meta.url).href; l.dataset.todoCss = ''; document.head.append(l); }
  const ensure = async () => { if (ready && loadedFor === today()) return ready; loadedFor = today(); ready = (async () => { await engine.load(); await engine.focusRestore(); if (!ctx.watching) { ctx.watching = true; engine.watch(() => refresh()); engine.attach && engine.attach(deps.bus); upnext.onChange(() => refresh()); } await services.refreshKeys(); })(); return ready; };

  // ---------- the view model: everything the views read, in one object per draw ----------
  async function build() {
    await ensure(); const up = await upnext.view(), items = [...up.today, ...up.tomorrow];
    const first = up.first, partner = await upnext.partnerNext().catch(() => null);
    const blocks = deps.blocks ? await deps.blocks().catch(() => []) : [], digest = engine.digest();
    const V = viewOf(engine, UI, { up: { ...up, find: (k) => items.find((i) => i.k === k), partner, first }, blocks, digest, status: services.status() });
    V.upSources = upnext.sources ? Object.values(upnext.sources()) : []; V.upSourcesAll = deps.upSources ? deps.upSources() : V.upSources; V.extra = extra; return V;
  }
  let V = null; const cur = () => V;
  ctx.V = cur;

  // ---------- registration ----------
  const tools = (size) => (size === 'S' || size === 'M' ? '' : `<button type="button" class="icon-btn" data-act="td.menu|filter|${size}" aria-pressed="${!!UI.filter[size]}" aria-label="Show a list or tag" aria-haspopup="menu">${ic('list-filter')}</button><button type="button" class="icon-btn" data-act="td.sheet|search" aria-label="Search tasks">${ic('search')}</button><button type="button" class="icon-btn" data-act="td.menu|tmore|${size}" aria-label="More To-Do actions" aria-haspopup="menu">${ic('ellipsis')}</button>`);
  const utools = (size) => (size === 'S' || size === 'M' ? '' : `<button type="button" class="icon-btn" data-act="un.menu|umore|${size}" aria-label="More Up next actions" aria-haspopup="menu">${ic('ellipsis')}</button>`);
  const meta = (v) => { const n = TD.S && v.engine.todayOpen().length; return n ? n + ' left' : 'All done'; };
  const umeta = (v) => (v.up.today.length ? v.up.today.length + ' left' : '');
  registry.register({ type: 'todo', app: 'todo', title: 'To-Do', icon: 'circle-check-big', async load(size) { V = await build(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: TD[size](V), tools: tools(size), meta: meta(V) }; } });
  registry.register({ type: 'upnext', app: 'schedule', title: 'Up next', icon: 'zap', async load(size) { V = await build(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: UN[size](V), tools: utools(size), meta: umeta(V) }; } });

  async function refresh(o = {}) {
    const my = ++seq; await ensure(); const v = await build(); if (my !== seq) return; V = v;
    for (const el of document.querySelectorAll('.widget[data-type="todo"],.widget[data-type="upnext"]')) {
      if (el.dataset.state === 'loading') continue; const body = el.querySelector('.widget-body'), t = el.dataset.type === 'todo', size = el.dataset.size;
      if (body && !(body.contains(document.activeElement) && document.activeElement.matches('input,textarea'))) body.innerHTML = (t ? TD : UN)[size](v);
      const c = el.querySelector('.widget-head .cnt'); if (c) c.textContent = t ? meta(v) : umeta(v);
      const tl = el.querySelector('.wtools'); if (tl) tl.innerHTML = t ? tools(size) : utools(size);
    }
    fit(); if (o.sheet !== false) redrawSheet(v);
  }
  ctx.refresh = refresh;
  const say = (message, undo, o = {}) => {
    const show = () => { toast({ message, kind: o.kind || 'ok', action: undo ? { label: 'Undo', run: async () => { await undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : o.action || null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait();
  };
  ctx.say = say;
  // run an engine write: it returns {msg, undo} or null (then lastWhy says why)
  ctx.run = async (p, o = {}) => { await ensure(); let r; const rf = () => refresh(o.noSheet ? { sheet: false } : {}); try { r = await p; } catch (e) { console.error(e); await rf(); say('Something went wrong. Nothing was changed.', null, { kind: 'error' }); return null; }
    await rf(); if (!r) { const w = engine.lastWhy && engine.lastWhy(); if (w && !o.quiet) say(w, null, { kind: 'error' }); return null; }
    if (r.msg && !o.silent) say(r.msg, r.undo); if (settingsCheer(r)) say('Nice. That one is done.', null); return r; };
  const settingsCheer = (r) => engine.settings().cheer && /^Done:/.test(r.msg || '') && false;

  // ---------- menus ----------
  const mroot = () => { let r = document.getElementById('todo-menu-root'); if (!r) { r = document.createElement('div'); r.id = 'todo-menu-root'; overlayRoot().append(r); } return r; };
  ctx.openMenu = (type, arg, trigger) => {
    const r = trigger.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16); menu = { type, arg, x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 4, app: type === 'ulater' || type === 'umore' ? 'schedule' : 'todo', opener: trigger };
    const root = mroot(); root.innerHTML = menuHTML(V, menu); const m = root.querySelector('.menu'); if (!m) { menu = null; return; }
    const h = m.offsetHeight; if (menu.y + h > window.innerHeight - 8) m.style.top = Math.max(8, r.top - h - 4) + 'px'; const f = m.querySelector('button'); if (f) f.focus();
  };
  ctx.closeMenu = () => { const o = menu && menu.opener; menu = null; const r = document.getElementById('todo-menu-root'); if (r) r.innerHTML = ''; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* gone */ } };
  document.addEventListener('keydown', (e) => { if (menu && e.key === 'Escape') { e.stopPropagation(); ctx.closeMenu(); } if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { const b = [...document.querySelectorAll('#todo-menu-root .menu button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); } }, true);

  // ---------- sheets ----------
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t).replace(/&amp;#39;/g, "'"); };
  const draw = (v) => ALL[S.type](v || V, S);
  ctx.show = async (type, state = {}) => {
    await ensure(); V = await build(); if (type === 'filters') state.current = state.current || (UI.filter.L || UI.filter.T || {}); S = { type, ...state }; if (type === 'insights') await ctx.loadInsights(S);
    const c = draw(); ctx.closeMenu();
    if (handle && handle.el.isConnected) { setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; footer(c); handle.body.scrollTop = 0; handle.el.dataset.sheetName = type; handle.el.dataset.detent = DETENT[type] || 'medium'; return; }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[type] || 'medium', onClose: () => { if (me === handle) { handle = null; S = null; } } });
    const me = handle; handle.el.dataset.app = type === 'utom' || type === 'usrc' ? 'schedule' : 'todo'; handle.el.dataset.sheetName = type; handle.el.classList.add('wsheet'); setHead(handle.el.querySelector('h3'), c);
    for (const ev of ['input', 'change', 'submit']) handle.el.addEventListener(ev, onForm);
  };
  function footer(c) { let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove(); }
  function redrawSheet(v) {
    if (!handle || !handle.el.isConnected || !S) return; const ae = document.activeElement, inSheet = handle.el.contains(ae);
    if (inSheet && ae.matches('input[data-in],textarea[data-in]')) return;                    // typing: never replace the field under the cursor
    const c = draw(v), body = handle.body, y = body.scrollTop, fa = inSheet && ae.dataset && ae.dataset.act; setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; footer(c);
    if (fa) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  ctx.redraw = () => redrawSheet(V); ctx.sheet = () => S; ctx.setSheet = (s) => { S = s; };
  ctx.closeSheet = () => { if (!handle) return; const h = handle; handle = null; S = null; h.close(true); };
  ctx.sheetEl = () => (handle ? handle.el : null);
  ctx.reopenTask = (id) => ctx.show('task', { id });

  const acts = { ...makeActs(ctx), ...makeActs2(ctx) };
  const call = async (f, v, t, e) => { try { await f(v, t, e); } catch (x) { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); } };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="td."],[data-act^="un."]'); if (!t) return; const a = t.dataset.act, i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = acts[k]; if (!f) return;
    e.stopPropagation(); if (t.tagName === 'A') e.preventDefault(); call(f, v, t, e);
  }, true);
  async function onForm(e) {
    const t = e.target; if (e.type === 'submit') { const f = t.closest && t.closest('[data-form^="td."]'); if (!f) return; e.preventDefault(); const k = f.dataset.form, i = k.indexOf('|'), fn = acts[i < 0 ? k : k.slice(0, i)]; if (fn) await call(fn, i < 0 ? '' : k.slice(i + 1), f, e); return; }
    const key = e.type === 'input' ? t.dataset && t.dataset.in : t.dataset && (t.dataset.chg || t.dataset.in); if (!key) return; const i = key.indexOf('|'), fn = acts[(i < 0 ? key : key.slice(0, i)) + (e.type === 'input' ? '.in' : '.chg')] || acts[(i < 0 ? key : key.slice(0, i)) + '.chg'];
    if (fn && (e.type === 'input' || e.type === 'change')) await call(fn, i < 0 ? '' : key.slice(i + 1), t, e);
  }
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('[data-form^="td."]'); if (f && !f.closest('.sheet')) onForm(e); }, true);
  document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('.widget') && e.target.dataset.in && e.target.dataset.in.startsWith('td.')) onForm(e); }, true);
  document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('.sheet-body') == null && e.target.dataset && e.target.dataset.chg && e.target.dataset.chg.startsWith('td.')) onForm(e); }, true);

  // press and hold (or right-click) a row for its menu
  let press = null, fired = false;
  const rowOf = (e) => e.target.closest('.widget[data-type="todo"] [data-tid],.widget[data-type="upnext"] [data-ukey]');
  const openRow = (row) => (row.dataset.tid ? ctx.openMenu('row', row.dataset.tid, row) : ctx.openMenu('ulater', row.dataset.ukey, row));
  document.addEventListener('pointerdown', (e) => { const row = rowOf(e); if (!row || e.target.closest('.tick,.sbox,.more') || UI.tsel) return; clearTimeout(press); fired = false; press = setTimeout(() => { fired = true; press = null; openRow(row); }, 520); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) document.addEventListener(ev, () => clearTimeout(press), true);
  document.addEventListener('pointermove', (e) => { if (press && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(press); });
  document.addEventListener('contextmenu', (e) => { const row = rowOf(e); if (!row) return; e.preventDefault(); openRow(row); });
  document.addEventListener('click', (e) => { if (fired) { fired = false; if (rowOf(e)) { e.stopPropagation(); e.preventDefault(); } } }, true);

  // ---------- the clock: focus countdown every second, the day changing, a due reminder ----------
  const timer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try { if (loadedFor !== today()) { await ensure(); await refresh(); return; }
      const f = engine.focusState(); if (f) { const s = focusLeft({ engine }); document.querySelectorAll('[data-focus-left]').forEach((x) => { x.textContent = s; }); if (engine.focusDone()) { const r = await engine.focusEnd({ finished: true }); await refresh(); if (r) say(r.msg, null, { action: f.taskId && !(engine.byId(f.taskId) || {}).done ? { label: 'Mark done', run: async () => { await ctx.run(engine.tick(f.taskId)); } } : null }); } } } catch { /* next tick */ }
  }, 1000);
  return { refresh, show: ctx.show, open: ctx.show, acts: Object.keys(acts), engine, ctx, dispose() { clearInterval(timer); } };
}
function defaultSave(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
