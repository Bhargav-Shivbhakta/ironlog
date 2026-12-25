// Bring a list or recipes over from another app (rating 2026-12-23, Grocery gap 7: AnyList, Paprika). Read on the device; nothing is sent anywhere.
//   AnyList: a list shared or copied as text: an optional list title, aisle headings, one item a line ("Bananas (6)", "• Milk", "[x] Eggs" is already bought).
//   Paprika: a grocery list shared as text (the same shape), and recipes exported as a .paprikarecipes file (a zip of gzipped JSON, one recipe each) or one .paprikarecipe.
// Every reader returns plain lines for shop-capture.js parseList, so the person checks them in "Check what we read" before anything is added.

const BULLET = /^\s*(?:[-*•◦·▪]|\[\s?\]|☐)\s*/, DONE = /^\s*(?:\[[xX✓]\]|☑|✔)\s*/;
// "Bananas (6)" -> "6 Bananas"; "Milk - 2 gallons" -> "2 gallons Milk"; "Eggs x 12" -> "12 Eggs"
function oneItem(s) {
  let t = s.replace(BULLET, '').trim(); if (!t) return '';
  let m = t.match(/^(.*?)\s*\(([^()]{1,30})\)\s*$/); if (m && /\d/.test(m[2])) return (m[2] + ' ' + m[1]).trim();
  m = t.match(/^(.*?)\s+[-–]\s+(\d[\w .\/]{0,20})$/); if (m) return (m[2] + ' ' + m[1]).trim();
  m = t.match(/^(.*?)\s+[x×]\s*(\d{1,3})$/i); if (m) return (m[2] + ' ' + m[1]).trim();
  return t;
}
// headings are left out: a line ending with ":", a line without a bullet when the items have bullets, an aisle name, or the list's own name on the first line
export function listLines(text) {
  const raw = String(text || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).slice(0, 2000), out = [];
  const hasBullets = raw.some((l) => BULLET.test(l) || DONE.test(l));
  raw.forEach((l, i) => {
    const t = l.trim(); if (!t || DONE.test(l)) return;
    if (/:$/.test(t) && !BULLET.test(l)) return;
    if (hasBullets && !BULLET.test(l)) return;                                          // with bullets, the lines without one are headings
    if (!hasBullets && ((SECTIONS.test(t) && (i === 0 || !raw[i - 1].trim())) || (i === 0 && /list|grocer|shopping/i.test(t) && !/\d/.test(t)))) return;     // an aisle name after a gap     // an aisle heading, or the list's own name
    const it = oneItem(l); if (it) out.push(it);
  });
  return out.slice(0, 300);
}
const SECTIONS = /^(produce|fruit|vegetables|fruits? (and|&) vegetables|dairy|dairy (and|&) eggs|meat|meat (and|&) seafood|seafood|fish|bakery|bread|frozen|frozen foods|pantry|canned( goods)?|dry goods|baking|snacks|beverages|drinks|household|personal care|health|beauty|baby|pets?|deli|cheese|spices|condiments|breakfast|cereal|international|other|misc(ellaneous)?|groceries|grocery list|shopping list)$/i;

// zip (stored or deflated entries) -> [{name, bytes}]; gzip -> bytes. Browser and Node both have DecompressionStream.
const inflate = async (bytes, kind) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(kind))).arrayBuffer());
export async function unzip(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  let e = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not a zip');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  for (let k = 0; k < n && k < 5000; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.subarray(start, start + size);
    if (name.endsWith('/')) continue;
    out.push({ name, bytes: method === 0 ? data : method === 8 ? await inflate(data, 'deflate-raw') : null });
  }
  return out.filter((x) => x.bytes);
}
const isGzip = (b) => b && b[0] === 0x1f && b[1] === 0x8b;
// one Paprika recipe (JSON) -> {name, servings, ingredients: [line]}
export function paprikaRecipe(j) {
  if (!j || typeof j !== 'object' || !j.name) return null;
  const ing = String(j.ingredients || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/:$/.test(l)).slice(0, 80);
  return { name: String(j.name).slice(0, 120), servings: String(j.servings || '').slice(0, 40), ingredients: ing };
}
// a .paprikarecipes (zip) or .paprikarecipe (gzip) file -> recipes
export async function paprikaRecipes(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), json = async (x) => JSON.parse(new TextDecoder().decode(isGzip(x) ? await inflate(x, 'gzip') : x));
  const parts = isGzip(b) ? [{ name: 'one.paprikarecipe', bytes: b }] : await unzip(b), out = [];
  for (const p of parts) { if (!/\.paprikarecipe$/i.test(p.name) && parts.length > 1) continue; try { const r = paprikaRecipe(await json(p.bytes)); if (r) out.push(r); } catch { /* one bad recipe never stops the rest */ } }
  return out.slice(0, 2000);
}
// a file from another app -> {kind: 'list', lines} | {kind: 'recipes', recipes} | {kind: 'none', why}
export async function readImport({ name = '', bytes = null, text = null }) {
  const n = String(name).toLowerCase();
  try {
    if (/\.paprikarecipes?$/.test(n) || (bytes && (isGzip(bytes) || (bytes[0] === 0x50 && bytes[1] === 0x4b)))) { const r = await paprikaRecipes(bytes); return r.length ? { kind: 'recipes', recipes: r } : { kind: 'none', why: 'No recipes found in that file.' }; }
    const t = text != null ? text : new TextDecoder().decode(bytes || new Uint8Array()), body = /\.html?$/.test(n) || /^\s*</.test(t) ? t.replace(/<li[^>]*>/gi, '\n• ').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ') : t;
    const lines = listLines(body); return lines.length ? { kind: 'list', lines } : { kind: 'none', why: 'No items found in that file.' };
  } catch { return { kind: 'none', why: 'That file could not be read. Export it again, or paste the list.' }; }
}
