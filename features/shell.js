// The navigation's behaviour (design/nav-mockup-v2.html, design/motion.md), loaded after the first screen; chrome.js draws the markup.
// Laptop: collapse to the icon rail (button, Ctrl \; double click reloads; saved), the rail's tooltips and peek, folding groups (saved), the gliding
// hover highlight with a soft light under the pointer, arrow keys between rows, the live clock and the weather line.
// Everywhere: Ctrl K Search, Ctrl Shift N the Add sheet, Ctrl , Settings, full screen and close (profile menu). Search and the profile menu
// load with their first use (features/search-view.js, features/nav-menu.js) with their stylesheet features/nav.css.
import { clockWords } from './chrome.js';
import * as prefs from './today/prefs-store.js';
import { atLeast } from '../core/ui/viewport.js';

const win = typeof window !== 'undefined' ? window : null;
const narrow = () => !atLeast(1024);                // media queries: innerWidth would force a layout (core/ui/viewport.js)
let ctx = null, wideByHand = false, cssP = null;
export const connect = (c) => { ctx = c; };
const de = () => win.document.documentElement;
export const wide = () => atLeast(701);

// the stylesheet of Search, the menus, tooltips and the Apps grid; resolves once it applies (no unstyled flash)
export function navCss() {
  if (cssP) return cssP;
  const rel = 'features/nav.css', href = new URL((win.__assets && win.__assets[rel]) || rel, new URL('../', import.meta.url)).href;
  return (cssP = new Promise((ok) => { const d = win.document; let l = [...d.querySelectorAll('link[rel=stylesheet]')].find((x) => x.href === href); if (l) return ok(); l = d.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = () => ok(); d.head.append(l); }));
}

// the rail: saved when chosen on a wide window; below 1024 px the rail is the default and opening it lasts for this visit only
const saved = () => prefs.get('side') === 'rail';
function show(rail) {
  if (rail) de().dataset.side = 'rail'; else delete de().dataset.side;
  win.document.querySelectorAll('[data-shell="brand"]').forEach((b) => { b.setAttribute('aria-expanded', String(!rail)); if (b.classList.contains('hn-fold-btn')) b.setAttribute('aria-label', 'Collapse sidebar'); });
  win.document.querySelector('.hn-side')?.classList.remove('is-peek'); hideTip();
}
export function setSide(rail) {
  if (narrow()) wideByHand = !rail; else prefs.set('side', rail ? 'rail' : 'full');
  show(rail);
}
const fit = () => show(narrow() ? !wideByHand : saved());

// ----- folding groups: the chevron turns, the rows fold; remembered on this device -----
function fold(name) {
  const b = [...win.document.querySelectorAll('.hn-gh')].find((x) => x.dataset.act === 'hn.fold|' + name); if (!b) return;
  const g = b.closest('.hn-grp'), on = !g.classList.contains('is-fold'); g.classList.toggle('is-fold', on); b.setAttribute('aria-expanded', String(!on));
  const list = prefs.getJSON('navFold', []).filter((x) => x !== name); if (on) list.push(name); prefs.setJSON('navFold', list);
}

// ----- the hover highlight: one rounded shape glides to the row under the pointer, a soft light follows the pointer inside it -----
let tipTimer = 0, peekTimer = 0, hl = null, at = null;
const ROWS = '.hn-row,.hn-gh,.hn-me,.hn-clock,.side-wx';
const railed = (side) => de().dataset.side === 'rail' && !side.classList.contains('is-peek');
function place(side, t) {
  hl = side.querySelector('.hn-hl'); if (!hl) return;
  const a = t.getBoundingClientRect(), b = side.getBoundingClientRect(), fresh = !hl.classList.contains('on');
  if (fresh) hl.style.transition = 'none';
  hl.style.transform = `translate(${a.left - b.left}px,${a.top - b.top}px)`; hl.style.width = a.width + 'px'; hl.style.height = a.height + 'px';
  if (fresh) { void hl.offsetWidth; hl.style.transition = ''; }
  hl.classList.add('on'); at = t;
}
const off = () => { if (hl) hl.classList.remove('on', 'press'); at = null; };
function hideTip() { clearTimeout(tipTimer); const t = win.document.querySelector('.hn-tip'); if (t) { t.classList.remove('on'); setTimeout(() => t.remove(), 160); } }
function showTip(el, now = false) {
  hideTip(); tipTimer = setTimeout(() => {
    const sh = win.document.getElementById('shell'); if (!sh || !el.isConnected) return;
    const a = el.getBoundingClientRect(), b = sh.getBoundingClientRect(), t = win.document.createElement('div');
    t.className = 'hn-tip'; t.setAttribute('aria-hidden', 'true'); t.textContent = (el.getAttribute('aria-label') || '').replace(/^Account: /, '');
    sh.append(t); t.style.insetInlineStart = (a.right - b.left + 10) + 'px'; t.style.top = (a.top - b.top + a.height / 2 - 14) + 'px'; void t.offsetWidth; t.classList.add('on');
  }, now ? 0 : 350);
}

export async function act(k, v, el) {
  if (k === 'hn.fold') return fold(v);
  if (k === 'hn.spot') { if (!wide()) return ctx.router.go('search'); await navCss(); return (await import('./search-view.js')).openSpot(ctx); }
  if (k === 'hn.me') { await navCss(); return (await import('./nav-menu.js')).openMe(ctx, el); }
  if (k === 'hn.help') { await navCss(); return (await import('./nav-menu.js')).openHelp(ctx); }
}
export async function searchPage(host) { if (!host) return; await navCss(); (await import('./search-view.js')).mountPage(host, ctx); }

