// Puts open tasks that have a length but no time into free time, most urgent first, never past their due day when there is room before it.
// Nothing is written here: the person sees the plan first. -> {plan: [{id, title, date, start, minutes}], left: [{id, title}]}   (start = minutes from midnight)
import { addDays } from '../time/civil.js';

const up = (m) => Math.ceil(m / 15) * 15;
export const SPLIT = { from: 60, min: 30 };
export async function autoPlan(S, tasks, { days = 7, split = true } = {}) {
  const today = S.today(), now = S.rnow(), list = [];
  if (!tasks || !tasks.unplaced) return { plan: [], left: [] };
  for (const t of (await tasks.unplaced()) || []) { const full = tasks.get ? await tasks.get(t.id) : null; if (full && (full.done || full.dueTime)) continue; list.push({ id: t.id, title: t.title, minutes: t.minutes || 30, due: (full && full.due) || null, priority: (full && full.priority) || 0 }); }
  list.sort((a, b) => (b.priority || 0) - (a.priority || 0) || String(a.due || '9999').localeCompare(String(b.due || '9999')) || a.minutes - b.minutes);
  const free = new Map(), slotsOf = async (date) => { if (!free.has(date)) free.set(date, (await S.freeSlots(date, { minutes: 15, from: date === now.date ? up(now.minutes + 10) : null })).map((s) => ({ start: s.start, end: s.end }))); return free.get(date); };
  const plan = [], left = [];
  for (const t of list) {
    const all = Array.from({ length: days }, (_, i) => addDays(today, i)), before = t.due && t.due >= today ? all.filter((d) => d <= t.due) : [];
    let done = false;
    for (const date of [...before, ...all.filter((d) => !before.includes(d))]) {
      const s = (await slotsOf(date)).find((x) => x.end - up(x.start) >= t.minutes); if (!s) continue;
      const start = up(s.start); plan.push({ id: t.id, title: t.title, date, start, minutes: t.minutes, late: !!(t.due && t.due >= today && date > t.due) }); s.start = start + t.minutes; done = true; break;
    }
    // split a long task (rating gap 9, as Motion): no one window holds it, so it goes in parts of at least SPLIT.min minutes, before its due day first
    if (!done && split && t.minutes >= SPLIT.from) {
      const parts = []; let need = t.minutes;
      for (const date of [...before, ...all.filter((d) => !before.includes(d))]) { for (const s of await slotsOf(date)) { if (need <= 0) break; const room = s.end - up(s.start); if (room < SPLIT.min) continue;
        const len = Math.min(need, room), take = need - len > 0 && need - len < SPLIT.min ? Math.max(SPLIT.min, need - SPLIT.min) : len; if (take < SPLIT.min) continue; parts.push({ date, start: up(s.start), minutes: take, slot: s }); need -= take; }
        if (need <= 0) break; }
      if (need <= 0) { parts.forEach((x, i) => { plan.push({ id: t.id, title: t.title, date: x.date, start: x.start, minutes: x.minutes, part: i + 1, of: parts.length, late: !!(t.due && t.due >= today && x.date > t.due) }); x.slot.start = x.start + x.minutes; }); done = true; }
    }
    if (!done) left.push({ id: t.id, title: t.title });
  }
  return { plan: plan.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start), left };
}
