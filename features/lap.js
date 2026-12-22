// The shared style of the Water and Skin laptop pages (features/lap.css), added when a page is first opened.
export function lapCss(doc = document) {
  if (doc.querySelector('link[data-lap]')) return;
  const rel = 'features/lap.css', win = doc.defaultView, l = doc.createElement('link'); l.rel = 'stylesheet'; l.dataset.lap = '';
  l.href = new URL((win.__assets && win.__assets[rel]) || rel, new URL('../', import.meta.url)).href; doc.head.append(l);
}
