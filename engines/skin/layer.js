// Step order by product type (rating gap 5): the usual layering, thinnest to thickest, with sunscreen last in the morning.
// Only steps of a known kind move; a step of an unknown kind keeps its place, and steps of the same rank keep the person's order.
// General guidance, not a rule: the person can always move a step back (Undo, or drag on the laptop).
export const RANK = Object.freeze({
  cleanser: 10, wash: 10, 'makeup remover': 5, scrub: 15, toner: 20, mist: 22, essence: 25, acid: 30, exfoliant: 30, treatment: 35, spot: 36,
  serum: 40, eye: 50, moisturiser: 60, moisturizer: 60, lotion: 60, cream: 60, oil: 70, mask: 75, sunscreen: 90, spf: 90, balm: 95,
});
const rank = (s) => RANK[String((s && s.kind) || '').toLowerCase()];
// steps -> {order: [ids], changed, moved: [names whose place changes]}
export function layerOrder(steps) {
  const list = (steps || []).filter(Boolean), known = list.map((s, i) => ({ s, i, r: rank(s) })).filter((x) => x.r != null);
  const sorted = [...known].sort((a, b) => a.r - b.r || a.i - b.i), slots = known.map((x) => x.i), out = list.slice();
  sorted.forEach((x, k) => { out[slots[k]] = x.s; });
  const moved = out.filter((s, i) => s !== list[i]).map((s) => s.name);
  return { order: out.map((s) => s.id), changed: moved.length > 0, moved };
}
