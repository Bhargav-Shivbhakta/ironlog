// Recipe import: a pasted ingredient list, or a recipe shared by another person as a link. Pure; everything read here is untrusted input, so every
// value is cut to size and every number checked. Nothing is saved here: the screen shows what was read and the person confirms.
const T = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, max) => { const n = +v; return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.round(n * 1000) / 1000) : 0; };
const FRAC = { '½': 0.5, '¼': 0.25, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const UNIT = { g: 'g', gram: 'g', grams: 'g', kg: 'kg', ml: 'ml', l: 'l', litre: 'l', liter: 'l', litres: 'l', liters: 'l', cup: 'cup', cups: 'cup', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', oz: 'oz', ounce: 'oz', ounces: 'oz', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', scoop: 'scoop', scoops: 'scoop', piece: 'piece', pieces: 'piece', clove: 'piece', cloves: 'piece', slice: 'piece', slices: 'piece' };
const G = { g: 1, kg: 1000, oz: 28.35, lb: 453.6 }, ML = { ml: 1, l: 1000, cup: 240, tbsp: 15, tsp: 5 };
export function parseLine(line) {
  let s = T(line, 200).replace(/^[-*•▢☐]\s*/, '').replace(/^\d+[.)]\s+/, ''); if (!s) return null;
  s = s.replace(/(\d)?\s*([½¼¾⅓⅔⅛])/g, (a, d, f) => String((+d || 0) + FRAC[f])).replace(/(\d+)\s+(\d+)\/(\d+)/g, (a, w, x, y) => String(+w + x / y)).replace(/(\d+)\/(\d+)/g, (a, x, y) => String(x / y)).replace(/(\d),(\d)/g, '$1.$2');
  const m = /^(\d+(?:\.\d+)?)(?:\s*(?:-|to)\s*\d+(?:\.\d+)?)?\s*([a-zA-Z]+)?\.?\s*(.*)$/.exec(s);
  if (!m) return { qty: 0, unit: '', name: T(s, 80) };
  const unit = UNIT[String(m[2] || '').toLowerCase()], name = T((unit ? m[3] : (m[2] || '') + ' ' + m[3]).replace(/^of\s+/i, '').replace(/\([^)]*\)/g, '').split(',')[0], 80);
  return name ? { qty: +m[1], unit: unit || 'piece', name } : null;
}
export const parseText = (text) => String(text || '').slice(0, 6000).split(/\r?\n/).map(parseLine).filter(Boolean).slice(0, 40);
const words = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2).map((w) => w.replace(/(es|s)$/, ''));
export function matchFood(foods, name) {
  const w = words(name); if (!w.length) return null; let best = null, score = 0;
  for (const f of foods) { const fw = words(f.name); if (!fw.length) continue; const hit = fw.filter((x) => w.includes(x)).length, s = hit / Math.max(fw.length, 1) + hit / w.length; if (hit && s > score) { best = f; score = s; } }
  return score >= 1 ? best : null;
}
// the amount in the matched food's own unit, or null when it cannot be converted (the person sets it)
export function toFoodQty(line, food) {
  if (!line.qty) return null; const u = food.unit;
  if (u === 'g') return G[line.unit] ? line.qty * G[line.unit] : ML[line.unit] ? line.qty * ML[line.unit] * (food.density || 1) : food.pieceG ? line.qty * food.pieceG : null;
  if (u === 'ml') return ML[line.unit] ? line.qty * ML[line.unit] : G[line.unit] ? line.qty * G[line.unit] / (food.density || 1) : null;
  return line.unit === 'piece' || line.unit === u ? line.qty : food.pieceG && G[line.unit] ? line.qty * G[line.unit] / food.pieceG : null;
}
export function matchLines(foods, lines) {
  return lines.map((l) => { const f = matchFood(foods, l.name), q = f ? toFoodQty(l, f) : null; return { ...l, foodId: f ? f.id : null, food: f ? f.name : '', amount: q == null ? null : Math.round(q * 10) / 10, foodUnit: f ? f.unit : '' }; });
}
// ---------- share link ----------
const FOOD_NUMS = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'satFat', 'sodium'];
export const LINK_MARK = 'recipe=';
export function packRecipe(recipe, foods) {
  const items = (recipe.items || []).map((i) => { const f = foods.find((x) => x.id === i.foodId); if (!f) return null; const o = { n: f.name, u: f.unit, b: f.basis, q: i.qty, v: FOOD_NUMS.map((k) => +f[k] || 0) }; if (Array.isArray(f.allergens)) o.a = f.allergens; if (Array.isArray(f.mayContain)) o.c = f.mayContain; return o; }).filter(Boolean);
  const json = JSON.stringify({ n: recipe.name, s: recipe.servings || 1, m: T(recipe.method, 600), i: items });
  return btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpackRecipe(text) {
  const at = String(text || '').indexOf(LINK_MARK); if (at < 0) return null;
  try {
    const b = String(text).slice(at + LINK_MARK.length).split(/[&\s#]/)[0].replace(/-/g, '+').replace(/_/g, '/'); if (b.length > 20000) return null;
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0))));
    const list = (a) => (Array.isArray(a) ? a.slice(0, 16).map((x) => T(x, 20)).filter(Boolean) : undefined);
    const items = (Array.isArray(d.i) ? d.i : []).slice(0, 40).map((x) => {
      const name = T(x && x.n, 80); if (!name) return null; const food = { name, unit: ['g', 'ml', 'piece', 'serving', 'scoop', 'cup', 'tbsp', 'tsp', 'oz'].includes(x.u) ? x.u : 'g', basis: num(x.b, 1e5) || 100, source: 'recipe' };
      FOOD_NUMS.forEach((k, j) => { food[k] = num(Array.isArray(x.v) ? x.v[j] : 0, 1e5); });
      // a link never proves a food free of anything: only the warnings are kept, the rest stays "unknown"
      const may = [...new Set([...(list(x.a) || []), ...(list(x.c) || [])])]; if (may.length) food.mayContain = may;
      return { food, qty: num(x.q, 1e5) };
    }).filter((x) => x && x.qty > 0);
    const name = T(d.n, 80); return name && items.length ? { name, servings: Math.min(50, num(d.s, 50) || 1), method: T(d.m, 600), items } : null;
  } catch { return null; }
}

// ---------- a recipe handed over from another app (Grocery's Paprika import): name, servings and the ingredient lines, checked in Import a recipe ----------
export const PASTE_MARK = 'paste=';
const b64u = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const packPaste = (r) => b64u(JSON.stringify({ n: T(r.name, 80), s: T(r.servings, 20), i: (r.ingredients || []).slice(0, 40).map((x) => T(x, 200)) }));
export function unpackPaste(text) {
  const at = String(text || '').indexOf(PASTE_MARK); if (at < 0) return null;
  try { const b = String(text).slice(at + PASTE_MARK.length).split(/[&\s#]/)[0].replace(/-/g, '+').replace(/_/g, '/'); if (b.length > 20000) return null;
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)))); const lines = (Array.isArray(d.i) ? d.i : []).slice(0, 40).map((x) => T(x, 200)).filter(Boolean);
    return lines.length ? { name: T(d.n, 80), servings: Math.min(50, Math.max(1, parseInt(d.s, 10) || 1)), text: lines.join('\n') } : null; } catch { return null; }
}
