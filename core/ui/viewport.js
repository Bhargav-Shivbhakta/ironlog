// The window's width class without a layout (LAUNCH A10, 2026-12-23). window.innerWidth makes the browser finish style and layout first when either
// is pending, so a read right after the shell draws became one long task on every door (app-entry's wide(): 30-38 ms of forced layout inside the
// first draw). A media query answers from the viewport alone, and it is the same test the CSS breakpoints use.
const mq = new Map();
const query = (q) => { let m = mq.get(q); if (!m && typeof globalThis.matchMedia === 'function') { m = globalThis.matchMedia(q); mq.set(q, m); } return m; };
export const atLeast = (px) => { const m = query(`(min-width: ${px}px)`); return m ? m.matches : (globalThis.innerWidth || 0) >= px; };
export const isWide = () => atLeast(701);          // the laptop layout (phone <= 700 px)
// the person asked for less motion (system setting); false where there is no matchMedia (C-1: three copies in features/today until 2026-12-26)
export const reducedMotion = () => { const m = query('(prefers-reduced-motion: reduce)'); return m ? m.matches : false; };
