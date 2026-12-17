// What a chore's name tells us (category, minutes, how-to), ported from apps/chores.html. Only fills what a person left empty.
import { CFG } from './config.js';

export function inferCategory(name) {
  const n = (name || '').toLowerCase();
  if (/dish|cook|counter|kitchen/.test(n)) return 'Kitchen';
  if (/bath|basin|washroom/.test(n)) return 'Bathroom';
  if (/laundry/.test(n)) return 'Laundry';
  if (/grocery|restock|shop/.test(n)) return 'Shopping';
  if (/mop|sweep|broom|dust|clean/.test(n)) return 'Cleaning';
  return 'Home';
}
export function inferMinutes(name) {
  const n = (name || '').toLowerCase();
  if (/deep clean/.test(n)) return 45;
  if (/bath|washroom|laundry|mop/.test(n)) return 25;
  if (/cook|grocery|restock/.test(n)) return 20;
  if (/dish|sweep|broom|dust/.test(n)) return 15;
  return CFG.defaultMinutes;
}
export function inferGuidance(name) {
  const n = (name || '').toLowerCase();
  if (/dish/.test(n)) return { instructions: 'Clear scraps \u2192 wash or load \u2192 rinse \u2192 leave the sink and surrounding area clean.', supplies: 'Dish soap, sponge or dishwasher tablet' };
  if (/mop/.test(n)) return { instructions: 'Clear the floor \u2192 sweep loose debris \u2192 mop from the far corner toward the exit \u2192 allow to dry.', supplies: 'Mop, bucket and floor cleaner' };
  if (/sweep|broom/.test(n)) return { instructions: 'Move light obstacles \u2192 sweep edges first \u2192 collect the center pile \u2192 empty the dustpan.', supplies: 'Broom and dustpan' };
  if (/bath|basin|washroom/.test(n)) return { instructions: 'Remove loose items \u2192 apply cleaner \u2192 scrub touch points and fixtures \u2192 rinse or wipe \u2192 dry the floor.', supplies: 'Gloves, bathroom cleaner and cleaning cloth' };
  if (/laundry/.test(n)) return { instructions: 'Sort colors \u2192 check pockets \u2192 wash with the correct setting \u2192 dry \u2192 fold and return.', supplies: 'Laundry detergent and basket' };
  if (/trash/.test(n)) return { instructions: 'Tie the bag \u2192 take it to the correct bin \u2192 replace the liner \u2192 wipe spills if needed.', supplies: 'Replacement bin liner' };
  if (/counter/.test(n)) return { instructions: 'Remove items \u2192 clear crumbs \u2192 wipe the full surface \u2192 dry \u2192 return only necessary items.', supplies: 'Surface cleaner and cloth' };
  return { instructions: null, supplies: null };
}
// fills category, minutes, steps and supplies when empty; a rotation with fewer than two members is switched off. Returns a new object.
export function normalizeChore(c) {
  const o = { ...c };
  if (!o.category) o.category = inferCategory(o.name);
  if (!o.estimatedMinutes) o.estimatedMinutes = inferMinutes(o.name);
  const g = inferGuidance(o.name);
  if (!o.instructions && g.instructions) o.instructions = g.instructions;
  if (!o.supplies && g.supplies) o.supplies = g.supplies;
  if (o.rotationEnabled && (!Array.isArray(o.rotationMembers) || o.rotationMembers.length < 2)) {
    o.rotationMembers = (o.assignedTo || []).slice();
    if (o.rotationMembers.length < 2) o.rotationEnabled = false;
  }
  if (o.rotationIndex == null) o.rotationIndex = 0;
  return o;
}
