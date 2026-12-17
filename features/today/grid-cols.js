// Grid columns by the grid's own width: 4 under 640, 8 from 640, 12 from 1100 (the approved Today mockup, today.md decision 1).
// The kit's core/ui/size.js still steps at 700; when the kit changes, this file goes away and callers use gridColumns.
export const gridCols = (w) => (w >= 1100 ? 12 : w >= 640 ? 8 : 4);
// Width the grid will have before it exists: the window minus the rail or sidebar, the open right panel and the gutters.
export function estimateGridWidth(vw, { panelOn = false } = {}) {
  const side = vw >= 1024 ? 272 : vw >= 600 ? 96 : 0, panel = vw >= 1024 && panelOn ? 372 + 20 : 0;
  return Math.max(0, vw - side - panel - 40);
}
