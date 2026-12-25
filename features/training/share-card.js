// Share cards for Training: a picture of a finished workout, or of a year in review, drawn on a canvas in Training's own colours (the kit tokens, read from the page
// so every look and theme draws its own) and handed to the phone's share sheet; where the browser cannot share a file, the picture is saved instead.
// Nothing leaves the device until the person picks where to send it.
import { n2 } from './model-view.js';

const fmtN = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const dlong = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

// what a finished workout's card says: m is the Training model (its state and its questions)
export function workoutCard(m) {
  const S = m.state, P = m.prs(), mins = Math.max(1, Math.round((S.dur || (S.startedAt ? (Date.now() - S.startedAt) / 1000 : 0)) / 60));
  const rows = m.live().filter((e) => e.sets.some((s) => s.d)).slice(0, 6).map((e) => { const d = e.sets.filter((s) => s.d), top = d.reduce((a, s) => (s.w > a.w || (s.w === a.w && s.r > a.r) ? s : a), d[0]);
    return [e.name, d.length + ' × ' + (top.w ? n2(top.w) + ' ' + e.unit + ' × ' : '') + top.r]; });
  return { title: S.planName, sub: dlong(S.date), stats: [[mins + ' min', 'Time'], [String(m.setsDone()[0]), 'Sets'], [fmtN(m.vol()), 'kg lifted'], [String(P.length), P.length === 1 ? 'New best' : 'New bests']], rows, file: 'workout-' + S.date + '.png' };
}
// what a year's card says: R from engines/training/year.js
export function yearCard(R) {
  const rows = R.top.map((x) => [x.name, x.sessions + ' sessions']);
  if (R.gain) rows.push(['Biggest gain: ' + R.gain.name, '+' + R.gain.pct + '%']);
  if (R.bestMonth) rows.push(['Best month: ' + R.bestMonth.name, R.bestMonth.workouts + ' workouts']);
  return { title: R.year + ' in training', sub: R.days + ' days trained · ' + R.exercises + ' exercises', stats: [[fmtN(R.workouts), 'Workouts'], [fmtN(R.sets), 'Sets'], [n2(Math.round(R.kg / 100) / 10), 'Tonnes lifted'], [String(R.weeksInRow), 'Weeks in a row']], rows, file: 'training-' + R.year + '.png' };
}

// the colours and fonts of the page (kit tokens), so the card matches the look and theme in use
export function tokens(doc = document) {
  const cs = getComputedStyle(doc.body || doc.documentElement), v = (k, d) => (cs.getPropertyValue(k) || '').trim() || d;
  return { bg: v('--color-surface', '#fff'), ink: v('--color-ink', '#111'), ink2: v('--color-ink-2', '#555'), line: v('--color-line', '#ddd'), accent: v('--app-training-button', v('--color-accent', '#2f6b1f')), onAccent: v('--app-training-on-button', '#fff'), fill: v('--color-fill', '#f2f2f2'), sans: v('--font-sans', 'system-ui, sans-serif'), display: v('--font-display', v('--font-sans', 'system-ui, sans-serif')) };
}
// draws card C on a 1080 x 1350 canvas (a 4:5 picture, the size photo apps show whole); ctx: the canvas's 2D context; T: tokens()
export function drawCard(ctx, C, T, W = 1080, H = 1350) {
  const pad = 88, fit = (t, max, font) => { ctx.font = font; let s = String(t); while (s.length > 1 && ctx.measureText(s).width > max) s = s.slice(0, -2) + '…'; return s; };
  ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = T.accent; ctx.fillRect(0, 0, W, 24);
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = T.accent; ctx.font = `600 40px ${T.sans}`; ctx.fillText('Training', pad, 136);
  ctx.fillStyle = T.ink; const tf = `700 84px ${T.display}`; ctx.fillText(fit(C.title, W - 2 * pad, tf), pad, 240);
  ctx.fillStyle = T.ink2; const sf = `500 40px ${T.sans}`; ctx.fillText(fit(C.sub, W - 2 * pad, sf), pad, 304);
  const cw = (W - 2 * pad - 24) / 2, ch = 200;
  C.stats.slice(0, 4).forEach(([v, l], i) => { const x = pad + (i % 2) * (cw + 24), y = 360 + Math.floor(i / 2) * (ch + 24);
    ctx.fillStyle = T.fill; roundRect(ctx, x, y, cw, ch, 32); ctx.fill();
    ctx.fillStyle = T.ink; ctx.fillText(fit(v, cw - 64, `700 80px ${T.display}`), x + 32, y + 112); ctx.fillStyle = T.ink2; ctx.fillText(fit(l, cw - 64, `500 36px ${T.sans}`), x + 32, y + 168); });
  let y = 360 + 2 * (ch + 24) + 40;
  for (const [a, b] of C.rows.slice(0, 6)) {
    if (y + 64 > H - 160) break;          // each row stays clear of the footer
    ctx.fillStyle = T.line; ctx.fillRect(pad, y, W - 2 * pad, 2); y += 64;
    ctx.font = `600 40px ${T.sans}`; const bw = ctx.measureText(b).width; ctx.fillStyle = T.ink2; ctx.fillText(b, W - pad - bw, y);
    ctx.fillStyle = T.ink; ctx.fillText(fit(a, W - 2 * pad - bw - 32, `600 40px ${T.sans}`), pad, y); y += 28;
  }
  ctx.fillStyle = T.ink2; ctx.font = `500 32px ${T.sans}`; ctx.fillText('Wrenna', pad, H - 72);
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// draw C and share it (or save it where sharing a file is not offered); returns 'shared' | 'saved' | 'cancelled'
export async function shareCard(C, { doc = document, nav = navigator } = {}) {
  const cv = doc.createElement('canvas'); cv.width = 1080; cv.height = 1350; drawCard(cv.getContext('2d'), C, tokens(doc));
  const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png')), file = typeof File === 'function' ? new File([blob], C.file, { type: 'image/png' }) : null;
  if (file && nav.canShare && nav.canShare({ files: [file] })) {
    try { await nav.share({ files: [file], title: C.title }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  }
  const a = doc.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = C.file; doc.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}
