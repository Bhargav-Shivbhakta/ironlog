// Ingredient check on the device (rating gap 1): your own avoid list, and two lists people often look for, found in a printed ingredient list.
// Facts about the list only, like ingredients.js: no score, no "safe", no claim about what it does to skin. Every flag says "often listed as",
// and the tables are marked verified:false until a pharmacist or dermatologist reviews them (the same rule as the clash table).
import { notable } from './ingredients.js';

const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();
// a pasted list -> ingredients: commas, semicolons, bullets or new lines; "may contain" tails and trailing full stops dropped
export function parseList(text) {
  const t = String(text || '').replace(/\b(ingredients|inci)\s*:/gi, '').replace(/\(?\+\/-\)?|may contain:?/gi, ',');
  const seen = new Set(), out = [];
  for (const raw of t.split(/[,;\n•·]+|\.\s+/)) { const x = norm(raw).replace(/^[*\-–\s]+|[.*\s]+$/g, ''); if (x && x.length <= 80 && !seen.has(x)) { seen.add(x); out.push(x); } }
  return out.slice(0, 120);
}
export const LISTS = Object.freeze({
  verified: false,
  source: 'Lists people often use. Not reviewed by a pharmacist or dermatologist.',
  // ingredients often listed as pore-clogging (the old rabbit-ear tables and the lists people share); matched as whole words
  pores: { label: 'Often listed as pore-clogging', words: ['isopropyl myristate', 'isopropyl palmitate', 'isopropyl isostearate', 'myristyl myristate', 'myristyl lactate', 'cetyl acetate', 'acetylated lanolin', 'laureth-4', 'oleth-3', 'decyl oleate', 'ethylhexyl palmitate', 'isostearyl isostearate', 'cocos nucifera oil', 'coconut oil', 'theobroma cacao seed butter', 'cocoa butter', 'triticum vulgare germ oil', 'wheat germ oil', 'algae extract', 'carrageenan', 'sodium lauryl sulfate', 'linseed oil', 'linum usitatissimum seed oil'] },
  // ingredients often on fungal-acne avoid lists: most plant oils, fatty acid esters and polysorbates, and ferments
  fungal: { label: 'Often on fungal-acne avoid lists', words: ['polysorbate', 'lauric acid', 'myristic acid', 'palmitic acid', 'stearic acid', 'oleic acid', 'isopropyl myristate', 'isopropyl palmitate', 'ethylhexyl palmitate', 'glyceryl stearate', 'peg-100 stearate', 'sorbitan oleate', 'sorbitan stearate', 'olea europaea fruit oil', 'olive oil', 'cocos nucifera oil', 'coconut oil', 'butyrospermum parkii butter', 'shea butter', 'galactomyces ferment', 'saccharomyces ferment', 'lactobacillus ferment', 'bifida ferment lysate', 'helianthus annuus seed oil', 'argania spinosa kernel oil'] },
});
const has = (ing, word) => (` ${ing} `).includes(` ${word}`) || ing === word;
// ingredients x avoid (the person's own words) -> {avoid: [{word, found}], flags: [{id, label, found}], notable: [...], count}
export function checkList(ingredients, avoid = [], lists = LISTS) {
  const ing = (ingredients || []).map(norm).filter(Boolean), mine = [...new Set((avoid || []).map(norm).filter(Boolean))];
  const hit = mine.map((w) => ({ word: w, found: ing.filter((x) => has(x, w)) })).filter((x) => x.found.length);
  const flags = ['pores', 'fungal'].map((id) => ({ id, label: lists[id].label, found: ing.filter((x) => lists[id].words.some((w) => has(x, w))) })).filter((x) => x.found.length);
  const nb = notable(ing);
  return { avoid: hit, flags, notable: nb, count: hit.length + flags.length + nb.length, empty: !ing.length };
}
// the shelf: products holding anything on the avoid list (name and the words found), most hits first
export function shelfHits(products, avoid) {
  if (!(avoid || []).length) return [];
  return (products || []).filter((p) => p && !p.deleted && (p.ingredients || []).length).map((p) => ({ id: p.id, name: p.name, words: checkList(p.ingredients, avoid).avoid.map((x) => x.word) })).filter((x) => x.words.length).sort((a, b) => b.words.length - a.words.length);
}
// the avoid list as saved: trimmed, lower case, no repeats, at most 60 words of 60 characters
export const cleanAvoid = (list) => [...new Set((list || []).map((x) => norm(x).slice(0, 60)).filter(Boolean))].slice(0, 60);
