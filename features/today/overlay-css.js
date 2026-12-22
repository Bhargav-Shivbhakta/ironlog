// The stylesheet of Today's laptop overlays (menus, side panel, Settings window, dialog shapes), loaded with the first of them.
export function overlayCss() {
  if (document.querySelector('link[data-td-ov]')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.tdOv = '1'; l.href = new URL('./today-overlays.css', import.meta.url).href; document.head.append(l);
}
