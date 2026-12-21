// Shell size classes and widget-grid columns (architecture 6.6, design-system/layout.md).
// The shell sets data-size on the root from its own width; the grid picks its columns from the grid's width.
export const BREAKPOINTS = { medium: 600, expanded: 1024, large: 1440 };

export function sizeClass(width) {
  const w = Number(width);
  if (!(w >= 0)) return 'compact';
  if (w >= BREAKPOINTS.large) return 'large';
  if (w >= BREAKPOINTS.expanded) return 'expanded';
  if (w >= BREAKPOINTS.medium) return 'medium';
  return 'compact';
}

// 4 under 640, 8 from 640, 12 from 1100: a cell is never smaller than about 75 px
export function gridColumns(width) {
  const w = Number(width);
  if (w >= 1100) return 12;
  if (w >= 640) return 8;
  return 4;
}

// Keeps <html data-size> in step with the window (the shell's own width in a real door). Returns a stop function.
export function watchSize(root = document.documentElement, view = window) {
  const set = (w) => { const s = sizeClass(w || root.clientWidth || view.innerWidth); if (root.dataset.size !== s) root.dataset.size = s; };
  set(view.innerWidth);      // the first call reads no layout (clientWidth would force style and layout of the whole page inside the boot's task: a 40 ms+ long task on a phone); the observer's calls below do
  const again = () => set();
  const ro = new view.ResizeObserver(again); ro.observe(root);
  return () => ro.disconnect();
}
