// Keys: W, M, L, D, T, arrows, N and Ctrl K (CR-60). They work when you are not typing in a box and no other sheet is in the way.
import { addDays } from '../../engines/time/civil.js';
export function installKeys(ctx) {
  const typing = (e) => e.target && e.target.matches && e.target.matches('input,textarea,select,[contenteditable="true"]');
  document.addEventListener('keydown', async (e) => {
    if (e.defaultPrevented || e.altKey) return; const lap = ctx.page && ctx.page(); if (!lap && !document.querySelector('.widget[data-type="calendar"]')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); await ctx.acts['cal.sheet']('settings'); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); await ctx.show('search', {}); return; }
    if (e.ctrlKey || e.metaKey || typing(e) || document.querySelector('dialog[open]')) return; const open = ctx.sheet(); if (open && open.type !== 'browse') return;
    const k = e.key, a = ctx.acts, V = ctx.V(); if (!V) return; const go = (f) => { e.preventDefault(); f(); };
    if (k === 'n' || k === 'N') go(() => a['cal.add']('event'));
    else if (k === 't' || k === 'T') go(() => a['cal.today']());
    else if ('wmldWMLD'.includes(k) && k.length === 1) go(() => { const v = { w: 'week', m: 'month', l: 'list', d: 'day' }[k.toLowerCase()]; if (open) a['cal.tab'](v); else if (lap) lap.go(v); else a['cal.browse'](v); });
    else if (k === 'ArrowLeft' || k === 'ArrowRight') go(async () => { const n = k === 'ArrowLeft' ? -1 : 1; if (open && open.tab === 'month') await a['cal.bmo'](n); else if (open && open.tab === 'week') await a['cal.wk'](n); else if (!open && lap && lap.tab() === 'month') await a['cal.mo'](n); else if (!open && lap && lap.tab() === 'week') await a['cal.wk'](n); else await a['cal.day'](addDays(V.sel, n)); });
  });
}
