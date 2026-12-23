// "#<app>?open=<act>": a link from Settings (Make it yours, Data) into a screen of an app, run once the app's page has its widget. The act is the
// app's own (the same data-act its menu row has), pressed inside its widget, so the app opens it exactly as from its own menu.
let done = '';
export function runOpen(root, router, name) {
  const cur = router.current(), act = cur && cur.params && cur.params.open, key = name + '|' + act + '|' + location.hash;
  if (!act || done === key) return;
  done = key;
  const w = root.querySelector(`.widget[data-id="landing-${CSS.escape(name)}"]`); if (!w) return;
  const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.act = act;
  (w.querySelector('.widget-body') || w).append(b); b.click(); b.remove();
  try { history.replaceState(history.state, '', '#' + encodeURIComponent(name)); } catch { /* the address keeps the param */ }
}
