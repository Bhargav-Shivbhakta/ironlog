// A6 (keyboard): a redraw that replaces the focused control must not drop focus to the top of the page. Watches the Clock, Pledge and Chores parts and, when the
// focused control is gone, puts focus on the same action, else on what the app says follows it (Done -> Undo), else on the control now in that place.
const PARTS = '.widget[data-type="clock"],.widget[data-type^="pledge"],.widget[data-type="chores"],.sheet[data-app="clock"],.sheet[data-app="pledge"],.sheet[data-app="chores"],.c-page,.pc-shell,.lp';
const CONTROLS = 'button,a[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';
const NEXT = [[/^c\.done\|(.*)$/, 'c.back|$1'], [/^c\.back\|(.*)$/, 'c.done|$1']];
const keyOf = (el) => ['act', 'appTab', 'appWhy', 'in', 'lp', 'lpsel', 'lpshow', 'lpwho'].map((k) => (el.dataset[k] != null ? k + ':' + el.dataset[k] : '')).join('') || (el.id ? 'id:' + el.id : '');
const boxOf = (b) => (b.matches('.widget') ? `.widget[data-id="${b.dataset.id}"]` : b.matches('.pc-shell') ? '.pc-shell' : b.matches('.c-page') ? '.c-page' : b.matches('.lp') ? '.lp' : `.sheet[data-app="${b.dataset.app}"]`);
const usable = (e) => !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';

export function installKeepFocus(doc = typeof document === 'undefined' ? null : document) {
  if (!doc || !doc.body || doc.body.dataset.keepFocus) return;
  doc.body.dataset.keepFocus = '1';
  let trail = [], queued = false;       // the last controls focused, newest first (a closed sheet falls back to the one before it)
  doc.addEventListener('focusin', (e) => {
    const el = e.target, box = el.closest && el.closest(PARTS);
    if (!box) { if (!el.closest('.toast-layer,.cm-menu,.menu,dialog')) trail = []; return; }
    const list = [...box.querySelectorAll(CONTROLS)];
    trail = [{ el, box: boxOf(box), key: keyOf(el), i: list.indexOf(el) }, ...trail.filter((t) => t.el !== el)].slice(0, 4);
  }, true);
  // a tap or click elsewhere is the person leaving: forget. A redraw, or a screen that is moved while it redraws, is not
  doc.addEventListener('pointerdown', (e) => { if (!(e.target.closest && e.target.closest(PARTS))) trail = []; }, true);
  const lost = () => trail[0] && (!doc.activeElement || doc.activeElement === doc.body);
  const restore = () => {
    queued = false; if (!lost()) return;
    for (const t of trail) {
      const box = doc.querySelector(t.box); if (!box) continue;
      const list = [...box.querySelectorAll(CONTROLS)].filter(usable); if (!list.length) return;       // still drawing: try again on the next change
      const act = t.key.startsWith('act:') ? t.key.slice(4) : '', next = NEXT.find(([re]) => re.test(act));
      const find = (k) => list.find((x) => keyOf(x) === k);
      const to = (t.key && find(t.key)) || (next && find('act:' + act.replace(next[0], next[1]))) || list[Math.max(0, Math.min(t.i, list.length - 1))];
      to.focus({ preventScroll: true }); return;
    }
  };
  new doc.defaultView.MutationObserver(() => { if (!queued && lost()) { queued = true; doc.defaultView.requestAnimationFrame(() => doc.defaultView.requestAnimationFrame(restore));
    for (const ms of [250, 900]) doc.defaultView.setTimeout(restore, ms); } })      // a slow device can finish drawing after the last change seen here
    .observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden'] });
}
