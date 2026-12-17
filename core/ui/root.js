// The page has two roots: #app-root (the screen) and #overlay-root (sheets, dialogs, toast). Overlays go in the second,
// so the first can be made inert while a sheet is open (focus stays inside the sheet).
export function overlayRoot() {
  let r = document.getElementById('overlay-root');
  if (!r) { r = document.createElement('div'); r.id = 'overlay-root'; document.body.append(r); }
  return r;
}
export const appRoot = () => document.getElementById('app-root');
