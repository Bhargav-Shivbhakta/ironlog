// Small SVG charts for the Training insights and the merged volume chart (drawn like design/analytics-mockup.html: advice first, numbers here).
// Fixed logical width W, scaled by the page (width:100%), so the same drawing fits a phone sheet and the laptop side sheet.
import { esc } from './html.js';
const W = 340, F = (n) => Math.round(n * 10) / 10, FS = 12.5, TRN = 'var(--app-training-graphic)', FILL = 'var(--fill-training,var(--app-training-graphic))';
const tx = (x, y, s, c, a) => `<text class="${c}" x="${F(x)}" y="${F(y)}"${a ? ` text-anchor="${a}"` : ''}>${esc(s)}</text>`;
const svg = (h, label, body) => `<svg viewBox="0 0 ${W} ${F(h)}" width="100%" role="img" aria-label="${esc(label)}">${body}</svg>`;

// vertical bars, oldest first. values: [{label, v, dashed?}], ref: dashed average line, unit: 'k'
export function bars(values, { label, ref = null, max = null, fmt = (v) => v + 'k', mark = null } = {}) {
  const l = 34, r = 8, t = FS + 14, ph = 120, b = t + ph, n = values.length, slot = (W - l - r) / n, bw = Math.min(30, slot * 0.6), top = max || Math.max(1, ...values.map((x) => x.v), ref || 0) * 1.15, Y = (v) => b - ph * v / top;
  let s = [0, top / 2, top].map((v) => `<line class="gl" x1="${l}" x2="${W - r}" y1="${F(Y(v))}" y2="${F(Y(v))}"/>${tx(l - 6, Y(v) + 4, fmt(Math.round(v * 10) / 10), 'ax', 'end')}`).join('');
  values.forEach((x, i) => { const cx = l + slot * (i + 0.5);
    s += `<rect x="${F(cx - bw / 2)}" y="${F(Y(x.v))}" width="${F(bw)}" height="${F(Math.max(0, b - Y(x.v)))}" rx="4" style="fill:${FILL}"><title>${esc(x.label + ': ' + fmt(x.v))}</title></rect>${tx(cx, b + FS + 6, x.label, 'ax', 'middle')}`;
    if (mark === i) s += `<rect x="${F(cx - bw / 2)}" y="${F(Y(x.pace))}" width="${F(bw)}" height="${F(b - Y(x.pace))}" rx="4" fill="none" stroke="${TRN}" stroke-width="2" stroke-dasharray="4 3"/>`; });
  if (ref != null) s += `<line class="ref" x1="${l}" x2="${W - r}" y1="${F(Y(ref))}" y2="${F(Y(ref))}"/>`;
  return svg(b + FS + 16, label, s);
}
// horizontal bars: rows [{label, v, text}], optional band [from,to] in the same unit
export function hbars(rows, { label, max, band = null } = {}) {
  const rh = 30, l = 78, r = 70, top = band ? FS + 14 : 6, pw = W - l - r, H = top + rows.length * rh + 6, mx = max || Math.max(1, ...rows.map((x) => x.v)) * 1.1; let s = '';
  if (band) { const x0 = l + pw * band[0] / mx, x1 = l + pw * band[1] / mx; s += `<rect x="${F(x0)}" y="${top - 2}" width="${F(x1 - x0)}" height="${rows.length * rh}" rx="4" fill="var(--color-fill)"/>${tx(l, FS + 2, 'Usual range', 'ax', 'start')}`; }
  rows.forEach((x, i) => { const y = top + i * rh, wd = pw * x.v / mx;
    s += `<text class="ax" style="fill:var(--color-ink)" x="${l - 8}" y="${F(y + rh / 2 + 4)}" text-anchor="end">${esc(x.label)}</text><rect x="${l}" y="${F(y + 6)}" width="${F(Math.max(2, wd))}" height="${rh - 12}" rx="4" style="fill:${FILL}"><title>${esc(x.label + ': ' + x.text)}</title></rect>${tx(l + wd + 6, y + rh / 2 + 4, x.text, 'lb')}`; });
  return svg(H, label, s);
}
// one line with dots, oldest first; points [{label, v}]
export function spark(points, { label, unit = 'kg', end = 'Now' } = {}) {
  const l = 6, r = 8, t = FS + 14, ph = 44, b = t + ph, lo = Math.min(...points.map((p) => p.v)), hi = Math.max(...points.map((p) => p.v)), span = Math.max(1, hi - lo), n = points.length;
  const X = (i) => l + 4 + (W - l - r - 8) * (n < 2 ? 0 : i / (n - 1)), Y = (v) => b - ph * (v - lo) / span;
  let s = `<polyline class="ln" style="stroke:${TRN}" points="${points.map((p, i) => X(i) + ',' + F(Y(p.v))).join(' ')}"/>` + points.map((p, i) => `<circle cx="${F(X(i))}" cy="${F(Y(p.v))}" r="${i === n - 1 ? 5 : 3}" style="fill:${TRN}"><title>${esc(p.label + ': ' + p.v + ' ' + unit)}</title></circle>`).join('');
  s += tx(X(0), Y(points[0].v) - 10, points[0].v + ' ' + unit, 'lb', 'start') + tx(X(n - 1), Y(points[n - 1].v) - 12, points[n - 1].v + ' ' + unit, 'lb', 'end') + tx(X(0), b + FS + 8, points[0].label, 'ax', 'start') + tx(X(n - 1), b + FS + 8, end, 'ax', 'end');
  return svg(b + FS + 16, label, s);
}
// planned sessions as dots: states 'd' done, 'm' missed, 't' to come
export function pips(states, { label } = {}) {
  const n = states.length, sp = (W - 8) / n, r = Math.min(8, sp / 2.2); let s = '';
  states.split('').forEach((c, i) => { const cx = F(4 + sp * (i + 0.5)), cy = r + 4;
    s += c === 'd' ? `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${TRN}"><title>Done</title></circle>`
      : c === 'm' ? `<circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="none" stroke="var(--color-ink-2)" stroke-width="2"><title>Missed</title></circle><path d="M${F(cx - r * 0.45)} ${cy}h${F(r * 0.9)}" stroke="var(--color-ink-2)" stroke-width="2" stroke-linecap="round"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="none" stroke="var(--color-ink-2)" stroke-width="2" stroke-dasharray="3 2.5"><title>To come</title></circle>`; });
  return svg(r * 2 + 10, label, s);
}
