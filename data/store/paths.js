// Where a record lives. Personal: users/{uid}/{kind}/{id}. Household: households/{hid}/{kind}/{id}.
import { info, err } from './stamps.js';

// owner: undefined = the default for the kind, null = household, a uid = that person's space.
export function locate(kind, id, owner, s) {
  const k = info(kind);
  const o = owner === undefined ? (k.scope === 'H' ? null : s.uid) : owner;
  if (o === null) {
    if (k.scope === 'U') throw err('invalid-argument', `${kind} is personal, not a household kind`);
    if (!s.hid) throw err('failed-precondition', 'no household yet');
    return { k, owner: null, coll: `households/${s.hid}/${kind}`, path: id == null ? null : `households/${s.hid}/${kind}/${id}`, scope: 'household' };
  }
  if (k.scope === 'H') throw err('invalid-argument', `${kind} is a household kind (owner must be null)`);
  return { k, owner: o, coll: `users/${o}/${kind}`, path: id == null ? null : `users/${o}/${kind}/${id}`, scope: o === s.uid ? 'own' : 'partner' };
}
