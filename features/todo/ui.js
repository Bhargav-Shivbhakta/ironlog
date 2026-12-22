// The To-Do and Up next controls that load on first use: menus, sheets, and every data-act handler. widget.js (the Today view) stays small and loads this on the first tap
// (or when the browser is idle). `installUi(ctx)` fills in ctx.openMenu / closeMenu / show / redraw / sheet..., and returns {dispatch, onForm, acts}.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { overlayRoot } from '../../core/ui/root.js';
import { placeToast } from '../toast-place.js';
import { ic, esc } from './html.js';
import { SHEETS } from './sheets.js';
import { SHEETS2 } from './sheets2.js';
import { menuHTML } from './menus.js';
import { makeActs } from './acts.js';
import { makeActs2 } from './acts2.js';
import { openPage, PAGE_VIEWS, routeOf, viewOf } from './pages.js';
import { focusKey, restore } from './focus.js';

const ALL = { ...SHEETS, ...SHEETS2 };
const DETENT = { task: 'large', date: 'large', search: 'large', select: 'large', templates: 'medium', utom: 'medium', usrc: 'medium', cantdo: 'medium', capture: 'large', filters: 'large', bin: 'medium', exchange: 'large', board: 'large', insights: 'large', share: 'large', settings: 'large' };
export function installUi(ctx) {
  const { engine, UI, ensure, build, refresh } = ctx; let handle = null, S = null, menu = null, leaving = false, routing = false, forcePage = false; const router = (ctx.deps && ctx.deps.router) || null; void ic; void engine; void refresh;
  // ---------- menus ----------
  const mroot = () => { let r = document.getElementById('todo-menu-root'); if (!r) { r = document.createElement('div'); r.id = 'todo-menu-root'; overlayRoot().append(r); } return r; };
  const expanded = (el, on) => { if (el && el.tagName === 'BUTTON') { el.setAttribute('aria-haspopup', 'menu'); el.setAttribute('aria-expanded', String(on)); } };
  ctx.openMenu = (type, arg, trigger) => {
    // a menu opened from a menu item (Move to list…) keeps the first opener: the item is gone once the next menu is drawn
    const inner = !!(menu && trigger.closest && trigger.closest('#todo-menu-root')), at = trigger.matches && !trigger.matches('button,a,input,select,textarea') ? (trigger.contains(document.activeElement) && document.activeElement !== trigger ? document.activeElement : trigger.querySelector('.tx,.tb,button') || trigger) : trigger, opener = inner ? menu.opener : at, key = inner ? menu.key : focusKey(at);
    if (menu && !inner) expanded(menu.opener, false);
    const r = trigger.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16); menu = { type, arg, x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 4, app: type === 'ulater' || type === 'umore' ? 'schedule' : 'todo', opener, key, lap: inner ? menu.lap : !!(trigger.closest && trigger.closest('.td-lap')) };
    if (menu.lap) menu.app = 'todo';
    const root = mroot(); root.innerHTML = menuHTML(ctx.V(), menu); const m = root.querySelector('.menu'); if (!m) { menu = null; return; }
    const h = m.offsetHeight; if (menu.y + h > window.innerHeight - 8) m.style.top = Math.max(8, r.top - h - 4) + 'px'; expanded(opener, true); const f = m.querySelector('button'); if (f) f.focus();
  };
  ctx.closeMenu = () => {
    const was = menu; menu = null; const r = document.getElementById('todo-menu-root'); if (r) r.innerHTML = ''; if (!was) return; expanded(was.opener, false);
    if (was.opener && was.opener.isConnected) { try { was.opener.focus({ preventScroll: true }); } catch { /* gone */ } } else restore(was.key);
  };
  // the menu keyboard pattern: Escape closes, arrows move and wrap, Home and End jump, Tab closes and moves on from the button that opened it
  document.addEventListener('keydown', (e) => {
    if (!menu) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ctx.closeMenu(); return; }
    if (e.key === 'Tab') { ctx.closeMenu(); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const b = [...document.querySelectorAll('#todo-menu-root .menu button')], i = b.indexOf(document.activeElement); if (!b.length) return; e.preventDefault();
    b[e.key === 'Home' ? 0 : e.key === 'End' ? b.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus();
  }, true);

  // ---------- sheets ----------
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t).replace(/&amp;#39;/g, "'"); };
  const draw = (v) => ALL[S.type](v || ctx.V(), S);
  ctx.show = async (type, state = {}) => {
    await ensure(); ctx.setV(await build()); if (type === 'filters') state.current = state.current || (UI.filter.L || UI.filter.T || {}); S = { type, ...state }; if (type === 'insights') await ctx.loadInsights(S);
    if (type === 'task') S.panel = !!document.querySelector('.td-lap');
    const c = draw(); ctx.closeMenu();
    // on a laptop the bigger screens open as routed pages (#todo-search ...), on a phone as sheets
    const asPage = PAGE_VIEWS.includes(type) && (forcePage || !!(handle && handle.isPage && handle.el.isConnected) || (typeof window !== 'undefined' && window.innerWidth > 700));
    if (handle && handle.el.isConnected && !!handle.isPage !== asPage) { const old = handle; handle = null; leaving = true; old.close(true); leaving = false; }
    if (handle && handle.el.isConnected) { setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; footer(c); handle.body.scrollTop = 0; handle.el.dataset.sheetName = type; handle.el.dataset.detent = DETENT[type] || 'medium'; if (asPage && router && !routing) router.go(routeOf(type)); return; }
    // the control that opened it gets the keyboard back when it closes, even if the widget has redrawn since
    const opener = focusKey(document.activeElement) || ctx.lastKey;
    const gone = () => { if (me === handle) { handle = null; S = null; } if (asPage && router && !leaving) { if (ctx.lapHash) location.hash = ctx.lapHash; else router.go('todo'); } setTimeout(() => { if (!handle) restore(opener); }, 0); };
    handle = asPage ? openPage({ title: c.t, onClose: gone }) : openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[type] || 'medium', onClose: gone });
    if (asPage) { handle.body.innerHTML = c.b; if (c.f) { const f = document.createElement('div'); f.className = 'sheet-foot'; f.innerHTML = c.f; handle.el.append(f); } if (router && !routing) router.go(routeOf(type)); }
    const me = handle; handle.el.dataset.app = type === 'utom' || type === 'usrc' ? 'schedule' : 'todo'; handle.el.dataset.sheetName = type; handle.el.classList.add('wsheet'); setHead(handle.el.querySelector('h3'), c);
    for (const ev of ['input', 'change', 'submit']) handle.el.addEventListener(ev, onForm);
    if (type === 'search') { const f = () => { const i = handle && handle.el.querySelector('[data-in="td.search"]'); if (i) i.focus({ preventScroll: true }); }; f(); setTimeout(f, 60); setTimeout(f, 320); }   // the cursor goes to the box, not the title
  };
  function footer(c) { let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove(); }
  function redrawSheet(v) {
    if (!handle || !handle.el.isConnected || !S) return; const ae = document.activeElement, inSheet = handle.el.contains(ae);
    if (inSheet && ae.matches('input[data-in],textarea[data-in]')) return;                    // typing: never replace the field under the cursor
    const c = draw(v), body = handle.body, y = body.scrollTop, fa = inSheet && ae.dataset && ae.dataset.act; setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; footer(c);
    if (fa) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  ctx.redraw = () => redrawSheet(ctx.V()); ctx.redrawSheet = redrawSheet; ctx.sheet = () => S; ctx.setSheet = (s) => { S = s; };
  ctx.closeSheet = () => { if (!handle) return; const h = handle; handle = null; S = null; h.close(true); };
  ctx.sheetEl = () => (handle ? handle.el : null);
  ctx.reopenTask = (id) => ctx.show('task', { id });

  const acts = { ...makeActs(ctx), ...makeActs2(ctx) };
  const call = async (f, v, t, e) => { try { await f(v, t, e); } catch (x) { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); } };
  async function onForm(e) {
    const t = e.target; if (e.type === 'submit') { const f = t.closest && t.closest('[data-form^="td."]'); if (!f) return; e.preventDefault(); const k = f.dataset.form, i = k.indexOf('|'), fn = acts[i < 0 ? k : k.slice(0, i)]; if (fn) await call(fn, i < 0 ? '' : k.slice(i + 1), f, e); return; }
    const key = e.type === 'input' ? t.dataset && t.dataset.in : t.dataset && (t.dataset.chg || t.dataset.in); if (!key) return; const i = key.indexOf('|'), fn = acts[(i < 0 ? key : key.slice(0, i)) + (e.type === 'input' ? '.in' : '.chg')] || acts[(i < 0 ? key : key.slice(0, i)) + '.chg'];
    if (fn && (e.type === 'input' || e.type === 'change')) await call(fn, i < 0 ? '' : key.slice(i + 1), t, e);
  }

  // the shell router calls this for every route: #todo-search and the other pages open as pages; any other route closes an open page
  async function route(r) {
    const v = viewOf(r && r.name); routing = true;
    try { if (v) { if (handle && handle.isPage && S && S.type === v) return; forcePage = true; await ctx.show(v); forcePage = false; } else if (handle && handle.isPage) { leaving = true; ctx.closeSheet(); leaving = false; } } finally { routing = false; forcePage = false; }
  }
  const dispatch = (a, t, e) => { const i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = acts[k]; if (!f) return false; if (t.tagName === 'A') e.preventDefault(); if (t.closest('.widget,.td-lap')) ctx.lastKey = focusKey(t); call(f, v, t, e); return true; };
  return { dispatch, onForm, route, acts: Object.keys(acts) };
}
