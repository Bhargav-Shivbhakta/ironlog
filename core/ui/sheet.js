// Sheet (components-surfaces.md): phone slide-up (bottom, 8 px inset, detents medium / large, drag the grabber) and
// laptop side sheet (420 px, right, inset 8). Role dialog, focus in and back to the opener, Escape / scrim / Close close
// the top sheet first, "Discard changes?" when dirty. sheet.js tells the CSS where the sheet is so the toast stays clear.
import { icon } from './icon.js';
import { overlayRoot, appRoot } from './root.js';
import { sizeClass } from './size.js';
import { confirmDialog } from './dialog.js';
import { escapeHTML } from '../widgets/frame.js';

const stack = [];
let uid = 0, keysBound = false;
const FOCUSABLE = 'button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const mode = () => (sizeClass(window.innerWidth) === 'compact' ? 'bottom' : 'side');

function sync() {
  const root = document.documentElement, top = stack[stack.length - 1];
  const app = appRoot(); if (app) app.inert = stack.length > 0;
  stack.forEach((s, i) => { s.scrim.inert = i < stack.length - 1; s.el.inert = i < stack.length - 1; });
  // the offset is set on #overlay-root (where the toast lives), not on <html>: a custom property changed on the root restyles the whole page (60-80 ms at 4x CPU)
  const ov = overlayRoot();
  if (!top) { delete root.dataset.sheet; ov.style.removeProperty('--sheet-offset'); return; }
  root.dataset.sheet = top.mode;
  ov.style.setProperty('--sheet-offset', top.mode === 'bottom' ? top.el.offsetHeight + 8 + 'px' : '0px');
}

// Back closes the top sheet and stays on the page (A4). While any sheet is open there is ONE extra history entry, with the same address, for Back to take.
// Closing a sheet NEVER calls history.back(): a back still on its way cancels a page change made just after the close. The extra entry is left in place
// (`idle` = its address) and stepped over when the person next presses Back; the next sheet uses it again.
let idle = '', popBound = false;
const onGuard = () => !!globalThis.history?.state?.hubSheet;
function guard() {
  const h = globalThis.history; if (!h?.pushState || !window.addEventListener) return;
  if (!popBound) { popBound = true; window.addEventListener('popstate', onPop); }
  idle = ''; if (!onGuard()) h.pushState({ ...(h.state || {}), hubSheet: true }, '');
}
function onPop() {
  const was = idle; idle = '';
  const top = stack[stack.length - 1];
  if (!top) { if (onGuard() || (was && location.href === was)) history.back(); return; }   // onto or off a left-over entry: take the step the person meant
  if (onGuard()) return;
  if (document.querySelector('dialog[open]')) { guard(); return; }  // a question is on top: it is answered first
  top.close().then(() => { if (stack.length) guard(); });           // another sheet under it, or the person kept what they typed
}

export function closeTopSheet() { const t = stack[stack.length - 1]; return t ? t.close() : Promise.resolve(false); }
const BIG_BODY = 8000;
export const sheetCount = () => stack.length;

