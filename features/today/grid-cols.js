// Width the widget grid will have before it exists (the window minus the rail or sidebar, the open right panel and the gutters), so
// the first draw already knows 4, 8 or 12 columns; Today checks it against the real grid afterwards. Columns come from the kit's gridColumns.
export function estimateGridWidth(vw, { panelOn = false } = {}) {
  const side = vw >= 1024 ? 272 : vw >= 600 ? 96 : 0, panel = vw >= 1024 && panelOn ? 372 + 20 : 0;
  return Math.max(0, vw - side - panel - 40);
}
