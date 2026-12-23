// Search in Settings (SPEC §3a), built from the same rows as the pages. Pure.
// Ranking as in the approved mockup: the typed words as a whole word of the label (100 at the start, 95 later), the label starts with them (85),
// a word of the label starts with them (80), the label contains them (60), a synonym or the current value has a word starting with them (40).
// Pages get +3 over rows, whole-app entries +6 over an app's. Ties: the shorter label first.
// Link rows, read-only rows, the preview, app rows and rows that only open a page are not indexed, so a setting is found once, in its home.
import { visible, labelOf, valueText } from './rows.js';

const SKIP = new Set(['link', 'info', 'preview', 'app']);
const re = (q, end = '') => new RegExp('\\b' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + end);
// pages: [{page, path: ['Budget'], app: 'budget' | null}]; the page itself is an entry (unless it is the root), then each shown row
export function buildIndex(pages, s) {
  const out = [];
  for (const { page, path, app, label } of pages) {
    if (label) out.push({ label, path: path.slice(0, -1).join(' › ') || 'Settings', page: page.id, row: null, app, kw: page.syn || '' });
    for (const g of visible(page, s)) for (const r of g.rows) {
      if (SKIP.has(r.kind) || r.noIndex || (r.kind === 'nav' && r.to)) continue;          // a row that opens a page: the page itself is the entry
      out.push({ label: labelOf(r, s), path: [...path, g.title].filter(Boolean).join(' › '), page: page.id, row: r.id, app, kw: [r.syn || '', r.kind === 'nav' || r.kind === 'button' || r.kind === 'danger' ? '' : valueText(r, s)].join(' ').trim() });
    }
  }
  return out;
}
export function search(index, query) {
  const q = String(query || '').trim().toLowerCase(); if (!q) return [];
  const start = re(q), whole = re(q, '\\b'), out = [];
  for (const e of index) {
    const l = e.label.toLowerCase(); let s = 0;
    if (whole.test(l)) s = l.startsWith(q) ? 100 : 95; else if (l.startsWith(q)) s = 85; else if (start.test(l)) s = 80; else if (l.includes(q)) s = 60; else if (start.test((e.kw || '').toLowerCase())) s = 40;
    if (s) out.push([s + (e.row ? 0 : 3) + (e.app ? 0 : 6), e]);
  }
  out.sort((a, b) => b[0] - a[0] || a[1].label.length - b[1].label.length);
  return out.map((x) => x[1]);
}
// Top hit, then the whole app ('Wrenna'), then each app in order, at most `per` in a group
export function grouped(results, order, per = 5) {
  if (!results.length) return { top: null, groups: [], count: 0, places: 0 };
  const [top, ...rest] = results, by = new Map();
  for (const e of rest) { const k = e.app || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
  const keys = [...by.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : order.indexOf(a) - order.indexOf(b)));
  return { top, groups: keys.map((k) => ({ app: k || null, rows: by.get(k).slice(0, per) })), count: results.length, places: new Set(results.map((e) => e.app || '')).size };
}
