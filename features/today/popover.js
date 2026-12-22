// A small menu or card anchored to the control that opened it (design/laptop-pages-b.html today-person, today-daycard): the kit's
// .menu, fixed to the screen. Arrows, Home and End move in a menu; Escape, Tab or a press outside closes it and focus goes back.
import { overlayRoot } from '../../core/ui/root.js';
import { overlayCss } from './overlay-css.js';

let open = null;
export const closePopover = () => open?.close();
// items: [{label, icon, run, hint, checked (true|false = a tick item), sep}] ; html strings for icons come from the caller
export function popover(anchor, label, html, run) {
  overlayCss(); closePopover();
  const scrim = document.createElement('div'); scrim.className = 'td-pop-scrim';
  const el = document.createElement('div'); el.className = 'menu td-pop'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', label); el.innerHTML = html;
  overlayRoot().append(scrim, el);
  const items = () => [...el.querySelectorAll('button')];
  const place = () => {
    const r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    let top = r.bottom + 4; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 4);
    el.style.top = top + 'px'; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  };
  const close = (back = true) => {
    if (!open) return; open = null; document.removeEventListener('keydown', keys, true); removeEventListener('resize', gone);
    el.remove(); scrim.remove(); anchor.setAttribute?.('aria-expanded', 'false'); if (back && anchor.isConnected) anchor.focus({ preventScroll: true });
  };
  const gone = () => close(false);
  const keys = (e) => {
    const all = items(), k = all.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[(k + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus(); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); all[e.key === 'Home' ? 0 : all.length - 1]?.focus(); }
    else if (e.key === 'Tab') close();
  };
  document.addEventListener('keydown', keys, true); addEventListener('resize', gone);
  scrim.addEventListener('click', () => close());
  el.addEventListener('click', (e) => { const b = e.target.closest('button[data-pop]'); if (!b) return; close(false); run(b.dataset.pop); });
  place(); anchor.setAttribute?.('aria-expanded', 'true'); items()[0]?.focus({ preventScroll: true });
  open = { close };
  return el;
}
