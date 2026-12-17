// Ingredient clash check from our own table (reference/skin-clash.json). DRAFT until a dermatologist or pharmacist signs it: every result says so while
// `verified` is false. General guidance only: no diagnosis, no drug-interaction claims. A prescription product is never advised on: "follow your prescriber".
import { addDays } from './civil.js';
import { isDue, weekdayName } from './routine.js';
import { weekday } from './civil.js';

export const NOTICE = {
  general: 'General guidance, not medical advice. It may miss your allergies or prescription products. Check the label. Ask a pharmacist or doctor about prescription products.',
  patch: 'Patch test on a small spot first. Dab a little on your inner arm. Wait a day. Stop if it stings or turns red.',
  notDoctor: 'Not a dermatologist. See a doctor about anything painful or new.',
  prescription: 'Follow your prescriber for prescription products.',
};
// the table as the reference file holds it: {classes: {id: {label, words, prescription}}, pairs: [{a,b,level,say,why}], verified}
export function tableFrom(ref) {
  const byId = Object.fromEntries((ref.entries || []).map((e) => [e.id, e]));
  const c = byId['skin-clash-classes'], p = byId['skin-clash-pairs'];
  if (!c || !p) throw new Error('skin-clash.json is missing its classes or pairs');
  return { classes: c.value, pairs: p.value, verified: !!(c.verified && p.verified) };
}
// which classes a product belongs to: those it names itself (`classes`), plus any whose words appear in its name or ingredient text
export function classesOf(product, table) {
  const out = new Set(product.classes || []), text = (' ' + [product.name, ...(product.ingredients || [])].join(' ').toLowerCase() + ' ');
  for (const [id, c] of Object.entries(table.classes)) if (c.words.some((w) => text.includes(w))) out.add(id);
  if (product.prescription) out.add('rx');
  return [...out];
}
const pairOf = (table, a, b) => table.pairs.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a)) || null;
// Check one product against others. others = [{id, name, classes?, ingredients?, steps: [{slot, step}]}]; mySteps = [{slot, step?}] where the new product will run.
// Only products used in the same slot clash (same night or same time of day): morning and night are different times of day, so a "separate" pair across them is fine.
// "fine" notes always show. Returns warnings sorted: prescription, separate, caution, fine; and the first free day for the worst "separate" one.
export function check(product, others, table, { today, plan = {}, mySteps = [] } = {}) {
  const mine = classesOf(product, table), warnings = [];
  if (mine.includes('rx')) warnings.push({ level: 'rx', say: NOTICE.prescription, with: null, why: NOTICE.prescription });
  for (const o of others) {
    if (o.id === product.id) continue;
    const theirs = classesOf(o, table); if (theirs.includes('rx')) { warnings.push({ level: 'rx', say: NOTICE.prescription, with: o.id, name: o.name, why: NOTICE.prescription }); continue; }
    for (const a of mine) for (const b of theirs) {
      const rule = a === b ? null : pairOf(table, a, b); if (!rule) continue;
      const shared = sharedSteps(mySteps, o.steps || []);
      if (!shared.length && rule.level !== 'fine') continue;
      warnings.push({ level: rule.level, say: rule.say, with: o.id, name: o.name, classes: [a, b], why: rule.why, shared });
    }
  }
  const rank = { rx: 0, separate: 1, caution: 2, fine: 3 }, seen = new Set();
  const list = warnings.filter((w) => { const k = w.level + '|' + w.with + '|' + (w.classes || []).join(); if (seen.has(k)) return false; seen.add(k); return true; }).sort((x, y) => rank[x.level] - rank[y.level]);
  const worst = list.find((w) => w.level === 'separate'), free = worst && today ? nextFreeDay(worst.shared, plan, today) : null;
  return { draft: !table.verified, warnings: list, worst: list[0] ? list[0].level : 'none', freeDay: free, notice: NOTICE };
}
const sharedSteps = (mine, theirs) => { const hit = []; for (const a of mine) for (const b of theirs) if (a.slot && a.slot === b.slot) hit.push({ mine: a, theirs: b }); return hit; };
// the first day in the next 14 when none of the conflicting steps is due: "Try Thursday. It is free."; `freq` is the schedule for the new step that keeps it clear for good
export function nextFreeDay(shared, plan, today) {
  if (!shared || !shared.length) return null;
  for (let i = 1; i <= 14; i++) {
    const d = addDays(today, i);
    if (shared.every((c) => !isDue(c.theirs.step || {}, d, plan))) return { date: d, weekday: weekdayName(weekday(d)), freq: freeFreq(shared[0].theirs.step || {}, d) };
  }
  return null;
}
export function freeFreq(other, date) {
  const f = other.freq || { t: 'daily' };
  if (f.t === 'alt') return { t: 'alt', anchor: date };
  if (f.t === 'every') return { t: 'every', n: f.n, anchor: date };
  return { t: 'weekdays', days: [weekday(date)] };
}
// a one-line summary for the add-product screen: "Not the same night as Acid toner" (the first separate warning), else the first caution, else null
export function headline(res) {
  const w = res.warnings.find((x) => x.level === 'separate') || res.warnings.find((x) => x.level === 'caution'); if (!w) return null;
  const slot = w.shared && w.shared[0] && w.shared[0].mine.slot, nm = w.name || 'another product';
  if (w.level === 'separate') return { level: w.level, text: slot === 'pm' ? 'Not the same night as ' + nm : 'Not at the same time as ' + nm, name: w.name || null };
  return { level: w.level, text: 'Go slowly with ' + nm, name: w.name || null };
}
