// Pure rules for the phone-side helpers: list prices and the running total (item photos travel on the item), place reminders (N-22), drawings (N-23),
// the text of a shared link or recipe (N-21, N-25) and suggestion matching. No DOM, no network.
export const SMART = { picChars: 16000, strokes: 400, points: 6000, drawChars: 120000, radius: [100, 250, 500], maxPrice: 1000000 };

// "4.50", "₹ 60", "1,250" -> a number; anything else -> null
export function parsePrice(x) {
  const m = /^\s*(?:[^\d\s.,-]{0,3}\s*)?(\d{1,3}(?:,\d{2,3})+|\d+)(\.\d{1,2})?\s*(?:[^\d\s.,]{0,3})?\s*$/.exec(String(x == null ? '' : x));
  if (!m) return null; const n = Number(m[1].replace(/,/g, '') + (m[2] || '')); return n >= 0 && n <= SMART.maxPrice ? n : null;
}
export const money = (n) => (Math.round(n * 100) / 100).toLocaleString('en-US', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// total of the priced items and what is still to buy
export function totals(items) {
  let total = 0, left = 0, n = 0; for (const i of items) if (typeof i.price === 'number') { n++; total += i.price; if (!i.done) left += i.price; }
  return n ? { n, total: Math.round(total * 100) / 100, left: Math.round(left * 100) / 100 } : null;
}
export function metres(a, b) {
  const R = 6371000, d = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * d) / 2), y = Math.sin(((b.lng - a.lng) * d) / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a.lat * d) * Math.cos(b.lat * d) * y * y)));
}
export function cleanPlace(p) {
  if (!p || !Number.isFinite(+p.lat) || !Number.isFinite(+p.lng) || Math.abs(+p.lat) > 90 || Math.abs(+p.lng) > 180) return null;
  return { name: String(p.name || '').trim().slice(0, 60) || 'This place', lat: Math.round(+p.lat * 1e5) / 1e5, lng: Math.round(+p.lng * 1e5) / 1e5, radius: SMART.radius.includes(+p.radius) ? +p.radius : 250, on: p.on === 'leave' ? 'leave' : 'arrive' };
}
// which place reminders fire for a new position. `state` (Map id -> inside?) is kept by the caller; the first reading only records where the person is
// (no alert just for opening the app at home). A wide, vague reading (accuracy worse than the circle) changes nothing.
export function placeHits(list, pos, state) {
  const out = []; for (const h of list) {
    const p = h.place; if (!p) continue; const d = metres(p, pos), acc = pos.accuracy || 0, was = state.get(h.id);
    if (acc > Math.max(p.radius, 100)) continue;
    const inside = was ? d <= p.radius * 1.2 : d <= p.radius;   // a little slack so the edge does not flicker
    state.set(h.id, inside); if (was === undefined || was === inside) continue;
    if ((p.on === 'arrive') === inside) out.push(h);
  } return out;
}
// strokes [{c: colour name, w, p: [x0,y0,x1,y1,...]}] on a w x h page, rounded and capped so one note record stays small
export const INKS = ['ink', 'red', 'blue', 'green'];
export function cleanDrawing(d) {
  if (!d || !Array.isArray(d.s)) return null; let points = 0; const s = [];
  for (const k of d.s.slice(0, SMART.strokes)) {
    if (!k || !Array.isArray(k.p) || k.p.length < 2) continue; const p = [];
    for (let i = 0; i + 1 < k.p.length && points < SMART.points; i += 2, points++) p.push(Math.round(k.p[i]), Math.round(k.p[i + 1]));
    if (p.length) s.push({ c: INKS.includes(k.c) ? k.c : 'ink', w: k.w === 6 ? 6 : 3, p });
  }
  return s.length ? { w: Math.round(d.w) || 320, h: Math.round(d.h) || 320, s } : null;
}
export const pathOf = (p) => 'M' + p[0] + ' ' + p[1] + (p.length === 2 ? 'h.1' : p.slice(2).reduce((a, v, i) => a + (i % 2 ? ' ' + v : 'L' + v), ''));
// text shared from another app (a recipe, a web page): the ingredient lines when there are any, and the link
export function shared({ title = '', text = '', url = '' } = {}) {
  const all = String(text || ''), link = String(url || '').trim() || (/(https?:\/\/[^\s<>"]+)/.exec(all) || [])[1] || '';
  const body = all.replace(link, '').trim(), lines = body.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const head = lines.findIndex((x) => /^ingredients?\b/i.test(x)), end = lines.findIndex((x, i) => i > head && /^(method|steps?|directions|instructions|preparation)\b/i.test(x));
  const picked = head >= 0 ? lines.slice(head + 1, end > head ? end : undefined) : lines.filter((x) => /^([-*•▢☐]\s*|\d+([.,/]\d+)?\s*(g|kg|ml|l|cups?|tbsp|tsp|pinch|x)?\b)/i.test(x) && x.length <= 80);
  const items = picked.map((x) => x.replace(/^[-*•▢☐]\s*/, '').trim()).filter(Boolean).slice(0, 200);
  const name = String(title || '').trim() || lines.find((x) => !items.includes(x) && !/^ingredients?\b/i.test(x)) || (link ? link.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0] : 'Shared');
  return { title: name.slice(0, 120), text: body, url: /^https?:\/\//i.test(link) ? link.slice(0, 500) : '', items };
}
