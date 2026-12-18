// Group a list's items by section in store order. Items with no section of their own go where `sectionOf` (the word table, loaded lazily) puts them, or Other.
import { DEFAULT_SECTIONS } from './config.js';
export function groupBy(items, order = DEFAULT_SECTIONS, learned = {}, sectionOf = null) {
  const ord = [...new Set([...order, 'Other'])], by = new Map();
  for (const it of items) { const s = it.section || (sectionOf ? sectionOf(it.t, learned).section : 'Other'); if (!by.has(s)) by.set(s, []); by.get(s).push(it); }
  const keys = [...by.keys()].sort((a, b) => { const ia = ord.indexOf(a), ib = ord.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b); });
  return keys.map((section) => ({ section, items: by.get(section) }));
}
