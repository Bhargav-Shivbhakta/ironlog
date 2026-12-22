// Camera work for Skin, all on the device: the front camera behind a face guide, a small thumbnail for the photo grid, and the face crop (the only part of a photo
// that may be sent to AI). Every image made here is redrawn on a canvas, so it carries no location or camera data.
export const FACE_BOX = { x: 0.15, y: 0.08, w: 0.7, h: 0.76 };       // the guide's oval and the crop are the same box

export async function startFront(video, nav = navigator) {
  if (!nav.mediaDevices || !nav.mediaDevices.getUserMedia) throw new Error('nocamera');
  const stream = await nav.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1440 } }, audio: false });
  video.srcObject = stream; try { await video.play(); } catch { /* the person already tapped */ }
  return () => stream.getTracks().forEach((t) => t.stop());
}
const jpeg = (canvas, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', q));
function draw(src, sx, sy, sw, sh, max) {
  const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height); return c;
}
export const grab = (video) => jpeg(draw(video, 0, 0, video.videoWidth, video.videoHeight, 1600), 0.85);
const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());
async function cut(bytes, box, max, q) {
  const bmp = await createImageBitmap(new Blob([bytes]));
  try { return await bytesOf(await jpeg(draw(bmp, bmp.width * box.x, bmp.height * box.y, bmp.width * box.w, bmp.height * box.h, max), q)); } finally { if (bmp.close) bmp.close(); }
}
export const cropFace = (bytes) => cut(bytes, FACE_BOX, 768, 0.82);
export const thumbOf = (bytes) => cut(bytes, { x: 0, y: 0, w: 1, h: 1 }, 320, 0.7);
