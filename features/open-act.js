// "#<app>?open=<act>": a link from Settings (Make it yours, Data) into a screen of an app, run once the app's page has its widget. The act is the
// app's own (the same data-act its menu row has), pressed inside its widget, so the app opens it exactly as from its own menu.
let done = '';
export function runOpen(root, router, name) {
  const cur = router.current(), act = cur && cur.params && cur.params.open, key = name + '|' + act + '|' + location.hash;
  if (!act || done === key) return;
  done = key;
  // the landing widget, or an app whose door is its own page (Budget on a phone, CEO 2026-12-23): the act is pressed inside that page;
  // the page may still be drawing, so look again for a few frames
  const find = () => root.querySelector(`.widget[data-id="landing-${CSS.escape(name)}"] .widget-body, .widget[data-id="landing-${CSS.escape(name)}"], .door-screen[data-app="${CSS.escape(name)}"]`);
  const press = (w) => { const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.act = act; w.append(b); b.click(); b.remove(); };
  let n = 0; const go = () => { const w = find(); if (w) return press(w); if (++n < 30 && typeof requestAnimationFrame === 'function') requestAnimationFrame(go); };
  go();
  try { history.replaceState(history.state, '', '#' + encodeURIComponent(name)); } catch { /* the address keeps the param */ }
}
