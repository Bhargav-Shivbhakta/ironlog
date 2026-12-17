// "What's missing in my routine": rules from the kinds of steps and active ingredients present. No brands, no paid placement, no product named. General guidance only.
import { classesOf } from './clash.js';
export function whatsMissing(sections, table) {
  const all = sections.flatMap((s) => s.steps.map((st) => ({ ...st, slot: s.slot }))), has = (k, slot) => all.some((s) => s.kind === k && (!slot || s.slot === slot));
  const classes = new Set(all.flatMap((s) => classesOf({ name: s.name, classes: s.classes || [], ingredients: s.ingredients || [] }, table)));
  const out = [];
  if (!has('cleanser')) out.push({ id: 'cleanser', say: 'No cleanser yet.', why: 'A cleanser takes off the day. Most routines start with one.' });
  if (!has('moisturiser')) out.push({ id: 'moisturiser', say: 'No moisturiser yet.', why: 'A moisturiser helps skin feel comfortable, most of all if you use acids or a retinoid.' });
  if (!has('sunscreen', 'am')) out.push({ id: 'sunscreen', say: classes.has('retinoid') || classes.has('aha') || classes.has('bha') ? 'Add sunscreen in the morning. Your night steps make skin more sensitive to sun.' : 'No morning sunscreen yet.', why: 'Sunscreen is the step most doctors ask people not to skip.' });
  if (classes.has('retinoid') && !has('moisturiser', 'pm')) out.push({ id: 'pm-moist', say: 'Add a moisturiser on retinoid nights.', why: 'It can help with dryness. Start slowly.' });
  return out;
}
