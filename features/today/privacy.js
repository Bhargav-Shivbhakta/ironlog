// Hide private details (D-17): money and body weight are blanked on every screen, for eyes and screen readers. The text itself is
// replaced, not blurred; switching it off redraws from the records.
import { scrub, PRIVATE } from './day-model.js';
import { set } from './prefs-store.js';

const ATTRS = ['aria-label', 'title', 'value', 'placeholder'];
const hit = (t) => { PRIVATE.lastIndex = 0; return PRIVATE.test(t); };
function clean(node) {
  if (node.nodeType === 3) { if (hit(node.data)) node.data = scrub(node.data); return; }
  if (node.nodeType !== 1) return;
  for (const a of ATTRS) { const v = node.getAttribute(a); if (v && hit(v)) node.setAttribute(a, scrub(v)); }
  if ((node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') && hit(node.value)) node.value = scrub(node.value);
  // the money and body widgets show nothing at all
  if (node.matches('.widget[data-type="budget"] .widget-body, .day-card[data-card="health"] .day-stats')) { if (node.textContent !== 'Hidden') node.textContent = 'Hidden'; return; }
  for (const c of [...node.childNodes]) clean(c);
}
let mo = null;
export function setHidden(doc, on) {
  mo?.disconnect(); mo = null;
  doc.documentElement.toggleAttribute('data-private', !!on);
  if (!on) return;
  const inside = (n) => (n.nodeType === 3 ? n.parentElement : n)?.closest('.widget[data-type="budget"] .widget-body');
  mo = new doc.defaultView.MutationObserver((list) => { for (const m of list) { const w = inside(m.target); if (w) clean(w); else if (m.type === 'childList') m.addedNodes.forEach(clean); else clean(m.target); } });
  clean(doc.body);
  mo.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export async function toggle(on, { render, notify }) {
  const to = async (x) => { set('hidePrivate', x ? '1' : null); setHidden(document, x); await render(); };
  await to(on); notify(on ? 'Private details hidden' : 'Private details showing');
}
