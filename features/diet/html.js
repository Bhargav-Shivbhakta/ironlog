// Small HTML helpers for the Diet widget and sheets (same shapes as the approved mockups design/widgets/diet.html and design/diet-setup.html).
export * from './html-core.js';
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
export const bigbtn = (act, label, cls, icn, aria) => `<button type="button" class="btn ${cls || 'btn--neutral'}" data-act="d.${act}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${icn ? ic(icn) : ''}${label}</button>`;
export function fmtQ(q) { const i = Math.floor(q), r = Math.round((q - i) * 100) / 100, fr = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[r]; if (!r) return String(i); return fr ? (i || '') + fr : String(Math.round(q * 100) / 100); }
// an amount in the food's own unit, said the way people say it ("2 pieces", "150 g")
export function amt(f, q) { if (!f) return String(q); const u = f.unit; if (u === 'g' || u === 'ml' || u === 'oz') return fmtQ(q) + ' ' + u; return fmtQ(q) + ' ' + (q === 1 ? u : u === 'piece' ? 'pieces' : u === 'serving' ? 'servings' : u + 's'); }
export const sheetHead = (c) => c.t;
