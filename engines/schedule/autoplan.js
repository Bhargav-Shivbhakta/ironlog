// Puts open tasks that have a length but no time into free time, most urgent first, never past their due day when there is room before it.
// Nothing is written here: the person sees the plan first. -> {plan: [{id, title, date, start, minutes}], left: [{id, title}]}   (start = minutes from midnight)
import { addDays } from '../time/civil.js';

const up = (m) => Math.ceil(m / 15) * 15;
export async function autoPlan(S, tasks, { days = 7 } = {}) {
  const today = S.today(), now = S.rnow(), list = [];
  if (!tasks || !tasks.unplaced) return { plan: [], left: [] };
  for (const t of (await tasks.unplaced()) || []) { const full = tasks.get ? await tasks.get(t.id) : null; if (full && (full.done || full.dueTime)) continue; list.push({ id: t.id, title: t.title, minutes: t.minutes || 30, due: (full && full.due) || null, priority: (full && full.priority) || 0 }); }
  list.sort((a, b) => (a.priority || 99) - (b.priority || 99) || String(a.due || '9999').localeCompare(String(b.due || '9999')) || a.minutes - b.minutes);
  const free = new Map(), slotsOf = async (date) => { if (!free.has(date)) free.set(date, (await S.freeSlots(date, { minutes: 15, from: date === now.date ? up(now.minutes + 10) : null })).map((s) => ({ start: s.start, end: s.end }))); return free.get(date); };
  const plan = [], left = [];
  for (const t of list) {
    const all = Array.from({ length: days }, (_, i) => addDays(today, i)), before = t.due && t.due >= today ? all.filter((d) => d <= t.due) : [];
    let done = false;
    for (const date of [...before, ...all.filter((d) => !before.includes(d))]) {
      const s = (await slotsOf(date)).find((x) => x.end - up(x.start) >= t.minutes); if (!s) continue;
      const start = up(s.start); plan.push({ id: t.id, title: t.title, date, start, minutes: t.minutes, late: !!(t.due && t.due >= today && date > t.due) }); s.start = start + t.minutes; done = true; break;
    }
    if (!done) left.push({ id: t.id, title: t.title });
  }
  return { plan: plan.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start), left };
}