function bindKeys() {
  if (keysBound) return; keysBound = true;
  document.addEventListener('keydown', e => {
    const top = stack[stack.length - 1]; if (!top || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { e.preventDefault(); top.close(); }
    else if (e.key === 'Tab') {
      const f = [...top.el.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === top.el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', () => stack.forEach(s => { const m = mode(); if (m !== s.mode) { s.mode = m; s.el.className = s.cls(); s.drag(); } sync(); }));
}

// openSheet({title, body, footer, detent, dirty, onClose, initialFocus}) -> {el, close, body}; body and footer: HTML string or Node
// The laptop Settings window draws each section's own sheet inside its pane: the next openSheet() goes into `el` (no scrim, no second window).
let inline = null;
export const hostNextSheet = (el, onClose) => { inline = el ? { el, onClose } : null; };

export function openSheet({ title, body = '', footer = '', detent = 'medium', dirty = null, onClose = null, initialFocus = null }) {
  bindKeys();
  if (inline) {
    const h = inline; inline = null;
    const box = document.createElement('div'); box.className = 'sheet-inline';
    box.innerHTML = `<h2>${escapeHTML(title)}</h2><div class="sheet-body"></div>${footer ? '<div class="sheet-foot"></div>' : ''}`;
    const fill = (host, v) => host && (typeof v === 'string' ? (host.innerHTML = v) : host.replaceChildren(v));
    fill(box.querySelector('.sheet-body'), body); fill(box.querySelector('.sheet-foot'), footer); h.el.replaceChildren(box);
    return { el: box, body: box.querySelector('.sheet-body'), ready: Promise.resolve(), close: async () => { h.onClose?.(); onClose?.(); return true; } };
  }
  const opener = document.activeElement, id = 'sheet-title-' + ++uid;
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const el = document.createElement('div');
  const s = { el, scrim, mode: mode(), detent, cls: () => `sheet sheet--${s.mode}`, drag() { el.querySelector('.sheet-grab').hidden = s.mode !== 'bottom'; } };
  el.className = s.cls(); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', id); el.dataset.detent = detent;
  el.innerHTML = `<div class="sheet-grab" aria-hidden="true"></div><div class="sheet-head"><h3 id="${id}" tabindex="-1">${escapeHTML(title)}</h3>` +
    `<button type="button" class="icon-btn" data-act="sheet.close" aria-label="Close">${icon('x')}</button></div><div class="sheet-body"></div>${footer ? '<div class="sheet-foot"></div>' : ''}`;
  const put = (host, v) => host && (typeof v === 'string' ? (host.innerHTML = v) : host.replaceChildren(v));
  // A big body (a long list, a form with many rows) is parsed and inserted in its own task AFTER the sheet is on screen, so opening is never one long task
  // (S rule: no task over 50 ms). The sheet shows a busy body until then; `ready` resolves when the body is in. Small bodies are put in at once, as before.
  const bodyHost = el.querySelector('.sheet-body'), later = typeof body === 'string' && body.length > BIG_BODY;
  if (later) { bodyHost.setAttribute('aria-busy', 'true'); bodyHost.innerHTML = '<div class="wstate wsk" aria-hidden="true"><i></i><i></i><i></i></div>'; } else put(bodyHost, body);
  put(el.querySelector('.sheet-foot'), footer);
  s.drag();

  let closing = false;
  s.close = async (force = false) => {
    if (closing) return false;
    if (!force && dirty && dirty()) {
      const ok = await confirmDialog({ title: 'Discard changes?', body: 'What you typed here will be lost.', confirm: 'Discard', danger: true });
      if (!ok) return false;
    }
    closing = true;
    const i = stack.indexOf(s); if (i >= 0) stack.splice(i, 1);
    if (!stack.length && onGuard()) idle = location.href;
    el.classList.add('is-leaving');
    const done = () => { el.remove(); scrim.remove(); sync(); if (opener && opener.isConnected && !stack.length) opener.focus(); else if (stack.length) stack[stack.length - 1].el.querySelector('h3').focus(); onClose && onClose(); };
    sync();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else { el.addEventListener('animationend', done, { once: true }); setTimeout(done, 400); }
    return true;
  };
  el.addEventListener('click', e => { if (e.target.closest('[data-act="sheet.close"]')) s.close(); });
  scrim.addEventListener('click', () => s.close());
  grabber(s);

  // the frame goes in first; measuring it (sync reads layout) and watching its size happen in the next frame, so opening is two short tasks, not one
  const host = overlayRoot(); host.append(scrim, el); stack.push(s); guard();
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null; requestAnimationFrame(() => { if (!el.isConnected) return; sync(); ro && ro.observe(el); });
  const focusIn = () => { const f = initialFocus && el.querySelector(initialFocus); (f || el.querySelector('h3')).focus({ preventScroll: true }); };
  focusIn();
  const ready = later ? new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))).then(() => { if (!el.isConnected) return; bodyHost.removeAttribute('aria-busy'); put(bodyHost, body); if (initialFocus) focusIn(); }) : Promise.resolve();
  return { el, close: s.close, body: bodyHost, ready };
}

// drag the grabber or the head: down closes (or steps medium -> closed), up opens to large; a tap on the grabber toggles
function grabber(s) {
  let y0 = null, dy = 0, t0 = 0, onGrab = false;
  const zone = e => s.mode === 'bottom' && e.target.closest('.sheet-grab,.sheet-head') && !e.target.closest('button');
  s.el.addEventListener('pointerdown', e => { if (!zone(e)) return; y0 = e.clientY; dy = 0; onGrab = !!e.target.closest('.sheet-grab'); t0 = Date.now(); s.el.setPointerCapture(e.pointerId); s.el.classList.add('is-dragging'); });
  s.el.addEventListener('pointermove', e => { if (y0 == null) return; dy = e.clientY - y0; s.el.style.transform = `translateY(${Math.max(0, dy)}px)`; });
  const end = () => {
    if (y0 == null) return; const v = dy / Math.max(1, Date.now() - t0); y0 = null;
    s.el.classList.remove('is-dragging'); s.el.style.transform = '';
    if (dy > 90 || v > 0.6) s.close(); else if (dy < -50) s.el.dataset.detent = 'large'; else if (onGrab && Math.abs(dy) < 6) s.el.dataset.detent = s.el.dataset.detent === 'large' ? 'medium' : 'large';
    sync();
  };
  s.el.addEventListener('pointerup', end); s.el.addEventListener('pointercancel', end);
}
// Redraws an open sheet's footer from a sheet builder's markup: makes the .sheet-foot when there is markup and none yet, removes it when
// there is none (C-1: copied as footer() in Calendar and To-Do until 2026-12-26). html is markup the builder has already made safe.
export function setSheetFoot(sheetEl, html) {
  let f = sheetEl.querySelector('.sheet-foot');
  if (html) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; sheetEl.append(f); } f.innerHTML = html; } else if (f) f.remove();
}
