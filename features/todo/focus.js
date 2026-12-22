// Where the keyboard was, kept across a redraw: a widget's controls are replaced when it redraws, so the control is found again by
// its action (data-act), or failing that by its kind and place (the row that was ticked away hands focus to the row that took its place).
const kind = (a) => a.split('|')[0];
const controls = (w, k) => [...w.querySelectorAll('[data-act]')].filter((x) => kind(x.dataset.act) === k);
export function focusKey(el) {
  const w = el && el.closest && el.closest('.widget[data-type="todo"],.widget[data-type="upnext"],.td-lap'); if (!w || !el.dataset || !el.dataset.act) return null;
  const act = el.dataset.act; return { type: w.classList.contains('td-lap') ? 'lap' : w.dataset.type, size: w.dataset.size, act, n: Math.max(0, controls(w, kind(act)).indexOf(el)) };
}
export function refocus(k) {
  if (!k) return false; const w = document.querySelector(k.type === 'lap' ? '.td-lap' : `.widget[data-type="${k.type}"][data-size="${k.size}"]`); if (!w) return false;
  const same = controls(w, kind(k.act));
  const el = same.find((x) => x.dataset.act === k.act) || same[Math.min(k.n, same.length - 1)] || w.querySelector('.widget-body button,.widget-body input,.body1 button');
  if (!el) return false; try { el.focus({ preventScroll: true }); } catch { return false; }
  return document.activeElement === el;
}
// after a sheet or page has closed the screen may still be redrawing: try for a moment, and stop as soon as the person has moved elsewhere
export function restore(k, tries = 40) {
  if (!k) return; const a = document.activeElement; if (a && a !== document.body && a.isConnected && !a.closest('.sheet.is-leaving')) return hold(k, a);
  if (refocus(k)) return hold(k, document.activeElement);
  if (tries > 0) setTimeout(() => restore(k, tries - 1), 50);
}
// a late redraw (the full widget replacing its first paint) can take away the control that has just got the keyboard back: give it to the new one
function hold(k, el, checks = 8) {
  if (checks) setTimeout(() => { if (el.isConnected) hold(k, el, checks - 1); else if (document.activeElement === document.body) restore(k, 10); }, 150);
}
