// A tiny PDF writer, no library: text pages (export a note or a list) and image pages (scan to PDF from JPEG photos). Pure: returns a Uint8Array.
const enc = new TextEncoder();
const latin = (s) => String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[•▪◦]/g, '*').replace(/[☐]/g, '[ ]').replace(/[☑✔✓]/g, '[x]').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const pdfText = (s) => latin(s).replace(/([\\()])/g, '\\$1');
function build(objs) {                                                    // objs: array of strings or {head, bytes}; numbering is the array position + 1
  const parts = []; let len = 0; const push = (u8) => { parts.push(u8); len += u8.length; }; const offs = [];
  push(enc.encode('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'));
  objs.forEach((o, i) => { offs.push(len); push(enc.encode(`${i + 1} 0 obj\n`)); if (typeof o === 'string') push(enc.encode(o)); else { push(enc.encode(o.head)); push(o.bytes); push(enc.encode('\nendstream')); } push(enc.encode('\nendobj\n')); });
  const xr = len; push(enc.encode(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`));
  const out = new Uint8Array(len); let p = 0; for (const u of parts) { out.set(u, p); p += u.length; } return out;
}
// wrap a line to a width in characters (Helvetica 11 pt is about 95 characters on A4 with 50 pt margins)
export function wrap(text, n = 92) { const out = []; for (const raw of String(text).split(/\r?\n/)) { let line = raw; if (!line.trim()) { out.push(''); continue; } const ind = /^\s*/.exec(line)[0]; while (line.length > n) { let k = line.lastIndexOf(' ', n); if (k <= ind.length) k = n; out.push(line.slice(0, k)); line = ind + line.slice(k).trimStart(); } out.push(line); } return out; }
// {title, lines:[string]} -> pdf bytes; pages of 52 lines
export function textPdf({ title = '', lines = [] }) {
  const all = [...(title ? [{ big: true, t: title }, { t: '' }] : []), ...lines.flatMap((l) => wrap(l).map((t) => ({ t })))], per = 52, pages = []; for (let i = 0; i < all.length; i += per) pages.push(all.slice(i, i + per)); if (!pages.length) pages.push([{ t: '' }]);
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  pages.forEach((pg, i) => {
    const body = 'BT\n' + pg.map((l, k) => `/${l.big ? 'F2 16' : 'F1 11'} Tf 1 0 0 1 50 ${790 - k * 15} Tm (${pdfText(l.t)}) Tj\n`).join('') + 'ET', s = enc.encode(body);
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${body}\nendstream`);
  });
  return build(objs);
}
// pages: [{jpeg: Uint8Array, w, h}] -> a PDF with one photo per page, scaled to fit A4
export function imagesPdf(pages) {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${pages.length} >>`];
  pages.forEach((p, i) => {
    const s = Math.min(515 / p.w, 760 / p.h), w = Math.round(p.w * s), h = Math.round(p.h * s), x = Math.round((595 - w) / 2), y = Math.round((842 - h) / 2), body = `q ${w} 0 0 ${h} ${x} ${y} cm /Im Do Q`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${4 + i * 3} 0 R >> >> /Contents ${5 + i * 3} 0 R >>`, { head: `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`, bytes: p.jpeg }, `<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
  });
  return build(objs);
}
export const pdfInfo = (u8) => { const s = new TextDecoder('latin1').decode(u8); return { header: s.startsWith('%PDF-1.4'), pages: (s.match(/\/Type \/Page /g) || []).length, eof: s.trimEnd().endsWith('%%EOF') }; };
