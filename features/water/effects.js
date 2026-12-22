// Two things that touch the browser: the drinking animation (live wtAnimate: drops, more of them when the goal is reached) and the notification permission.
export function pour(w, reached) {
  if (w.anim === false || typeof document === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of document.querySelectorAll('.widget[data-type="water"]')) {
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    for (let i = 0; i < (reached ? 16 : 6); i++) {
      const d = document.createElement('i'); d.className = 'wdrop'; d.setAttribute('aria-hidden', 'true'); d.style.left = r.left + r.width * (0.1 + Math.random() * 0.8) + 'px'; d.style.top = r.top + 8 + 'px'; document.body.append(d);
      d.animate([{ opacity: 0.9, transform: 'translateY(0)' }, { opacity: 0, transform: `translateY(${40 + Math.random() * 60}px)` }], { duration: 600 + Math.random() * 350, delay: i * 60, easing: 'ease-in', fill: 'backwards' }).onfinish = () => d.remove();
    }
  }
}
// 'granted' | 'denied' | 'none' (no way to notify here): asked only through the notifier port (h.notifier('water').requestPermission)
export async function askNotify(port) {
  if (!port || !port.requestPermission) return 'none';
  try { return await port.requestPermission(); } catch { return 'denied'; }
}
