// The Notes widget on Today: registers it in core/widgets, draws S / M / L / Wide / Tall, opens the sheets an
import { buildModel } from './model.js';
import { NW, toolsFor, metaFor } from './views.js';
import { fit } from './fit.js';
import { PEEK_KEY } from './peek.js';

// let the browser paint and answer taps between the steps of a redraw (no one task runs long)
const chan = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
export const pause = () => (chan && !globalThis.__nopause ? new Promise((r) => { chan.port1.onmessage = () => r(); chan.port2.postMessage(0); }) : Promise.resolve());
export function installNotes(deps) {
  const { engine, registry, today, onOpen = () => {}, saveFile = saveDownload } = deps;
  const UI = { cur: null }, ctx = { deps, engine, UI, saveFile, onOpen };
  let ready = null, loadedFor = null, V = null, L = null, Lp = null;
  const live = () => Lp || (Lp = import('./live.js').then((m) => (L = m.makeLive(ctx))));
  if (typeof document !== 'undefined' && !document.querySelector('link[data-notes-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./notes.css', import.meta.url).href; l.dataset.notesCss = ''; document.head.append(l); }
  const ensure = async () => { if (ready && loadedFor === today()) return ready; loadedFor = today(); ready = (async () => { await engine.load(); if (!ctx.watching) { ctx.watching = true; engine.watch(() => refresh()); } await runAuto(); })(); return ready; };
  async function runAuto() {
    try { const out = await engine.autoTick({ events: deps.events ? await deps.events() : null }); const ps = engine.proposals(); if (!out.some((r) => r && r.msg) && !ps.length) return; const l = await live();
      for (const r of out) if (r && r.msg) l.say(r.msg, r.undo); for (const p of ps) l.say(p.text, null, { action: { label: 'Do it', run: async () => { const r = await engine.accept(p.id); await refresh(); if (r && r.msg) l.say(r.msg, r.undo); } } }); } catch (e) { console.error(e); }
  }
  async function build() { await ensure(); const v = await buildModel(engine, UI); v.insights = ctx.ins || []; return v; }
  Object.assign(ctx, { V: () => V, ensure, rebuild: async () => (V = await build()), sheet: () => null, sheetEl: () => null, say: (...a) => live().then((l) => l.say(...a)) });
  // the last drawing is kept on this device so the next first paint can show it before any Notes code loads (peek.js); never kept while an unlocked locked note is on screen
  let snap = null; const remember = async (size, out) => { const kv = deps.kv; if (!kv || !kv.set) return; try { const open = V.lists.some((x) => x.locked && !x.sealed); snap = snap && snap.date === today() ? snap : { date: today(), sizes: {} }; if (open) delete snap.sizes[size]; else snap.sizes[size] = out; await kv.set(PEEK_KEY, snap); } catch { /* the peek is optional */ } };
  registry.register({ type: 'notes', app: 'notes', title: 'Notes', icon: 'notebook-pen', async load(size) { V = await build(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); setTimeout(live, 1200); const out = { body: NW[size](V), tools: toolsFor(size), meta: metaFor(V) }; remember(size, out); return out; } });
  // one refresh at a time: a change that arrives while one runs makes it run once more (so a tick is never drawn twice in parallel)
  let running = null, dirty = null;
  const refresh = (o = {}) => { if (running) { dirty = { sheet: (dirty ? dirty.sheet : false) || o.sheet !== false }; return running; }
    running = (async () => { try { await once(o); while (dirty) { const d = dirty; dirty = null; await once(d.sheet ? {} : { sheet: false }); } } finally { running = null; } })(); return running; };
  async function once(o) {
    await ensure(); const v = await build(); V = v; await pause();
    for (const el of document.querySelectorAll('.widget[data-type="notes"]')) {
      if (el.dataset.state === 'loading') continue; const body = el.querySelector('.widget-body'), size = el.dataset.size;
      const html = NW[size](v); if (body && !(body.contains(document.activeElement) && document.activeElement.matches('input,textarea') && document.activeElement.value)) body.innerHTML = html;
      const c = el.querySelector('.widget-head .cnt'); if (c) c.textContent = metaFor(v); remember(size, { body: html, tools: toolsFor(size), meta: metaFor(v) });
    }
    await pause(); fit(); if (o.sheet !== false && L) { await pause(); L.redrawSheet(v); }
  }
  ctx.refresh = refresh; ctx.softRefresh = () => refresh({ sheet: false });
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-act^="nt."]'); if (!t) return; e.stopPropagation(); if (t.tagName === 'A') e.preventDefault(); live().then((l) => l.click(t, e)); }, true);
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('[data-form^="nt."]'); if (f && !f.closest('.sheet')) { e.preventDefault(); live().then((l) => l.form(e)); } }, true);
  document.addEventListener('change', (e) => { const t = e.target; if (t.closest && !t.closest('.sheet') && t.dataset && t.dataset.chg && t.dataset.chg.startsWith('nt.')) live().then((l) => l.form(e)); }, true);
  if (typeof window !== 'undefined') { let t = 0; const again = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => fit()); }; window.addEventListener('resize', again); if (document.fonts && document.fonts.ready) document.fonts.ready.then(again); if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(again), seen = new WeakSet(), watch = () => document.querySelectorAll('.widget[data-type="notes"] .widget-body').forEach((b) => { if (!seen.has(b)) { seen.add(b); ro.observe(b); } }); setInterval(watch, 2000); watch(); } if (typeof MutationObserver !== 'undefined') new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-look', 'data-size'] }); }
  const timer = setInterval(async () => { if (typeof document !== 'undefined' && document.hidden) return; try { if (loadedFor !== today()) { await ensure(); await refresh(); } else engine.lockRelock && engine.lockRelock(); } catch { /* next tick */ } }, 30000);
  const show = (...a) => live().then((l) => l.show(...a));
  return { refresh, show, open: show, get acts() { return L ? Object.keys(L.acts) : []; }, live, engine, ctx, dispose() { clearInterval(timer); } };
}
function saveDownload(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text instanceof Uint8Array ? text : text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

