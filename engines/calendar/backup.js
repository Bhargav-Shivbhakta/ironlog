// A copy of the calendar the person can keep: JSON (everything, restorable) and .ics (any calendar app). Import shows a preview before anything is written; a restore never overwrites, it adds what is missing.
import { toIcs, parse } from './ics.js';
import { dupKey } from './external.js';
import { BRAND } from '../../core/brand.js';

export const VERSION = 1;
const STRIP = ['createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'v', 'owner', 'lastChangeId', 'before'];
const clean = (e) => { const o = { ...e }; for (const k of STRIP) delete o[k]; return o; };
export const exportJson = ({ events, occasions, settings = {}, now }) => JSON.stringify({ app: 'calendar', version: VERSION, at: now || 0, events: events.filter((e) => !e.deleted).map(clean), occasions: occasions.filter((o) => !o.deleted).map(clean), settings: { calendars: settings.calendars || [], filters: settings.filters || {} } });
export function readJson(text) {
  let o; try { o = JSON.parse(text); } catch { return { error: 'That file is not a Calendar backup.' } }
  if (!o || o.app !== 'calendar' || !o.version) return { error: 'That file is not a Calendar backup.' }; if (o.version > VERSION) return { error: 'That backup is from a newer version of the app.' };
  return { ok: true, events: Array.isArray(o.events) ? o.events.filter((e) => e && e.title && e.start && e.start.date) : [], occasions: Array.isArray(o.occasions) ? o.occasions.filter((x) => x && x.name && x.month && x.day) : [], settings: o.settings || {} };
}
export const exportIcs = (events, o = {}) => toIcs(events.filter((e) => !e.deleted && !(e.source && e.source.provider)), { name: BRAND.name, ...o });
// what an import would add: items not already here (same title, day and time), and how many it skips
export function preview(incoming, existing) { const have = new Set(existing.filter((e) => !e.deleted).map(dupKey)); const add = [], skip = []; for (const e of incoming) (have.has(dupKey(e)) ? skip : add).push(e); return { add, skip, text: add.length + (add.length === 1 ? ' event' : ' events') + ' to add' + (skip.length ? ', ' + skip.length + ' already here' : '') }; }
export function importIcs(text, existing, o = {}) { const p = parse(text, o); if (p.errors.includes('not-ics')) return { error: 'That file is not a calendar file (.ics).' }; if (p.errors.includes('too-big')) return { error: 'That file is too large. The limit is 5 MB.' }; return { ok: true, ...preview(p.events.map((e) => ({ ...e, source: undefined })), existing), name: p.name }; }
