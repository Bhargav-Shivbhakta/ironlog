// The interactive layer of the Notes widget (loaded after the first paint, or on the first tap): toasts, menus, the sheets and every control (data-act="nt.<name>|<arg>").
// Every change goes through the engine, which keeps one record per item and hands back an Undo; this file shows the toast.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { overlayRoot } from '../../core/ui/root.js';
import { placeToast } from '../toast-place.js';
import { noteSheet, allSheet, newSheet, taskSheet } from './sheets.js';
import { itemKeys } from './keys.js';
import { SHEETS2 } from './sheets2.js';
import { SHEETS3 } from './sheets3.js';
import { notesMenuHTML } from './menus.js';
import { makeActs } from './acts.js';
import { makeActs2 } from './acts2.js';
import { sanitize } from './dom.js';
import { pause } from './widget.js';

const ALL = { note: noteSheet, all: allSheet, new: newSheet, task: taskSheet, ...SHEETS2, ...SHEETS3 };
const DETENT = { note: 'large', all: 'large', new: 'large', share: 'large', lock: 'large', settings: 'large', history: 'medium', io: 'medium', attach: 'large', more: 'medium', reset: 'medium', tags: 'medium', insights: 'medium', section: 'medium', task: 'large', help: 'large', folders: 'large', links: 'medium', ai: 'medium', report: 'large' };
export function makeLive(ctx) {
  const { engine } = ctx; let handle = null, S = null, menu = null, ed = null;
  const V = () => ctx.V(), refresh = (o) => ctx.refresh(o);
  const say = (message, undo, o = {}) => {
    const go = () => { toast({ message, kind: o.kind || 'ok', action: undo ? { label: 'Undo', run: async () => { await undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : o.action || null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : go()); wait();
  };
  ctx.say = say;
  ctx.run = async (p, o = {}) => { await ctx.ensure(); let r; const rf = () => refresh(o.noSheet ? { sheet: false } : {});
    try { r = await p; } catch (e) { console.error(e); await rf(); say(e && e.code === 'locked' ? 'Unlock your locked notes first.' : 'Something went wrong. Nothing was changed.', null, { kind: 'error' }); return null; }
    await pause(); await rf(); if (!r) { const w = engine.lastWhy(); if (w && !o.quiet) say(w, null, { kind: 'error' }); return null; } if (r.msg && !o.silent) say(r.msg, r.undo); for (const x of engine.takeAutoResults()) if (x && x.msg) say(x.msg, x.undo); return r; };
  // ---- menus ----
  const mroot = () => { let r = document.getElementById('notes-menu-root'); if (!r) { r = document.createElement('div'); r.id = 'notes-menu-root'; overlayRoot().append(r); } return r; };
  ctx.openMenu = (type, arg, trigger) => { const r = trigger.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16); menu = { type, arg, x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 4, opener: trigger };
    const root = mroot(); root.innerHTML = notesMenuHTML(V(), menu); const m = root.querySelector('.menu'); const h = m.offsetHeight; if (menu.y + h > window.innerHeight - 8) m.style.top = Math.max(8, r.top - h - 4) + 'px'; const f = m.querySelector('button'); if (f) f.focus(); };
  ctx.closeMenu = () => { const o = menu && menu.opener; menu = null; const r = document.getElementById('notes-menu-root'); if (r) r.innerHTML = ''; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* gone */ } };
  document.addEventListener('keydown', (e) => { if (menu && e.key === 'Escape') { e.stopPropagation(); ctx.closeMenu(); } });
  // ---- sheets ----
  const draw = (v) => ALL[S.type](v || V(), S);
  ctx.rows = (st) => { const x = allSheet(V(), st).b, d = document.createElement('div'); d.innerHTML = x; const r = d.querySelector('[data-res]'); return r ? r.innerHTML : ''; };
  ctx.show = async (type, state = {}) => {
    await ctx.ensure(); if (type === 'insights' && ctx.deps.insights) ctx.ins = await ctx.deps.insights(engine).catch(() => []); await ctx.rebuild(); if (S && S.back) delete state.back; S = { type, ...state }; if (type === 'note' && S.id && state.sug === undefined) { S.sug = engine.autoMode('NOTES-TAG') === 'ask' ? engine.suggestTags(S.id) : []; } await pause(); if (!S) return;
    const c = draw(); ctx.closeMenu(); await pause(); if (!S) return;
    if (handle && handle.el.isConnected) { handle.el.querySelector('h3').textContent = c.t; handle.body.innerHTML = c.b; handle.el.dataset.sheetName = type; handle.el.dataset.detent = DETENT[type] || 'medium'; return; }
    handle = openSheet({ title: c.t, body: c.b, footer: '', detent: DETENT[type] || 'medium', onClose: () => { if (me === handle) { handle = null; S = null; } } });
    if (type === 'note' && S.id) requestAnimationFrame(() => setTimeout(() => ctx.autoTag(state.id), 0));
    const me = handle; handle.el.dataset.app = 'notes'; handle.el.dataset.sheetName = type; handle.el.classList.add('wsheet');
    for (const ev of ['input', 'change', 'submit']) handle.el.addEventListener(ev, onForm);
    handle.el.addEventListener('click', onFmt); handle.el.addEventListener('keydown', (e) => itemKeys(ctx, e));
    handle.el.addEventListener('mousedown', (e) => { if (e.target.closest('[data-fmt]')) e.preventDefault(); }); // the text keeps the cursor (and the toolbar stays)
  };
  // change only what is different (a tick patches one row; the rest of the sheet is not rebuilt or laid out again)
  const same = (x, y) => (x.nodeType === 3 ? x.nodeType === y.nodeType && x.data === y.data : x.nodeType === y.nodeType && x.cloneNode(false).outerHTML === y.cloneNode(false).outerHTML);
  function patch(a, b) { const x = [...a.childNodes], y = [...b.childNodes]; if (x.length !== y.length) { a.replaceChildren(...y); return; }
    for (let i = 0; i < x.length; i++) { const p = x[i], q = y[i]; if (p.nodeType === 1 && q.nodeType === 1 && p.outerHTML === q.outerHTML) continue; if (same(p, q) && p.nodeType === 1) patch(p, q); else if (p.nodeType === 3 && q.nodeType === 3) p.data = q.data; else p.replaceWith(q); } }
  function redrawSheet(v) {
    if (!handle || !handle.el.isConnected || !S) return; const ae = document.activeElement, inSheet = handle.el.contains(ae);
    if (inSheet && ae.matches('input[data-in],textarea[data-in],input[type="password"],.nt-ed,[data-key="add"]')) return; if (S.type === 'note' && !v.by.get(S.id)) return ctx.closeSheet();
    const c = draw(v), body = handle.body, y = body.scrollTop, fa = inSheet && ae.dataset && ae.dataset.act; handle.el.querySelector('h3').textContent = c.t; const tpl = document.createElement('template'); tpl.innerHTML = c.b; patch(body, tpl.content); body.scrollTop = y;
    if (fa) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  ctx.closeSheet = () => { if (!handle) return; const h = handle; handle = null; S = null; h.close(true); };
    async function onForm(e) {
    const t = e.target; if (e.type === 'submit') { const f = t.closest && t.closest('[data-form^="nt."]'); if (!f) return; e.preventDefault(); const k = f.dataset.form, i = k.indexOf('|'), fn = acts[i < 0 ? k : k.slice(0, i)]; if (fn) await call(fn, i < 0 ? '' : k.slice(i + 1), f, e); return; }
    if (t.matches('.nt-ed')) { clearTimeout(ed); ed = setTimeout(async () => { await engine.setHtml(t.dataset.ed, sanitize(t.innerHTML)); ctx.softRefresh(); }, 600); return; }
    const key = e.type === 'input' ? t.dataset && t.dataset.in : t.dataset && (t.dataset.chg || t.dataset.in); if (!key) return; const i = key.indexOf('|'), base = i < 0 ? key : key.slice(0, i), fn = acts[base + (e.type === 'input' ? '.in' : '.chg')] || acts[base + '.in'];
    if (fn) await call(fn, i < 0 ? '' : key.slice(i + 1), t, e);
  }
  function onFmt(e) { const b = e.target.closest('[data-fmt]'); if (!b) return; e.preventDefault(); const el = handle.el.querySelector('.nt-ed'); if (el) { el.focus(); document.execCommand(b.dataset.fmt); el.dispatchEvent(new Event('input', { bubbles: true })); } }
  ctx.sheet = () => S; ctx.sheetEl = () => (handle ? handle.el : null); ctx.redrawSheet = redrawSheet;
  const acts = { ...makeActs(ctx), ...makeActs2(ctx) };
  return { say, show: ctx.show, acts, openMenu: ctx.openMenu, redrawSheet,
    click(t, e) { const a = t.dataset.act, i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
      if (k === 'nt.menu') { const [ty, ar] = v.split('|'); ctx.openMenu(ty, ar, t); return; } const f = acts[k]; if (!f) return; if (t.matches('input.toggle')) { setTimeout(() => call(f, v, t, e), 0); return; } call(f, v, t, e); },
    form: onForm,
    paste(t, text) { return call(acts['nt.paste'], '', t, null, text); } };
  async function call(f, v, t, e, x2) { try { await f(v, t, e, x2); } catch (x) { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); } }
}
