// Products: the one catalogue (GRO-130 to GRO-133): list by category, add or edit a product (name, store, price, package size as sold,
// serving unit, nutrition per serving), delete a product with Undo. Loaded with the other sheets, on the first tap.
import { ic, esc, money2, btn, note, list, sec, blockBtn, fmtN } from './html.js';
import { CATEGORIES, MACRO_KEYS, hasMacros } from '../../engines/grocery/catalogue.js';
import { PURCHASE_UNITS, baseKindOf, round } from '../../engines/grocery/units.js';

const catName = (k) => (CATEGORIES.find((c) => c[0] === k) || [k, k])[1];
export function productRows(m, X) {
  const cat = X.pcat || 'all', rows = m.D.products.filter((p) => cat === 'all' || (p.category || 'food') === cat).slice().sort((a, b) => a.name.localeCompare(b.name));
  return rows.length ? list(rows.map((p) => `<div class="row"><span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${esc(p.store)} · ${fmtN(round(p.purchaseQty || 1, 2)) || '1'} ${esc(p.purchaseUnit || 'unit')} per package · ${money2(p.price)}${hasMacros(p) ? '' : ' · No nutrition yet'}</span></span>${p.link ? `<a class="btn btn--s btn--plain" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(p.name)} in the shop">Shop</a>` : ''}${btn('g.prod|' + p.id, 'Edit', 'btn--plain', 'pencil')}</div>`))
    : note('No products in this category yet. Tap “Add product”.');
}
export function productsSheet(m, X) {
  const cat = X.pcat || 'all';
  return { t: 'Products', sub: 'Package sizes and nutrition live here', b: `<div class="hchips" role="group" aria-label="Category">${[['all', 'All'], ...CATEGORIES].map((c) => `<button type="button" class="chip" data-act="g.pcat|${c[0]}" aria-pressed="${cat === c[0]}">${esc(c[1])}</button>`).join('')}</div><div id="gp-list">${productRows(m, X)}</div>`,
    f: blockBtn('g.prod|new', 'Add product', 'btn--primary', 'plus') };
}
const field = (id, label, val, extra = '') => `<label class="field"><span class="field-label">${label}</span><input class="input" id="${id}" value="${esc(val)}" ${extra} aria-label="${label}"></label>`;
export function productSheet(m, X) {
  const isNew = !X.pid || X.pid === 'new', cur = isNew ? null : m.D.products.find((p) => p.id === X.pid);
  if (!isNew && !cur) return { t: 'Product', b: note('This product is gone.') };
  const p = cur || { name: '', store: '', price: 0, note: '', link: '', category: X.pcat && X.pcat !== 'all' ? X.pcat : 'food', purchaseUnit: 'g', purchaseQty: 1, servingUnit: '', servingSize: 1, macros: {} }, bk = baseKindOf(p.purchaseUnit);
  const selbox = (id, opts, v, label) => `<div class="selwrap"><select class="input" id="${id}" aria-label="${label}">${opts.map((o) => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>`;
  return { t: isNew ? 'New product' : 'Edit product', sub: isNew ? '' : p.name,
    b: `<div class="fgrid">${field('pf-name', 'Product name', p.name)}${field('pf-store', 'Store', p.store)}${field('pf-price', 'Default price', (+p.price || 0).toFixed(2), 'inputmode="decimal"')}${field('pf-note', 'Package note', p.note || '')}` +
      `<label class="field"><span class="field-label">Category</span>${selbox('pf-cat', CATEGORIES, p.category || 'food', 'Category')}</label>${field('pf-link', 'Product link', p.link || '', 'inputmode="url"')}</div>` +
      sec('Package size, exactly as sold', `<div class="fgrid"><label class="field"><span class="field-label">Unit as sold</span>${selbox('pf-unit', PURCHASE_UNITS.map((u) => [u, u]), p.purchaseUnit || 'g', 'Unit as sold')}</label>${field('pf-qty', 'Quantity as sold', p.purchaseQty || 1, 'inputmode="decimal"')}</div>`) +
      sec('How you log it in Diet', `<div class="fgrid">${field('pf-sunit', 'Serving unit (as logged in Diet)', p.servingUnit || '', 'placeholder="scoop, piece, cup"')}<label class="field"><span class="field-label" id="pf-ssl">1 serving = ? ${bk}</span><input class="input" id="pf-ssize" value="${esc(p.servingSize || 1)}" inputmode="decimal" aria-label="Size of one serving"></label></div>`) +
      sec('Nutrition per 1 serving', `<div class="fgrid">${MACRO_KEYS.map((k) => `<label class="field"><span class="field-label">${esc(k[1])} (${esc(k[2])})</span><input class="input" data-macro="${esc(k[0])}" value="${esc((p.macros && p.macros[k[0]]) || 0)}" inputmode="decimal" aria-label="${esc(k[1])}"></label>`).join('')}</div>`, hasMacros(p) || isNew ? '' : 'No nutrition yet') +
      (isNew ? '' : `<div class="inline-actions">${btn('g.proddel|' + p.id, 'Delete product', 'btn--dangerplain', 'trash')}</div>`),
    f: blockBtn('g.prodsave|' + (isNew ? 'new' : p.id), 'Save product', 'btn--primary') };
}
