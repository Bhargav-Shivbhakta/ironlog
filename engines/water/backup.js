// Backup and export. `exportData` is the whole of the person's water data as plain objects (settings, plan template, every day); CSV is one line per drink.
// Import only adds: a day or a drink that is already here is left as it is, so importing twice changes nothing.
import { neutral } from '../../core/text/csv.js';   // formula starts neutralised (review L2)
export const FORMAT = 'home-hub-water', VERSION = 1;
const DAY = /^\d{4}-\d\d-\d\d$/;
export function exportData({ settings, template, days, now }) {
  return { format: FORMAT, version: VERSION, exportedAt: now, settings: settings || {}, template: template || [], days: days.map((d) => ({ date: d.date, sips: d.sips || [], plan: d.plan || null, goalMl: d.goalMl || null, bonusMl: d.bonusMl || 0, totalMl: d.totalMl || 0 })).sort((a, b) => (a.date < b.date ? -1 : 1)) };
}
const cell = (v) => { const s = neutral(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const hhmm = (m) => (m == null ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
export function toCSV(data) {
  const rows = [['date', 'time', 'drink', 'amount_ml', 'counted_ml', 'caffeine_mg', 'energy_kcal', 'day_goal_ml']];
  for (const d of data.days) for (const s of d.sips) rows.push([d.date, hhmm(s.at), s.name || 'Water', s.vol || s.ml, s.ml, s.caf || 0, s.kcal || 0, d.goalMl || '']);
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
// -> {ok, days: [...], settings, template} or {ok: false, say}
export function parseBackup(text) {
  let j; try { j = JSON.parse(text); } catch { return { ok: false, say: 'That file could not be read.' }; }
  if (!j || j.format !== FORMAT || !Array.isArray(j.days)) return { ok: false, say: 'That is not a Water backup.' };
  if (j.version > VERSION) return { ok: false, say: 'This backup is from a newer version of the app.' };
  const sip = (s) => s && typeof s.id === 'string' && Number.isFinite(s.ml) && s.ml > 0 && s.ml <= 20000;
  const days = j.days.filter((d) => d && DAY.test(d.date) && Array.isArray(d.sips)).map((d) => ({ ...d, sips: d.sips.filter(sip) }));
  return { ok: true, days, settings: j.settings && typeof j.settings === 'object' ? j.settings : {}, template: Array.isArray(j.template) ? j.template : [] };
}
