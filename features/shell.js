// Laptop shell tools (HUB-008…014): the brand collapses the sidebar (double click reloads), Ctrl K goes to Search, Ctrl Shift N opens Add,
// full screen and close, a live clock that opens Clock, and the weather card. chrome.js draws the controls; this file, loaded once, runs them.
// Also the weather line on Today when another screen changes it.
import { clockWords } from './chrome.js';
const KEY = 'hub.side';
const win = typeof window !== 'undefined' ? window : null;
const read = () => { try { return win.localStorage.getItem(KEY) === 'rail'; } catch { return false; } };
const write = (on) => { try { win.localStorage.setItem(KEY, on ? 'rail' : 'full'); } catch { /* this visit only */ } };

export function setSide(rail) {
  const de = win.document.documentElement; if (rail) de.dataset.side = 'rail'; else delete de.dataset.side;
  win.document.querySelectorAll('[data-shell="brand"]').forEach((b) => b.setAttribute('aria-expanded', String(!rail)));
  write(rail);
}

function install() {
  const doc = win.document, sheetOpen = () => !!doc.querySelector('.sheet:not(.is-leaving), dialog[open]');
  if (read()) doc.documentElement.dataset.side = 'rail';
  const say = async (message) => { const [{ toast }, { placeToast }] = await Promise.all([import('../core/ui/toast.js'), import('./toast-place.js')]); toast({ message }); placeToast(); };
  let brandTimer = 0;
  doc.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-shell]'); if (!el) return;
    const k = el.dataset.shell;
    if (k === 'brand') {          // one click collapses or opens; a second one soon after reloads instead
      if (brandTimer) { clearTimeout(brandTimer); brandTimer = 0; win.location.reload(); return; }
      brandTimer = setTimeout(() => { brandTimer = 0; setSide(doc.documentElement.dataset.side !== 'rail'); }, 280);
    } else if (k === 'full') {
      const p = doc.fullscreenElement ? doc.exitFullscreen() : doc.documentElement.requestFullscreen?.();
      if (!p) say('This browser has no full screen.'); else p.catch(() => say('Full screen was not allowed.'));
    } else if (k === 'close') {
      win.close(); setTimeout(() => { if (!win.closed) say('The browser keeps this tab open. Close it with its own close button or Ctrl W.'); }, 250);
    }
  });
  doc.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'k' && !e.shiftKey) {
      e.preventDefault(); if (sheetOpen()) return;
      const focus = () => { const i = doc.getElementById('search-q'); if (i) { i.focus(); i.select(); } return !!i; };
      if (focus()) return;
      doc.querySelector('.nav-side [data-act="nav|search"]')?.click();
      let n = 0; const wait = () => { if (!focus() && ++n < 100) setTimeout(wait, 20); }; wait();
    } else if (k === 'n' && e.shiftKey) {
      e.preventDefault(); if (!sheetOpen()) doc.querySelector('.side-add')?.click();
    }
  });
  setInterval(() => {
    if (doc.hidden) return;
    const c = doc.querySelector('.side-clock'); if (!c) return;
    const w = clockWords(); c.querySelector('b').textContent = w.time; c.querySelector('small').textContent = w.date;
  }, 1000);
  // the laptop sidebar's weather card is drawn on every screen
  const root = doc.getElementById('app-root'); if (!root) return;
  let queued = false;
  const card = () => {
    if (queued) return; queued = true;
    setTimeout(() => {
      queued = false;
      const card = root.querySelector('.side-wx');
      if (card && !card.childElementCount && win.innerWidth >= 1024) import('./today/weather.js').then((w) => w.watch(root)).catch(() => {});
    }, 200);
  };
  new win.MutationObserver(card).observe(root, { childList: true }); card();       // once now too: this file loads after the first screen
}
if (win && win.document) install();
