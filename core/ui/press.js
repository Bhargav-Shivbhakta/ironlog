// Tap feedback for the whole kit (S rule: pressed state within one frame, before any work). One passive listener on the document adds `.is-pressed`
// to the control under the finger on pointer down; the CSS (design/kit/controls.css) draws it. It is removed on pointer up (kept 90 ms so a quick tap is
// still painted once), on cancel (a scroll started) and when the page hides. Nothing here does work: a class toggle only.
const SEL = 'button,a[href],[role=button],[role=radio],[role=tab],[role=menuitem],[role=option],[data-act],summary,label[for],.row,.chip';
export function installPress(doc = document) {
  if (doc.__press) return doc.__press; let cur = null, timer = 0;
  const clear = () => { clearTimeout(timer); if (cur) { cur.classList.remove('is-pressed'); cur = null; } };
  const down = (e) => {
    if (e.button > 0 || !e.target || !e.target.closest) return;
    const t = e.target.closest(SEL); if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true' || t.closest('.edit .wgrid')) return;
    clear(); cur = t; t.classList.add('is-pressed');
  };
  const up = () => { clearTimeout(timer); timer = setTimeout(clear, 90); };
  const o = { capture: true, passive: true };
  doc.addEventListener('pointerdown', down, o); doc.addEventListener('pointerup', up, o); doc.addEventListener('pointercancel', clear, o); doc.addEventListener('visibilitychange', clear);
  return (doc.__press = { clear, destroy() { clear(); doc.removeEventListener('pointerdown', down, o); doc.removeEventListener('pointerup', up, o); doc.removeEventListener('pointercancel', clear, o); delete doc.__press; } });
}
