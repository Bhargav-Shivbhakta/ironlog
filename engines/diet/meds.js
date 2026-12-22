// Medicine and supplement log. Pure. It records what the person says they take: no doses are suggested, no interactions, no advice.
// {list: [{id, name, dose, time}], log: [{date, id}]} (arrays only, so a merged write replaces them whole).
const T = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
export const cleanMeds = (m) => ({ list: (Array.isArray(m && m.list) ? m.list : []).filter((x) => x && x.id && T(x.name, 60)).map((x) => ({ id: String(x.id), name: T(x.name, 60), dose: T(x.dose, 40), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) ? x.time : '' })),
  log: (Array.isArray(m && m.log) ? m.log : []).filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && x.id).map((x) => ({ date: x.date, id: String(x.id) })) });
export function addMed(m, spec, id) { const c = cleanMeds(m), name = T(spec && spec.name, 60); if (!name) return { ok: false, why: 'name', meds: c };
  return { ok: true, meds: cleanMeds({ list: c.list.concat({ id, name, dose: spec.dose, time: spec.time }), log: c.log }) }; }
export const removeMed = (m, id) => { const c = cleanMeds(m); return { list: c.list.filter((x) => x.id !== id), log: c.log }; };
export function toggleTaken(m, id, date) { const c = cleanMeds(m), had = c.log.some((x) => x.id === id && x.date === date);
  const log = had ? c.log.filter((x) => !(x.id === id && x.date === date)) : c.log.concat({ date, id }); return { list: c.list, log: log.slice(-1500) }; }
export const dayMeds = (m, date) => { const c = cleanMeds(m); return c.list.map((x) => ({ ...x, taken: c.log.some((l) => l.id === x.id && l.date === date) })).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')); };
