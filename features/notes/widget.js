// The Notes widget on Today: registers it in core/widgets, draws S / M / L / Wide / Tall, opens the sheets and menus, and routes every control (data-act="nt.<name>|<arg>").
// Every change goes through the engine, which keeps one record per item and hands back an Undo; this file shows the toast.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { overlayRoot } from '../../core/ui/root.js';
import { placeToast } from '../toast-place.js';
import { esc, ic } from './html.js';
import { buildModel } from './model.js';
import { NW, toolsFor, metaFor } from './views.js';
import { noteSheet, allSheet, newSheet } from './sheets.js';
import { SHEETS2 } from './sheets2.js';
import { notesMenuHTML } from './menus.js';
import { fit } from './fit.js';
import { makeActs } from './acts.js';
import { sanitize } from './dom.js';

const ALL = { note: noteSheet, all: allSheet, new: newSheet, ...SHEETS2 };
const DETENT = { note: 'large', all: 'large', new: 'large', share: 'large', lock: 'large', settings: 'large', history: 'medium', io: 'medium', attach: 'large', more: 'medium', reset: 'medium', tags: 'medium', insights: 'medium', section: 'medium' };
// deps: {engine, registry, today, onOpen?(app), saveFile?(name, text, type), insights?: () => cards, look?}
export function installNotes(deps) {
  const { engine, registry, today, onOpen = () => {}, saveFile = saveDownload } = deps;
  const UI = { cur: null }, ctx = { deps, engine, UI, saveFile, onOpen };
  let ready = null, loadedFor = null, handle = null, S = null, menu = null, seq = 0, V = null, ed = null;
  if (typeof document !== 'undefined' && !document.querySelector('link[data-notes-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./notes.css', import.meta.url).href; l.dataset.notesCss = ''; document.head.append(l); }
  const ensure = async () => { if (ready && loadedFor === today()) return ready; loadedFor = today(); ready = (async () => { await engine.load(); if (!ctx.watching) { ctx.watching = true; engine.watch(() => refresh()); } await runAuto(); })(); return ready; };
  async function runAuto() {
    try { const out = await engine.autoTick({ events: deps.events ? await deps.events() : null }); for (const r of out) if (r && r.msg) say(r.msg, r.undo); for (const p of engine.proposals()) say(p.text, null, { action: { label: 'Do it', run: async () => { const r = await engine.accept(p.id); await refresh(); if (r && r.msg) say(r.msg, r.undo); } } }); } catch (e) { console.error(e); }
  }
  async function build() { await ensure(); const v = await buildModel(engine, UI); v.insights = deps.insights ? await deps.insights(engine).catch(() => []) : []; return v; }
  ctx.V = () => V; ctx.sheet = () => S; ctx.sheetEl = () => (handle ? handle.el : null);
  registry.register({ type: 'notes', app: 'notes', title: 'Notes', icon: 'notebook-pen', async load(size) { V = await build(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: NW[size](V), tools: toolsFor(size), meta: metaFor(V) }; } });
  async function refresh(o = {}) {
    const my = ++seq; await ensure(); const v = await build(); if (my !== seq) return; V = v;
    for (const el of document.querySelectorAll('.widget[data-type="notes"]')) {
      if (el.dataset.state === 'loading') continue; const body = el.querySelector('.widget-body'), size = el.dataset.size;
      if (body && !(body.contains(document.activeElement) && document.activeElement.matches('input,textarea') && document.activeElement.value)) body.innerHTML = NW[size](v);
      const c = el.querySelector('.widget-head .cnt'); if (c) c.textContent = metaFor(v);
    }
    fit(); if (o.sheet !== false) redrawSheet(v);
  }
  ctx.refresh = refresh; ctx.softRefresh = () => refresh({ sheet: false });
  const say = (message, undo, o = {}) => {
    const go = () => { toast({ message, kind: o.kind || 'ok', action: undo ? { label: 'Undo', run: async () => { await undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : o.action || null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : go()); wait();
  };
  ctx.say = say;
  ctx.run = async (p, o = {}) => { await ensure(); let r; const rf = () => refresh(o.noSheet ? { sheet: false } : {});
    try { r = await p; } catch (e) { console.error(e); await rf(); say(e && e.code === 'locked' ? 'Unlock your locked notes first.' : 'Something went wrong. Nothing was changed.', null, { kind: 'error' }); return null; }
    await rf(); if (!r) { const w = engine.lastWhy(); if (w && !o.quiet) say(w, null, { kind: 'error' }); return null; } if (r.msg && !o.silent) say(r.msg, r.undo); for (const x of engine.takeAutoResults()) if (x && x.msg) say(x.msg, x.undo); return r; };
  // ---- menus ----
  const mroot = () => { let r = document.getElementById('notes-menu-root'); if (!r) { r = document.createElement('div'); r.id = 'notes-menu-root'; overlayRoot().append(r); } return r; };
  ctx.openMenu = (type, arg, trigger) => { const r = trigger.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16); menu = { type, arg, x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 4, opener: trigger };
    const root = mroot(); root.innerHTML = notesMenuHTML(V, menu); const m = root.querySelector('.menu'); const h = m.offsetHeight; if (menu.y + h > window.innerHeight - 8) m.style.top = Math.max(8, r.top - h - 4) + 'px'; const f = m.querySelector('button'); if (f) f.focus(); };
  ctx.closeMenu = () => { const o = menu && menu.opener; menu = null; const r = document.getElementById('notes-menu-root'); if (r) r.innerHTML = ''; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* gone */ } };
  document.addEventListener('keydown', (e) => { if (menu && e.key === 'Escape') { e.stopPropagation(); ctx.closeMenu(); } });
  // ---- sheets ----
  const draw = (v) => ALL[S.type](v || V, S);
  ctx.rows = (st) => { const x = allSheet(V, st).b, d = document.createElement('div'); d.innerHTML = x; const r = d.querySelector('[data-res]'); return r ? r.innerHTML : ''; };
  ctx.show = async (type, state = {}) => {
    await ensure(); V = await build(); if (S && S.back) delete state.back; S = { type, ...state }; if (type === 'note' && S.id && state.sug === undefined) S.sug = []; const c = draw(); ctx.closeMenu();
    if (handle && handle.el.isConnected) { handle.el.querySelector('h3').textContent = c.t; handle.body.innerHTML = c.b; handle.el.dataset.sheetName = type; handle.el.dataset.detent = DETENT[type] || 'medium'; return; }
    handle = openSheet({ title: c.t, body: c.b, footer: '', detent: DETENT[type] || 'medium', onClose: () => { if (me === handle) { handle = null; S = null; } } });
    const me = handle; handle.el.dataset.app = 'notes'; handle.el.dataset.sheetName = type; handle.el.classList.add('wsheet');
    for (const ev of ['input', 'change', 'submit']) handle.el.addEventListener(ev, onForm);
    handle.el.addEventListener('click', onFmt);
  };
  function redrawSheet(v) {
    if (!handle || !handle.el.isConnected || !S) return; const ae = document.activeElement, inSheet = handle.el.contains(ae);
    if (inSheet && ae.matches('input[data-in],textarea[data-in],input[type="password"],.nt-ed,[data-key="add"]')) return; if (S.type === 'note' && !v.by.get(S.id)) return ctx.closeSheet();
    const c = draw(v), body = handle.body, y = body.scrollTop, fa = inSheet && ae.dataset && ae.dataset.act; handle.el.querySelector('h3').textContent = c.t; body.innerHTML = c.b; body.scrollTop = y;
    if (fa) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  ctx.closeSheet = () => { if (!handle) return; const h = handle; handle = null; S = null; h.close(true); };
  const acts = makeActs(ctx);
  const call = async (f, v, t, e) => { try { await f(v, t, e); } catch (x) { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); } };
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-act^="nt."]'); if (!t) return; const a = t.dataset.act, i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (k === 'nt.menu') { e.stopPropagation(); const [ty, ar] = v.split('|'); ctx.openMenu(ty, ar, t); return; } const f = acts[k]; if (!f) return; if (t.matches('input[type="checkbox"]') && e.type === 'click') { /* the change handler runs it */ }
    e.stopPropagation(); if (t.tagName === 'A') e.preventDefault(); if (t.matches('input.toggle')) { setTimeout(() => call(f, v, t, e), 0); return; } call(f, v, t, e); }, true);
  async function onForm(e) {
    const t = e.target; if (e.type === 'submit') { const f = t.closest && t.closest('[data-form^="nt."]'); if (!f) return; e.preventDefault(); const k = f.dataset.form, i = k.indexOf('|'), fn = acts[i < 0 ? k : k.slice(0, i)]; if (fn) await call(fn, i < 0 ? '' : k.slice(i + 1), f, e); return; }
    if (t.matches('.nt-ed')) { clearTimeout(ed); ed = setTimeout(async () => { await engine.setHtml(t.dataset.ed, sanitize(t.innerHTML)); ctx.softRefresh(); }, 600); return; }
    const key = e.type === 'input' ? t.dataset && t.dataset.in : t.dataset && (t.dataset.chg || t.dataset.in); if (!key) return; const i = key.indexOf('|'), base = i < 0 ? key : key.slice(0, i), fn = acts[base + (e.type === 'input' ? '.in' : '.chg')] || acts[base + '.in'];
    if (fn) await call(fn, i < 0 ? '' : key.slice(i + 1), t, e);
  }
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('[data-form^="nt."]'); if (f && !f.closest('.sheet')) onForm(e); }, true);
  document.addEventListener('change', (e) => { const t = e.target; if (t.closest && !t.closest('.sheet') && t.dataset && t.dataset.chg && t.dataset.chg.startsWith('nt.')) onForm(e); }, true);
  function onFmt(e) { const b = e.target.closest('[data-fmt]'); if (!b) return; e.preventDefault(); const el = handle.el.querySelector('.nt-ed'); if (el) { el.focus(); document.execCommand(b.dataset.fmt); el.dispatchEvent(new Event('input', { bubbles: true })); } }
  // Larger text and window size change how much fits: redo the fill
  if (typeof window !== 'undefined') { let t = 0; const again = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => fit()); }; window.addEventListener('resize', again); if (typeof MutationObserver !== 'undefined') new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-look', 'data-size'] }); }
  // the day changing: weekly resets and trips run on open and when the date turns
  const timer = setInterval(async () => { if (typeof document !== 'undefined' && document.hidden) return; try { if (loadedFor !== today()) { await ensure(); await refresh(); } else engine.lockRelock && engine.lockRelock(); } catch { /* next tick */ } }, 30000);
  return { refresh, show: ctx.show, open: ctx.show, acts: Object.keys(acts), engine, ctx, dispose() { clearInterval(timer); } };
}
function saveDownload(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text instanceof Uint8Array ? text : text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
void esc; void ic;
