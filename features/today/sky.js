// The Daylight look's sky (design/today-mockup.html Field / skyDef / SKY): a canvas of slow-moving colour behind white type, one palette per
// light of the day (morning, day, evening, night) or the open app's own colour. paintSkies(root) draws every canvas[data-sky] inside root.
export const SKY={"morning":{"stops":[[0,"#0E3A3C"],[0.28,"#1D5A57"],[0.5,"#3F7F73"],[0.76,"#A9BE9C"],[1,"#EAD6A6"]],"glows":[["#F2CF86",0.95,0.34,0.42,0.36],["#6FB5A4",0.05,0.6,0.45,0.25]]},"day":{"stops":[[0,"#0A4583"],[0.28,"#1667B0"],[0.5,"#3D8CD0"],[0.76,"#A6D0EE"],[1,"#E6F1F8"]],"glows":[["#FFFFFF",0.9,0.22,0.32,0.18],["#5FC0F0",0.08,0.6,0.45,0.3]]},"evening":{"stops":[[0,"#2A1233"],[0.28,"#4A1E45"],[0.52,"#7A3550"],[0.78,"#C46A5C"],[1,"#E9A273"]],"glows":[["#F08A5A",0.95,0.36,0.42,0.34],["#5A3A8A",0.05,0.18,0.5,0.35]]},"night":{"stops":[[0,"#03060D"],[0.35,"#08122B"],[0.7,"#0F1F45"],[1,"#182C5A"]],"glows":[["#8FA8E8",0.86,0.12,0.24,0.26],["#1F3C80",0.15,0.8,0.5,0.3]]},"app":{"stops":[[0,"#3E0D1E"],[0.4,"#6E1A30"],[0.75,"#A23447"],[1,"#C9566A"]],"glows":[["#FF7A72",0.9,0.3,0.55,0.35],["#7A2A5A",0.05,0.7,0.55,0.35]]}}; /* from tokens.json look.daylight.sky */
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const mixHex = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = [16, 8, 0].map((s) => { const x = A >> s & 255, y = B >> s & 255; return Math.round(x + (y - x) * t); }); return '#' + c.map((v) => ('0' + v.toString(16)).slice(-2)).join(''); };
export function skyDef(key) {
  if (key.startsWith('app:')) {
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--app-' + key.slice(4) + '-ink').trim() || '#1F62D6';
    return { stops: [[0, mixHex(ink, '#000000', .7)], [.4, mixHex(ink, '#000000', .45)], [.75, ink], [1, mixHex(ink, '#FFFFFF', .25)]], glows: [[mixHex(ink, '#FFFFFF', .5), .9, .3, .55, .35], [mixHex(ink, '#000000', .3), .05, .7, .55, .35]] };
  }
  return SKY[key] || SKY.morning;
}
function paint(ctx, p, W, H, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H), sway = Math.sin(t * .07) * .015;
  p.stops.forEach((st, i) => g.addColorStop(Math.min(1, Math.max(0, st[0] + (i > 0 && i < p.stops.length - 1 ? sway : 0))), st[1]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  p.glows.forEach((gl, i) => {
    const x = (gl[1] + Math.sin(t * .05 + i * 2.1) * .04) * W, y = (gl[2] + Math.cos(t * .04 + i * 1.3) * .03) * H, r = (gl[3] + Math.sin(t * .06 + i) * .03) * Math.max(W, H), rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, hexA(gl[0], gl[4])); rg.addColorStop(.6, hexA(gl[0], gl[4] * .35)); rg.addColorStop(1, hexA(gl[0], 0)); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  });
}
let noise = null, running = new Set(), loop = 0, last = 0;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function tick(now) {
  if (now - last > 40) { last = now; for (const f of [...running]) { if (!f.cv.isConnected) running.delete(f); else if (f.visible) f.draw(now); } }
  loop = running.size ? requestAnimationFrame(tick) : 0;
}
export function paintSkies(root) {
  const grain = () => { if (!noise) { const n = document.createElement('canvas'); n.width = n.height = 140; const c = n.getContext('2d'), im = c.createImageData(140, 140); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 60; } c.putImageData(im, 0, 0); noise = n.toDataURL(); } root.querySelectorAll('.sky .noise').forEach((e) => { e.style.backgroundImage = `url(${noise})`; }); };
  if (noise) grain(); else setTimeout(grain, 0);       // the first grain is ~30 ms on a slow phone: its own task (no task over 50 ms)
  root.querySelectorAll('canvas[data-sky]').forEach((cv) => {
    const ctx = cv.getContext('2d'), cur = skyDef(cv.dataset.sky), r = cv.getBoundingClientRect(), W = Math.max(60, Math.round(r.width / 3)), H = Math.max(60, Math.round(r.height / 3));
    cv.width = W; cv.height = H;
    const f = { cv, visible: true, draw: (now) => paint(ctx, cur, W, H, 7.3 + now / 1000) };
    f.draw(performance.now());
    if (!reduced()) { running.add(f); if ('IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => { f.visible = e.isIntersecting; })).observe(cv); if (!loop) loop = requestAnimationFrame(tick); }
  });
}
