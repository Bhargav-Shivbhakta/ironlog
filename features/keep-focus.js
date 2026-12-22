// Keyboard and screen reader users keep their place (A6). A redraw replaces the control that had focus: call keepFocus(scope) BEFORE the redraw and the
// function it returns AFTER it. focusOn(scope, act) puts focus on a control by its data-act (or the nearest stand-in) when focus has fallen to the page.
const lost = () => !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
const usable = (scope) => [...scope.querySelectorAll('[data-act]:not([disabled])')].filter((x) => x.getClientRects().length && x.matches('button,a,input,select,textarea,label,[tabindex]'));
export function focusOn(scope, act, index = 0) {
  if (!scope || !scope.isConnected || !lost()) return false;
  const all = usable(scope), kind = act && act.split('|')[0];
  const el = all.find((x) => x.dataset.act === act) || all.find((x) => x.dataset.act.split('|')[0] === kind) || all[Math.max(0, Math.min(index, all.length - 1))];
  if (el) { el.focus({ preventScroll: true }); return true; }
  if (!scope.hasAttribute('tabindex')) scope.setAttribute('tabindex', '-1'); scope.focus({ preventScroll: true }); return true;
}
export function keepFocus(scope) {
  const a = document.activeElement; if (!scope || !a || !scope.contains(a)) return () => {};
  const act = a.dataset.act, id = a.id, index = usable(scope).indexOf(a);
  return () => { const same = id && scope.querySelector('#' + CSS.escape(id)); if (same && lost()) same.focus({ preventScroll: true }); else focusOn(scope, act, index); };
}
