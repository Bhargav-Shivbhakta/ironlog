// The light part of what a chore's name tells us (category, minutes, rotation). The Today peek loads this alone; the how-to text is in infer.js.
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
// fills category and minutes when empty; a rotation with fewer than two members is switched off. Returns a new object.
export function normalizeLite(c) {
  const o = { ...c };
  if (!o.category) o.category = inferCategory(o.name);
  if (!o.estimatedMinutes) o.estimatedMinutes = inferMinutes(o.name);
  if (o.rotationEnabled && (!Array.isArray(o.rotationMembers) || o.rotationMembers.length < 2)) {
    o.rotationMembers = (o.assignedTo || []).slice();
    if (o.rotationMembers.length < 2) o.rotationEnabled = false;
  }
  if (o.rotationIndex == null) o.rotationIndex = 0;
  return o;
}
