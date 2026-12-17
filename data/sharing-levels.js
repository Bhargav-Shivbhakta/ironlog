// Share levels as pure logic (DATA-MODEL §3.4; docs/product/sharing-model.md §4: household and circles are OR-ed).
// The Sharing engine (later) wraps this with listeners and the inbox; the store only ever sees `permit`.
import { SHAREABLE, kindInfo } from './kinds.js';

const ORDER = { none: 0, view: 1, edit: 2 };
export const rank = (l) => ORDER[l] ?? 0;
export const effective = (...levels) => levels.reduce((best, l) => (rank(l) > rank(best) ? l : best), 'none');
export const allows = (action, level) => rank(level) >= (action === 'read' ? 1 : 2);

// One share doc per shareable kind. A missing doc counts as "not shared", so every kind needs one.
export const defaultShares = (owner, level = 'edit') => SHAREABLE.map((kind) => ({ owner, kind, level }));
export const missingShares = (owner, existing, level = 'edit') => {
  const have = new Set(existing.map((s) => s.kind));
  return SHAREABLE.filter((k) => !have.has(k)).map((kind) => ({ owner, kind, level }));
};

// permit(action, kind, ownerUid) for the store's plug. Fails closed on anything it cannot prove.
//   partnerOf(): uid of my household partner or null   levelOf(owner, kind): that person's share level for the household
//   circleLevelOf(owner, kind): best level any circle we share gives me for that kind (optional)
export function createPermit({ me, partnerOf, levelOf, circleLevelOf = () => 'none' }) {
  return (action, kind, owner) => {
    const k = kindInfo(kind);
    if (!k || k.share !== 'S' || !owner || owner === me()) return false;
    const household = owner === partnerOf() ? levelOf(owner, kind) : 'none';
    return allows(action, effective(household, circleLevelOf(owner, kind)));
  };
}
