// The small pieces the Training laptop pages are drawn with (design/laptop-pages-b.html, training-*): grouped lists, rows, segmented controls, chips and the
// three charts. Same markup as the drawing; styles in training-lap.css. Every control carries the app's own data-act; page-only controls carry data-tl.
import { icon } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
export { esc };

export const ic = (n, cls = '') => icon(n, 'ic' + (cls ? ' ' + cls : ''));
const at = (act) => (act ? (/^tp?\./.test(act) ? ` data-act="${act}"` : ` data-tl="${act}"`) : '');
// a button: kind sec | pri | pl (plain), size '' | l | xl
export const btn = (act, label, kind = 'sec', i = '', x = '', attr = '') => `<button type="button" class="btn ${kind} ${x}"${at(act)}${attr}>${i ? ic(i) : ''}${label}</button>`;
export const ib = (act, i, label, x = '', attr = '') => `<button type="button" class="ibtn ${x}"${at(act)} aria-label="${esc(label)}"${attr}>${ic(i)}</button>`;
// a segmented control; items [[act, label, on]]
export const seg = (items, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(([a, l, on]) => `<button type="button"${at(a)} aria-pressed="${!!on}" class="${on ? 'on' : ''}">${l}</button>`).join('')}</div>`;
export const chip = (l, x = '', i = '') => `<span class="chip ${x}">${i ? ic(i) : ''}${l}</span>`;
export const chips = (items, label) => `<div class="chips" role="group" aria-label="${esc(label)}">${items.map(([a, l, on]) => `<button type="button" class="chip ${on ? 'on' : ''}"${at(a)} aria-pressed="${!!on}">${l}</button>`).join('')}</div>`;
export const tile = (i, x = '') => `<span class="tile c-training ${x}">${ic(i)}</span>`;
export const tk = (act, on, label) => `<button type="button" class="tk ${on ? 'on' : ''}"${at(act)} aria-pressed="${!!on}" aria-label="${esc(label)}">${ic('check')}</button>`;
export const bar = (pct) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
// a grouped-list row: {act?, lead?, icon?, t, s?, v?, trail?, cv?, x?, label?}; a row with act is a button
export function gr(o) {
  const tag = o.act ? 'button' : 'div', a = o.act ? ` type="button"${at(o.act)}${o.label ? ` aria-label="${esc(o.label)}"` : ''}${o.cur ? ' aria-current="true"' : ''}` : '';
  return `<${tag} class="gr ${o.x || ''}"${a}>${o.lead || ''}${o.icon ? ic(o.icon) : ''}<div class="tx"><b>${o.t}</b>${o.s ? `<span>${o.s}</span>` : ''}</div>${o.v != null ? `<span class="v">${o.v}</span>` : ''}${o.trail || ''}${o.cv ? ic('chevron-right', 'cv') : ''}</${tag}>`;
}
export const gl = (rows, x = '') => `<div class="gl ${x}">${rows.join('')}</div>`;
export const gh2 = (t, st = '') => `<div class="gh2"${st ? ` style="${st}"` : ''}>${t}</div>`;
export const st = (t, m = '', right = '') => `<div class="st">${t}${m ? ` <span class="m">${m}</span>` : ''}${right}</div>`;
export function ring(pct, size = 120, w = 12) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="tr" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${w}"/><circle class="fg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
// bar chart: vals, {w, h, labels, hi (index drawn strong), lo (i) => lighter bar, label}
export function bars(vals, o = {}) {
  const W = o.w || 620, H = o.h || 180, pad = 26, n = vals.length || 1, mx = (Math.max(1, ...vals)) * 1.1, gap = W / n, bw = gap * 0.62;
  let s = `<svg class="ch" viewBox="0 0 ${W} ${H + pad}" role="img" aria-label="${esc(o.label || 'Chart')}">`;
  vals.forEach((v, i) => { const h = Math.max(2, (v / mx) * H), x = i * gap + (gap - bw) / 2;
    s += `<rect class="b ${o.lo && o.lo(i, v) ? 'lo' : ''}" x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(5, bw / 3).toFixed(1)}"/>`;
    if (o.labels && o.labels[i]) s += `<text x="${i === n - 1 ? W : i === 0 ? 0 : (x + bw / 2).toFixed(1)}" y="${H + 20}" text-anchor="${i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'}"${o.hi === i ? ' style="fill:var(--ink);font-weight:600"' : ''}>${esc(o.labels[i])}</text>`; });
  return s + '</svg>';
}
// line chart: vals, {w, h, min, max, grid, gfmt, labels, area, label}
export function lineCh(vals, o = {}) {
  const W = o.w || 620, H = o.h || 180, n = vals.length;
  if (n < 2) return '';
  let mn = o.min != null ? o.min : Math.min(...vals), mx = o.max != null ? o.max : Math.max(...vals); if (mx === mn) { mx += 1; mn -= 1; }
  const X = (i) => (i / (n - 1)) * W, Y = (v) => H - ((v - mn) / (mx - mn)) * H;
  let s = `<svg class="ch" style="margin-top:14px" viewBox="0 0 ${W} ${H + 28}" role="img" aria-label="${esc(o.label || 'Chart')}">`;
  for (const g of o.grid || []) s += `<line class="gl1" x1="0" x2="${W}" y1="${Y(g).toFixed(1)}" y2="${Y(g).toFixed(1)}"/><text x="0" y="${(Y(g) - 6).toFixed(1)}">${esc(o.gfmt ? o.gfmt(g) : g)}</text>`;
  const pts = vals.map((v, i) => [X(i).toFixed(1), Y(v).toFixed(1)]);
  if (o.area) s += `<path class="ar" d="M0,${H} L${pts.map((p) => p.join(',')).join(' L')} L${W},${H} Z"/>`;
  s += `<polyline class="ln" points="${pts.map((p) => p.join(',')).join(' ')}"/><circle class="dt w" cx="${pts[n - 1][0]}" cy="${pts[n - 1][1]}" r="5"/>`;
  (o.labels || []).forEach((l, i, a) => { s += `<text x="${a.length > 1 ? ((i / (a.length - 1)) * W).toFixed(1) : 0}" y="${H + 22}" text-anchor="${i === 0 ? 'start' : i === a.length - 1 ? 'end' : 'middle'}">${esc(l)}</text>`; });
  return s + '</svg>';
}
export function spark(vals, w = 120, h = 32) {
  if (vals.length < 2) return `<span style="width:${w}px;display:inline-block"></span>`;
  const mn = Math.min(...vals), mx = Math.max(...vals), p = vals.map((v, i) => `${((i / (vals.length - 1)) * w).toFixed(1)},${(h - ((v - mn) / (mx - mn || 1)) * (h - 4) - 2).toFixed(1)}`).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="ch" style="width:${w}px" aria-hidden="true"><polyline class="ln" points="${p}"/></svg>`;
}
export const empty = (i, h, p, acts, more = '') => `<div class="empty"><span class="tile xl c-training">${ic(i)}</span><h2>${h}</h2><p>${p}</p><div class="acts">${acts}</div>${more}</div>`;
// numbers and dates as the app shows them
export const num = (v) => (Math.round(v * 100) / 100).toLocaleString('en-US');
export const fmtN = (v) => Math.round(v).toLocaleString('en-US');
