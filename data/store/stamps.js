// The five stamps every record carries (DATA-MODEL §3.1 rule 8) and the checks on what callers may write.
import { fv } from './fieldops.js';
import { kindInfo } from '../kinds.js';

export const RESERVED = ['owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v'];
export const MAX_DOC_BYTES = 900_000;   // Firestore's limit is 1 MiB; one record per item keeps us far below it

const err = (code, msg) => Object.assign(new Error(`${code}: ${msg}`), { code });

export function info(kind) {
  const k = kindInfo(kind);
  if (!k) throw err('invalid-argument', `unknown kind "${kind}"`);
  return k;
}
function scan(v, path) {
  if (v === undefined) throw err('invalid-argument', `undefined value at ${path} (use null or leave the field out)`);
  if (v && typeof v === 'object' && !v.__fv) for (const [k, x] of Object.entries(v)) scan(x, `${path}.${k}`);
}
export function checkFields(data, { allowDotted = false } = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw err('invalid-argument', 'data must be an object');
  for (const k of Object.keys(data)) {
    if (RESERVED.includes(k.split('.')[0])) throw err('invalid-argument', `"${k}" is a reserved field set by the store`);
    if (!allowDotted && k.includes('.')) throw err('invalid-argument', `"${k}": use nested objects on create`);
  }
  scan(data, 'data');
  if (JSON.stringify(data).length > MAX_DOC_BYTES) throw err('invalid-argument', 'record too large (one record per item, D-3)');
}
export const createStamps = (me, owner) => ({ owner, createdBy: me, createdAt: fv.serverTime(), updatedBy: me, updatedAt: fv.serverTime(), deleted: false, v: 1 });
export const updateStamps = (me) => ({ updatedBy: me, updatedAt: fv.serverTime() });
export { err };
