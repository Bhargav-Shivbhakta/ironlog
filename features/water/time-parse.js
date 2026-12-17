// "14:00", "1400", "2pm", "2:30 pm", "14h30" -> minutes since midnight, or NaN. The mockup's rule (design/widgets/water.html A['w.addplan']).
export function parseTime(text) {
  const m = /^\s*(\d{1,2})(?:[:.h]?([0-5]\d))?\s*([ap])?\.?m?\.?\s*$/i.exec(text || ''); if (!m) return NaN;
  let h = +m[1]; if (m[3]) { if (h > 12 || h < 1) return NaN; h = h % 12 + (/p/i.test(m[3]) ? 12 : 0); }
  return h < 24 ? h * 60 + (+(m[2] || 0)) : NaN;
}
// the next free half hour at least 30 minutes from now, not already in the plan (mockup APP.draft.plan), as "14:00"
export function nextFreeSlot(now, taken) {
  let t = Math.ceil((now + 30) / 30) * 30; while (taken.includes(t)) t += 30;
  t = Math.min(t, 1410); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
}
