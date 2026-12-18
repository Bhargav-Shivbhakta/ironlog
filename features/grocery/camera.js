// The camera side of Scan and Receipt photo, all in the browser: barcode reading (BarcodeDetector, else ZXing loaded only when needed) and photo shrinking.
// Every failure is a named state with a plain message, and every one ends in "type it in": none of them can leave the sheet stuck.
export const CAM_MESSAGES = {
  insecure: 'The camera needs a secure page. Type the number instead.', nocamera: 'No camera found. Type the number instead.', denied: 'Camera is blocked. Allow it in your browser settings, or type the number.',
  unsupported: 'This browser cannot read barcodes. Type the number instead.', busy: 'The camera is in use by another app. Close it, or type the number.', ready: 'Point the camera at a barcode.',
};
// ZXing (Apache-2.0) is served from our own origin, pinned to one version and checked by its hash before it runs (review M7; RULES K-6): no CDN at run time.
export const ZXING = { file: 'vendor/zxing/zxing-library-0.21.3.min.js', integrity: 'sha384-BzBxP10ZE72aitqj5UMmUsbKFliP/DZqA8Wq+BNNhlIJDGoEd1tpkMYXOg9+n6sB' };
let zxingP = null;
export function loadZxing(win = window, doc = win.document) {
  if (win.ZXing && win.ZXing.BrowserMultiFormatReader) return Promise.resolve(win.ZXing);
  return zxingP || (zxingP = new Promise((ok, no) => {
    const built = win.__assets && win.__assets[ZXING.file], src = built ? new URL(built, new URL('../', import.meta.url)).href : new URL('../../' + ZXING.file, import.meta.url).href;     // built pages: chunks sit in assets/
    const s = doc.createElement('script'); s.src = src; s.integrity = ZXING.integrity; s.crossOrigin = 'anonymous'; s.async = true;
    s.onload = () => (win.ZXing && win.ZXing.BrowserMultiFormatReader ? ok(win.ZXing) : no(new Error('zxing missing')));
    s.onerror = () => { zxingP = null; no(new Error('zxing failed')); }; doc.head.append(s);
  }));
}
export function startScan(video, onCode, onState = () => {}, env = {}) {
  const nav = env.navigator || (typeof navigator !== 'undefined' ? navigator : {}), win = env.window || (typeof window !== 'undefined' ? window : {});
  let stream = null, stopped = false, timer = null, zx = null;
  const stop = () => { stopped = true; clearTimeout(timer); if (zx) try { zx.reset(); } catch { /* gone */ } if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; };
  (async () => {
    if (win.isSecureContext === false) return onState('insecure');
    if (!nav.mediaDevices || !nav.mediaDevices.getUserMedia) return onState('nocamera');
    try { stream = await nav.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
    catch (e) { return onState(e && e.name === 'NotAllowedError' ? 'denied' : e && e.name === 'NotReadableError' ? 'busy' : 'nocamera'); }
    if (stopped) return stop(); video.srcObject = stream; try { await video.play(); } catch { /* autoplay rules: the user already tapped */ } onState('ready');
    if (win.BarcodeDetector) {
      const det = new win.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      const tick = async () => { if (stopped) return; try { const r = await det.detect(video); if (r && r[0] && r[0].rawValue) { onCode(r[0].rawValue); return; } } catch { /* a bad frame */ } timer = setTimeout(tick, 250); };
      tick();
    } else {
      try { const Z = await (env.loadZxing || loadZxing)(win); zx = new Z.BrowserMultiFormatReader(); zx.decodeFromVideoElement(video, (res) => { if (res && !stopped) onCode(res.getText()); }); }
      catch { stop(); onState('unsupported'); }
    }
  })();
  return stop;
}
// A receipt photo, shrunk on the device: longest side 1600 px, JPEG, quality stepped down until it is 1.4 MB or less (the server takes 1.5 MB).
export async function shrinkImage(file, { maxSide = 1600, maxBytes = 1.4 * 1024 * 1024 } = {}) {
  const bmp = await createImageBitmap(file), k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  for (const q of [0.8, 0.7, 0.6, 0.5, 0.4]) { const url = c.toDataURL('image/jpeg', q), b64 = url.slice(url.indexOf(',') + 1); if (b64.length * 0.75 <= maxBytes) return { mime: 'image/jpeg', base64: b64, w, h }; }
  const url = c.toDataURL('image/jpeg', 0.3); return { mime: 'image/jpeg', base64: url.slice(url.indexOf(',') + 1), w, h };
}
export const speechCtor = (win = window) => win.SpeechRecognition || win.webkitSpeechRecognition || null;
