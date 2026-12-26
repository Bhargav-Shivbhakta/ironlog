// Export, restore and the one-time move from the old whole-state document (pledge-ten M5). Pure: text in, records out.
//  - the old document `apps/pledge-v3/data/state` = {json: '{"version":3,"pledges":[...]}'} holds both people's pledges with an owner name;
//    `migrate` gives one record per pledge for the person it belongs to, and `toLive` turns a record back (the move is reversible, streaks do not change)
//  - the new export is a JSON file (the whole record of each pledge) and a CSV for a spreadsheet; `restorePlan` says what a file would create or change
import { calc, plen } from './core.js';
import { srcText } from './sources.js';
import { instant as iso } from '../time/civil.js';
import { neutral } from '../../core/text/csv.js';   // formula starts neutralised in the CSV (review L2)

export const FORMAT = 4;
const ps = (x) => (Array.isArray(x) ? x : []);
// a live pledge -> a record (fields the store keeps itself are dropped: owner, createdAt, u, deleted)
export function fromLive(p) {
  const r = { title: String(p.title || '').slice(0, 120), why: String(p.why || '').slice(0, 300), kind: p.kind === 'linked' ? 'linked' : 'own', mode: p.mode || 'days', days: ps(p.days).length ? p.days.slice() : [0, 1, 2, 3, 4, 5, 6], perWeek: p.perWeek || 3, length: plen(p), start: p.start, misses: p.misses || 0, log: { ...(p.log || {}) }, claimed: p.claimed || null, legacyId: p.id };
  if (p.src) r.src = JSON.parse(JSON.stringify(p.src));
  if (p.prize && (p.prize.name || p.prize.url || p.prize.image)) r.prize = { name: p.prize.name || '', url: p.prize.url || '', image: p.prize.image || '', imageRef: null };
  if (p.mode === 'milestone') r.days = [0, 1, 2, 3, 4, 5, 6]; return r;
}
export function toLive(r, owner, id, u = 0) {
  const p = { id: id || r.legacyId || 'p-' + u, owner, title: r.title, why: r.why || '', kind: r.kind, src: r.src || null, days: r.days.slice(), mode: r.mode, perWeek: r.perWeek, length: r.length, start: r.start, misses: r.misses || 0, prize: r.prize ? { name: r.prize.name, url: r.prize.url || '', image: r.prize.image || '' } : { name: '', url: '', image: '' }, log: { ...(r.log || {}) }, claimed: r.claimed || null, u };
  return p;
}
// state: the parsed document {version, pledges} or the doc itself {json}; people: [{uid, name}] (names matched without case); returns what to write and what could not be placed
export function migrate(state, people) {
  const s = typeof state === 'string' ? JSON.parse(state) : state, doc = s && typeof s.json === 'string' ? JSON.parse(s.json) : s;
  const list = ps(doc && doc.pledges), by = new Map(people.map((x) => [String(x.name).trim().toLowerCase(), x.uid])), out = [], unmatched = new Set();
  let skipped = 0;
  for (const p of list) {
    if (!p || !p.start || !p.title) { skipped++; continue; } const uid = by.get(String(p.owner || '').trim().toLowerCase());
    if (!uid) { unmatched.add(p.owner || '(no owner)'); continue; }
    out.push({ uid, id: 'lg-' + String(p.id).replace(/[^\w-]/g, '').slice(0, 40), data: fromLive(p), deleted: !!p.deleted });
  }
  return { records: out, unmatched: [...unmatched], skipped, count: out.length };
}
export function exportJson(pledges, now = Date.now()) {
  return JSON.stringify({ app: 'pledge', format: FORMAT, exportedAt: iso(now), pledges: pledges.filter((p) => !p.deleted).map(({ id, ...r }) => ({ id, ...stripStore(r) })) }, null, 1);
}
// proofs: the last 7 days of photos live in their own records (engines/pledge/proofs.js) and are not part of a backup
const stripStore = (r) => { const o = { ...r }; for (const k of ['owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v', 'proofs']) delete o[k]; return o; };
const q = (v) => { v = neutral(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export function exportCsv(pledges, T, calcFn = calc) {
  const head = ['title', 'ticks itself from', 'start', 'days', 'kept', 'due', 'missed', 'streak', 'status', 'prize'], rows = pledges.filter((p) => !p.deleted).map((p) => { const c = calcFn(p, T); return [p.title, p.kind === 'linked' ? srcText(p.src) : 'I tick it', p.start, plen(p), c.done, c.totalDue, c.missed, c.streak, c.status, (p.prize && p.prize.name) || '']; });
  return [head].concat(rows).map((r) => r.map(q).join(',')).join('\n');
}
// read a file: the new export, a bare list, or the old state; returns {pledges: records, errors, format}
export function parseBackup(text) {
  let j; try { j = JSON.parse(text); } catch { return { pledges: [], errors: ['This file is not a Pledge backup.'], format: null }; }
  if (j && typeof j.json === 'string') { try { j = JSON.parse(j.json); } catch { return { pledges: [], errors: ['This file is not a Pledge backup.'], format: null }; } }
  const list = Array.isArray(j) ? j : ps(j && j.pledges), errors = [], out = [];
  list.forEach((p, i) => { if (!p || typeof p.title !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(p.start || '') || typeof p.log !== 'object') { errors.push('Pledge ' + (i + 1) + ' was skipped (it is missing its name, start or ticks).'); return; } out.push(j.format === FORMAT ? { ...p } : { ...fromLive(p), id: 'lg-' + String(p.id || i).replace(/[^\w-]/g, '').slice(0, 40) }); });
  return { pledges: out, errors, format: j && j.format ? j.format : j && j.version ? 'v' + j.version : 'list' };
}
// what restoring would do: new ids are created, ids that exist get the file's ticks added to theirs (never fewer ticks than now), the rest is left alone
export function restorePlan(existing, incoming) {
  const have = new Map(existing.map((p) => [p.id, p])), create = [], merge = [];
  for (const r of incoming) { const e = r.id && have.get(r.id); if (!e) create.push(r); else { const log = { ...(r.log || {}), ...(e.log || {}) }; if (Object.keys(log).length !== Object.keys(e.log || {}).length) merge.push({ id: e.id, log }); } }
  return { create, merge, same: incoming.length - create.length - merge.length };
}
