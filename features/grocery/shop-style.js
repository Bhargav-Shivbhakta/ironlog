// The stylesheet of shopping mode, capture and send (shop.css), loaded the first time one of them is drawn: nothing on the first screen.
export function useStyle() {
  if (typeof document === 'undefined') return;
  const rel = 'features/grocery/shop.css', built = typeof window !== 'undefined' && window.__assets && window.__assets[rel];
  const url = built ? new URL(built, new URL('../../', import.meta.url)).href : new URL('./shop.css', import.meta.url).href;
  if (document.querySelector(`link[href="${url}"]`)) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.append(l);
}
