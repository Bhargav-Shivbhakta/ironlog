// Toast placement above whatever sits at the bottom of the screen (tab bar, phone edit bar, page dots), from the mockup's toastPos().
// With a sheet open the kit's CSS keeps it clear of the sheet, so this only handles the bars. Call after a toast shows and after a render.
export function placeToast() {
  const layer = document.querySelector('.toast-layer'); if (!layer) return;
  if (!layer.firstElementChild || document.documentElement.dataset.sheet) { layer.style.removeProperty('bottom'); return; }
  const tops = [...document.querySelectorAll('.tabbar-wrap, [data-tabbar], .tp-ind')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => r.top);
  if (!tops.length) { layer.style.removeProperty('bottom'); return; }
  layer.style.bottom = Math.round(window.innerHeight - Math.min(...tops) + 8) + 'px';
}
