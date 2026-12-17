// The Bin (the live trashed / purge rules): deleted notes and lists stay 30 days with Restore. One rule for notes, lists and items.
import { LIM } from './config.js';
import { msOf } from './dates.js';

const DAY = 864e5;
export const live = (list) => list.filter((n) => !n.deleted && !n.del);
export const inBin = (r, now) => (r.deleted || r.del) && now - msOf(r.updatedAt != null ? r.updatedAt : r.u) < LIM.trashDays * DAY;
export const trashed = (list, now) => list.filter((n) => inBin(n, now)).sort((a, b) => msOf(b.updatedAt != null ? b.updatedAt : b.u) - msOf(a.updatedAt != null ? a.updatedAt : a.u));
export const purge = (list, now) => list.filter((n) => !(n.deleted || n.del) || inBin(n, now));
export const binDaysLeft = (r, now) => Math.max(0, Math.ceil(LIM.trashDays - (now - msOf(r.updatedAt != null ? r.updatedAt : r.u)) / DAY));
// a deleted list in the bin comes with its items (items deleted at the same moment); restoring the list restores them
export const itemsOfBinned = (head, all) => all.filter((i) => i.type === 'item' && i.listId === head.id && i.deleted);
export const binRows = (heads, now) => trashed(heads.filter((h) => h.type !== 'item' && h.type !== 'hist'), now).slice(0, LIM.binMax);
