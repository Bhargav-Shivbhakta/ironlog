// Diet's barcode by camera (rating 2026-12-23, Diet gap 2): the live camera inside Scan a barcode's frame, read on the device (BarcodeDetector, else ZXing),
// the same reader Grocery uses (features/grocery/camera.js, loaded only when Scan opens). A number read fills the field and looks it up at once;
// every camera problem is a plain line and typing the number always works. sync() is called after each draw; stop() when the sheet goes.
export function createScanCam({ load = () => import('../grocery/camera.js'), onCode, onState = () => {} } = {}) {
  let stop = null, video = null, starting = false, last = '';
  async function sync(root, want) {
    const box = want && root && root.querySelector('.dw-finder');
    if (!box) return halt();
    if (video) { if (!box.contains(video)) box.prepend(video); return; }        // a redraw: the same stream moves into the new frame
    if (starting) return; starting = true;
    try {
      const cam = await load(); video = document.createElement('video'); video.className = 'dw-cam'; video.setAttribute('playsinline', ''); video.muted = true; video.setAttribute('aria-hidden', 'true');
      const b = root.querySelector('.dw-finder'); if (!b) { video = null; return; } b.prepend(video);
      stop = cam.startScan(video, (code) => { const c = String(code || '').replace(/\D/g, ''); if (!c || c === last) return; last = c; onCode(c); }, (st) => onState(st, cam.CAM_MESSAGES[st] || ''));
    } catch { onState('unsupported', 'This browser cannot read barcodes. Type the number instead.'); } finally { starting = false; }
  }
  function halt() { if (stop) try { stop(); } catch { /* gone */ } stop = null; if (video) video.remove(); video = null; last = ''; }
  return { sync, stop: halt, get on() { return !!stop; } };
}