function install() {
  const doc = win.document, sheetOpen = () => !!doc.querySelector('.sheet:not(.is-leaving), dialog[open]');
  fit(); let was = narrow(); win.addEventListener('resize', () => { const n = narrow(); if (n !== was) fit(); was = n; });
  const say = async (message) => { const [{ toast }, { placeToast }] = await Promise.all([import('../core/ui/toast.js'), import('./toast-place.js')]); toast({ message }); placeToast(); };
  let brandTimer = 0;
  doc.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-shell]'); if (!el) return;
    const k = el.dataset.shell;
    if (k === 'brand') {          // one click folds or opens the sidebar at once; a second one soon after puts it back and reloads (HUB-008)
      const was = de().dataset.side === 'rail';
      if (brandTimer) { clearTimeout(brandTimer); brandTimer = 0; setSide(!was); win.location.reload(); return; }
      setSide(!was); brandTimer = setTimeout(() => { brandTimer = 0; }, 300);
      const next = doc.querySelector(was ? '.hn-fold-btn' : '.hn-railx'); if (el.matches(':focus-visible') && next) setTimeout(() => next.focus({ preventScroll: true }), 0);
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
      const i = doc.getElementById('search-q'); if (i) { i.focus(); i.select(); return; }
      act('hn.spot');
    } else if (k === 'n' && e.shiftKey) { e.preventDefault(); if (!sheetOpen() && ctx) ctx.act('quick.open'); }
    else if (k === ',' && !e.shiftKey) { e.preventDefault(); if (!sheetOpen() && ctx) import('./settings/here.js').then((m) => ctx.router.go('settings', m.settingsHere(ctx.router))); }      // settings for where I am (Settings v2)
    else if (k === '\\' && wide()) { e.preventDefault(); setSide(de().dataset.side !== 'rail'); }
  });
  // arrow keys move between the sidebar's rows (Tab still walks every control)
  doc.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || !e.target.closest?.('.hn-side') || e.altKey || e.ctrlKey || e.metaKey) return;
    const side = e.target.closest('.hn-side'), all = [...side.querySelectorAll(ROWS + ',.hn-ib')].filter((x) => x.offsetParent && !x.closest('.is-fold>.hn-gb') && getComputedStyle(x).visibility !== 'hidden' && !(railed(side) && x.matches('.hn-gh')));
    const i = all.indexOf(e.target), j = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1);
    if (all[j]) { e.preventDefault(); all[j].focus(); }
  });
  // pointer feel (mouse and pen only: touch has no hover)
  doc.addEventListener('pointerover', (e) => {
    const side = e.target.closest?.('.hn-side'); if (!side || e.pointerType === 'touch') return;
    const t = e.target.closest(ROWS); if (t && !t.closest('.is-fold>.hn-gb')) place(side, t); else off();
    if (railed(side) && t && t.matches('.hn-row,.hn-me')) showTip(t); else hideTip();
    clearTimeout(peekTimer); if (railed(side) && !t && !e.target.closest('button,a')) peekTimer = setTimeout(() => { hideTip(); side.classList.add('is-peek'); }, 600);
  });
  doc.addEventListener('pointermove', (e) => { if (!at || !hl || e.pointerType === 'touch') return; const a = at.getBoundingClientRect(); hl.style.setProperty('--mx', (e.clientX - a.left) + 'px'); hl.style.setProperty('--my', (e.clientY - a.top) + 'px'); });
  doc.addEventListener('pointerout', (e) => { const side = e.target.closest?.('.hn-side'); if (!side || side.contains(e.relatedTarget)) return; off(); hideTip(); clearTimeout(peekTimer); side.classList.remove('is-peek'); });
  doc.addEventListener('pointerdown', (e) => { if (hl && at && e.target.closest?.('.hn-side') && e.target.closest(ROWS)) hl.classList.add('press'); });
  doc.addEventListener('pointerup', () => hl && hl.classList.remove('press'));
  doc.addEventListener('focusin', (e) => { const t = e.target.closest?.('.hn-row,.hn-me'), side = t && t.closest('.hn-side'); if (side && railed(side) && t.matches(':focus-visible')) showTip(t, true); });
  doc.addEventListener('focusout', (e) => { if (e.target.closest?.('.hn-side')) hideTip(); });
  // the live clock (HUB-012): minutes, in the person's locale; a new minute redraws only the two lines
  let shown = '';
  setInterval(() => {
    if (doc.hidden) return;
    const c = doc.querySelector('.hn-clock'); if (!c) return;
    const w = clockWords(), key = w.time + w.ap + w.date; if (key === shown && c.dataset.t === key) return; shown = key; c.dataset.t = key;
    c.querySelector('.hn-t').innerHTML = `${w.time}<small>${w.ap}</small>`; c.querySelector('.hn-d').textContent = w.date; c.setAttribute('aria-label', `${w.time} ${w.ap}, ${w.date}. Open Clock`);
  }, 1000);
  // the weather line in the sidebar, on every screen
  const root = doc.getElementById('app-root'); if (!root) return;
  let queued = false;
  const card = () => {
    if (queued) return; queued = true;
    setTimeout(() => {
      queued = false;
      const el = root.querySelector('.hn-side .side-wx');
      if (el && !el.childElementCount && wide()) import('./today/weather.js').then((m) => m.watch(root)).catch(() => {});
    }, 200);
  };
  new win.MutationObserver(card).observe(root, { childList: true }); card();       // once now too: this file loads after the first screen
  setTimeout(() => navCss(), 2500);           // ready before the first tooltip, Search or menu
}
if (win && win.document) install();
