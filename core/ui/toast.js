// Toast (components-surfaces.md): one at a time, bottom centre, 4 s (7 s when it has an action), pauses while hovered / focused / touched,
// optional Undo. Placement above the bottom bar and clear of an open sheet is CSS (kit/glue.css) driven by
// <html data-sheet> and --sheet-offset, which sheet.js sets.
import { createTimer, TOAST_MS, TOAST_PLAIN_MS } from './toast-timer.js';
import { icon } from './icon.js';
import { overlayRoot } from './root.js';

let layer = null, current = null;

function getLayer() {
  if (layer && layer.isConnected) return layer;
  layer = document.createElement('div'); layer.className = 'toast-layer'; layer.setAttribute('aria-live', 'polite');
  overlayRoot().append(layer);
  return layer;
}

export function dismissToast() { if (current) current.end(); }

// toast({message, kind: 'ok' | 'error', action: {label: 'Undo', run}}) -> {dismiss}
export function toast({ message, kind = 'ok', action = null, duration }) {
  dismissToast();
  const el = document.createElement('div');
  el.className = 'toast' + (kind === 'error' ? ' toast--error' : '');
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  const txt = document.createElement('span'); txt.textContent = message;
  el.innerHTML = icon(kind === 'error' ? 'circle-alert' : 'circle-check', 'icon--s'); el.append(txt);
  const end = () => { timer.cancel(); el.remove(); if (current && current.el === el) current = null; };
  if (action) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-action'; b.dataset.act = 'undo'; b.textContent = action.label || 'Undo';
    b.addEventListener('click', () => { end(); action.run && action.run(); });
    el.append(b);
  }
  const timer = createTimer({ onExpire: end, duration: duration || (action ? TOAST_MS : TOAST_PLAIN_MS), setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: i => clearTimeout(i) });
  const hold = who => () => timer.pause(who), free = who => () => timer.resume(who);
  el.addEventListener('pointerenter', hold('pointer')); el.addEventListener('pointerleave', free('pointer'));
  el.addEventListener('focusin', hold('focus')); el.addEventListener('focusout', free('focus'));
  el.addEventListener('pointerdown', hold('press')); el.addEventListener('pointerup', free('press')); el.addEventListener('pointercancel', free('press'));
  getLayer().replaceChildren(el);
  timer.start();
  current = { el, end };
  return { dismiss: end };
}
