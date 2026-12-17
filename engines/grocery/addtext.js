// "milk, eggs 2, two onions": one line of typing becomes several items (Must #4, grocery-next row 4). Pure.
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, dozen: 12 };
export function parseItems(text) {
  return String(text || '').split(/[,;\n]| and (?=[a-z])/i).map((s) => s.trim()).filter(Boolean).map((s) => {
    let qty = 1, name = s, m;
    if ((m = /^(\d+(?:\.\d+)?)\s*(?:x|×)?\s+(.+)$/i.exec(s))) { qty = +m[1]; name = m[2]; }
    else if ((m = /^(.+?)\s*(?:x|×)\s*(\d+)$/i.exec(s)) || (m = /^(.+?)\s+(\d+)$/.exec(s))) { qty = +m[2]; name = m[1]; }
    else if ((m = /^([a-z]+)\s+(.+)$/i.exec(s)) && WORDS[m[1].toLowerCase()] != null) { qty = WORDS[m[1].toLowerCase()]; name = m[2]; }
    name = name.replace(/\s+/g, ' ').trim();
    return { name: name.charAt(0).toUpperCase() + name.slice(1), qty: Math.max(1, Math.min(99, qty)) };
  }).filter((x) => x.name);
}
// one parsed item matched to the catalogue: {product} or {name} (something new)
export function matchItem(item, products) {
  const q = item.name.toLowerCase(), exact = products.find((p) => p.name.toLowerCase() === q) || products.find((p) => p.name.toLowerCase().startsWith(q)) || products.find((p) => p.name.toLowerCase().includes(q));
  return exact ? { product: exact, qty: item.qty } : { name: item.name, qty: item.qty };
}
