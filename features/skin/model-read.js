// What the Skin widget views ask of the model, as small pure functions over the model's state S: the day's sections, the next step, what is running low, the 28-day grid,
// the wait timer's seconds. The full model (model.js) and the peek (peek.js) both use these, so the two draw from the same answers.
import { addDays } from '../../engines/time/civil.js';

// S: {days, sec, shelf, stats, timer, weekly}; deps: {today: () => 'YYYY-MM-DD', hhmm: () => 'HH:MM', now: () => ms}
export function viewOf(S, { today, hhmm, now }) {
  const dateOf = (off) => addDays(today(), off);
  const secs = () => (S.days[0] ? S.days[0].sections : []);
  const slotDefault = () => { const h = +hhmm().slice(0, 2), want = h < 15 ? 'am' : 'pm', s = secs(); return (s.find((x) => x.slot === want) || s[0] || {}).key || null; };
  const section = (key, off = 0) => ((S.days[off] || S.days[0] || { sections: [] }).sections.find((x) => x.key === key)) || null;
  const req = (sec) => sec.steps.filter((x) => x.due && !x.optional), doneN = (sec) => req(sec).filter((x) => x.done).length;
  const nextStep = (sec) => { const due = sec.steps.filter((x) => x.due); return due.find((x) => !x.done && !x.optional) || due.find((x) => !x.done) || null; };
  const prodOf = (id) => S.shelf.find((p) => p.id === id) || null;
  const low = () => S.shelf.filter((p) => p.pct <= 30), lowOut = (p) => p.pct <= 0;
  const grid28 = () => { const h = (S.stats ? S.stats.heat : []).slice(-28); return h.map((x) => x.total > 0 && x.pct >= 100); };
  const daysComplete = () => grid28().filter(Boolean).length;
  const tleft = () => { const t = S.timer; return !t ? 0 : t.run ? Math.max(0, Math.round((t.end - now()) / 1000)) : t.left; };
  const weeklyDue = () => !S.weekly;
  return { dateOf, secs, slotDefault, section, req, doneN, nextStep, prodOf, low, lowOut, grid28, daysComplete, tleft, weeklyDue };
}
